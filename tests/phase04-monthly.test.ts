import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import type { Mon04Warning, MonthlyRecapWithMetrics } from '../shared/types';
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
 * Isolated in-memory Google Sheets adapter for Phase 04 automated tests.
 * Never touches live Google Sheets or Owner credentials.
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

  getRows(tab: string): string[][] {
    return (this.tabs.get(tab) ?? []).map((r) => [...r]);
  }

  async getSpreadsheetMetadata(): Promise<SpreadsheetMetadata> {
    this.assertOnline();
    const sheets: SheetMetadataItem[] = [];
    for (const [title, sheetId] of this.sheetIds.entries()) {
      sheets.push({ sheetId, title });
    }
    return { spreadsheetId: 'in-memory-phase04-sheet', sheets };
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
  JWT_SECRET: 'NuraMetrics_Phase04_Test_JWT_Secret_Entropy_9876543210!@#',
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
      [
        'brand-arunika',
        'Brand Arunika',
        '0.35',
        'TRUE',
        '2026-11-01T00:00:00.000Z',
        '2026-11-01T00:00:00.000Z',
        'superadmin',
      ],
      [
        'brand-inactive',
        'Brand Lama',
        '0.3',
        'FALSE',
        '2026-09-01T00:00:00.000Z',
        '2026-09-10T00:00:00.000Z',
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

  const advanceSeconds = (sec: number) => {
    currentTime = new Date(currentTime.getTime() + sec * 1000);
  };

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

  const loginAndCompleteFirstPasswordChange = async (
    username: string,
    initialPass: string,
    finalPass: string,
  ): Promise<string> => {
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

  return { client, repo, deps, advanceSeconds, loginRaw, loginAndCompleteFirstPasswordChange };
}

describe('Phase 04 Monthly Recap API & Google Sheets Integration', () => {
  it('computes exact Case 3 (with entries + AO + excluding soft-deleted entry) and Case 4 (no entries) across full CRUD for user & superadmin', async () => {
    const { client, deps, advanceSeconds, loginAndCompleteFirstPasswordChange } =
      await setupHarness();

    const userCookie = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );
    const adminCookie = await loginAndCompleteFirstPasswordChange(
      'superadmin',
      'InitialAdminPass#2026',
      'AdminFinalPass#2026',
    );

    // Seed Case 1 (Payday Sale) & Case 2 (Event Pameran) entries + one soft-deleted entry in 2026-12
    const e1 = await handleApiRequest(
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
            { kategori_id: 'cat-1', nominal: 8_000_000 }, // Ads
            { kategori_id: 'cat-2', nominal: 2_000_000 }, // Giveaway
          ],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(e1.status).toBe(201);

    const e2 = await handleApiRequest(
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
          tipe: 'EVENT_PAMERAN',
          nama: 'Event Pameran Des',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-18',
          tanggal_selesai: '2026-12-20',
          revenue: 12_000_000,
          jumlah_order: 40,
          costs: [
            { kategori_id: 'cat-5', nominal: 6_000_000 }, // Sewa Booth
            { kategori_id: 'cat-3', nominal: 1_000_000 }, // Properti
          ],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(e2.status).toBe(201);

    const eDeleted = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/entries',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          tipe: 'CAMPAIGN',
          nama: 'Deleted Noise Entry',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-03',
          tanggal_selesai: '2026-12-04',
          revenue: 99_000_000,
          jumlah_order: 500,
          costs: [{ kategori_id: 'cat-1', nominal: 50_000_000 }],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(eDeleted.status).toBe(201);
    const deletedEntryId = (eDeleted.body as { entry: { id: string } }).entry.id;

    await handleApiRequest(
      {
        method: 'DELETE',
        path: `/api/entries/${deletedEntryId}`,
        query: {},
        headers: { origin: LIVE_ENV.APP_ORIGIN, cookie: adminCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );

    // 1. Standard user creates Case 3 Monthly Recap (2026-12, Brand Nusantara)
    advanceSeconds(5);
    const createDec = await handleApiRequest(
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
          catatan: 'Rekap Desember 2026',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createDec.status).toBe(201);
    const decBody = createDec.body as {
      recap: MonthlyRecapWithMetrics;
      mon04Warning: Mon04Warning | null;
    };
    expect(decBody.mon04Warning).toBeNull();
    expect(decBody.recap.entryCount).toBe(2);
    expect(decBody.recap.entriesRevenue).toBe(52_000_000);
    expect(decBody.recap.entriesTotalBiaya).toBe(17_000_000);
    expect(decBody.recap.entriesBiayaAds).toBe(8_000_000);
    expect(decBody.recap.metrics.totalBiaya).toBe(22_000_000);
    expect(decBody.recap.metrics.biayaAds).toBe(13_000_000);
    expect(decBody.recap.metrics.roasGabungan).toBeCloseTo(150_000_000 / 13_000_000, 10);
    expect(decBody.recap.metrics.beRoasGabungan).toBeCloseTo(22_000_000 / (13_000_000 * 0.4), 10);
    expect(decBody.recap.metrics.mer).toBeCloseTo(150_000_000 / 22_000_000, 10);
    expect(decBody.recap.metrics.roi).toBeCloseTo(38_000_000 / 22_000_000, 10);
    expect(decBody.recap.metrics.cpa).toBeCloseTo(22_000_000 / 600, 10);
    expect(decBody.recap.metrics.aov).toBe(250_000);
    expect(decBody.recap.metrics.sdk).toBe(128_000_000);
    expect(decBody.recap.metrics.lh).toBe(38_000_000);
    expect(decBody.recap.metrics.roasIndicator).toBe('green');

    // 2. Superadmin creates Case 4 Monthly Recap (2026-10, 0 entries, AO = 0)
    advanceSeconds(5);
    const createOct = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/monthly',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          bulan: '2026-10',
          total_revenue: 80_000_000,
          total_order: 320,
          biaya_ads_alwayson: 0,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createOct.status).toBe(201);
    const octRecap = (createOct.body as { recap: MonthlyRecapWithMetrics }).recap;
    expect(octRecap.entryCount).toBe(0);
    expect(octRecap.metrics.totalBiaya).toBe(0);
    expect(octRecap.metrics.biayaAds).toBe(0);
    expect(octRecap.metrics.roasGabungan).toBeNull();
    expect(octRecap.metrics.beRoasGabungan).toBeNull();
    expect(octRecap.metrics.mer).toBeNull();
    expect(octRecap.metrics.roi).toBeNull();
    expect(octRecap.metrics.cpa).toBe(0);
    expect(octRecap.metrics.aov).toBe(250_000);
    expect(octRecap.metrics.sdk).toBe(80_000_000);
    expect(octRecap.metrics.lh).toBe(32_000_000);
    expect(octRecap.metrics.roasIndicator).toBe('neutral');
    expect(octRecap.metrics.sdkIndicator).toBe('green');
    expect(octRecap.metrics.lhIndicator).toBe('green');

    // 3. GET /api/monthly sorting & filtering
    const listAll = await handleApiRequest(
      { method: 'GET', path: '/api/monthly', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(listAll.status).toBe(200);
    const allRecaps = (listAll.body as { recaps: MonthlyRecapWithMetrics[] }).recaps;
    expect(allRecaps.map((r) => r.bulan)).toEqual(['2026-12', '2026-10']);

    const listMonth = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/monthly',
        query: { brandId: 'brand-nusantara', month: '2026-10', year: '2026' },
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(listMonth.status).toBe(200);
    expect((listMonth.body as { recaps: MonthlyRecapWithMetrics[] }).recaps).toHaveLength(1);

    // 4. GET /api/monthly/:id
    const detailDec = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/monthly/${decBody.recap.id}`,
        query: {},
        headers: { cookie: adminCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(detailDec.status).toBe(200);
    expect((detailDec.body as { recap: MonthlyRecapWithMetrics }).recap.id).toBe(decBody.recap.id);

    // 5. Soft delete Monthly recap — never deletes linked Entries and never physically removes row
    const monthlyRowCountBefore = client.getRows('Monthly').length;
    const entriesRowCountBefore = client.getRows('Entries').length;
    advanceSeconds(5);
    const deleteDec = await handleApiRequest(
      {
        method: 'DELETE',
        path: `/api/monthly/${decBody.recap.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userCookie,
        },
        body: { expectedUpdatedAt: decBody.recap.diubah_pada },
      },
      LIVE_ENV,
      deps(),
    );
    expect(deleteDec.status).toBe(200);
    expect(client.getRows('Monthly').length).toBe(monthlyRowCountBefore);
    expect(client.getRows('Entries').length).toBe(entriesRowCountBefore);
    // Linked entries remain active!
    const activeEntriesAfterMonthlyDelete = await handleApiRequest(
      { method: 'GET', path: '/api/entries', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect((activeEntriesAfterMonthlyDelete.body as { entries: unknown[] }).entries).toHaveLength(2);
    // Deleted monthly recap returns 404
    const deletedLookup = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/monthly/${decBody.recap.id}`,
        query: {},
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(deletedLookup.status).toBe(404);
  });

  it('enforces MON-03 unique active (brand_id, bulan), allows re-creation after soft delete, preserves margin_snapshot, enforces optimistic locking, and rejects brand_id/bulan mutation', async () => {
    const { deps, advanceSeconds, loginAndCompleteFirstPasswordChange } = await setupHarness();
    const adminCookie = await loginAndCompleteFirstPasswordChange(
      'superadmin',
      'InitialAdminPass#2026',
      'AdminFinalPass#2026',
    );

    // Create initial recap
    const createdRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/monthly',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          bulan: '2026-11',
          total_revenue: 100_000_000,
          total_order: 400,
          biaya_ads_alwayson: 4_000_000,
          catatan: 'Initial Nov',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createdRes.status).toBe(201);
    const created = (createdRes.body as { recap: MonthlyRecapWithMetrics }).recap;
    expect(created.margin_snapshot).toBe(0.4);
    expect(created.metrics.lh).toBe(36_000_000);

    // MON-03: Duplicate active (brand_id, bulan) -> 409 DUPLICATE_MONTHLY_RECAP
    const dupRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/monthly',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          bulan: '2026-11',
          total_revenue: 120_000_000,
          total_order: 450,
          biaya_ads_alwayson: 2_000_000,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(dupRes.status).toBe(409);
    expect((dupRes.body as { code: string }).code).toBe('DUPLICATE_MONTHLY_RECAP');

    // Change Brand Nusantara master margin from 0.40 -> 0.55
    advanceSeconds(10);
    const brandUpdate = await handleApiRequest(
      {
        method: 'PATCH',
        path: '/api/brands/brand-nusantara',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          margin: 0.55,
          expectedUpdatedAt: '2026-11-01T00:00:00.000Z',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(brandUpdate.status).toBe(200);

    // Existing recap keeps margin_snapshot = 0.40 even after Brand change
    const afterBrandChange = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/monthly/${created.id}`,
        query: {},
        headers: { cookie: adminCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    const kept = (afterBrandChange.body as { recap: MonthlyRecapWithMetrics }).recap;
    expect(kept.margin_snapshot).toBe(0.4);
    expect(kept.metrics.lh).toBe(36_000_000);

    // Reject immutable brand_id / bulan mutation on PATCH -> 400
    for (const badPatch of [
      {
        brand_id: 'brand-arunika',
        total_revenue: 110_000_000,
        total_order: 410,
        biaya_ads_alwayson: 4_000_000,
        expectedUpdatedAt: created.diubah_pada,
      },
      {
        bulan: '2026-12',
        total_revenue: 110_000_000,
        total_order: 410,
        biaya_ads_alwayson: 4_000_000,
        expectedUpdatedAt: created.diubah_pada,
      },
    ]) {
      const immutableRes = await handleApiRequest(
        {
          method: 'PATCH',
          path: `/api/monthly/${created.id}`,
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: adminCookie,
          },
          body: badPatch,
        },
        LIVE_ENV,
        deps(),
      );
      expect(immutableRes.status).toBe(400);
    }

    // Valid PATCH preserves margin_snapshot=0.40 and updates timestamp
    advanceSeconds(10);
    const updatedRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/monthly/${created.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          total_revenue: 120_000_000,
          total_order: 480,
          biaya_ads_alwayson: 6_000_000,
          catatan: 'Updated Nov',
          expectedUpdatedAt: created.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(updatedRes.status).toBe(200);
    const updated = (updatedRes.body as { recap: MonthlyRecapWithMetrics }).recap;
    expect(updated.margin_snapshot).toBe(0.4);
    expect(updated.metrics.lh).toBe(42_000_000);

    // Stale expectedUpdatedAt -> 409 STALE_UPDATE_CONFLICT
    const staleRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/monthly/${created.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          total_revenue: 130_000_000,
          total_order: 500,
          biaya_ads_alwayson: 6_000_000,
          expectedUpdatedAt: created.diubah_pada, // stale!
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(staleRes.status).toBe(409);
    expect((staleRes.body as { code: string }).code).toBe('STALE_UPDATE_CONFLICT');

    // Soft delete, then recreate same (brand_id, bulan) -> MUST SUCCEED with new brand margin (0.55)
    advanceSeconds(10);
    const delRes = await handleApiRequest(
      {
        method: 'DELETE',
        path: `/api/monthly/${created.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: { expectedUpdatedAt: updated.diubah_pada },
      },
      LIVE_ENV,
      deps(),
    );
    expect(delRes.status).toBe(200);

    advanceSeconds(10);
    const recreatedRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/monthly',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          bulan: '2026-11',
          total_revenue: 100_000_000,
          total_order: 400,
          biaya_ads_alwayson: 5_000_000,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(recreatedRes.status).toBe(201);
    const recreated = (recreatedRes.body as { recap: MonthlyRecapWithMetrics }).recap;
    expect(recreated.margin_snapshot).toBe(0.55);
    expect(recreated.metrics.lh).toBe(50_000_000);
  });

  it('triggers non-blocking MON-04 warning when linked entries revenue exceeds monthly total_revenue', async () => {
    const { deps, advanceSeconds, loginAndCompleteFirstPasswordChange } = await setupHarness();
    const userCookie = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // Create entry with revenue 60M in 2026-12
    const entryRes = await handleApiRequest(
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
          nama: 'Big Campaign Des',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-10',
          tanggal_selesai: '2026-12-12',
          revenue: 60_000_000,
          jumlah_order: 240,
          costs: [{ kategori_id: 'cat-1', nominal: 10_000_000 }],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(entryRes.status).toBe(201);

    // Save monthly recap with lower total_revenue (50M < 60M) -> saves 201 AND returns MON-04 warning
    advanceSeconds(5);
    const monthlyRes = await handleApiRequest(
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
          total_revenue: 50_000_000,
          total_order: 200,
          biaya_ads_alwayson: 2_000_000,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(monthlyRes.status).toBe(201);
    const body = monthlyRes.body as {
      recap: MonthlyRecapWithMetrics;
      mon04Warning: Mon04Warning | null;
    };
    expect(body.mon04Warning).toEqual({
      code: 'MON_04_ENTRY_REVENUE_EXCEEDS_MONTHLY',
      brand_id: 'brand-nusantara',
      brand_nama: 'Brand Nusantara',
      bulan: '2026-12',
      entries_total_revenue: 60_000_000,
      monthly_total_revenue: 50_000_000,
      difference: 10_000_000,
    });
    expect(body.recap.mon04Warning).toEqual(body.mon04Warning);
  });

  it('enforces authentication, Origin validation, forced password change, invalid payload checks, and fail-closed outage handling', async () => {
    const { client, deps, loginRaw, loginAndCompleteFirstPasswordChange } = await setupHarness();

    // 1. Unauthenticated -> 401
    const unauth = await handleApiRequest(
      { method: 'GET', path: '/api/monthly', query: {}, headers: {}, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(unauth.status).toBe(401);

    // 2. Forced-password-change user blocked -> 403 PASSWORD_CHANGE_REQUIRED
    const forcedCookie = await loginRaw('tim_dm_1', 'InitialMemberPass#2026');
    const blocked = await handleApiRequest(
      { method: 'GET', path: '/api/monthly', query: {}, headers: { cookie: forcedCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(blocked.status).toBe(403);
    expect((blocked.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    const userCookie = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // 3. Wrong/missing Origin on POST -> 403 FORBIDDEN_ORIGIN
    const badOrigin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/monthly',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example.com',
          cookie: userCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          bulan: '2026-12',
          total_revenue: 10_000_000,
          total_order: 40,
          biaya_ads_alwayson: 0,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(badOrigin.status).toBe(403);
    expect((badOrigin.body as { code: string }).code).toBe('FORBIDDEN_ORIGIN');

    // 4. Reject inactive brand, bad bulan, negative / decimal money
    for (const badPayload of [
      { brand_id: 'brand-inactive', bulan: '2026-12', total_revenue: 10_000_000, total_order: 40 },
      { brand_id: 'brand-nusantara', bulan: '2026-13', total_revenue: 10_000_000, total_order: 40 },
      { brand_id: 'brand-nusantara', bulan: '2026-12', total_revenue: -500, total_order: 40 },
      { brand_id: 'brand-nusantara', bulan: '2026-12', total_revenue: 1000.5, total_order: 40 },
      { brand_id: 'brand-nusantara', bulan: '2026-12', total_revenue: 10_000_000, total_order: -1 },
    ]) {
      const res = await handleApiRequest(
        {
          method: 'POST',
          path: '/api/monthly',
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: userCookie,
          },
          body: badPayload,
        },
        LIVE_ENV,
        deps(),
      );
      expect(res.status).toBe(400);
    }

    // 5. Outage returns 503 with zero fixture fallback
    client.failAllCalls = true;
    const outage = await handleApiRequest(
      { method: 'GET', path: '/api/monthly', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(outage.status).toBe(503);
    expect(JSON.stringify(outage.body)).not.toContain('development_fixtures');
  });
});
