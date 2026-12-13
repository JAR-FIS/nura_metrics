import { describe, expect, it } from 'vitest';
import { CANONICAL_GLOSSARY_TERMS } from '../shared/glossary-seed';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import type { GlossaryLiveExamples } from '../shared/types';
import { BoundedLoginRateLimiter } from '../netlify/functions/_lib/auth';
import { GoogleSheetsRepository } from '../netlify/functions/_lib/google-sheets-repository';
import { handleApiRequest } from '../netlify/functions/_lib/router';
import {
  SheetsServiceError,
  type BatchGetRangeResult,
  type BatchUpdateValueEntry,
  type SheetMetadataItem,
  type SheetsClientAdapter,
  type SpreadsheetMetadata,
} from '../netlify/functions/_lib/sheets-client';
import { seedGlossaryTerms } from '../scripts/seed-glossary';
import { runSheetSetup } from '../scripts/setup-sheet';
import { seedInitialAccounts } from '../scripts/seed-superadmin';

class InMemorySheetsClient implements SheetsClientAdapter {
  private nextSheetId = 1;
  private readonly sheetIds = new Map<string, number>();
  private readonly tabs = new Map<string, string[][]>();
  failAllCalls = false;

  constructor(initialTabs?: Record<string, string[][]>) {
    if (initialTabs) {
      for (const [title, rows] of Object.entries(initialTabs)) {
        this.sheetIds.set(title, this.nextSheetId++);
        this.tabs.set(
          title,
          rows.map((r) => [...r]),
        );
      }
    }
  }

  private assertOnline() {
    if (this.failAllCalls) {
      throw new SheetsServiceError('Simulated outage.', 503, 'SHEETS_UNAVAILABLE');
    }
  }

  private parseRange(range: string): { tab: string; startCol: number; startRow: number } {
    const [rawTab, rawCoords] = range.split('!');
    const tab = rawTab.replace(/^'|'$/g, '');
    if (!rawCoords) return { tab, startCol: 0, startRow: 0 };
    const startPart = rawCoords.split(':')[0];
    const match = /^([A-Z]*)(\d*)$/.exec(startPart);
    const colLetters = match?.[1] || 'A';
    const rowNum = match?.[2] ? Number(match[2]) - 1 : 0;
    let colIdx = 0;
    for (let i = 0; i < colLetters.length; i += 1) {
      colIdx = colIdx * 26 + (colLetters.charCodeAt(i) - 64);
    }
    return { tab, startCol: Math.max(0, colIdx - 1), startRow: Math.max(0, rowNum) };
  }

  getRows(tab: string): string[][] {
    return (this.tabs.get(tab) ?? []).map((r) => [...r]);
  }

  async getSpreadsheetMetadata(): Promise<SpreadsheetMetadata> {
    this.assertOnline();
    const sheets: SheetMetadataItem[] = [];
    for (const [title, sheetId] of this.sheetIds.entries()) {
      sheets.push({ sheetId, title });
    }
    return { spreadsheetId: 'in-memory-phase06-sheet', sheets };
  }

  async batchGetValues(ranges: string[]): Promise<BatchGetRangeResult[]> {
    this.assertOnline();
    return ranges.map((range) => {
      const { tab, startRow } = this.parseRange(range);
      const rows = this.tabs.get(tab) ?? [];
      if (range.endsWith('!1:1')) {
        return { range, values: rows[0] ? [[...rows[0]]] : [] };
      }
      return { range, values: rows.slice(startRow).map((r) => [...r]) };
    });
  }

  async appendRow(
    tabName: string,
    values: Array<string | number>,
  ): Promise<{ updatedRange?: string }> {
    return this.appendRows(tabName, [values]);
  }

  async appendRows(
    tabName: string,
    newRows: Array<Array<string | number>>,
  ): Promise<{ updatedRange?: string }> {
    this.assertOnline();
    const rows = this.tabs.get(tabName);
    if (!rows) {
      throw new SheetsServiceError(`Tab ${tabName} not found.`, 404, 'SHEETS_NOT_FOUND');
    }
    for (const row of newRows) {
      rows.push(row.map((v) => String(v)));
    }
    return { updatedRange: `'${tabName}'!A${rows.length}` };
  }

