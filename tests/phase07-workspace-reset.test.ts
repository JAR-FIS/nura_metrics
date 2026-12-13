import { describe, expect, it } from 'vitest';
import { CANONICAL_GLOSSARY_TERMS } from '../shared/glossary-seed';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import type {
  LiveDashboardResponse,
  WorkspaceResetPreview,
  WorkspaceResetResult,
} from '../shared/types';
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
import { seedInitialAccounts } from '../scripts/seed-superadmin';

class InMemorySheetsClient implements SheetsClientAdapter {
  private nextSheetId = 1;
  private readonly sheetIds = new Map<string, number>();
  private readonly tabs = new Map<string, string[][]>();
  clearedRangesLog: string[] = [];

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
    const sheets: SheetMetadataItem[] = [];
    for (const [title, sheetId] of this.sheetIds.entries()) {
      sheets.push({ sheetId, title });
    }
    return { spreadsheetId: 'in-memory-phase07-sheet', sheets };
  }

  async batchGetValues(ranges: string[]): Promise<BatchGetRangeResult[]> {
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

  async clearRanges(ranges: string[]): Promise<void> {
    for (const range of ranges) {
      this.clearedRangesLog.push(range);
      const { tab, startRow } = this.parseRange(range);
      const rows = this.tabs.get(tab);
      if (!rows) {
        throw new SheetsServiceError(`Tab ${tab} not found.`, 404, 'SHEETS_NOT_FOUND');
      }
      // Preserve rows prior to startRow (e.g. Row 1 header at index 0 when clearing A2:Z)
      if (startRow >= 1) {
        rows.splice(startRow);
      } else {
        rows.length = 0;
      }
    }
  }

  async addSheet(title: string): Promise<SheetMetadataItem> {
    const sheetId = this.nextSheetId++;
    this.sheetIds.set(title, sheetId);
    this.tabs.set(title, []);
    return { sheetId, title };
  }

  async deleteRows(sheetId: number, startIndex: number, endIndex: number): Promise<void> {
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
  JWT_SECRET: 'NuraMetrics_Phase07_Reset_Test_JWT_Secret_Entropy_9876543210!@#',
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
        '2026-10-01T00:00:00.000Z',
        '2026-10-01T00:00:00.000Z',
        'superadmin',
      ],
      [
        'brand-inactive',
        'Brand Lama',
        '0.35',
        'FALSE',
        '2026-09-01T00:00:00.000Z',
        '2026-09-10T00:00:00.000Z',
        'superadmin',
      ],
    ],
    Categories: [
      [...SHEET_SCHEMA.Categories.allColumns],
      ...DEFAULT_CATEGORIES.map((c, idx) => [
        `cat-${idx + 1}`,
        c.nama,
        c.is_ads ? 'TRUE' : 'FALSE',
        String(c.urutan),
        c.aktif ? 'TRUE' : 'FALSE',
        c.nama_en,
      ]),
    ],
    Options: [
      [...SHEET_SCHEMA.Options.allColumns],
      ...DEFAULT_OPTIONS.map((o, idx) => [
        `opt-${idx + 1}`,
        o.jenis,
        o.kode,
        o.label,
        String(o.urutan),
        o.aktif ? 'TRUE' : 'FALSE',
        o.label_en,
      ]),
    ],
    Entries: [
      [...SHEET_SCHEMA.Entries.allColumns],
      [
        'entry-1',
        'brand-nusantara',
        'CAMPAIGN',
        'Campaign Payday Desember',
        'CLOSING',
        'Catatan aktif',
        '2026-12-10',
        '2026-12-15',
        '40000000',
        '160',
        '0.4',
        'superadmin',
        '2026-12-10T02:00:00.000Z',
        'superadmin',
        '2026-12-10T02:00:00.000Z',
        'FALSE',
      ],
      [
        'entry-soft-deleted',
        'brand-nusantara',
        'CAMPAIGN',
        'Campaign Soft Deleted',
        'AWARENESS',
        '',
        '2026-12-01',
        '2026-12-02',
        '5000000',
        '20',
        '0.4',
        'superadmin',
        '2026-12-01T02:00:00.000Z',
        'superadmin',
        '2026-12-03T02:00:00.000Z',
        'TRUE',
      ],
    ],
    EntryCosts: [
      [...SHEET_SCHEMA.EntryCosts.allColumns],
      ['cost-1', 'entry-1', 'cat-ads', 'Biaya Ads', 'TRUE', '8000000', 'FALSE', 'Ads Spend'],
      ['cost-2', 'entry-1', 'cat-kol', 'KOL / Influencer', 'FALSE', '2000000', 'FALSE', 'KOL / Influencer'],
      ['cost-deleted', 'entry-soft-deleted', 'cat-ads', 'Biaya Ads', 'TRUE', '1000000', 'TRUE', 'Ads Spend'],
    ],
    Monthly: [
      [...SHEET_SCHEMA.Monthly.allColumns],
      [
        'monthly-dec',
        'brand-nusantara',
        '2026-12',
        '150000000',
        '600',
        '5000000',
        '0.4',
        'Rekap Desember',
        'superadmin',
        '2026-12-20T05:00:00.000Z',
        'superadmin',
        '2026-12-20T05:00:00.000Z',
        'FALSE',
      ],
    ],
    Glossary: [[...SHEET_SCHEMA.Glossary.allColumns]],
    Sessions: [[...SHEET_SCHEMA.Sessions.allColumns]],
  });

  const adminPassword = 'AdminInitialPassword!2026';
  const adminNewPassword = 'AdminRotatedPassword!2026';
  const userPassword = 'UserInitialPassword!2026';
  const userNewPassword = 'UserRotatedPassword!2026';

  await seedInitialAccounts(
    client,
    {
      superadmin: adminPassword,
      tim_dm_1: userPassword,
    },
    { bcryptCost: 4 },
  );

  await seedGlossaryTerms(client);

  const repository = new GoogleSheetsRepository(client, { readCacheTtlMs: 60_000 });
  const rateLimiter = new BoundedLoginRateLimiter({ maxAttemptsPerWindow: 200 });

  const call = (req: {
    method: string;
    path: string;
    headers?: Record<string, string | undefined>;
    query?: Record<string, string | undefined>;
    body?: unknown;
  }) =>
    handleApiRequest(
      {
        method: req.method,
        path: req.path,
        headers: req.headers ?? {},
        query: req.query ?? {},
        body: req.body,
      },
      LIVE_ENV,
      {
        repository,
        rateLimiter,
        bcryptCost: 4,
      },
    );

  const loginAs = async (username: string, password: string, rotatePasswordTo?: string) => {
    const loginRes = await call({
      method: 'POST',
      path: '/api/auth/login',
      headers: { origin: LIVE_ENV.APP_ORIGIN, 'content-type': 'application/json' },
      body: { username, password },
    });
    expect(loginRes.status).toBe(200);
    let cookie = extractCookiePair(loginRes.setCookies);

    if (rotatePasswordTo) {
      const changeRes = await call({
        method: 'POST',
        path: '/api/auth/password',
        headers: {
          origin: LIVE_ENV.APP_ORIGIN,
          'content-type': 'application/json',
          cookie,
        },
        body: {
          currentPassword: password,
          newPassword: rotatePasswordTo,
          confirmPassword: rotatePasswordTo,
        },
      });
      expect(changeRes.status).toBe(200);
      cookie = extractCookiePair(changeRes.setCookies);
    }

    return cookie;
  };

  return {
    client,
    repository,
    call,
    loginAs,
    adminPassword,
    adminNewPassword,
    userPassword,
    userNewPassword,
  };
}

