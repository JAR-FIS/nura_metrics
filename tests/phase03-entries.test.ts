import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import type { EntryWithMetrics, Mon04Warning } from '../shared/types';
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
 * Isolated in-memory Google Sheets adapter for Phase 03 automated tests.
 * Never touches live Google Sheets or Owner credentials.
 */
class InMemorySheetsClient implements SheetsClientAdapter {
  private nextSheetId = 1;
  private readonly sheetIds = new Map<string, number>();
  private readonly tabs = new Map<string, string[][]>();
  failAllCalls = false;
  batchGetCallCount = 0;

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

  setCell(tab: string, rowIdx: number, colIdx: number, value: string) {
    const rows = this.tabs.get(tab);
    if (!rows || !rows[rowIdx]) throw new Error(`Missing row ${rowIdx} on ${tab}`);
    rows[rowIdx][colIdx] = value;
  }

  async getSpreadsheetMetadata(): Promise<SpreadsheetMetadata> {
    this.assertOnline();
    const sheets: SheetMetadataItem[] = [];
    for (const [title, sheetId] of this.sheetIds.entries()) {
      sheets.push({ sheetId, title });
    }
    return { spreadsheetId: 'in-memory-phase03-sheet', sheets };
  }

  async batchGetValues(ranges: string[]): Promise<BatchGetRangeResult[]> {
    this.assertOnline();
    this.batchGetCallCount += 1;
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
  JWT_SECRET: 'NuraMetrics_Phase03_Test_JWT_Secret_Entropy_9876543210!@#',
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
        '2026-10-01T00:00:00.000Z',
        '2026-10-15T00:00:00.000Z',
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
    Monthly: [
      [...SHEET_SCHEMA.Monthly.allColumns],
      [
        'monthly-nusantara-2026-12',
        'brand-nusantara',
        '2026-12',
        '50000000',
        '250',
        '5000000',
        '0.4',
        'Rekap Des 2026',
        'superadmin',
        '2026-12-01T00:00:00.000Z',
        'superadmin',
        '2026-12-01T00:00:00.000Z',
        'FALSE',
      ],
    ],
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

  let currentTime = new Date('2026-12-12T04:00:00.000Z');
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

describe('Phase 03 Campaign/Event Entries API & Google Sheets Integration', () => {
  it('covers full CRUD lifecycle, filters, zero-cost entries, and soft delete for both user and superadmin', async () => {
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

    // 1. Standard user creates Payday Sale entry (Master Test Case 1)
    const createPaydayRes = await handleApiRequest(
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
          nama: '  Campaign Payday Sale Desember  ',
          tujuan: ['CLOSING', 'ENGAGEMENT'],
          catatan: 'TikTok + Shopee',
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

    expect(createPaydayRes.status).toBe(201);
    const paydayBody = createPaydayRes.body as {
      entry: EntryWithMetrics;
      mon04Warning: Mon04Warning | null;
    };
    expect(paydayBody.entry.nama).toBe('Campaign Payday Sale Desember');
    expect(paydayBody.entry.margin_snapshot).toBe(0.4);
    expect(paydayBody.entry.bulan).toBe('2026-12');
    expect(paydayBody.entry.dibuat_oleh).toBe('tim_dm_1');
    expect(paydayBody.entry.costs).toHaveLength(2);
    expect(paydayBody.entry.metrics.totalBiaya).toBe(10_000_000);
    expect(paydayBody.entry.metrics.biayaAds).toBe(8_000_000);
    expect(paydayBody.entry.metrics.roas).toBeCloseTo(5.0, 10);
    expect(paydayBody.entry.metrics.beRoas).toBeCloseTo(3.125, 10);
    expect(paydayBody.entry.metrics.roi).toBeCloseTo(0.6, 10);
    expect(paydayBody.entry.metrics.cpa).toBe(50_000);
    expect(paydayBody.entry.metrics.aov).toBe(200_000);
    expect(paydayBody.entry.metrics.sdk).toBe(30_000_000);
    expect(paydayBody.entry.metrics.labaSetelahHpp).toBe(6_000_000);
    expect(paydayBody.entry.metrics.indicator).toBe('green');
    // 40M <= 50M monthly recap => no MON-04 warning
    expect(paydayBody.mon04Warning).toBeNull();

    // 2. Superadmin creates a zero-cost entry for Brand Arunika in November
    advanceSeconds(5);
    const createZeroCostRes = await handleApiRequest(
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
          brand_id: 'brand-arunika',
          tipe: 'EVENT_BULANAN',
          nama: 'Promo Organik November',
          tujuan: ['VIRAL'],
          catatan: '',
          tanggal_mulai: '2026-11-20',
          tanggal_selesai: '2026-11-22',
          revenue: 5_000_000,
          jumlah_order: 25,
          costs: [],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createZeroCostRes.status).toBe(201);
    const zeroBody = createZeroCostRes.body as { entry: EntryWithMetrics };
    expect(zeroBody.entry.costs).toHaveLength(0);
    expect(zeroBody.entry.metrics.totalBiaya).toBe(0);
    expect(zeroBody.entry.metrics.roas).toBeNull();
    expect(zeroBody.entry.metrics.cpa).toBe(0);
    expect(zeroBody.entry.metrics.aov).toBe(200_000);
    expect(zeroBody.entry.metrics.indicator).toBe('neutral');

    // 3. List entries sorted newest first + filter combinations
    const listAll = await handleApiRequest(
      { method: 'GET', path: '/api/entries', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(listAll.status).toBe(200);
    const allBody = listAll.body as {
      entries: EntryWithMetrics[];
      summary: { totalEntries: number; totalRevenue: number; totalBiaya: number };
    };
    expect(allBody.entries.map((e) => e.id)).toEqual([paydayBody.entry.id, zeroBody.entry.id]);
    expect(allBody.summary).toEqual({
      totalEntries: 2,
      totalRevenue: 45_000_000,
      totalBiaya: 10_000_000,
    });

    const filteredByBrandAndMonth = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/entries',
        query: { brandId: 'brand-arunika', month: '2026-11', tipe: 'EVENT_BULANAN', tujuan: 'VIRAL', search: 'organik' },
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(filteredByBrandAndMonth.status).toBe(200);
    expect((filteredByBrandAndMonth.body as { entries: EntryWithMetrics[] }).entries).toHaveLength(1);

    // 4. Detail endpoint
    const detailRes = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/entries/${paydayBody.entry.id}`,
        query: {},
        headers: { cookie: adminCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(detailRes.status).toBe(200);
    expect((detailRes.body as { entry: EntryWithMetrics }).entry.id).toBe(paydayBody.entry.id);

    // 5. Soft delete Payday Sale entry (never physically deletes rows!)
    const entriesRowCountBefore = client.getRows('Entries').length;
    const costsRowCountBefore = client.getRows('EntryCosts').length;
    advanceSeconds(5);
    const deleteRes = await handleApiRequest(
      {
        method: 'DELETE',
        path: `/api/entries/${paydayBody.entry.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userCookie,
        },
        body: { expectedUpdatedAt: paydayBody.entry.diubah_pada },
      },
      LIVE_ENV,
      deps(),
    );
    expect(deleteRes.status).toBe(200);
    expect((deleteRes.body as { ok: boolean; deletedCostRows: number })).toMatchObject({
      ok: true,
      deletedCostRows: 2,
    });

    // Rows still exist in spreadsheet with dihapus = TRUE
    expect(client.getRows('Entries').length).toBe(entriesRowCountBefore);
    expect(client.getRows('EntryCosts').length).toBe(costsRowCountBefore);
    const deletedEntryRow = client.getRows('Entries').find((r) => r[0] === paydayBody.entry.id)!;
    expect(deletedEntryRow[15]).toBe('TRUE');
    const deletedCostRows = client
      .getRows('EntryCosts')
      .filter((r) => r[1] === paydayBody.entry.id);
    expect(deletedCostRows.every((r) => r[6] === 'TRUE')).toBe(true);

    // Soft-deleted entry excluded from list & returns 404 on detail
    const listAfterDelete = await handleApiRequest(
      { method: 'GET', path: '/api/entries', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect((listAfterDelete.body as { entries: EntryWithMetrics[] }).entries.map((e) => e.id)).toEqual([
      zeroBody.entry.id,
    ]);

    const detailAfterDelete = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/entries/${paydayBody.entry.id}`,
        query: {},
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(detailAfterDelete.status).toBe(404);
  });

  it('preserves Brand margin & Category snapshots on existing entries, updates margin_snapshot only when Brand changes on edit, and enforces optimistic locking', async () => {
    const { client, repo, deps, advanceSeconds, loginAndCompleteFirstPasswordChange } =
      await setupHarness();

    const adminCookie = await loginAndCompleteFirstPasswordChange(
      'superadmin',
      'InitialAdminPass#2026',
      'AdminFinalPass#2026',
    );

    // Create entry under Brand Nusantara (margin 0.40) with Ads (cat-1, is_ads=TRUE) & Giveaway (cat-2)
    const createRes = await handleApiRequest(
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
          nama: 'Campaign Snapshot Test',
          tujuan: ['CLOSING'],
          catatan: 'Initial',
          tanggal_mulai: '2026-12-05',
          tanggal_selesai: '2026-12-07',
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
    expect(createRes.status).toBe(201);
    const created = (createRes.body as { entry: EntryWithMetrics }).entry;
    expect(created.margin_snapshot).toBe(0.4);
    expect(created.metrics.labaSetelahHpp).toBe(6_000_000);

    // Mutate Brand Nusantara master margin from 0.40 -> 0.60 via API
    advanceSeconds(10);
    const updateBrandRes = await handleApiRequest(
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
          margin: 0.6,
          expectedUpdatedAt: '2026-11-01T00:00:00.000Z',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(updateBrandRes.status).toBe(200);

    // Mutate Categories in Sheets: rename cat-1 and flip is_ads to FALSE, and deactivate cat-2
    client.setCell('Categories', 1, 1, 'Ads Renamed');
    client.setCell('Categories', 1, 2, 'FALSE');
    client.setCell('Categories', 2, 4, 'FALSE'); // deactivate Giveaway
    repo.invalidateReadCache();

    // Reading existing entry MUST still use original margin_snapshot=0.40 and EntryCosts snapshots (Ads, is_ads=TRUE)
    const detailAfterMasterChange = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/entries/${created.id}`,
        query: {},
        headers: { cookie: adminCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(detailAfterMasterChange.status).toBe(200);
    const preserved = (detailAfterMasterChange.body as { entry: EntryWithMetrics }).entry;
    expect(preserved.margin_snapshot).toBe(0.4);
    expect(preserved.metrics.biayaAds).toBe(8_000_000);
    expect(preserved.metrics.roas).toBe(5);
    expect(preserved.metrics.labaSetelahHpp).toBe(6_000_000);
    expect(preserved.costs[0].kategori_nama).toBe('Ads');
    expect(preserved.costs[0].is_ads).toBe(true);

    // Restore cat-1 is_ads to TRUE for next edit, keep cat-2 deactivated
    client.setCell('Categories', 1, 1, 'Ads');
    client.setCell('Categories', 1, 2, 'TRUE');

    // Edit entry keeping SAME brand_id -> margin_snapshot stays 0.40 (NOT 0.60!), and deactivated cat-2 snapshot preserved
    advanceSeconds(10);
    const editSameBrandRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/entries/${created.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          tipe: 'CAMPAIGN',
          nama: 'Campaign Snapshot Test Edited',
          tujuan: ['CLOSING'],
          catatan: 'Updated note',
          tanggal_mulai: '2026-12-05',
          tanggal_selesai: '2026-12-07',
          revenue: 40_000_000,
          jumlah_order: 200,
          costs: [
            { kategori_id: 'cat-1', nominal: 8_000_000 },
            { kategori_id: 'cat-2', nominal: 3_000_000 }, // preserved inactive category
          ],
          expectedUpdatedAt: created.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(editSameBrandRes.status).toBe(200);
    const editedSameBrand = (editSameBrandRes.body as { entry: EntryWithMetrics }).entry;
    expect(editedSameBrand.margin_snapshot).toBe(0.4);
    expect(editedSameBrand.metrics.totalBiaya).toBe(11_000_000);
    expect(editedSameBrand.costs).toHaveLength(2);
    expect(editedSameBrand.costs[1].kategori_nama).toBe('Giveaway');

    // Previous 2 EntryCosts rows soft-deleted, 2 new rows appended (4 total rows in EntryCosts)
    const allCostRows = client.getRows('EntryCosts').slice(1);
    expect(allCostRows).toHaveLength(4);
    expect(allCostRows.filter((r) => r[6] === 'TRUE')).toHaveLength(2);
    expect(allCostRows.filter((r) => r[6] === 'FALSE')).toHaveLength(2);

    // Stale expectedUpdatedAt -> 409 STALE_UPDATE_CONFLICT
    const staleEditRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/entries/${created.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          tipe: 'CAMPAIGN',
          nama: 'Stale Attempt',
          tujuan: ['CLOSING'],
          catatan: '',
          tanggal_mulai: '2026-12-05',
          tanggal_selesai: '2026-12-07',
          revenue: 40_000_000,
          jumlah_order: 200,
          costs: [],
          expectedUpdatedAt: created.diubah_pada, // old timestamp!
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(staleEditRes.status).toBe(409);
    expect((staleEditRes.body as { code: string }).code).toBe('STALE_UPDATE_CONFLICT');

    // Edit entry CHANGING brand_id to Brand Arunika (margin 0.35) -> updates margin_snapshot to 0.35!
    advanceSeconds(10);
    const editNewBrandRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/entries/${created.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminCookie,
        },
        body: {
          brand_id: 'brand-arunika',
          tipe: 'CAMPAIGN',
          nama: 'Moved to Arunika',
          tujuan: ['CLOSING'],
          catatan: '',
          tanggal_mulai: '2026-12-05',
          tanggal_selesai: '2026-12-07',
          revenue: 40_000_000,
          jumlah_order: 200,
          costs: [{ kategori_id: 'cat-1', nominal: 8_000_000 }],
          expectedUpdatedAt: editedSameBrand.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(editNewBrandRes.status).toBe(200);
    const moved = (editNewBrandRes.body as { entry: EntryWithMetrics }).entry;
    expect(moved.brand_id).toBe('brand-arunika');
    expect(moved.brand_nama).toBe('Brand Arunika');
    expect(moved.margin_snapshot).toBe(0.35);
    // LH = 40M * 0.35 - 8M = 14M - 8M = 6M
    expect(moved.metrics.labaSetelahHpp).toBe(6_000_000);
  });

  it('triggers non-blocking MON-04 warning when active entries revenue exceeds Monthly.total_revenue', async () => {
    const { deps, advanceSeconds, loginAndCompleteFirstPasswordChange } = await setupHarness();
    const userCookie = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // Monthly recap for brand-nusantara 2026-12 has total_revenue = 50_000_000.
    // First entry: 35_000_000 -> no warning
    const firstRes = await handleApiRequest(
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
          nama: 'Entry Pertama Des',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-02',
          tanggal_selesai: '2026-12-05',
          revenue: 35_000_000,
          jumlah_order: 150,
          costs: [],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(firstRes.status).toBe(201);
    expect((firstRes.body as { mon04Warning: Mon04Warning | null }).mon04Warning).toBeNull();

    // Second entry: 20_000_000 -> combined 55_000_000 > 50_000_000 -> STILL SAVES (201) + returns MON-04 warning!
    advanceSeconds(5);
    const secondRes = await handleApiRequest(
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
          nama: 'Entry Kedua Des',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-18',
          tanggal_selesai: '2026-12-20',
          revenue: 20_000_000,
          jumlah_order: 80,
          costs: [{ kategori_id: 'cat-5', nominal: 5_000_000 }],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(secondRes.status).toBe(201);
    const secondBody = secondRes.body as {
      entry: EntryWithMetrics;
      mon04Warning: Mon04Warning | null;
    };
    expect(secondBody.mon04Warning).toEqual({
      code: 'MON_04_ENTRY_REVENUE_EXCEEDS_MONTHLY',
      brand_id: 'brand-nusantara',
      brand_nama: 'Brand Nusantara',
      bulan: '2026-12',
      entries_total_revenue: 55_000_000,
      monthly_total_revenue: 50_000_000,
      difference: 5_000_000,
    });

    // GET /api/entries/:id also reflects MON-04 warning
    const detailRes = await handleApiRequest(
      {
        method: 'GET',
        path: `/api/entries/${secondBody.entry.id}`,
        query: {},
        headers: { cookie: userCookie },
        body: undefined,
      },
      LIVE_ENV,
      deps(),
    );
    expect(detailRes.status).toBe(200);
    expect((detailRes.body as { mon04Warning: Mon04Warning | null }).mon04Warning?.difference).toBe(
      5_000_000,
    );
  });

  it('enforces validation and security guardrails (401, 403 origin, forced password change, invalid payloads, 503 outage)', async () => {
    const { client, deps, loginRaw, loginAndCompleteFirstPasswordChange } = await setupHarness();

    // 1. Unauthenticated -> 401
    const unauth = await handleApiRequest(
      { method: 'GET', path: '/api/entries', query: {}, headers: {}, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(unauth.status).toBe(401);

    // 2. Forced-password-change user blocked -> 403 PASSWORD_CHANGE_REQUIRED
    const forcedCookie = await loginRaw('tim_dm_1', 'InitialMemberPass#2026');
    const blockedGet = await handleApiRequest(
      { method: 'GET', path: '/api/entries', query: {}, headers: { cookie: forcedCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(blockedGet.status).toBe(403);
    expect((blockedGet.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    const userCookie = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // 3. Missing / wrong Origin on POST -> 403 FORBIDDEN_ORIGIN
    const badOrigin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/entries',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example.com',
          cookie: userCookie,
        },
        body: {
          brand_id: 'brand-nusantara',
          tipe: 'CAMPAIGN',
          nama: 'Bad Origin Entry',
          tujuan: ['CLOSING'],
          tanggal_mulai: '2026-12-01',
          tanggal_selesai: '2026-12-02',
          revenue: 1_000_000,
          jumlah_order: 10,
          costs: [],
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(badOrigin.status).toBe(403);
    expect((badOrigin.body as { code: string }).code).toBe('FORBIDDEN_ORIGIN');

    // 4. Validation rejections: inactive brand, end < start, negative money, decimal money, empty tujuan
    const invalidPayloads = [
      // Inactive brand
      {
        brand_id: 'brand-inactive',
        tipe: 'CAMPAIGN',
        nama: 'Inactive Brand Entry',
        tujuan: ['CLOSING'],
        tanggal_mulai: '2026-12-01',
        tanggal_selesai: '2026-12-02',
        revenue: 1_000_000,
        jumlah_order: 10,
        costs: [],
      },
      // tanggal_selesai < tanggal_mulai
      {
        brand_id: 'brand-nusantara',
        tipe: 'CAMPAIGN',
        nama: 'Reversed Dates',
        tujuan: ['CLOSING'],
        tanggal_mulai: '2026-12-10',
        tanggal_selesai: '2026-12-05',
        revenue: 1_000_000,
        jumlah_order: 10,
        costs: [],
      },
      // Negative revenue
      {
        brand_id: 'brand-nusantara',
        tipe: 'CAMPAIGN',
        nama: 'Negative Revenue',
        tujuan: ['CLOSING'],
        tanggal_mulai: '2026-12-01',
        tanggal_selesai: '2026-12-02',
        revenue: -100,
        jumlah_order: 10,
        costs: [],
      },
      // Decimal money
      {
        brand_id: 'brand-nusantara',
        tipe: 'CAMPAIGN',
        nama: 'Decimal Revenue',
        tujuan: ['CLOSING'],
        tanggal_mulai: '2026-12-01',
        tanggal_selesai: '2026-12-02',
        revenue: 1000.5,
        jumlah_order: 10,
        costs: [],
      },
      // Empty tujuan
      {
        brand_id: 'brand-nusantara',
        tipe: 'CAMPAIGN',
        nama: 'Empty Goals',
        tujuan: [],
        tanggal_mulai: '2026-12-01',
        tanggal_selesai: '2026-12-02',
        revenue: 1_000_000,
        jumlah_order: 10,
        costs: [],
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await handleApiRequest(
        {
          method: 'POST',
          path: '/api/entries',
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: userCookie,
          },
          body: payload,
        },
        LIVE_ENV,
        deps(),
      );
      expect(res.status).toBe(400);
    }

    // 5. Outage returns 503 with zero fixture fallback
    client.failAllCalls = true;
    const outage = await handleApiRequest(
      { method: 'GET', path: '/api/entries', query: {}, headers: { cookie: userCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(outage.status).toBe(503);
    expect(JSON.stringify(outage.body)).not.toContain('development_fixtures');
  });
});
