import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import type { LiveDashboardResponse } from '../shared/types';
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
import { runSheetSetup } from '../scripts/setup-sheet';
import { seedInitialAccounts } from '../scripts/seed-superadmin';

/**
 * Isolated in-memory Google Sheets adapter for Phase 05 Dashboard integration tests.
 */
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
      throw new SheetsServiceError('Simulated Google Sheets outage.', 503, 'SHEETS_UNAVAILABLE');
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

  async getSpreadsheetMetadata(): Promise<SpreadsheetMetadata> {
    this.assertOnline();
    const sheets: SheetMetadataItem[] = [];
    for (const [title, sheetId] of this.sheetIds.entries()) {
      sheets.push({ sheetId, title });
    }
    return { spreadsheetId: 'in-memory-phase05-sheet', sheets };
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
  JWT_SECRET: 'NuraMetrics_Phase05_Test_JWT_Secret_Entropy_9876543210!@#',
  APP_ORIGIN: 'https://nurametrics.netlify.app',
};

function extractCookiePair(setCookies?: string[]): string {
  if (!setCookies || setCookies.length === 0) return '';
  return setCookies[0].split(';')[0];
}

async function setupHarness(options: { emptyData?: boolean } = {}) {
  const client = new InMemorySheetsClient({
    Users: [[...SHEET_SCHEMA.Users.allColumns]],
    Brands: [
      [...SHEET_SCHEMA.Brands.allColumns],
      ...(options.emptyData
        ? []
        : [
            [
              'brand-nusantara',
              'Brand Nusantara',
              '0.4',
              'TRUE',
              '2026-09-01T00:00:00.000Z',
              '2026-09-01T00:00:00.000Z',
              'superadmin',
            ],
            [
              'brand-arunika',
              'Brand Arunika',
              '0.6',
              'TRUE',
              '2026-09-01T00:00:00.000Z',
              '2026-09-01T00:00:00.000Z',
              'superadmin',
            ],
          ]),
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

  let currentTime = new Date('2026-12-20T04:00:00.000Z');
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

describe('Phase 05 Live Dashboard API (GET /api/dashboard)', () => {
  it('aggregates single-brand, multi-month, and cross-brand data accurately with G6 reconciliation, missing recaps, MON-04, and G8 brandComparison', async () => {
    const { deps, loginReady } = await setupHarness();
    const userCookie = await loginReady(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    const postJson = (path: string, body: unknown) =>
      handleApiRequest(
        {
          method: 'POST',
          path,
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: userCookie,
          },
          body,
        },
        LIVE_ENV,
        deps(),
      );

    // Seed Brand Nusantara (margin 0.4) — Case 1 + Case 2 entries in 2026-12 + Case 3 monthly recap
    expect(
      (
        await postJson('/api/entries', {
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
        })
      ).status,
    ).toBe(201);

    expect(
      (
        await postJson('/api/entries', {
          brand_id: 'brand-nusantara',
          tipe: 'EVENT_PAMERAN',
          nama: 'Event Pameran Des',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-18',
          tanggal_selesai: '2026-12-20',
          revenue: 12_000_000,
          jumlah_order: 40,
          costs: [
            { kategori_id: 'cat-5', nominal: 6_000_000 },
            { kategori_id: 'cat-3', nominal: 1_000_000 },
          ],
        })
      ).status,
    ).toBe(201);

    expect(
      (
        await postJson('/api/monthly', {
          brand_id: 'brand-nusantara',
          bulan: '2026-12',
          total_revenue: 150_000_000,
          total_order: 600,
          biaya_ads_alwayson: 5_000_000,
        })
      ).status,
    ).toBe(201);

    // Brand Nusantara Case 4 in 2026-10 (0 entries, AO = 0), leaving 2026-11 intentionally MISSING!
    expect(
      (
        await postJson('/api/monthly', {
          brand_id: 'brand-nusantara',
          bulan: '2026-10',
          total_revenue: 80_000_000,
          total_order: 320,
          biaya_ads_alwayson: 0,
        })
      ).status,
    ).toBe(201);

    // Brand Arunika (margin 0.6) in 2026-12 with MON-04 triggered (entry revenue 60M > monthly 50M)
    expect(
      (
        await postJson('/api/entries', {
          brand_id: 'brand-arunika',
          tipe: 'EVENT_BULANAN',
          nama: 'Harbolnas Arunika',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-11',
          tanggal_selesai: '2026-12-13',
          revenue: 60_000_000,
          jumlah_order: 200,
          costs: [{ kategori_id: 'cat-1', nominal: 5_000_000 }],
        })
      ).status,
    ).toBe(201);

    expect(
      (
        await postJson('/api/monthly', {
          brand_id: 'brand-arunika',
          bulan: '2026-12',
          total_revenue: 50_000_000,
          total_order: 200,
          biaya_ads_alwayson: 3_000_000,
        })
      ).status,
    ).toBe(201);

    // 1. Single brand multi-month (brand-nusantara, 2026-10..2026-12):
    //    - 2026-11 is missing -> flagged in missingRecaps and null gap in monthlySeries
    //    - Totals = Dec (150M, TB 22M, BA 13M, Ord 600) + Oct (80M, TB 0, BA 0, Ord 320)
    //             = Rev 230M, TB 22M, BA 13M, Ord 920, GP 92M (0.4), LH 70M
    //    - brandComparison MUST be empty when single brand filtered
    const singleBrandRes = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'brand-nusantara', from: '2026-10', to: '2026-12', compare: 'true' },
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(singleBrandRes.status).toBe(200);
    const singleBody = singleBrandRes.body as LiveDashboardResponse;
    expect(singleBody.isDevelopmentPreview).toBe(false);
    expect(singleBody.dataSource).toBe('google_sheets');
    expect(singleBody.filters.comparisonFrom).toBe('2026-07');
    expect(singleBody.filters.comparisonTo).toBe('2026-09');
    expect(singleBody.current.hasData).toBe(true);
    expect(singleBody.current.recapCount).toBe(2);
    expect(singleBody.current.components).toEqual({
      revenue: 230_000_000,
      orders: 920,
      totalBiaya: 22_000_000,
      biayaAds: 13_000_000,
      grossProfit: 92_000_000,
    });
    expect(singleBody.current.metrics.lh).toBe(70_000_000);
    expect(singleBody.previous?.hasData).toBe(false);
    expect(singleBody.deltas.revenue.value).toBeNull();
    expect(singleBody.warnings.missingRecaps.missingMonths).toEqual(['2026-11']);
    expect(singleBody.monthlySeries).toHaveLength(3);
    expect(singleBody.monthlySeries[1]).toMatchObject({
      month: '2026-11',
      hasRecap: false,
      revenue: null,
      roasGabungan: null,
    });
    // G6 costComposition reconciles with TB_total (22M) including Ads Always-On (5M)
    const singleCostSum = singleBody.costComposition.reduce((s, item) => s + item.nominal, 0);
    expect(singleCostSum).toBe(22_000_000);
    expect(singleBody.costComposition.some((c) => c.kategori === 'Biaya Ads Always-On')).toBe(true);
    // G8 omitted on single brand
    expect(singleBody.brandComparison).toEqual([]);
    // Period entries filtered to Brand Nusantara only (2 entries) with dibuat_pada present for created_time sorting
    expect(singleBody.entries).toHaveLength(2);
    expect(singleBody.entries.every((e) => typeof e.dibuat_pada === 'string' && e.dibuat_pada.length > 0)).toBe(true);
    // Reconciled recapsBreakdown matches current components
    expect(singleBody.recapsBreakdown).toHaveLength(2);
    expect(singleBody.recapsBreakdown.reduce((s, r) => s + r.revenue, 0)).toBe(230_000_000);
    expect(singleBody.recapsBreakdown.reduce((s, r) => s + r.totalBiaya, 0)).toBe(22_000_000);
    expect(singleBody.recapsBreakdown.reduce((s, r) => s + r.biayaAds, 0)).toBe(13_000_000);
    expect(singleBody.recapsBreakdown.reduce((s, r) => s + r.grossProfit, 0)).toBe(92_000_000);
    expect(singleBody.recapsBreakdown.reduce((s, r) => s + r.lh, 0)).toBe(70_000_000);
    expect(singleBody.recapsBreakdown.find((r) => r.month === '2026-10')?.roasIndicator).toBe('neutral');

    // 2. Cross-brand (brand=all, 2026-12..2026-12):
    //    - Nusantara (Rev 150M, margin 0.4, GP 60M, TB 22M, BA 13M, Ord 600)
    //    - Arunika   (Rev 50M,  margin 0.6, GP 30M, TB 8M,  BA 8M,  Ord 200)
    //    - Summed: Rev 200M, GP 90M (effectiveMargin = 0.45), TB 30M, BA 21M, Ord 800, LH 60M
    //    - MON-04 warning propagated for Brand Arunika
    //    - G8 brandComparison populated with both brands
    const allBrandRes = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'all', from: '2026-12', to: '2026-12', compare: 'true' },
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(allBrandRes.status).toBe(200);
    const allBody = allBrandRes.body as LiveDashboardResponse;
    expect(allBody.current.components).toEqual({
      revenue: 200_000_000,
      orders: 800,
      totalBiaya: 30_000_000,
      biayaAds: 21_000_000,
      grossProfit: 90_000_000,
    });
    expect(allBody.current.metrics.effectiveMargin).toBeCloseTo(0.45, 10);
    expect(allBody.current.metrics.lh).toBe(60_000_000);
    expect(allBody.current.metrics.beRoasGabungan).toBeCloseTo((30 * 200) / (21 * 90), 10);
    expect(allBody.warnings.missingRecaps.missingMonths).toEqual([]);
    expect(allBody.warnings.mon04Warnings).toHaveLength(1);
    expect(allBody.warnings.mon04Warnings[0].brand_id).toBe('brand-arunika');
    expect(allBody.brandComparison).toHaveLength(2);
    expect(allBody.brandComparison[0].brandId).toBe('brand-nusantara');
    expect(allBody.brandComparison[1].brandId).toBe('brand-arunika');
    // G6 costComposition reconciles with 30M (22M + 8M)
    const allCostSum = allBody.costComposition.reduce((s, item) => s + item.nominal, 0);
    expect(allCostSum).toBe(30_000_000);
    expect(allBody.entries).toHaveLength(3);
    expect(allBody.entries.every((e) => typeof e.dibuat_pada === 'string' && e.dibuat_pada.length > 0)).toBe(true);
    expect(allBody.recapsBreakdown).toHaveLength(2);
    expect(allBody.recapsBreakdown.reduce((s, r) => s + r.revenue, 0)).toBe(200_000_000);
    expect(allBody.recapsBreakdown.reduce((s, r) => s + r.grossProfit, 0)).toBe(90_000_000);
    expect(allBody.recapsBreakdown.reduce((s, r) => s + r.lh, 0)).toBe(60_000_000);
  });

  it('returns truthful empty state with zero fixture leakage when spreadsheet has no recaps/entries', async () => {
    const { deps, loginReady } = await setupHarness({ emptyData: true });
    const adminCookie = await loginReady(
      'superadmin',
      'InitialAdminPass#2026',
      'AdminFinalPass#2026',
    );

    const emptyRes = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'all', from: '2026-12', to: '2026-12', compare: 'true' },
        headers: { cookie: adminCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );

    expect(emptyRes.status).toBe(200);
    const body = emptyRes.body as LiveDashboardResponse;
    expect(body.isDevelopmentPreview).toBe(false);
    expect(body.dataSource).toBe('google_sheets');
    expect(body.current.hasData).toBe(false);
    expect(body.current.metrics.revenue).toBeNull();
    expect(body.entries).toEqual([]);
    expect(body.costComposition).toEqual([]);
    expect(body.brandComparison).toEqual([]);
    expect(body.recapsBreakdown).toEqual([]);
    expect(JSON.stringify(body)).not.toContain('development_fixtures');
  });

  it('enforces authentication, forced password change, invalid range (from > to), and 503 fail-closed outage', async () => {
    const { client, deps, loginRaw, loginReady } = await setupHarness();

    // Unauthenticated -> 401
    const unauth = await handleApiRequest(
      { method: 'GET', path: '/api/dashboard', query: {}, headers: {}, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(unauth.status).toBe(401);

    // Forced-password-change user -> 403 PASSWORD_CHANGE_REQUIRED
    const forcedCookie = await loginRaw('tim_dm_1', 'InitialMemberPass#2026');
    const blocked = await handleApiRequest(
      { method: 'GET', path: '/api/dashboard', query: {}, headers: { cookie: forcedCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(blocked.status).toBe(403);
    expect((blocked.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    const userCookie = await loginReady(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // Invalid range: from > to -> 400
    const badRange = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'all', from: '2026-12', to: '2026-10', compare: 'true' },
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(badRange.status).toBe(400);

    // Outage -> 503, never fixtures
    client.failAllCalls = true;
    const outage = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/dashboard',
        query: { brand: 'all', from: '2026-12', to: '2026-12', compare: 'true' },
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(outage.status).toBe(503);
    expect(JSON.stringify(outage.body)).not.toContain('development_fixtures');
  });
});
