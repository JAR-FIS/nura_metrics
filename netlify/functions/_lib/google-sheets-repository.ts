import {
  normalizeBrandName,
  normalizeFullName,
  normalizeUsername,
  roundMarginDecimal,
} from '../../../shared/schemas';
import {
  buildRowByHeaders,
  columnIndexToA1,
  formatSheetBoolean,
  parseSheetBoolean,
  parseSheetDecimal,
  parseSheetInteger,
  parseSheetString,
  validateTabHeaders,
  type HeaderValidationResult,
  type SheetTabName,
} from '../../../shared/sheet-schema';
import type {
  BrandRecord,
  CategoryRecord,
  DashboardPreviewResponse,
  GlossaryItem,
  OptionRecord,
  PublicUserSummary,
  SessionRecord,
  UserRecord,
  UserRole,
} from '../../../shared/types';
import type { NuraDataRepository } from './repository';
import {
  SheetsServiceError,
  type BatchUpdateValueEntry,
  type SheetsClientAdapter,
} from './sheets-client';

interface ParsedTabData {
  validation: HeaderValidationResult;
  rows: Array<{ rowNumber: number; values: string[] }>;
}

function getCell(
  row: string[],
  headerMap: Map<string, number>,
  columnName: string,
): string {
  const idx = headerMap.get(columnName);
  if (idx === undefined) return '';
  return row[idx] ?? '';
}

function parseTabValues(tab: SheetTabName, rawRows: string[][]): ParsedTabData {
  const headerRow = rawRows[0] ?? [];
  const validation = validateTabHeaders(tab, headerRow);
  if (!validation.isValidForReads) {
    throw new SheetsServiceError(
      `Spreadsheet schema mismatch on tab ${tab}.`,
      503,
      'SHEETS_SCHEMA_INVALID',
    );
  }

  const rows: Array<{ rowNumber: number; values: string[] }> = [];
  for (let i = 1; i < rawRows.length; i += 1) {
    const values = rawRows[i] ?? [];
    const hasAnyValue = values.some((cell) => parseSheetString(cell) !== '');
    if (hasAnyValue) {
      rows.push({ rowNumber: i + 1, values });
    }
  }

  return { validation, rows };
}

function mapUserRow(values: string[], headerMap: Map<string, number>): UserRecord {
  const rawRole = parseSheetString(getCell(values, headerMap, 'role')).toLowerCase();
  const role: UserRole = rawRole === 'superadmin' ? 'superadmin' : 'user';
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    username: parseSheetString(getCell(values, headerMap, 'username')).toLowerCase(),
    nama: parseSheetString(getCell(values, headerMap, 'nama')),
    password_hash: parseSheetString(getCell(values, headerMap, 'password_hash')),
    role,
    aktif: parseSheetBoolean(getCell(values, headerMap, 'aktif'), false),
    wajib_ganti_password: parseSheetBoolean(
      getCell(values, headerMap, 'wajib_ganti_password'),
      false,
    ),
    gagal_login: parseSheetInteger(getCell(values, headerMap, 'gagal_login'), 0),
    terkunci_sampai: parseSheetString(getCell(values, headerMap, 'terkunci_sampai')),
    login_terakhir: parseSheetString(getCell(values, headerMap, 'login_terakhir')),
    dibuat_pada: parseSheetString(getCell(values, headerMap, 'dibuat_pada')),
    dibuat_oleh: parseSheetString(getCell(values, headerMap, 'dibuat_oleh')),
  };
}

function toPublicUserSummary(u: UserRecord): PublicUserSummary {
  return {
    id: u.id,
    username: u.username,
    nama: u.nama,
    role: u.role,
    aktif: u.aktif,
    wajib_ganti_password: u.wajib_ganti_password,
    login_terakhir: u.login_terakhir || undefined,
    dibuat_pada: u.dibuat_pada || undefined,
  };
}

function mapSessionRow(values: string[], headerMap: Map<string, number>): SessionRecord {
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    user_id: parseSheetString(getCell(values, headerMap, 'user_id')),
    dibuat_pada: parseSheetString(getCell(values, headerMap, 'dibuat_pada')),
    berakhir_pada: parseSheetString(getCell(values, headerMap, 'berakhir_pada')),
    dicabut_pada: parseSheetString(getCell(values, headerMap, 'dicabut_pada')),
  };
}

function mapBrandRow(values: string[], headerMap: Map<string, number>): BrandRecord {
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    nama: parseSheetString(getCell(values, headerMap, 'nama')),
    margin: parseSheetDecimal(getCell(values, headerMap, 'margin'), 0),
    aktif: parseSheetBoolean(getCell(values, headerMap, 'aktif'), false),
    dibuat_pada: parseSheetString(getCell(values, headerMap, 'dibuat_pada')),
    diubah_pada: parseSheetString(getCell(values, headerMap, 'diubah_pada')),
    diubah_oleh: parseSheetString(getCell(values, headerMap, 'diubah_oleh')),
  };
}