  async batchUpdateValues(data: BatchUpdateValueEntry[]): Promise<void> {
    this.assertOnline();
    for (const entry of data) {
      const { tab, startCol, startRow } = this.parseRange(entry.range);
      const rows = this.tabs.get(tab);
      if (!rows) {
        throw new SheetsServiceError(`Tab ${tab} not found.`, 404, 'SHEETS_NOT_FOUND');
      }
      entry.values.forEach((rowVals, rOffset) => {
        const targetRowIdx = startRow + rOffset;
        while (rows.length <= targetRowIdx) {
          rows.push([]);
        }
        rowVals.forEach((cellVal, cOffset) => {
          const targetColIdx = startCol + cOffset;
          while (rows[targetRowIdx].length <= targetColIdx) {
            rows[targetRowIdx].push('');
          }
          rows[targetRowIdx][targetColIdx] = String(cellVal);
        });
      });
    }
  }

  async addSheet(title: string): Promise<SheetMetadataItem> {
    this.assertOnline();
    const sheetId = this.nextSheetId++;
    this.sheetIds.set(title, sheetId);
    this.tabs.set(title, []);
    return { sheetId, title };
  }

  async deleteRows(sheetId: number, startIndex: number, endIndex: number): Promise<void> {
    this.assertOnline();
    let targetTitle = '';
    for (const [title, id] of this.sheetIds.entries()) {
      if (id === sheetId) {
        targetTitle = title;
        break;
      }
    }
    const rows = this.tabs.get(targetTitle);
    if (!rows) return;
    rows.splice(startIndex, endIndex - startIndex);
  }
}

const LIVE_ENV = {
  NODE_ENV: 'development',
  GOOGLE_SERVICE_ACCOUNT_EMAIL: 'svc-test@nura-metrics.iam.gserviceaccount.com',
  GOOGLE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nTESTKEYLINE\\n-----END PRIVATE KEY-----',
  SPREADSHEET_ID: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
  JWT_SECRET: 'NuraMetrics_Phase06_Test_JWT_Secret_Entropy_9876543210!@#',
  APP_ORIGIN: 'https://nurametrics.netlify.app',
};

function extractCookiePair(setCookies?: string[]): string {
  if (!setCookies || setCookies.length === 0) return '';
  return setCookies[0].split(';')[0];
}

async function setupHarness() {
  const client = new InMemorySheetsClient({
    Users: [[...SHEET_SCHEMA.Users.allColumns]],
    Brands: [
      [...SHEET_SCHEMA.Brands.allColumns],
      [
        'brand-nusantara',
        'Brand Nusantara',
        '0.4',
        'TRUE',
        '2026-11-01T00:00:00.000Z',
        '2026-11-01T00:00:00.000Z',
        'superadmin',
      ],
    ],
    Categories: [
      [...SHEET_SCHEMA.Categories.allColumns],
      ...DEFAULT_CATEGORIES.map((c, i) => [
        `cat-${i + 1}`,
        c.nama,
        c.is_ads ? 'TRUE' : 'FALSE',
        String(c.urutan),
        'TRUE',
        c.nama_en,
      ]),
    ],
    Options: [
      [...SHEET_SCHEMA.Options.allColumns],
      ...DEFAULT_OPTIONS.map((o, i) => [
        `opt-${i + 1}`,
        o.jenis,
        o.kode,
        o.label,
        String(o.urutan),
        'TRUE',
        o.label_en,
      ]),
    ],
    Entries: [[...SHEET_SCHEMA.Entries.allColumns]],
    EntryCosts: [[...SHEET_SCHEMA.EntryCosts.allColumns]],
    Monthly: [[...SHEET_SCHEMA.Monthly.allColumns]],
    Glossary: [[...SHEET_SCHEMA.Glossary.allColumns]],
    Sessions: [[...SHEET_SCHEMA.Sessions.allColumns]],
  });

  await runSheetSetup(client);
  await seedInitialAccounts(
    client,
    {
      superadmin: 'InitialAdminPass#2026',
      tim_dm_1: 'InitialMemberPass#2026',
    },
    { bcryptCost: 4 },
  );

  const currentTime = new Date('2026-12-20T04:00:00.000Z');
  const repo = new GoogleSheetsRepository(client, {
    readCacheTtlMs: 10_000,
    now: () => currentTime.getTime(),
  });
  const rateLimiter = new BoundedLoginRateLimiter({ maxAttemptsPerWindow: 200 });

  const deps = () => ({
    repository: repo,
    now: () => currentTime,
    rateLimiter,
    bcryptCost: 4,
  });

  const loginRaw = async (username: string, password: string) => {
    const loginRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_ENV.APP_ORIGIN },
        body: { username, password },
      },
      LIVE_ENV,
      deps(),
    );
    expect(loginRes.status).toBe(200);
    return extractCookiePair(loginRes.setCookies);
  };

  const loginReady = async (username: string, initialPass: string, finalPass: string) => {
    const tempCookie = await loginRaw(username, initialPass);
    const pwRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/password',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: tempCookie,
        },
        body: {
          currentPassword: initialPass,
          newPassword: finalPass,
          confirmPassword: finalPass,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(pwRes.status).toBe(200);
    return extractCookiePair(pwRes.setCookies);
  };

  return { client, repo, deps, loginRaw, loginReady };
}

