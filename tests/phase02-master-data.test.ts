import { describe, expect, it } from 'vitest';
import {
  calculateMarginPreview,
  normalizeBrandName,
  parseMarginPercentInput,
  percentInputToMarginDecimal,
} from '../shared/schemas';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import {
  BoundedLoginRateLimiter,
  verifyPassword,
} from '../netlify/functions/_lib/auth';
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
 * Isolated in-memory Google Sheets adapter for Phase 02 automated testing.
 * Never touches the Owner's live DEV spreadsheet or operational accounts.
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
    return { spreadsheetId: 'in-memory-phase02-sheet', sheets };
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
    this.assertOnline();
    const rows = this.tabs.get(tabName);
    if (!rows) {
      throw new SheetsServiceError(`Tab ${tabName} not found.`, 404, 'SHEETS_NOT_FOUND');
    }
    rows.push(values.map((v) => String(v)));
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
  JWT_SECRET: 'NuraMetrics_Phase02_Test_JWT_Secret_Entropy_9876543210!@#',
  APP_ORIGIN: 'https://nurametrics.netlify.app',
};

function extractCookiePair(setCookies?: string[]): string {
  if (!setCookies || setCookies.length === 0) return '';
  return setCookies[0].split(';')[0];
}

async function setupHarness() {
  const client = new InMemorySheetsClient({
    Users: [[...SHEET_SCHEMA.Users.allColumns]],
    Brands: [[...SHEET_SCHEMA.Brands.allColumns]],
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
    Entries: [
      [...SHEET_SCHEMA.Entries.allColumns],
      // Historical entry referencing brand-hist with frozen 0.40 margin_snapshot
      [
        'entry-hist-1',
        'brand-hist-1',
        'CAMPAIGN',
        'Campaign Historis',
        'CLOSING',
        '',
        '2026-11-01',
        '2026-11-05',
        '40000000',
        '200',
        '0.4',
        'superadmin',
        '2026-11-01T00:00:00.000Z',
        'superadmin',
        '2026-11-01T00:00:00.000Z',
        'FALSE',
      ],
    ],
    EntryCosts: [[...SHEET_SCHEMA.EntryCosts.allColumns]],
    Monthly: [
      [...SHEET_SCHEMA.Monthly.allColumns],
      // Historical monthly recap referencing brand-hist with frozen 0.40 margin_snapshot
      [
        'monthly-hist-1',
        'brand-hist-1',
        '2026-11',
        '120000000',
        '500',
        '5000000',
        '0.4',
        '',
        'superadmin',
        '2026-11-30T00:00:00.000Z',
        'superadmin',
        '2026-11-30T00:00:00.000Z',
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

  // Add a seeded historical brand row for snapshot preservation checks
  await client.appendRow('Brands', [
    'brand-hist-1',
    'Brand Historis',
    '0.4',
    'TRUE',
    '2026-11-01T00:00:00.000Z',
    '2026-11-01T00:00:00.000Z',
    'superadmin',
  ]);

  const repo = new GoogleSheetsRepository(client);
  let currentTime = new Date('2026-12-10T01:00:00.000Z');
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

  const loginAndCompleteFirstPasswordChange = async (
    username: string,
    initialPass: string,
    finalPass: string,
  ): Promise<{ cookie: string; userId: string }> => {
    const loginRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_ENV.APP_ORIGIN },
        body: { username, password: initialPass },
      },
      LIVE_ENV,
      deps(),
    );
    expect(loginRes.status).toBe(200);
    const tempCookie = extractCookiePair(loginRes.setCookies);
    const userId = (loginRes.body as { user: { id: string } }).user.id;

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
    return { cookie: extractCookiePair(pwRes.setCookies), userId };
  };

  return { client, repo, deps, advanceSeconds, loginAndCompleteFirstPasswordChange };
}

describe('Phase 02 pure helpers', () => {
  it('normalizes brand names and calculates Margin/HPP explanatory preview accurately', () => {
    expect(normalizeBrandName('   Brand   Nusantara  ')).toBe('Brand Nusantara');
    expect(parseMarginPercentInput('42,5')).toBe(42.5);
    expect(parseMarginPercentInput('40%')).toBe(40);
    expect(percentInputToMarginDecimal(42.5)).toBe(0.425);

    const preview = calculateMarginPreview(40, 1_000_000);
    expect(preview).toEqual({
      marginPercent: 40,
      estimatedHppPercent: 60,
      sampleRevenue: 1_000_000,
      grossMarginBeforeMarketing: 400_000,
      estimatedHpp: 600_000,
    });

    expect(calculateMarginPreview(0)).toBeNull();
    expect(calculateMarginPreview(101)).toBeNull();
  });
});

describe('Phase 02 Brand Management API & Google Sheets persistence', () => {
  it('covers create, validation, duplicate check, edit, optimistic conflict, deactivate/reactivate, selector filtering, and historical margin snapshot preservation', async () => {
    const { client, deps, advanceSeconds, loginAndCompleteFirstPasswordChange } =
      await setupHarness();

    // Verify forced-password-change user is blocked from master data endpoints
    const tempLogin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_ENV.APP_ORIGIN },
        body: { username: 'tim_dm_1', password: 'InitialMemberPass#2026' },
      },
      LIVE_ENV,
      deps(),
    );
    const forcedCookie = extractCookiePair(tempLogin.setCookies);
    const blockedBrands = await handleApiRequest(
      { method: 'GET', path: '/api/brands', query: {}, headers: { cookie: forcedCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(blockedBrands.status).toBe(403);
    expect((blockedBrands.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    // Complete first-login password change for both User and Superadmin
    const userAuth = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );
    const adminAuth = await loginAndCompleteFirstPasswordChange(
      'superadmin',
      'InitialAdminPass#2026',
      'AdminFinalPass#2026',
    );

    // Reject missing Origin on live brand creation
    const noOrigin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/brands',
        query: {},
        headers: { 'content-type': 'application/json', cookie: userAuth.cookie },
        body: { nama: 'Brand Origin Check', margin: 0.35 },
      },
      LIVE_ENV,
      deps(),
    );
    expect(noOrigin.status).toBe(403);
    expect((noOrigin.body as { code: string }).code).toBe('FORBIDDEN_ORIGIN');

    // Standard User creates a valid brand with extra whitespace & decimal margin
    const createdRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/brands',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userAuth.cookie,
        },
        body: { nama: '  Brand   Arunika  ', margin: 0.425 },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createdRes.status).toBe(201);
    expect(createdRes.headers['Cache-Control']).toBe('no-store');
    const createdBrand = (createdRes.body as { brand: { id: string; nama: string; margin: number; aktif: boolean; diubah_pada: string; diubah_oleh: string } }).brand;
    expect(createdBrand.nama).toBe('Brand Arunika');
    expect(createdBrand.margin).toBe(0.425);
    expect(createdBrand.aktif).toBe(true);
    expect(createdBrand.diubah_oleh).toBe('tim_dm_1');
    expect(createdBrand.id).toMatch(/^[0-9a-f-]{36}$/i);

    // Reject invalid margin (<= 0 and > 1) and unexpected fields
    for (const badPayload of [
      { nama: 'Brand Zero', margin: 0 },
      { nama: 'Brand Over', margin: 1.01 },
      { nama: 'Brand Extra', margin: 0.4, aktif: false },
    ]) {
      const badRes = await handleApiRequest(
        {
          method: 'POST',
          path: '/api/brands',
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: userAuth.cookie,
          },
          body: badPayload,
        },
        LIVE_ENV,
        deps(),
      );
      expect(badRes.status).toBe(400);
    }

    // Reject duplicate active brand name (case-insensitive & whitespace normalized)
    const dupRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/brands',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { nama: 'brand   ARUNIKA', margin: 0.35 },
      },
      LIVE_ENV,
      deps(),
    );
    expect(dupRes.status).toBe(409);
    expect((dupRes.body as { code: string }).code).toBe('DUPLICATE_ACTIVE_BRAND');

    // Update Brand Historis margin from 0.40 to 0.55 and verify Entries & Monthly snapshots are untouched
    advanceSeconds(10);
    const updateHistRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: '/api/brands/brand-hist-1',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          nama: 'Brand Historis Updated',
          margin: 0.55,
          expectedUpdatedAt: '2026-11-01T00:00:00.000Z',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(updateHistRes.status).toBe(200);
    const updatedHist = (updateHistRes.body as { brand: { margin: number; diubah_pada: string } }).brand;
    expect(updatedHist.margin).toBe(0.55);

    // Historical margin snapshots in Entries & Monthly MUST remain 0.4
    expect(client.getRows('Entries')[1][10]).toBe('0.4');
    expect(client.getRows('Monthly')[1][6]).toBe('0.4');

    // Stale optimistic concurrency update using old timestamp -> 409 STALE_UPDATE_CONFLICT
    const staleRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: '/api/brands/brand-hist-1',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userAuth.cookie,
        },
        body: {
          margin: 0.3,
          expectedUpdatedAt: '2026-11-01T00:00:00.000Z',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(staleRes.status).toBe(409);
    expect((staleRes.body as { code: string }).code).toBe('STALE_UPDATE_CONFLICT');

    // Deactivate Brand Arunika (soft deactivate only — row count stays intact)
    const rowCountBeforeDeactivate = client.getRows('Brands').length;
    advanceSeconds(10);
    const deactivateRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/brands/${createdBrand.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: userAuth.cookie,
        },
        body: {
          aktif: false,
          expectedUpdatedAt: createdBrand.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(deactivateRes.status).toBe(200);
    const deactivatedBrand = (deactivateRes.body as { brand: { aktif: boolean; diubah_pada: string } }).brand;
    expect(deactivatedBrand.aktif).toBe(false);
    expect(client.getRows('Brands').length).toBe(rowCountBeforeDeactivate);

    // Inactive brand excluded from /api/meta (new-entry selectors), still present in /api/brands
    const metaRes = await handleApiRequest(
      { method: 'GET', path: '/api/meta', query: {}, headers: { cookie: userAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(metaRes.status).toBe(200);
    const metaBrands = (metaRes.body as { brands: Array<{ id: string }> }).brands;
    expect(metaBrands.map((b) => b.id)).toEqual(['brand-hist-1']);

    const allBrandsRes = await handleApiRequest(
      { method: 'GET', path: '/api/brands', query: {}, headers: { cookie: userAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(allBrandsRes.status).toBe(200);
    expect((allBrandsRes.body as { brands: unknown[] }).brands).toHaveLength(2);

    // Create another active brand with the same name "Brand Arunika" (allowed while first is inactive)
    advanceSeconds(10);
    const replacementRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/brands',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { nama: 'Brand Arunika', margin: 0.45 },
      },
      LIVE_ENV,
      deps(),
    );
    expect(replacementRes.status).toBe(201);
    const replacementBrand = (replacementRes.body as { brand: { id: string; diubah_pada: string } }).brand;

    // Attempt to reactivate original Brand Arunika -> 409 DUPLICATE_ACTIVE_BRAND
    const reactivateConflict = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/brands/${createdBrand.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          aktif: true,
          expectedUpdatedAt: deactivatedBrand.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(reactivateConflict.status).toBe(409);
    expect((reactivateConflict.body as { code: string }).code).toBe('DUPLICATE_ACTIVE_BRAND');

    // Deactivate replacement brand, then reactivate original Brand Arunika cleanly
    advanceSeconds(10);
    await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/brands/${replacementBrand.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          aktif: false,
          expectedUpdatedAt: replacementBrand.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );

    advanceSeconds(10);
    const reactivateOk = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/brands/${createdBrand.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          aktif: true,
          expectedUpdatedAt: deactivatedBrand.diubah_pada,
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(reactivateOk.status).toBe(200);
    expect((reactivateOk.body as { brand: { aktif: boolean } }).brand.aktif).toBe(true);

    // Outage never falls back to fixtures
    client.failAllCalls = true;
    const outageBrands = await handleApiRequest(
      { method: 'GET', path: '/api/brands', query: {}, headers: { cookie: adminAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(outageBrands.status).toBe(503);
    expect(JSON.stringify(outageBrands.body)).not.toContain('development_fixtures');
  });
});

describe('Phase 02 Account Management API, RBAC & Session Revocation', () => {
  it('covers create user/superadmin, validation, bcrypt hash storage, RBAC, deactivate/reactivate, session revocation, password reset, self/last-superadmin protection, and integrity conflict', async () => {
    const { client, deps, advanceSeconds, loginAndCompleteFirstPasswordChange } =
      await setupHarness();

    const adminAuth = await loginAndCompleteFirstPasswordChange(
      'superadmin',
      'InitialAdminPass#2026',
      'AdminFinalPass#2026',
    );
    const memberAuth = await loginAndCompleteFirstPasswordChange(
      'tim_dm_1',
      'InitialMemberPass#2026',
      'MemberFinalPass#2026',
    );

    // 1. Standard User rejected from ALL /api/users endpoints with 403
    for (const req of [
      { method: 'GET', path: '/api/users', body: undefined },
      {
        method: 'POST',
        path: '/api/users',
        body: {
          nama: 'Unauthorized',
          username: 'unauth_user',
          role: 'user',
          temporaryPassword: 'TempPassword#2026',
        },
      },
      { method: 'PATCH', path: `/api/users/${adminAuth.userId}`, body: { aktif: false } },
      {
        method: 'POST',
        path: `/api/users/${adminAuth.userId}/reset`,
        body: { temporaryPassword: 'TempPassword#2026' },
      },
    ]) {
      const denied = await handleApiRequest(
        {
          method: req.method,
          path: req.path,
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: memberAuth.cookie,
          },
          body: req.body,
        },
        LIVE_ENV,
        deps(),
      );
      expect(denied.status).toBe(403);
      expect((denied.body as { code: string }).code).toBe('FORBIDDEN_ROLE');
    }

    // 2. Superadmin creates a new User (default role) and a second Superadmin
    const createUserRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/users',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          nama: '  Rina   Putri  ',
          username: '  Tim_DM_2 ',
          temporaryPassword: 'TempUserPass#2026',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createUserRes.status).toBe(201);
    expect(createUserRes.headers['Cache-Control']).toBe('no-store');
    expect(JSON.stringify(createUserRes.body)).not.toContain('password_hash');
    expect(JSON.stringify(createUserRes.body)).not.toContain('TempUserPass#2026');
    const createdMember = (createUserRes.body as {
      user: { id: string; username: string; nama: string; role: string; aktif: boolean; wajib_ganti_password: boolean };
    }).user;
    expect(createdMember.username).toBe('tim_dm_2');
    expect(createdMember.nama).toBe('Rina Putri');
    expect(createdMember.role).toBe('user');
    expect(createdMember.aktif).toBe(true);
    expect(createdMember.wajib_ganti_password).toBe(true);

    // Verify password is stored hashed with bcrypt, never plaintext
    const storedUserRow = client.getRows('Users').find((r) => r[0] === createdMember.id);
    expect(storedUserRow).toBeDefined();
    expect(storedUserRow![3]).not.toBe('TempUserPass#2026');
    expect(storedUserRow![3].startsWith('$2')).toBe(true);
    expect(await verifyPassword('TempUserPass#2026', storedUserRow![3])).toBe(true);

    // 3. Reject duplicate username (case-insensitive) & invalid passwords
    const dupUserRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/users',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          nama: 'Duplikat',
          username: 'TIM_DM_2',
          role: 'user',
          temporaryPassword: 'AnotherTempPass#2026',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(dupUserRes.status).toBe(409);
    expect((dupUserRes.body as { code: string }).code).toBe('DUPLICATE_USERNAME');

    for (const badPass of ['short123', 'a'.repeat(73)]) {
      const badPassRes = await handleApiRequest(
        {
          method: 'POST',
          path: '/api/users',
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: adminAuth.cookie,
          },
          body: {
            nama: 'Valid Name',
            username: 'valid_user_x',
            role: 'user',
            temporaryPassword: badPass,
          },
        },
        LIVE_ENV,
        deps(),
      );
      expect(badPassRes.status).toBe(400);
    }

    // 4. Reject arbitrary role escalation / username mutation on PATCH /api/users/:id
    for (const badPatch of [
      { aktif: true, role: 'superadmin' },
      { aktif: true, username: 'hacked_name' },
      { aktif: true, password_hash: 'fake' },
    ]) {
      const escalationRes = await handleApiRequest(
        {
          method: 'PATCH',
          path: `/api/users/${createdMember.id}`,
          query: {},
          headers: {
            'content-type': 'application/json',
            origin: LIVE_ENV.APP_ORIGIN,
            cookie: adminAuth.cookie,
          },
          body: badPatch,
        },
        LIVE_ENV,
        deps(),
      );
      expect(escalationRes.status).toBe(400);
    }

    // 5. Prevent self-deactivation & protect the last active Superadmin
    const selfDeactivate = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/users/${adminAuth.userId}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { aktif: false, expectedAktif: true },
      },
      LIVE_ENV,
      deps(),
    );
    expect(selfDeactivate.status).toBe(400);
    expect((selfDeactivate.body as { code: string }).code).toBe('CANNOT_DEACTIVATE_SELF');

    // Prevent administrative self-reset (must use Profile flow)
    const selfReset = await handleApiRequest(
      {
        method: 'POST',
        path: `/api/users/${adminAuth.userId}/reset`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { temporaryPassword: 'NewTempAdminPass#2026' },
      },
      LIVE_ENV,
      deps(),
    );
    expect(selfReset.status).toBe(400);
    expect((selfReset.body as { code: string }).code).toBe('SELF_RESET_USE_PROFILE');

    // Create second Superadmin, then verify last active superadmin protection by testing via another actor
    const createSecondAdminRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/users',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          nama: 'Superadmin Dua',
          username: 'superadmin_2',
          role: 'superadmin',
          temporaryPassword: 'TempSecondAdmin#2026',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(createSecondAdminRes.status).toBe(201);
    const secondAdminId = (createSecondAdminRes.body as { user: { id: string } }).user.id;

    // Deactivate second superadmin -> succeeds because primary superadmin is still active
    const deactivateSecondAdmin = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/users/${secondAdminId}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { aktif: false, expectedAktif: true },
      },
      LIVE_ENV,
      deps(),
    );
    expect(deactivateSecondAdmin.status).toBe(200);

    // Direct repository check: attempting to deactivate the sole remaining active superadmin from another actor ID -> 409 LAST_ACTIVE_SUPERADMIN
    const repo = deps().repository;
    await expect(
      repo.updateUserStatus!({
        userId: adminAuth.userId,
        aktif: false,
        actorUserId: 'another-actor-id',
        revokedAt: '2026-12-10T02:00:00.000Z',
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'LAST_ACTIVE_SUPERADMIN' });

    // 6. Deactivate tim_dm_1 -> immediately revokes active session; reactivating does NOT restore old session
    const memberMeBefore = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: memberAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(memberMeBefore.status).toBe(200);

    advanceSeconds(10);
    const deactivateMember = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/users/${memberAuth.userId}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { aktif: false, expectedAktif: true },
      },
      LIVE_ENV,
      deps(),
    );
    expect(deactivateMember.status).toBe(200);
    expect((deactivateMember.body as { revokedSessions: number }).revokedSessions).toBeGreaterThanOrEqual(1);

    // Existing session cookie immediately rejected (401)
    const memberMeAfterDeactivate = await handleApiRequest(
      { method: 'GET', path: '/api/brands', query: {}, headers: { cookie: memberAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(memberMeAfterDeactivate.status).toBe(401);

    // Duplicate username check ALSO blocks reusing an inactive user's username
    const dupInactiveUsername = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/users',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: {
          nama: 'Reused Username',
          username: 'tim_dm_1',
          role: 'user',
          temporaryPassword: 'TempPassword#2026',
        },
      },
      LIVE_ENV,
      deps(),
    );
    expect(dupInactiveUsername.status).toBe(409);
    expect((dupInactiveUsername.body as { code: string }).code).toBe('DUPLICATE_USERNAME');

    // Reactivate tim_dm_1 -> old cookie MUST STILL BE REJECTED (401); fresh login succeeds
    advanceSeconds(10);
    const reactivateMember = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/users/${memberAuth.userId}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { aktif: true, expectedAktif: false },
      },
      LIVE_ENV,
      deps(),
    );
    expect(reactivateMember.status).toBe(200);

    const oldCookieAfterReactivate = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: memberAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(oldCookieAfterReactivate.status).toBe(401);

    // Fresh login for tim_dm_1 succeeds
    const reloginRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_ENV.APP_ORIGIN },
        body: { username: 'tim_dm_1', password: 'MemberFinalPass#2026' },
      },
      LIVE_ENV,
      deps(),
    );
    expect(reloginRes.status).toBe(200);
    const freshMemberCookie = extractCookiePair(reloginRes.setCookies);

    // 7. Reset tim_dm_1 password -> revokes fresh session, forces password change, clears lockout
    advanceSeconds(10);
    const resetRes = await handleApiRequest(
      {
        method: 'POST',
        path: `/api/users/${memberAuth.userId}/reset`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { temporaryPassword: 'ResetTempPass#2026' },
      },
      LIVE_ENV,
      deps(),
    );
    expect(resetRes.status).toBe(200);
    expect((resetRes.body as { revokedSessions: number }).revokedSessions).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(resetRes.body)).not.toContain('password_hash');
    expect(JSON.stringify(resetRes.body)).not.toContain('ResetTempPass#2026');

    // Old session immediately invalid
    const sessionAfterReset = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: freshMemberCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(sessionAfterReset.status).toBe(401);

    // Login with reset temporary password succeeds with wajib_ganti_password=true and blocks /api/brands until changed
    const loginAfterReset = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_ENV.APP_ORIGIN },
        body: { username: 'tim_dm_1', password: 'ResetTempPass#2026' },
      },
      LIVE_ENV,
      deps(),
    );
    expect(loginAfterReset.status).toBe(200);
    expect(
      (loginAfterReset.body as { user: { wajib_ganti_password: boolean } }).user.wajib_ganti_password,
    ).toBe(true);
    const postResetCookie = extractCookiePair(loginAfterReset.setCookies);

    const blockedAfterReset = await handleApiRequest(
      { method: 'GET', path: '/api/brands', query: {}, headers: { cookie: postResetCookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(blockedAfterReset.status).toBe(403);
    expect((blockedAfterReset.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    // 8. GET /api/users excludes password_hash and sensitive fields
    const listUsersRes = await handleApiRequest(
      { method: 'GET', path: '/api/users', query: {}, headers: { cookie: adminAuth.cookie }, body: undefined },
      LIVE_ENV,
      deps(),
    );
    expect(listUsersRes.status).toBe(200);
    const rawListJson = JSON.stringify(listUsersRes.body);
    expect(rawListJson).not.toContain('password_hash');
    expect(rawListJson).not.toContain('gagal_login');
    expect(rawListJson).not.toContain('terkunci_sampai');

    // 9. Duplicate spreadsheet row integrity conflict detection
    await client.appendRow('Users', [
      createdMember.id,
      'tim_dm_2',
      'Duplicate Row',
      'hash',
      'user',
      'TRUE',
      'FALSE',
      '0',
      '',
      '',
      '2026-12-10T00:00:00.000Z',
      'manual-sheet-edit',
    ]);
    const integrityRes = await handleApiRequest(
      {
        method: 'PATCH',
        path: `/api/users/${createdMember.id}`,
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_ENV.APP_ORIGIN,
          cookie: adminAuth.cookie,
        },
        body: { aktif: false, expectedAktif: true },
      },
      LIVE_ENV,
      deps(),
    );
    expect(integrityRes.status).toBe(409);
    expect((integrityRes.body as { code: string }).code).toBe('DATA_INTEGRITY_CONFLICT');
  });
});