function mapCategoryRow(values: string[], headerMap: Map<string, number>): CategoryRecord {
  const nama = parseSheetString(getCell(values, headerMap, 'nama'));
  const namaEn = parseSheetString(getCell(values, headerMap, 'nama_en'));
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    nama,
    nama_en: namaEn || nama,
    is_ads: parseSheetBoolean(getCell(values, headerMap, 'is_ads'), false),
    urutan: parseSheetInteger(getCell(values, headerMap, 'urutan'), 0),
    aktif: parseSheetBoolean(getCell(values, headerMap, 'aktif'), false),
  };
}

function mapOptionRow(values: string[], headerMap: Map<string, number>): OptionRecord {
  const rawJenis = parseSheetString(getCell(values, headerMap, 'jenis')).toLowerCase();
  const label = parseSheetString(getCell(values, headerMap, 'label'));
  const labelEn = parseSheetString(getCell(values, headerMap, 'label_en'));
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    jenis: rawJenis === 'tipe' ? 'tipe' : 'tujuan',
    kode: parseSheetString(getCell(values, headerMap, 'kode')),
    label,
    label_en: labelEn || label,
    urutan: parseSheetInteger(getCell(values, headerMap, 'urutan'), 0),
    aktif: parseSheetBoolean(getCell(values, headerMap, 'aktif'), false),
  };
}

function mapGlossaryRow(values: string[], headerMap: Map<string, number>): GlossaryItem {
  const istilah = parseSheetString(getCell(values, headerMap, 'istilah'));
  const ringkasan = parseSheetString(getCell(values, headerMap, 'ringkasan'));
  const definisi = parseSheetString(getCell(values, headerMap, 'definisi'));
  const rumus = parseSheetString(getCell(values, headerMap, 'rumus'));
  const contoh = parseSheetString(getCell(values, headerMap, 'contoh'));
  const caraMembaca = parseSheetString(getCell(values, headerMap, 'cara_membaca'));

  const istilahEn = parseSheetString(getCell(values, headerMap, 'istilah_en'));
  const ringkasanEn = parseSheetString(getCell(values, headerMap, 'ringkasan_en'));
  const definisiEn = parseSheetString(getCell(values, headerMap, 'definisi_en'));
  const rumusEn = parseSheetString(getCell(values, headerMap, 'rumus_en'));
  const contohEn = parseSheetString(getCell(values, headerMap, 'contoh_en'));
  const caraMembacaEn = parseSheetString(getCell(values, headerMap, 'cara_membaca_en'));

  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    slug: parseSheetString(getCell(values, headerMap, 'slug')),
    istilah,
    istilah_en: istilahEn || istilah,
    ringkasan,
    ringkasan_en: ringkasanEn || ringkasan,
    definisi,
    definisi_en: definisiEn || definisi,
    rumus,
    rumus_en: rumusEn || rumus,
    contoh: contoh || undefined,
    contoh_en: contohEn || contoh || undefined,
    cara_membaca: caraMembaca || undefined,
    cara_membaca_en: caraMembacaEn || caraMembaca || undefined,
    urutan: parseSheetInteger(getCell(values, headerMap, 'urutan'), 0),
    tampil_publik: parseSheetBoolean(getCell(values, headerMap, 'tampil_publik'), false),
    aktif: parseSheetBoolean(getCell(values, headerMap, 'aktif'), false),
  };
}

function cellRange(tab: SheetTabName, headerMap: Map<string, number>, col: string, rowNumber: number): string {
  const idx = headerMap.get(col);
  if (idx === undefined) {
    throw new SheetsServiceError(`Missing column ${col} on tab ${tab}.`, 503, 'SHEETS_SCHEMA_INVALID');
  }
  return `'${tab}'!${columnIndexToA1(idx)}${rowNumber}`;
}

/**
 * Live Google Sheets API v4 repository implementing NuraDataRepository.
 * Uses batchGet for multi-tab reads, RAW writes, and atomic batchUpdate for related mutations.
 * Never falls back silently to development fixtures on error.
 */
export class GoogleSheetsRepository implements NuraDataRepository {
  readonly mode = 'google_sheets' as const;
  private readonly client: SheetsClientAdapter;

  constructor(client: SheetsClientAdapter) {
    this.client = client;
  }

  async checkConnectivity(): Promise<{ ok: boolean; existingTabs: string[] }> {
    const metadata = await this.client.getSpreadsheetMetadata();
    return {
      ok: true,
      existingTabs: metadata.sheets.map((s) => s.title),
    };
  }