describe('Phase 07 — Superadmin Workspace Data Reset (BR-16a)', () => {
  it('enforces authentication, forced password change, Superadmin RBAC, and Origin CSRF', async () => {
    const { client, call, loginAs, adminPassword, userPassword, userNewPassword } =
      await setupHarness();

    // 1. Unauthenticated requests -> 401
    const unauthPreview = await call({
      method: 'GET',
      path: '/api/admin/workspace-reset/preview',
    });
    expect(unauthPreview.status).toBe(401);

    const unauthReset = await call({
      method: 'POST',
      path: '/api/admin/workspace-reset',
      headers: { origin: LIVE_ENV.APP_ORIGIN, 'content-type': 'application/json' },
      body: { password: adminPassword, confirmationPhrase: 'RESET DATA' },
    });
    expect(unauthReset.status).toBe(401);

    // 2. Superadmin with wajib_ganti_password = true -> 403 PASSWORD_CHANGE_REQUIRED
    const forcedAdminCookie = await loginAs('superadmin', adminPassword);
    const forcedPreview = await call({
      method: 'GET',
      path: '/api/admin/workspace-reset/preview',
      headers: { cookie: forcedAdminCookie },
    });
    expect(forcedPreview.status).toBe(403);
    expect((forcedPreview.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    // 3. Regular user role -> 403 FORBIDDEN on both preview and execute
    const userCookie = await loginAs('tim_dm_1', userPassword, userNewPassword);
    const userPreview = await call({
      method: 'GET',
      path: '/api/admin/workspace-reset/preview',
      headers: { cookie: userCookie },
    });
    expect(userPreview.status).toBe(403);
    expect((userPreview.body as { code: string }).code).toBe('FORBIDDEN');

    const userReset = await call({
      method: 'POST',
      path: '/api/admin/workspace-reset',
      headers: {
        origin: LIVE_ENV.APP_ORIGIN,
        'content-type': 'application/json',
        cookie: userCookie,
      },
      body: { password: userNewPassword, confirmationPhrase: 'RESET DATA' },
    });
    expect(userReset.status).toBe(403);
    expect((userReset.body as { code: string }).code).toBe('FORBIDDEN');

    // 4. Missing or wrong Origin header -> 403 FORBIDDEN_ORIGIN
    const badOriginReset = await call({
      method: 'POST',
      path: '/api/admin/workspace-reset',
      headers: {
        origin: 'https://evil.example.com',
        'content-type': 'application/json',
        cookie: userCookie,
      },
      body: { password: userNewPassword, confirmationPhrase: 'RESET DATA' },
    });
    expect(badOriginReset.status).toBe(403);
    expect((badOriginReset.body as { code: string }).code).toBe('FORBIDDEN_ORIGIN');

    // Zero clear calls happened
    expect(client.clearedRangesLog).toHaveLength(0);
    expect(client.getRows('Brands').length).toBe(3);
  });

  it('rejects wrong confirmationPhrase (400) and wrong Superadmin password (401 INVALID_PASSWORD) without clearing data', async () => {
    const { client, call, loginAs, adminPassword, adminNewPassword } = await setupHarness();
    const adminCookie = await loginAs('superadmin', adminPassword, adminNewPassword);

    // Wrong phrase variants -> 400
    for (const badPhrase of ['reset data', 'RESET', '', 'DELETE ALL']) {
      const res = await call({
        method: 'POST',
        path: '/api/admin/workspace-reset',
        headers: {
          origin: LIVE_ENV.APP_ORIGIN,
          'content-type': 'application/json',
          cookie: adminCookie,
        },
        body: { password: adminNewPassword, confirmationPhrase: badPhrase },
      });
      expect(res.status).toBe(400);
      expect((res.body as { code: string }).code).toBe('INVALID_PAYLOAD');
    }

    // Wrong password -> 401 INVALID_PASSWORD
    const wrongPassRes = await call({
      method: 'POST',
      path: '/api/admin/workspace-reset',
      headers: {
        origin: LIVE_ENV.APP_ORIGIN,
        'content-type': 'application/json',
        cookie: adminCookie,
      },
      body: { password: 'WrongPassword!999', confirmationPhrase: 'RESET DATA' },
    });
    expect(wrongPassRes.status).toBe(401);
    expect((wrongPassRes.body as { code: string }).code).toBe('INVALID_PASSWORD');

    // Confirm zero rows were modified
    expect(client.clearedRangesLog).toHaveLength(0);
    expect(client.getRows('Brands').length).toBe(3);
    expect(client.getRows('Entries').length).toBe(3);
    expect(client.getRows('EntryCosts').length).toBe(4);
    expect(client.getRows('Monthly').length).toBe(2);
  });

  it('hard-clears row 2+ on Brands, Entries, EntryCosts, Monthly while preserving Row 1 headers, 5 system tabs, and invalidating read caches', async () => {
    const { client, call, loginAs, adminPassword, adminNewPassword } = await setupHarness();
    const adminCookie = await loginAs('superadmin', adminPassword, adminNewPassword);

    // Snapshot protected tabs before reset
    const usersBefore = client.getRows('Users');
    const sessionsBefore = client.getRows('Sessions');
    const categoriesBefore = client.getRows('Categories');
    const optionsBefore = client.getRows('Options');
    const glossaryBefore = client.getRows('Glossary');

    // Warm up the read cache across dashboard, entries, monthly, brands, meta, and glossary
    const dashBefore = await call({
      method: 'GET',
      path: '/api/dashboard',
      query: { brand: 'all', from: '2026-12', to: '2026-12', compare: 'false' },
      headers: { cookie: adminCookie },
    });
    expect(dashBefore.status).toBe(200);
    expect((dashBefore.body as LiveDashboardResponse).current.hasData).toBe(true);

    const brandsBefore = await call({
      method: 'GET',
      path: '/api/brands',
      headers: { cookie: adminCookie },
    });
    expect(brandsBefore.status).toBe(200);
    expect((brandsBefore.body as { brands: unknown[] }).brands).toHaveLength(2);

    // Preview returns exact row counts (including inactive & soft-deleted rows)
    const previewRes = await call({
      method: 'GET',
      path: '/api/admin/workspace-reset/preview',
      headers: { cookie: adminCookie },
    });
    expect(previewRes.status).toBe(200);
    const preview = (previewRes.body as { preview: WorkspaceResetPreview }).preview;
    expect(preview).toEqual({
      brandsCount: 2,
      entriesCount: 2,
      entryCostsCount: 3,
      monthlyCount: 1,
      totalRowsToClear: 8,
      preservedTabs: ['Users', 'Sessions', 'Categories', 'Options', 'Glossary'],
    });

    // Execute valid workspace reset (with surrounding spaces trimmed cleanly)
    const resetRes = await call({
      method: 'POST',
      path: '/api/admin/workspace-reset',
      headers: {
        origin: LIVE_ENV.APP_ORIGIN,
        'content-type': 'application/json',
        cookie: adminCookie,
      },
      body: {
        password: adminNewPassword,
        confirmationPhrase: '  RESET DATA  ',
      },
    });
    expect(resetRes.status).toBe(200);
    const result = (resetRes.body as { result: WorkspaceResetResult }).result;
    expect(result.cleared).toEqual({
      brands: 2,
      entries: 2,
      entryCosts: 3,
      monthly: 1,
      totalRowsCleared: 8,
    });
    expect(result.preservedTabs).toEqual(['Users', 'Sessions', 'Categories', 'Options', 'Glossary']);
    expect(result.executedBy).toBe('superadmin');
    expect(result.executedAt.endsWith('Z')).toBe(true);

    // Verify exact A2:Z ranges were sent to batchClear
    expect(client.clearedRangesLog).toEqual([
      "'Brands'!A2:Z",
      "'Entries'!A2:Z",
      "'EntryCosts'!A2:Z",
      "'Monthly'!A2:Z",
    ]);

    // Verify Row 1 headers of the 4 cleared tabs remain 100% intact and row 2+ are empty
    expect(client.getRows('Brands')).toEqual([[...SHEET_SCHEMA.Brands.allColumns]]);
    expect(client.getRows('Entries')).toEqual([[...SHEET_SCHEMA.Entries.allColumns]]);
    expect(client.getRows('EntryCosts')).toEqual([[...SHEET_SCHEMA.EntryCosts.allColumns]]);
    expect(client.getRows('Monthly')).toEqual([[...SHEET_SCHEMA.Monthly.allColumns]]);

    // Verify all 5 protected tabs are 100% untouched
    expect(client.getRows('Users')).toEqual(usersBefore);
    expect(client.getRows('Sessions')).toEqual(sessionsBefore);
    expect(client.getRows('Categories')).toEqual(categoriesBefore);
    expect(client.getRows('Options')).toEqual(optionsBefore);
    expect(client.getRows('Glossary')).toEqual(glossaryBefore);

    // Verify immediate empty live state (cache invalidated, zero fixture fallback)
    const [dashAfter, entriesAfter, monthlyAfter, brandsAfter, metaAfter, glossaryAfter] =
      await Promise.all([
        call({
          method: 'GET',
          path: '/api/dashboard',
          query: { brand: 'all', from: '2026-12', to: '2026-12', compare: 'false' },
          headers: { cookie: adminCookie },
        }),
        call({
          method: 'GET',
          path: '/api/entries',
          headers: { cookie: adminCookie },
        }),
        call({
          method: 'GET',
          path: '/api/monthly',
          headers: { cookie: adminCookie },
        }),
        call({
          method: 'GET',
          path: '/api/brands',
          headers: { cookie: adminCookie },
        }),
        call({
          method: 'GET',
          path: '/api/meta',
          headers: { cookie: adminCookie },
        }),
        call({
          method: 'GET',
          path: '/api/glossary',
          headers: { cookie: adminCookie },
        }),
      ]);

    expect(dashAfter.status).toBe(200);
    const dashBody = dashAfter.body as LiveDashboardResponse;
    expect(dashBody.isDevelopmentPreview).toBe(false);
    expect(dashBody.current.hasData).toBe(false);
    expect(dashBody.entries).toHaveLength(0);
    expect(dashBody.availableBrands).toHaveLength(0);

    expect(entriesAfter.status).toBe(200);
    expect((entriesAfter.body as { entries: unknown[] }).entries).toHaveLength(0);

    expect(monthlyAfter.status).toBe(200);
    expect((monthlyAfter.body as { recaps: unknown[] }).recaps).toHaveLength(0);

    expect(brandsAfter.status).toBe(200);
    expect((brandsAfter.body as { brands: unknown[] }).brands).toHaveLength(0);

    expect(metaAfter.status).toBe(200);
    const metaBody = metaAfter.body as {
      brands: unknown[];
      categories: unknown[];
      options: unknown[];
    };
    expect(metaBody.brands).toHaveLength(0);
    expect(metaBody.categories.length).toBe(DEFAULT_CATEGORIES.length);
    expect(metaBody.options.length).toBe(DEFAULT_OPTIONS.length);

    expect(glossaryAfter.status).toBe(200);
    const glossaryBody = glossaryAfter.body as {
      items: unknown[];
      liveExamples: unknown;
    };
    expect(glossaryBody.items.length).toBe(CANONICAL_GLOSSARY_TERMS.length);
    expect(glossaryBody.liveExamples).toBeNull();
  });
});