describe('Phase 06 Canonical Glossary Seed & API Tests', () => {
  it('validates all 18 canonical glossary terms have unique slugs, complete ID/EN fields, valid order, and BR-11/Case 1–4 accuracy', () => {
    expect(CANONICAL_GLOSSARY_TERMS).toHaveLength(18);
    const slugs = new Set<string>();

    CANONICAL_GLOSSARY_TERMS.forEach((term, idx) => {
      expect(slugs.has(term.slug)).toBe(false);
      slugs.add(term.slug);
      expect(term.urutan).toBe(idx + 1);
      expect(term.istilah.trim().length).toBeGreaterThan(0);
      expect(term.istilah_en.trim().length).toBeGreaterThan(0);
      expect(term.ringkasan.trim().length).toBeGreaterThan(0);
      expect(term.ringkasan_en.trim().length).toBeGreaterThan(0);
      expect(term.definisi.trim().length).toBeGreaterThan(0);
      expect(term.definisi_en.trim().length).toBeGreaterThan(0);
      expect(term.rumus.trim().length).toBeGreaterThan(0);
      expect(term.rumus_en.trim().length).toBeGreaterThan(0);
      expect(term.contoh.trim().length).toBeGreaterThan(0);
      expect(term.contoh_en.trim().length).toBeGreaterThan(0);
      expect(term.cara_membaca.trim().length).toBeGreaterThan(0);
      expect(term.cara_membaca_en.trim().length).toBeGreaterThan(0);
      expect(term.aktif).toBe(true);
      expect(term.tampil_publik).toBe(true);
    });

    const cpaTerm = CANONICAL_GLOSSARY_TERMS.find((t) => t.slug === 'cpa')!;
    expect(cpaTerm.definisi).toContain('BR-11');
    expect(cpaTerm.definisi).toContain('CAC');
    expect(cpaTerm.definisi_en).toContain('Cost per Order');

    const sdkTerm = CANONICAL_GLOSSARY_TERMS.find((t) => t.slug === 'surplus-defisit-kotor')!;
    expect(sdkTerm.contoh).toContain('Rp5.000.000');
    expect(sdkTerm.contoh).toContain('-Rp2.200.000');
  });

  it('seeds all 18 terms idempotently without duplicating or overwriting manually customized rows', async () => {
    const { client } = await setupHarness();

    // First run inserts all 18 terms
    const run1 = await seedGlossaryTerms(client);
    expect(run1.ok).toBe(true);
    expect(run1.insertedCount).toBe(18);
    expect(run1.skippedExistingCount).toBe(0);
    expect(client.getRows('Glossary')).toHaveLength(19); // header + 18 rows

    // Manually customize the first term's definition in the sheet
    await client.batchUpdateValues([
      { range: `'Glossary'!E2`, values: [['Definisi kustom oleh Owner']] },
    ]);

    // Second run inserts 0 rows and preserves manual customization
    const run2 = await seedGlossaryTerms(client);
    expect(run2.ok).toBe(true);
    expect(run2.insertedCount).toBe(0);
    expect(run2.skippedExistingCount).toBe(18);
    expect(client.getRows('Glossary')).toHaveLength(19);
    expect(client.getRows('Glossary')[1][4]).toBe('Definisi kustom oleh Owner');
  });

  it('enforces public allowlist on GET /api/public/glossary and returns private terms + liveExamples on GET /api/glossary', async () => {
    const { client, deps, loginRaw, loginReady } = await setupHarness();
    await seedGlossaryTerms(client);

    // Add 1 internal-only active term and 1 inactive term to Glossary tab
    await client.appendRows('Glossary', [
      [
        'gl-internal-only',
        'internal-audit-rule',
        'Aturan Audit Internal',
        'Hanya untuk tim internal.',
        'Definisi internal.',
        'Internal',
        'Contoh internal',
        'Baca internal',
        '19',
        'FALSE', // tampil_publik = FALSE
        'TRUE', // aktif = TRUE
        'Internal Audit Rule',
        'Internal only.',
        'Internal definition.',
        'Internal',
        'Internal example',
        'Internal guide',
      ],
      [
        'gl-inactive',
        'deprecated-metric',
        'Metrik Lama',
        'Sudah nonaktif.',
        'Nonaktif.',
        '–',
        '',
        '',
        '20',
        'TRUE',
        'FALSE', // aktif = FALSE
        'Deprecated Metric',
        'Inactive.',
        'Inactive.',
        '–',
        '',
        '',
      ],
    ]);

    // 1. GET /api/public/glossary: accessible without auth, returns ONLY 18 public+active terms, zero financial/user data
    const pubRes = await handleApiRequest(
      { method: 'GET', path: '/api/public/glossary', query: {}, headers: {}, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(pubRes.status).toBe(200);
    const pubBody = pubRes.body as { items: Array<Record<string, unknown>> };
    expect(pubBody.items).toHaveLength(18);
    expect(pubBody.items.some((i) => i.slug === 'internal-audit-rule')).toBe(false);
    expect(pubBody.items.some((i) => i.slug === 'deprecated-metric')).toBe(false);
    expect('tampil_publik' in pubBody.items[0]).toBe(false);
    expect('liveExamples' in (pubRes.body as Record<string, unknown>)).toBe(false);

    // 2. GET /api/glossary: unauthenticated -> 401; forced password change -> 403
    const unauth = await handleApiRequest(
      { method: 'GET', path: '/api/glossary', query: {}, headers: {}, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(unauth.status).toBe(401);

    const forcedCookie = await loginRaw('tim_dm_1', 'InitialMemberPass#2026');
    const forcedBlocked = await handleApiRequest(
      { method: 'GET', path: '/api/glossary', query: {}, headers: { cookie: forcedCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(forcedBlocked.status).toBe(403);
    expect((forcedBlocked.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    const userCookie = await loginReady(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // 3. With empty Entries/Monthly -> returns all 19 active terms (including internal) and liveExamples === null (never fixtures!)
    const internalEmptyRes = await handleApiRequest(
      { method: 'GET', path: '/api/glossary', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(internalEmptyRes.status).toBe(200);
    const emptyBody = internalEmptyRes.body as {
      items: Array<{ slug: string }>;
      liveExamples: GlossaryLiveExamples | null;
    };
    expect(emptyBody.items).toHaveLength(19);
    expect(emptyBody.items.some((i) => i.slug === 'internal-audit-rule')).toBe(true);
    expect(emptyBody.items.some((i) => i.slug === 'deprecated-metric')).toBe(false);
    expect(emptyBody.liveExamples).toBeNull();

    // 4. Create real Entry + Monthly recap -> liveExamples reflects exact calculated metrics via shared/calc.ts
    await handleApiRequest(
      {
        method: 'POST',
        path: '/api/entries',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          tipe: 'CAMPAIGN',
          nama: 'Payday Sale Des',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-12',
          tanggal_selesai: '2026-12-14',
          revenue: 40_000_000,
          jumlah_order: 200,
          costs: [
            { kategori_id: 'cat-1', nominal: 8_000_000 },
            { kategori_id: 'cat-2', nominal: 2_000_000 },
          ],
        },
      },
      LIVE_ENV,
      deps(),
    );

    await handleApiRequest(
      {
        method: 'POST',
        path: '/api/monthly',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          bulan: '2026-12',
          total_revenue: 150_000_000,
          total_order: 600,
          biaya_ads_alwayson: 5_000_000,
        },
      },
      LIVE_ENV,
      deps(),
    );

    const internalLiveRes = await handleApiRequest(
      { method: 'GET', path: '/api/glossary', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(internalLiveRes.status).toBe(200);
    const liveBody = internalLiveRes.body as { liveExamples: GlossaryLiveExamples | null };
    expect(liveBody.liveExamples).not.toBeNull();
    expect(liveBody.liveExamples?.latestEntry?.nama).toBe('Payday Sale Des');
    expect(liveBody.liveExamples?.latestEntry?.roas).toBeCloseTo(5.0, 10);
    expect(liveBody.liveExamples?.latestEntry?.lh).toBe(6_000_000);
    expect(liveBody.liveExamples?.latestMonthly?.bulan).toBe('2026-12');
    expect(liveBody.liveExamples?.latestMonthly?.totalBiaya).toBe(15_000_000);
    expect(liveBody.liveExamples?.latestMonthly?.biayaAds).toBe(13_000_000);
  });
});