  async getMetaData(): Promise<{
    brands: BrandRecord[];
    categories: CategoryRecord[];
    options: OptionRecord[];
  }> {
    const [brandsRange, categoriesRange, optionsRange] = await this.client.batchGetValues([
      `'Brands'!A:Z`,
      `'Categories'!A:Z`,
      `'Options'!A:Z`,
    ]);

    const brandsTab = parseTabValues('Brands', brandsRange?.values ?? []);
    const categoriesTab = parseTabValues('Categories', categoriesRange?.values ?? []);
    const optionsTab = parseTabValues('Options', optionsRange?.values ?? []);

    const brands = brandsTab.rows
      .map((r) => mapBrandRow(r.values, brandsTab.validation.headerIndexMap))
      .filter((b) => b.id && b.aktif)
      .sort((a, b) => a.nama.localeCompare(b.nama));

    const categories = categoriesTab.rows
      .map((r) => mapCategoryRow(r.values, categoriesTab.validation.headerIndexMap))
      .filter((c) => c.id && c.aktif)
      .sort((a, b) => a.urutan - b.urutan);

    const options = optionsTab.rows
      .map((r) => mapOptionRow(r.values, optionsTab.validation.headerIndexMap))
      .filter((o) => o.id && o.aktif)
      .sort((a, b) => a.urutan - b.urutan);

    return { brands, categories, options };
  }

  async getBrands(): Promise<BrandRecord[]> {
    const [range] = await this.client.batchGetValues([`'Brands'!A:Z`]);
    const tab = parseTabValues('Brands', range?.values ?? []);
    return tab.rows
      .map((r) => mapBrandRow(r.values, tab.validation.headerIndexMap))
      .filter((b) => Boolean(b.id))
      .sort((a, b) => {
        if (a.aktif !== b.aktif) return a.aktif ? -1 : 1;
        return a.nama.localeCompare(b.nama);
      });
  }

