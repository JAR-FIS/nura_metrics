import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OPTIONS,
  SHEET_SCHEMA,
} from '../shared/sheet-schema';
import {
  BoundedLoginRateLimiter,
  SESSION_COOKIE_NAME,
  signSessionToken,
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
import {
  runSafeReadWriteSmokeTest,
  runSheetSetup,
} from '../scripts/setup-sheet';
import { seedInitialAccounts } from '../scripts/seed-superadmin';

/**
 * Deterministic in-memory Google Sheets API v4 adapter for automated Phase 01B testing.
 * Simulates real tab metadata, A1 range reads/writes, RAW storage, and row deletion.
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
    return { spreadsheetId: 'in-memory-dev-sheet', sheets };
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

const LIVE_TEST_ENV = {
  NODE_ENV: 'development',
  GOOGLE_SERVICE_ACCOUNT_EMAIL: 'svc-test@nura-metrics.iam.gserviceaccount.com',
  GOOGLE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nTESTKEYLINE\\n-----END PRIVATE KEY-----',
  SPREADSHEET_ID: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
  JWT_SECRET: 'NuraMetrics_Test_JWT_Secret_With_High_Entropy_0123456789!@#',
  APP_ORIGIN: 'https://nurametrics.netlify.app',
};

function extractCookiePair(setCookies?: string[]): string {
  if (!setCookies || setCookies.length === 0) return '';
  return setCookies[0].split(';')[0];
}

function buildBaselineTemplateSpreadsheet(): InMemorySheetsClient {
  // Mirrors the Owner's imported 8-tab template (without Sessions & without bilingual *_en columns yet)
  return new InMemorySheetsClient({
    Users: [[...SHEET_SCHEMA.Users.requiredColumns]],
    Brands: [
      [...SHEET_SCHEMA.Brands.requiredColumns],
      ['br-1', 'Brand Nusantara', '0.40', 'TRUE', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', 'superadmin'],
      ['br-inactive', 'Brand Arsip', '0.30', 'FALSE', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', 'superadmin'],
    ],
    Categories: [
      [...SHEET_SCHEMA.Categories.requiredColumns],
      ...DEFAULT_CATEGORIES.map((c, i) => [`cat-${i + 1}`, c.nama, c.is_ads ? 'TRUE' : 'FALSE', String(c.urutan), 'TRUE']),
    ],
    Options: [
      [...SHEET_SCHEMA.Options.requiredColumns],
      ...DEFAULT_OPTIONS.map((o, i) => [`opt-${i + 1}`, o.jenis, o.kode, o.label, String(o.urutan), 'TRUE']),
    ],
    Entries: [[...SHEET_SCHEMA.Entries.requiredColumns]],
    EntryCosts: [[...SHEET_SCHEMA.EntryCosts.requiredColumns]],
    Monthly: [[...SHEET_SCHEMA.Monthly.requiredColumns]],
    Glossary: [
      [...SHEET_SCHEMA.Glossary.requiredColumns],
      ['gl-pub', 'roas-gabungan', 'ROAS Gabungan', 'Ringkasan publik', 'Definisi publik', 'Rev / BA', 'Contoh', 'Baca', '1', 'TRUE', 'TRUE'],
      ['gl-priv', 'snapshot-margin', 'Snapshot Margin', 'Ringkasan internal', 'Definisi internal', 'margin', 'Contoh', 'Baca', '2', 'FALSE', 'TRUE'],
      ['gl-inactive', 'hidden', 'Nonaktif', 'Hidden', 'Hidden', '-', '', '', '3', 'TRUE', 'FALSE'],
    ],
  });
}

describe('Phase 01B schema setup, seeding, auth lifecycle & security', () => {
  it('runs idempotent setup without duplicating existing Categories/Options, adds missing Sessions tab & bilingual columns, and passes smoke test', async () => {
    const client = buildBaselineTemplateSpreadsheet();

    // First setup run: creates Sessions, appends *_en columns, preserves 6 Categories & 7 Options
    const run1 = await runSheetSetup(client);
    expect(run1.ok).toBe(true);
    expect(run1.createdTabs).toEqual(['Sessions']);
    expect(run1.addedColumnsByTab.Categories).toEqual(['nama_en']);
    expect(run1.addedColumnsByTab.Options).toEqual(['label_en']);
    expect(run1.addedColumnsByTab.EntryCosts).toEqual(['kategori_nama_en']);
    expect(run1.addedColumnsByTab.Glossary).toEqual([
      'istilah_en',
      'ringkasan_en',
      'definisi_en',
      'rumus_en',
      'contoh_en',
      'cara_membaca_en',
    ]);
    expect(run1.insertedCategories).toBe(0);
    expect(run1.insertedOptions).toBe(0);
    expect(client.getRows('Categories')).toHaveLength(1 + 6);
    expect(client.getRows('Options')).toHaveLength(1 + 7);

    // Second setup run: completely idempotent (0 created tabs, 0 added columns, 0 duplicate rows)
    const run2 = await runSheetSetup(client);
    expect(run2.ok).toBe(true);
    expect(run2.createdTabs).toEqual([]);
    expect(Object.keys(run2.addedColumnsByTab)).toHaveLength(0);
    expect(client.getRows('Categories')).toHaveLength(1 + 6);
    expect(client.getRows('Options')).toHaveLength(1 + 7);

    // Validate mode confirms schema is clean
    const validation = await runSheetSetup(client, { validateOnly: true });
    expect(validation.ok).toBe(true);
    expect(validation.missingTabs).toEqual([]);

    // Safe read/write smoke test writes & removes temporary row cleanly
    const sessionsBefore = client.getRows('Sessions').length;
    const smoke = await runSafeReadWriteSmokeTest(client);
    expect(smoke.ok).toBe(true);
    expect(smoke.writeVerified).toBe(true);
    expect(smoke.readVerified).toBe(true);
    expect(smoke.cleanupVerified).toBe(true);
    expect(client.getRows('Sessions').length).toBe(sessionsBefore);
  });

  it('seeds superadmin and tim_dm_1 idempotently without overwriting existing accounts', async () => {
    const client = buildBaselineTemplateSpreadsheet();
    await runSheetSetup(client);

    const firstSeed = await seedInitialAccounts(
      client,
      {
        superadmin: 'TempSuperAdmin#2026!',
        tim_dm_1: 'TempTimDmOne#2026!',
      },
      { bcryptCost: 4 },
    );

    expect(firstSeed.created.map((c) => c.username)).toEqual(['superadmin', 'tim_dm_1']);
    expect(firstSeed.skippedExisting).toEqual([]);

    const usersAfterFirst = client.getRows('Users');
    expect(usersAfterFirst).toHaveLength(3); // header + 2 accounts
    const originalAdminHash = usersAfterFirst[1][3];

    // Rerun seeding: must skip existing accounts and NEVER overwrite password hash or role
    const secondSeed = await seedInitialAccounts(
      client,
      {
        superadmin: 'DifferentPassword#9999',
        tim_dm_1: 'DifferentPassword#8888',
      },
      { bcryptCost: 4 },
    );
    expect(secondSeed.created).toEqual([]);
    expect(secondSeed.skippedExisting.map((s) => s.username)).toEqual(['superadmin', 'tim_dm_1']);
    expect(client.getRows('Users')[1][3]).toBe(originalAdminHash);
  });

  it('enforces full auth lifecycle: login, forced password change, session rotation, lockout + expiry, RBAC, logout, tampered/expired JWT, origin & outage handling', async () => {
    const client = buildBaselineTemplateSpreadsheet();
    await runSheetSetup(client);
    await seedInitialAccounts(
      client,
      {
        superadmin: 'InitialAdminPass#2026',
        tim_dm_1: 'InitialMemberPass#2026',
      },
      { bcryptCost: 4 },
    );

    // Add an inactive user directly to test inactive-account rejection
    await client.appendRow('Users', [
      'user-inactive-1',
      'inactive_user',
      'Inactive Member',
      client.getRows('Users')[2][3], // valid bcrypt hash for InitialMemberPass#2026
      'user',
      'FALSE',
      'FALSE',
      '0',
      '',
      '',
      '2026-12-01T00:00:00.000Z',
      'seed-script',
    ]);

    const repo = new GoogleSheetsRepository(client);
    let currentTime = new Date('2026-12-09T08:00:00.000Z');
    const deps = () => ({
      repository: repo,
      now: () => currentTime,
      rateLimiter: new BoundedLoginRateLimiter({ maxAttemptsPerWindow: 100 }),
      bcryptCost: 4,
    });

    // 1. Missing or mismatched Origin on state-changing live request -> 403
    const missingOrigin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json' },
        body: { username: 'superadmin', password: 'InitialAdminPass#2026' },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(missingOrigin.status).toBe(403);

    const wrongOrigin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil-preview.example.com',
        },
        body: { username: 'superadmin', password: 'InitialAdminPass#2026' },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(wrongOrigin.status).toBe(403);

    // 2. Inactive user rejected with generic 401
    const inactiveRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_TEST_ENV.APP_ORIGIN },
        body: { username: 'inactive_user', password: 'InitialMemberPass#2026' },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(inactiveRes.status).toBe(401);

    // 3. Invalid credentials & 5-failure account lockout on tim_dm_1
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const badLogin = await handleApiRequest(
        {
          method: 'POST',
          path: '/api/auth/login',
          query: {},
          headers: { 'content-type': 'application/json', origin: LIVE_TEST_ENV.APP_ORIGIN },
          body: { username: '  TIM_DM_1  ', password: 'WrongPassword123' },
        },
        LIVE_TEST_ENV,
        deps(),
      );
      expect(badLogin.status).toBe(401);
    }

    // Even with the CORRECT password, tim_dm_1 is locked for 15 minutes
    const lockedAttempt = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_TEST_ENV.APP_ORIGIN },
        body: { username: 'tim_dm_1', password: 'InitialMemberPass#2026' },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(lockedAttempt.status).toBe(401);

    // 4. Advance clock past 15-minute lock expiry -> valid login succeeds & resets gagal_login
    currentTime = new Date(currentTime.getTime() + 16 * 60 * 1000);
    const memberLogin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_TEST_ENV.APP_ORIGIN },
        body: { username: 'tim_dm_1', password: 'InitialMemberPass#2026' },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(memberLogin.status).toBe(200);
    expect(memberLogin.headers['Cache-Control']).toBe('no-store');
    const memberSetCookie = memberLogin.setCookies?.[0] ?? '';
    expect(memberSetCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(memberSetCookie).toContain('HttpOnly');
    expect(memberSetCookie).toContain('SameSite=Lax');
    expect(memberSetCookie).toContain('Secure');
    expect(JSON.stringify(memberLogin.body)).not.toContain('password_hash');

    const oldMemberCookie = extractCookiePair(memberLogin.setCookies);

    // 5. Session restoration via /api/auth/me works
    const meBeforeChange = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: oldMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(meBeforeChange.status).toBe(200);
    expect((meBeforeChange.body as { user: { wajib_ganti_password: boolean } }).user.wajib_ganti_password).toBe(true);

    // 6. Forced password-change bypass is REJECTED by backend (403 PASSWORD_CHANGE_REQUIRED)
    const bypassMeta = await handleApiRequest(
      { method: 'GET', path: '/api/meta', query: {}, headers: { cookie: oldMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(bypassMeta.status).toBe(403);
    expect((bypassMeta.body as { code: string }).code).toBe('PASSWORD_CHANGE_REQUIRED');

    // 7. Wrong current password rejected on POST /api/auth/password
    const wrongCurrentPw = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/password',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_TEST_ENV.APP_ORIGIN,
          cookie: oldMemberCookie,
        },
        body: {
          currentPassword: 'NotTheCurrentPassword',
          newPassword: 'BrandNewSecurePass#2026',
          confirmPassword: 'BrandNewSecurePass#2026',
        },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(wrongCurrentPw.status).toBe(400);
    expect((wrongCurrentPw.body as { code: string }).code).toBe('INVALID_CURRENT_PASSWORD');

    // 8. Valid first-login password change succeeds, clears flag, revokes old session & issues fresh cookie
    const pwChanged = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/password',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_TEST_ENV.APP_ORIGIN,
          cookie: oldMemberCookie,
        },
        body: {
          currentPassword: 'InitialMemberPass#2026',
          newPassword: 'BrandNewSecurePass#2026',
          confirmPassword: 'BrandNewSecurePass#2026',
        },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(pwChanged.status).toBe(200);
    expect((pwChanged.body as { user: { wajib_ganti_password: boolean } }).user.wajib_ganti_password).toBe(false);
    const newMemberCookie = extractCookiePair(pwChanged.setCookies);
    expect(newMemberCookie).not.toBe(oldMemberCookie);

    // 9. Old session cookie is now REJECTED with 401
    const oldSessionRejected = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: oldMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(oldSessionRejected.status).toBe(401);

    // 10. New session can read live /api/meta (only active brands/categories/options) & truthful live /api/dashboard
    const metaRes = await handleApiRequest(
      { method: 'GET', path: '/api/meta', query: {}, headers: { cookie: newMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(metaRes.status).toBe(200);
    const metaBody = metaRes.body as {
      brands: Array<{ id: string; aktif: boolean }>;
      categories: Array<{ id: string }>;
      options: Array<{ id: string }>;
    };
    expect(metaBody.brands.map((b) => b.id)).toEqual(['br-1']); // excludes br-inactive
    expect(metaBody.categories).toHaveLength(6);
    expect(metaBody.options).toHaveLength(7);

    const dashRes = await handleApiRequest(
      { method: 'GET', path: '/api/dashboard', query: {}, headers: { cookie: newMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(dashRes.status).toBe(200);
    const liveDashBody = dashRes.body as {
      isDevelopmentPreview: boolean;
      dataSource: string;
      current: { hasData: boolean; components: { revenue: number }; metrics: { revenue: number | null } };
    };
    expect(liveDashBody.isDevelopmentPreview).toBe(false);
    expect(liveDashBody.dataSource).toBe('google_sheets');
    expect(liveDashBody.current.hasData).toBe(false);
    expect(liveDashBody.current.components.revenue).toBe(0);
    expect(liveDashBody.current.metrics.revenue).toBeNull();

    // 11. Standard user denied superadmin /api/users (403)
    const memberUsersRes = await handleApiRequest(
      { method: 'GET', path: '/api/users', query: {}, headers: { cookie: newMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(memberUsersRes.status).toBe(403);

    // 12. Forged dev headers rejected in live mode even with valid session
    const forgedHeaderRes = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/users',
        query: {},
        headers: { cookie: newMemberCookie, 'x-nura-dev-role': 'superadmin' },
        body: undefined,
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(forgedHeaderRes.status).toBe(403);

    // 13. Tampered JWT rejected with 401
    const tamperedCookie = `${newMemberCookie.slice(0, -4)}XXXX`;
    const tamperedRes = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: tamperedCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(tamperedRes.status).toBe(401);

    // 14. Logout revokes session; subsequent requests with that cookie fail with 401
    const logoutRes = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/logout',
        query: {},
        headers: { origin: LIVE_TEST_ENV.APP_ORIGIN, cookie: newMemberCookie },
        body: undefined,
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.setCookies?.[0]).toContain('Max-Age=0');

    const afterLogoutMe = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: newMemberCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(afterLogoutMe.status).toBe(401);

    // 15. Superadmin login + password change + access to /api/users (never exposes password_hash)
    const adminLogin = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/login',
        query: {},
        headers: { 'content-type': 'application/json', origin: LIVE_TEST_ENV.APP_ORIGIN },
        body: { username: 'superadmin', password: 'InitialAdminPass#2026' },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(adminLogin.status).toBe(200);
    const adminTempCookie = extractCookiePair(adminLogin.setCookies);

    const adminPwChange = await handleApiRequest(
      {
        method: 'POST',
        path: '/api/auth/password',
        query: {},
        headers: {
          'content-type': 'application/json',
          origin: LIVE_TEST_ENV.APP_ORIGIN,
          cookie: adminTempCookie,
        },
        body: {
          currentPassword: 'InitialAdminPass#2026',
          newPassword: 'SuperAdminFinalPass#2026',
          confirmPassword: 'SuperAdminFinalPass#2026',
        },
      },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(adminPwChange.status).toBe(200);
    const adminCookie = extractCookiePair(adminPwChange.setCookies);

    const adminUsersRes = await handleApiRequest(
      { method: 'GET', path: '/api/users', query: {}, headers: { cookie: adminCookie }, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(adminUsersRes.status).toBe(200);
    expect(JSON.stringify(adminUsersRes.body)).not.toContain('password_hash');

    // 16. JWT expiration after > 8 hours is rejected with 401
    const expiredClock = new Date(currentTime.getTime() + 9 * 60 * 60 * 1000);
    const expiredRes = await handleApiRequest(
      { method: 'GET', path: '/api/auth/me', query: {}, headers: { cookie: adminCookie }, body: undefined },
      LIVE_TEST_ENV,
      { ...deps(), now: () => expiredClock },
    );
    expect(expiredRes.status).toBe(401);

    // Also verify a freshly signed token with short TTL fails after expiry
    const shortToken = await signSessionToken({
      userId: client.getRows('Users')[1][0],
      sessionId: 'expired-sid',
      jwtSecret: LIVE_TEST_ENV.JWT_SECRET,
      now: currentTime,
      ttlSeconds: 10,
    });
    const expiredShortRes = await handleApiRequest(
      {
        method: 'GET',
        path: '/api/auth/me',
        query: {},
        headers: { cookie: `${SESSION_COOKIE_NAME}=${shortToken.token}` },
        body: undefined,
      },
      LIVE_TEST_ENV,
      { ...deps(), now: () => new Date(currentTime.getTime() + 20_000) },
    );
    expect(expiredShortRes.status).toBe(401);

    // 17. Public glossary excludes private & inactive entries and enforces field allowlist
    const publicGlossaryRes = await handleApiRequest(
      { method: 'GET', path: '/api/public/glossary', query: {}, headers: {}, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(publicGlossaryRes.status).toBe(200);
    const pubItems = (publicGlossaryRes.body as { items: Array<Record<string, unknown>> }).items;
    expect(pubItems).toHaveLength(1);
    expect(pubItems[0].slug).toBe('roas-gabungan');
    expect('tampil_publik' in pubItems[0]).toBe(false);
    expect('aktif' in pubItems[0]).toBe(false);

    // 18. Google Sheets outage returns 503 and NEVER falls back to development fixtures
    client.failAllCalls = true;
    const outagePublicGlossary = await handleApiRequest(
      { method: 'GET', path: '/api/public/glossary', query: {}, headers: {}, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(outagePublicGlossary.status).toBe(503);
    expect(JSON.stringify(outagePublicGlossary.body)).not.toContain('development_fixtures');

    const outageHealth = await handleApiRequest(
      { method: 'GET', path: '/api/health', query: {}, headers: {}, body: undefined },
      LIVE_TEST_ENV,
      deps(),
    );
    expect(outageHealth.status).toBe(200);
    expect((outageHealth.body as { configured: boolean; connectivity: string }).configured).toBe(true);
    expect((outageHealth.body as { connectivity: string }).connectivity).toBe('unreachable');
  });
});