  async createBrand(params: {
    id: string;
    nama: string;
    margin: number;
    actorUsername: string;
    nowIso: string;
  }): Promise<BrandRecord> {
    const [range] = await this.client.batchGetValues([`'Brands'!A:Z`]);
    const tab = parseTabValues('Brands', range?.values ?? []);
    const headerMap = tab.validation.headerIndexMap;
    const normalizedName = normalizeBrandName(params.nama);
    const nameKey = normalizedName.toLowerCase();
    const roundedMargin = roundMarginDecimal(params.margin);

    const existingBrands = tab.rows
      .map((r) => mapBrandRow(r.values, headerMap))
      .filter((b) => Boolean(b.id));

    if (existingBrands.some((b) => b.id === params.id)) {
      throw new SheetsServiceError('Duplicate brand identifier detected.', 409, 'DATA_INTEGRITY_CONFLICT');
    }

    const activeNameMatches = existingBrands.filter(
      (b) => b.aktif && normalizeBrandName(b.nama).toLowerCase() === nameKey,
    );
    if (activeNameMatches.length > 1) {
      throw new SheetsServiceError(
        'Duplicate active brand records exist in the spreadsheet for this name.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }
    if (activeNameMatches.length === 1) {
      throw new SheetsServiceError(
        'An active brand with this name already exists.',
        409,
        'DUPLICATE_ACTIVE_BRAND',
      );
    }

    const created: BrandRecord = {
      id: params.id,
      nama: normalizedName,
      margin: roundedMargin,
      aktif: true,
      dibuat_pada: params.nowIso,
      diubah_pada: params.nowIso,
      diubah_oleh: params.actorUsername,
    };

    const row = buildRowByHeaders(tab.validation.headers, {
      id: created.id,
      nama: created.nama,
      margin: created.margin,
      aktif: created.aktif,
      dibuat_pada: created.dibuat_pada,
      diubah_pada: created.diubah_pada,
      diubah_oleh: created.diubah_oleh,
    });
    await this.client.appendRow('Brands', row);
    return created;
  }

  async updateBrand(params: {
    id: string;
    nama?: string;
    margin?: number;
    aktif?: boolean;
    expectedUpdatedAt: string;
    actorUsername: string;
    nowIso: string;
  }): Promise<BrandRecord> {
    const [range] = await this.client.batchGetValues([`'Brands'!A:Z`]);
    const tab = parseTabValues('Brands', range?.values ?? []);
    const headerMap = tab.validation.headerIndexMap;

    const mappedRows = tab.rows.map((r) => ({
      rowNumber: r.rowNumber,
      brand: mapBrandRow(r.values, headerMap),
    }));

    const targetMatches = mappedRows.filter((entry) => entry.brand.id === params.id);
    if (targetMatches.length === 0) {
      throw new SheetsServiceError('Brand not found.', 404, 'BRAND_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this brand ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    const current = target.brand;

    if (current.diubah_pada !== params.expectedUpdatedAt) {
      throw new SheetsServiceError(
        'Brand data was updated by someone else. Refresh the list and try again.',
        409,
        'STALE_UPDATE_CONFLICT',
      );
    }

    const nextNama = params.nama !== undefined ? normalizeBrandName(params.nama) : current.nama;
    const nextMargin = params.margin !== undefined ? roundMarginDecimal(params.margin) : current.margin;
    const nextAktif = params.aktif !== undefined ? params.aktif : current.aktif;

    if (nextAktif) {
      const nextNameKey = nextNama.toLowerCase();
      const conflictingActives = mappedRows.filter(
        (entry) =>
          entry.brand.id !== current.id &&
          entry.brand.aktif &&
          normalizeBrandName(entry.brand.nama).toLowerCase() === nextNameKey,
      );
      if (conflictingActives.length > 1) {
        throw new SheetsServiceError(
          'Duplicate active brand records exist in the spreadsheet for this name.',
          409,
          'DATA_INTEGRITY_CONFLICT',
        );
      }
      if (conflictingActives.length === 1) {
        throw new SheetsServiceError(
          'An active brand with this name already exists.',
          409,
          'DUPLICATE_ACTIVE_BRAND',
        );
      }
    }

    const updates: BatchUpdateValueEntry[] = [
      {
        range: cellRange('Brands', headerMap, 'nama', target.rowNumber),
        values: [[nextNama]],
      },
      {
        range: cellRange('Brands', headerMap, 'margin', target.rowNumber),
        values: [[nextMargin]],
      },
      {
        range: cellRange('Brands', headerMap, 'aktif', target.rowNumber),
        values: [[formatSheetBoolean(nextAktif)]],
      },
      {
        range: cellRange('Brands', headerMap, 'diubah_pada', target.rowNumber),
        values: [[params.nowIso]],
      },
      {
        range: cellRange('Brands', headerMap, 'diubah_oleh', target.rowNumber),
        values: [[params.actorUsername]],
      },
    ];

    // Updates ONLY the Brands tab — never mutates Entries.margin_snapshot or Monthly.margin_snapshot
    await this.client.batchUpdateValues(updates);

    return {
      ...current,
      nama: nextNama,
      margin: nextMargin,
      aktif: nextAktif,
      diubah_pada: params.nowIso,
      diubah_oleh: params.actorUsername,
    };
  }

  async getCategories(): Promise<CategoryRecord[]> {
    const [range] = await this.client.batchGetValues([`'Categories'!A:Z`]);
    const tab = parseTabValues('Categories', range?.values ?? []);
    return tab.rows
      .map((r) => mapCategoryRow(r.values, tab.validation.headerIndexMap))
      .filter((c) => Boolean(c.id))
      .sort((a, b) => a.urutan - b.urutan);
  }

  async getOptions(): Promise<OptionRecord[]> {
    const [range] = await this.client.batchGetValues([`'Options'!A:Z`]);
    const tab = parseTabValues('Options', range?.values ?? []);
    return tab.rows
      .map((r) => mapOptionRow(r.values, tab.validation.headerIndexMap))
      .filter((o) => Boolean(o.id))
      .sort((a, b) => a.urutan - b.urutan);
  }

  async getGlossary({ publicOnly }: { publicOnly: boolean }): Promise<GlossaryItem[]> {
    const [range] = await this.client.batchGetValues([`'Glossary'!A:Z`]);
    const tab = parseTabValues('Glossary', range?.values ?? []);
    return tab.rows
      .map((r) => mapGlossaryRow(r.values, tab.validation.headerIndexMap))
      .filter((item) => Boolean(item.id) && item.aktif && (!publicOnly || item.tampil_publik))
      .sort((a, b) => a.urutan - b.urutan);
  }

  async getDashboardPreview({
    brandId,
    periodKey,
    comparePrevious,
  }: {
    brandId: string;
    periodKey: string;
    comparePrevious: boolean;
  }): Promise<DashboardPreviewResponse> {
    // Live authenticated dashboard returns a truthful empty/placeholder state until financial CRUD phases.
    return {
      isDevelopmentPreview: false,
      isLivePlaceholder: true,
      dataSource: 'google_sheets',
      brandId,
      periodKey,
      comparePrevious,
      warnings: [],
      summary: {
        revenue: 0,
        totalBiaya: 0,
        biayaAds: 0,
        sdk: 0,
        sdkPercent: null,
        labaSetelahHpp: 0,
        roasGabungan: null,
        beRoasGabungan: null,
        mer: null,
        roi: null,
        cpa: null,
        aov: null,
        totalOrder: 0,
        deltas: {
          revenuePct: null,
          totalBiayaPct: null,
          sdkPct: null,
          labaSetelahHppPct: null,
          roasGabunganPct: null,
          merPct: null,
          roiPp: null,
          cpaPct: null,
          aovPct: null,
          totalOrderPct: null,
        },
      },
      monthlySeries: [],
      costComposition: [],
      recentEntries: [],
    };
  }

  async findUserByUsername(normalizedUsername: string): Promise<UserRecord | null> {
    const [range] = await this.client.batchGetValues([`'Users'!A:Z`]);
    const tab = parseTabValues('Users', range?.values ?? []);
    const matches = tab.rows
      .map((r) => mapUserRow(r.values, tab.validation.headerIndexMap))
      .filter((u) => u.username === normalizedUsername);

    if (matches.length > 1) {
      throw new SheetsServiceError(
        'Duplicate user records exist in the spreadsheet for this username.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }
    return matches[0] ?? null;
  }

  async listUsers(): Promise<PublicUserSummary[]> {
    const [range] = await this.client.batchGetValues([`'Users'!A:Z`]);
    const tab = parseTabValues('Users', range?.values ?? []);
    return tab.rows
      .map((r) => mapUserRow(r.values, tab.validation.headerIndexMap))
      .filter((u) => Boolean(u.id))
      .map(toPublicUserSummary)
      .sort((a, b) => {
        if (a.aktif !== b.aktif) return a.aktif ? -1 : 1;
        if (a.role !== b.role) return a.role === 'superadmin' ? -1 : 1;
        return a.nama.localeCompare(b.nama);
      });
  }

  async createUser(params: {
    id: string;
    username: string;
    nama: string;
    passwordHash: string;
    role: UserRole;
    actorUsername: string;
    nowIso: string;
  }): Promise<PublicUserSummary> {
    const [range] = await this.client.batchGetValues([`'Users'!A:Z`]);
    const tab = parseTabValues('Users', range?.values ?? []);
    const headerMap = tab.validation.headerIndexMap;
    const normalizedUsername = normalizeUsername(params.username);
    const normalizedName = normalizeFullName(params.nama);

    const existingUsers = tab.rows
      .map((r) => mapUserRow(r.values, headerMap))
      .filter((u) => Boolean(u.id));

    if (existingUsers.some((u) => u.id === params.id)) {
      throw new SheetsServiceError('Duplicate user identifier detected.', 409, 'DATA_INTEGRITY_CONFLICT');
    }

    const usernameMatches = existingUsers.filter(
      (u) => normalizeUsername(u.username) === normalizedUsername,
    );
    if (usernameMatches.length > 1) {
      throw new SheetsServiceError(
        'Duplicate username records exist in the spreadsheet.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }
    if (usernameMatches.length === 1) {
      throw new SheetsServiceError(
        'Username is already registered.',
        409,
        'DUPLICATE_USERNAME',
      );
    }

    const newRecord: UserRecord = {
      id: params.id,
      username: normalizedUsername,
      nama: normalizedName,
      password_hash: params.passwordHash,
      role: params.role,
      aktif: true,
      wajib_ganti_password: true,
      gagal_login: 0,
      terkunci_sampai: '',
      login_terakhir: '',
      dibuat_pada: params.nowIso,
      dibuat_oleh: params.actorUsername,
    };

    const row = buildRowByHeaders(tab.validation.headers, {
      id: newRecord.id,
      username: newRecord.username,
      nama: newRecord.nama,
      password_hash: newRecord.password_hash,
      role: newRecord.role,
      aktif: newRecord.aktif,
      wajib_ganti_password: newRecord.wajib_ganti_password,
      gagal_login: newRecord.gagal_login,
      terkunci_sampai: newRecord.terkunci_sampai,
      login_terakhir: newRecord.login_terakhir,
      dibuat_pada: newRecord.dibuat_pada,
      dibuat_oleh: newRecord.dibuat_oleh,
    });
    await this.client.appendRow('Users', row);

    return toPublicUserSummary(newRecord);
  }

  async updateUserStatus(params: {
    userId: string;
    aktif: boolean;
    expectedAktif?: boolean;
    actorUserId: string;
    revokedAt: string;
  }): Promise<{ user: PublicUserSummary; revokedSessions: number }> {
    const [usersRange, sessionsRange] = await this.client.batchGetValues([
      `'Users'!A:Z`,
      `'Sessions'!A:Z`,
    ]);

    const usersTab = parseTabValues('Users', usersRange?.values ?? []);
    const sessionsTab = parseTabValues('Sessions', sessionsRange?.values ?? []);
    const uMap = usersTab.validation.headerIndexMap;
    const sMap = sessionsTab.validation.headerIndexMap;

    const mappedUsers = usersTab.rows.map((r) => ({
      rowNumber: r.rowNumber,
      user: mapUserRow(r.values, uMap),
    }));

    const targetMatches = mappedUsers.filter((entry) => entry.user.id === params.userId);
    if (targetMatches.length === 0) {
      throw new SheetsServiceError('User account not found.', 404, 'USER_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this user ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    const targetUser = target.user;

    const sameUsernameRows = mappedUsers.filter(
      (entry) => normalizeUsername(entry.user.username) === normalizeUsername(targetUser.username),
    );
    if (sameUsernameRows.length > 1) {
      throw new SheetsServiceError(
        'Duplicate username records exist in the spreadsheet.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    if (params.expectedAktif !== undefined && targetUser.aktif !== params.expectedAktif) {
      throw new SheetsServiceError(
        'Account status was updated by someone else. Refresh the list and try again.',
        409,
        'STALE_UPDATE_CONFLICT',
      );
    }

    if (!params.aktif) {
      if (targetUser.id === params.actorUserId) {
        throw new SheetsServiceError(
          'You cannot deactivate your own account.',
          400,
          'CANNOT_DEACTIVATE_SELF',
        );
      }

      const activeSuperadmins = mappedUsers.filter(
        (entry) => entry.user.aktif && entry.user.role === 'superadmin',
      );
      if (targetUser.role === 'superadmin' && targetUser.aktif && activeSuperadmins.length <= 1) {
        throw new SheetsServiceError(
          'Cannot deactivate the last active Superadmin account.',
          409,
          'LAST_ACTIVE_SUPERADMIN',
        );
      }

      const updates: BatchUpdateValueEntry[] = [
        {
          range: cellRange('Users', uMap, 'aktif', target.rowNumber),
          values: [[formatSheetBoolean(false)]],
        },
      ];

      let revokedSessions = 0;
      for (const row of sessionsTab.rows) {
        const session = mapSessionRow(row.values, sMap);
        if (session.user_id === targetUser.id && !session.dicabut_pada) {
          updates.push({
            range: cellRange('Sessions', sMap, 'dicabut_pada', row.rowNumber),
            values: [[params.revokedAt]],
          });
          revokedSessions += 1;
        }
      }

      await this.client.batchUpdateValues(updates);
      return {
        user: toPublicUserSummary({ ...targetUser, aktif: false }),
        revokedSessions,
      };
    }

    // Reactivation: set aktif=TRUE only; NEVER restore previously revoked sessions
    await this.client.batchUpdateValues([
      {
        range: cellRange('Users', uMap, 'aktif', target.rowNumber),
        values: [[formatSheetBoolean(true)]],
      },
    ]);

    return {
      user: toPublicUserSummary({ ...targetUser, aktif: true }),
      revokedSessions: 0,
    };
  }

  async resetUserPassword(params: {
    userId: string;
    newPasswordHash: string;
    actorUserId: string;
    revokedAt: string;
  }): Promise<{ user: PublicUserSummary; revokedSessions: number }> {
    if (params.userId === params.actorUserId) {
      throw new SheetsServiceError(
        'Use the Profile page to change your own password.',
        400,
        'SELF_RESET_USE_PROFILE',
      );
    }

    const [usersRange, sessionsRange] = await this.client.batchGetValues([
      `'Users'!A:Z`,
      `'Sessions'!A:Z`,
    ]);

    const usersTab = parseTabValues('Users', usersRange?.values ?? []);
    const sessionsTab = parseTabValues('Sessions', sessionsRange?.values ?? []);
    const uMap = usersTab.validation.headerIndexMap;
    const sMap = sessionsTab.validation.headerIndexMap;

    const mappedUsers = usersTab.rows.map((r) => ({
      rowNumber: r.rowNumber,
      user: mapUserRow(r.values, uMap),
    }));

    const targetMatches = mappedUsers.filter((entry) => entry.user.id === params.userId);
    if (targetMatches.length === 0) {
      throw new SheetsServiceError('User account not found.', 404, 'USER_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this user ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    const targetUser = target.user;

    const sameUsernameRows = mappedUsers.filter(
      (entry) => normalizeUsername(entry.user.username) === normalizeUsername(targetUser.username),
    );
    if (sameUsernameRows.length > 1) {
      throw new SheetsServiceError(
        'Duplicate username records exist in the spreadsheet.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const atomicUpdates: BatchUpdateValueEntry[] = [
      {
        range: cellRange('Users', uMap, 'password_hash', target.rowNumber),
        values: [[params.newPasswordHash]],
      },
      {
        range: cellRange('Users', uMap, 'wajib_ganti_password', target.rowNumber),
        values: [[formatSheetBoolean(true)]],
      },
      {
        range: cellRange('Users', uMap, 'gagal_login', target.rowNumber),
        values: [[0]],
      },
      {
        range: cellRange('Users', uMap, 'terkunci_sampai', target.rowNumber),
        values: [['']],
      },
    ];

    let revokedSessions = 0;
    for (const row of sessionsTab.rows) {
      const session = mapSessionRow(row.values, sMap);
      if (session.user_id === targetUser.id && !session.dicabut_pada) {
        atomicUpdates.push({
          range: cellRange('Sessions', sMap, 'dicabut_pada', row.rowNumber),
          values: [[params.revokedAt]],
        });
        revokedSessions += 1;
      }
    }

    await this.client.batchUpdateValues(atomicUpdates);

    return {
      user: toPublicUserSummary({
        ...targetUser,
        wajib_ganti_password: true,
        gagal_login: 0,
        terkunci_sampai: '',
      }),
      revokedSessions,
    };
  }

  async getUserAndSession(
    userId: string,
    sessionId: string,
  ): Promise<{ user: UserRecord | null; session: SessionRecord | null }> {
    const [usersRange, sessionsRange] = await this.client.batchGetValues([
      `'Users'!A:Z`,
      `'Sessions'!A:Z`,
    ]);

    const usersTab = parseTabValues('Users', usersRange?.values ?? []);
    const sessionsTab = parseTabValues('Sessions', sessionsRange?.values ?? []);

    const matchingUsers = usersTab.rows
      .map((r) => mapUserRow(r.values, usersTab.validation.headerIndexMap))
      .filter((candidate) => candidate.id === userId);
    if (matchingUsers.length > 1) {
      throw new SheetsServiceError(
        'Duplicate user ID records detected in spreadsheet.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const matchingSessions = sessionsTab.rows
      .map((r) => mapSessionRow(r.values, sessionsTab.validation.headerIndexMap))
      .filter((candidate) => candidate.id === sessionId);
    if (matchingSessions.length > 1) {
      throw new SheetsServiceError(
        'Duplicate session ID records detected in spreadsheet.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    return {
      user: matchingUsers[0] ?? null,
      session: matchingSessions[0] ?? null,
    };
  }

  async recordFailedLogin(params: {
    userId: string;
    gagalLogin: number;
    terkunciSampai: string;
  }): Promise<void> {
    const [usersRange] = await this.client.batchGetValues([`'Users'!A:Z`]);
    const usersTab = parseTabValues('Users', usersRange?.values ?? []);
    const targetRow = usersTab.rows.find(
      (r) => parseSheetString(getCell(r.values, usersTab.validation.headerIndexMap, 'id')) === params.userId,
    );
    if (!targetRow) return;

    const headerMap = usersTab.validation.headerIndexMap;
    await this.client.batchUpdateValues([
      {
        range: cellRange('Users', headerMap, 'gagal_login', targetRow.rowNumber),
        values: [[params.gagalLogin]],
      },
      {
        range: cellRange('Users', headerMap, 'terkunci_sampai', targetRow.rowNumber),
        values: [[params.terkunciSampai]],
      },
    ]);
  }

  async recordSuccessfulLoginAndCreateSession(params: {
    userId: string;
    loginTerakhir: string;
    session: SessionRecord;
  }): Promise<void> {
    const [usersRange, sessionsRange] = await this.client.batchGetValues([
      `'Users'!A:Z`,
      `'Sessions'!A1:Z1`,
    ]);

    const usersTab = parseTabValues('Users', usersRange?.values ?? []);
    const sessionsValidation = validateTabHeaders('Sessions', sessionsRange?.values?.[0] ?? []);
    if (!sessionsValidation.isValidForReads) {
      throw new SheetsServiceError('Sessions tab schema is invalid.', 503, 'SHEETS_SCHEMA_INVALID');
    }

    const targetRow = usersTab.rows.find(
      (r) => parseSheetString(getCell(r.values, usersTab.validation.headerIndexMap, 'id')) === params.userId,
    );
    if (!targetRow) {
      throw new SheetsServiceError('User record not found during login.', 503, 'USER_ROW_MISSING');
    }

    const headerMap = usersTab.validation.headerIndexMap;
    // Atomic batchUpdate to reset lockout counters and stamp login_terakhir
    await this.client.batchUpdateValues([
      {
        range: cellRange('Users', headerMap, 'gagal_login', targetRow.rowNumber),
        values: [[0]],
      },
      {
        range: cellRange('Users', headerMap, 'terkunci_sampai', targetRow.rowNumber),
        values: [['']],
      },
      {
        range: cellRange('Users', headerMap, 'login_terakhir', targetRow.rowNumber),
        values: [[params.loginTerakhir]],
      },
    ]);

    const sessionRow = buildRowByHeaders(sessionsValidation.headers, {
      id: params.session.id,
      user_id: params.session.user_id,
      dibuat_pada: params.session.dibuat_pada,
      berakhir_pada: params.session.berakhir_pada,
      dicabut_pada: params.session.dicabut_pada,
    });
    await this.client.appendRow('Sessions', sessionRow);
  }

  async revokeSession(sessionId: string, revokedAt: string): Promise<void> {
    const [sessionsRange] = await this.client.batchGetValues([`'Sessions'!A:Z`]);
    const sessionsTab = parseTabValues('Sessions', sessionsRange?.values ?? []);
    const targetRow = sessionsTab.rows.find(
      (r) =>
        parseSheetString(getCell(r.values, sessionsTab.validation.headerIndexMap, 'id')) === sessionId,
    );
    if (!targetRow) return;

    await this.client.batchUpdateValues([
      {
        range: cellRange('Sessions', sessionsTab.validation.headerIndexMap, 'dicabut_pada', targetRow.rowNumber),
        values: [[revokedAt]],
      },
    ]);
  }

  async revokeAllUserSessions(userId: string, revokedAt: string): Promise<number> {
    const [sessionsRange] = await this.client.batchGetValues([`'Sessions'!A:Z`]);
    const sessionsTab = parseTabValues('Sessions', sessionsRange?.values ?? []);
    const headerMap = sessionsTab.validation.headerIndexMap;

    const updates: BatchUpdateValueEntry[] = [];
    for (const row of sessionsTab.rows) {
      const session = mapSessionRow(row.values, headerMap);
      if (session.user_id === userId && !session.dicabut_pada) {
        updates.push({
          range: cellRange('Sessions', headerMap, 'dicabut_pada', row.rowNumber),
          values: [[revokedAt]],
        });
      }
    }

    if (updates.length > 0) {
      await this.client.batchUpdateValues(updates);
    }
    return updates.length;
  }

  /**
   * Atomically updates the user's password hash, clears wajib_ganti_password,
   * and revokes all prior active sessions in a single Sheets batchUpdate call,
   * then appends the fresh session row ONLY after that batchUpdate succeeds.
   */
  async updatePasswordAndRotateSession(params: {
    userId: string;
    newPasswordHash: string;
    revokedAt: string;
    newSession: SessionRecord;
  }): Promise<void> {
    const [usersRange, sessionsRange] = await this.client.batchGetValues([
      `'Users'!A:Z`,
      `'Sessions'!A:Z`,
    ]);

    const usersTab = parseTabValues('Users', usersRange?.values ?? []);
    const sessionsTab = parseTabValues('Sessions', sessionsRange?.values ?? []);

    const userRow = usersTab.rows.find(
      (r) => parseSheetString(getCell(r.values, usersTab.validation.headerIndexMap, 'id')) === params.userId,
    );
    if (!userRow) {
      throw new SheetsServiceError('User record not found.', 503, 'USER_ROW_MISSING');
    }

    const uMap = usersTab.validation.headerIndexMap;
    const sMap = sessionsTab.validation.headerIndexMap;

    const atomicUpdates: BatchUpdateValueEntry[] = [
      {
        range: cellRange('Users', uMap, 'password_hash', userRow.rowNumber),
        values: [[params.newPasswordHash]],
      },
      {
        range: cellRange('Users', uMap, 'wajib_ganti_password', userRow.rowNumber),
        values: [[formatSheetBoolean(false)]],
      },
    ];

    for (const row of sessionsTab.rows) {
      const session = mapSessionRow(row.values, sMap);
      if (session.user_id === params.userId && !session.dicabut_pada) {
        atomicUpdates.push({
          range: cellRange('Sessions', sMap, 'dicabut_pada', row.rowNumber),
          values: [[params.revokedAt]],
        });
      }
    }

    // Step 1: Persist new password hash + clear forced flag + revoke prior sessions atomically
    await this.client.batchUpdateValues(atomicUpdates);

    // Step 2: Only after persistence succeeded, create the fresh session record
    const newSessionRow = buildRowByHeaders(sessionsTab.validation.headers, {
      id: params.newSession.id,
      user_id: params.newSession.user_id,
      dibuat_pada: params.newSession.dibuat_pada,
      berakhir_pada: params.newSession.berakhir_pada,
      dicabut_pada: params.newSession.dicabut_pada,
    });
    await this.client.appendRow('Sessions', newSessionRow);
  }
}
