import crypto from 'crypto';
import {
  aggregateDashboardPeriod,
  calculateEntryMetrics,
  calculateMonthlyMetrics,
  calculatePeriodDeltas,
  checkMon04Warning,
  deriveEntryMonthWib,
  getComparisonPeriod,
  listMonthsInRange,
  toMon04Warning,
  type DashboardAggregationItem,
} from '../../../shared/calc';
import {
  normalizeBrandName,
  normalizeEntryName,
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
  DashboardAvailableBrand,
  DashboardBrandComparisonItem,
  DashboardCostCompositionItem,
  DashboardEntryComparisonItem,
  DashboardMissingRecapDetail,
  DashboardPreviewResponse,
  DashboardRecapBreakdownItem,
  DashboardSeriesPoint,
  EntryCostRecord,
  EntryFilterParams,
  EntryListSummary,
  EntryRecord,
  EntryWithMetrics,
  GlossaryItem,
  GlossaryLiveExamples,
  LiveDashboardResponse,
  Mon04Warning,
  MonthlyFilterParams,
  MonthlyLinkedEntrySummary,
  MonthlyRecapRecord,
  MonthlyRecapWithMetrics,
  OptionRecord,
  PublicUserSummary,
  SessionRecord,
  UserRecord,
  UserRole,
  WorkspaceResetPreview,
  WorkspaceResetResult,
} from '../../../shared/types';
import type {
  CreateEntryRepoParams,
  CreateMonthlyRepoParams,
  DeleteEntryRepoParams,
  DeleteMonthlyRepoParams,
  LiveDashboardQueryParams,
  NuraDataRepository,
  UpdateEntryRepoParams,
  UpdateMonthlyRepoParams,
} from './repository';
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

function parseGoalCodes(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const code = part.trim();
    if (code && !seen.has(code)) {
      seen.add(code);
      result.push(code);
    }
  }
  return result;
}

function mapEntryRow(values: string[], headerMap: Map<string, number>): EntryRecord {
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    brand_id: parseSheetString(getCell(values, headerMap, 'brand_id')),
    tipe: parseSheetString(getCell(values, headerMap, 'tipe')),
    nama: parseSheetString(getCell(values, headerMap, 'nama')),
    tujuan: parseGoalCodes(parseSheetString(getCell(values, headerMap, 'tujuan'))),
    catatan: parseSheetString(getCell(values, headerMap, 'catatan')),
    tanggal_mulai: parseSheetString(getCell(values, headerMap, 'tanggal_mulai')),
    tanggal_selesai: parseSheetString(getCell(values, headerMap, 'tanggal_selesai')),
    revenue: parseSheetInteger(getCell(values, headerMap, 'revenue'), 0),
    jumlah_order: parseSheetInteger(getCell(values, headerMap, 'jumlah_order'), 0),
    margin_snapshot: parseSheetDecimal(getCell(values, headerMap, 'margin_snapshot'), 0),
    dibuat_oleh: parseSheetString(getCell(values, headerMap, 'dibuat_oleh')),
    dibuat_pada: parseSheetString(getCell(values, headerMap, 'dibuat_pada')),
    diubah_oleh: parseSheetString(getCell(values, headerMap, 'diubah_oleh')),
    diubah_pada: parseSheetString(getCell(values, headerMap, 'diubah_pada')),
    dihapus: parseSheetBoolean(getCell(values, headerMap, 'dihapus'), false),
    costs: [],
  };
}

function mapEntryCostRow(values: string[], headerMap: Map<string, number>): EntryCostRecord {
  const kategoriNama = parseSheetString(getCell(values, headerMap, 'kategori_nama'));
  const kategoriNamaEn = parseSheetString(getCell(values, headerMap, 'kategori_nama_en'));
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    entry_id: parseSheetString(getCell(values, headerMap, 'entry_id')),
    kategori_id: parseSheetString(getCell(values, headerMap, 'kategori_id')),
    kategori_nama: kategoriNama,
    kategori_nama_en: kategoriNamaEn || kategoriNama,
    is_ads: parseSheetBoolean(getCell(values, headerMap, 'is_ads'), false),
    nominal: parseSheetInteger(getCell(values, headerMap, 'nominal'), 0),
    dihapus: parseSheetBoolean(getCell(values, headerMap, 'dihapus'), false),
  };
}

function mapMonthlyRow(values: string[], headerMap: Map<string, number>): MonthlyRecapRecord {
  return {
    id: parseSheetString(getCell(values, headerMap, 'id')),
    brand_id: parseSheetString(getCell(values, headerMap, 'brand_id')),
    bulan: parseSheetString(getCell(values, headerMap, 'bulan')),
    total_revenue: parseSheetInteger(getCell(values, headerMap, 'total_revenue'), 0),
    total_order: parseSheetInteger(getCell(values, headerMap, 'total_order'), 0),
    biaya_ads_alwayson: parseSheetInteger(getCell(values, headerMap, 'biaya_ads_alwayson'), 0),
    margin_snapshot: parseSheetDecimal(getCell(values, headerMap, 'margin_snapshot'), 0),
    catatan: parseSheetString(getCell(values, headerMap, 'catatan')),
    dibuat_oleh: parseSheetString(getCell(values, headerMap, 'dibuat_oleh')),
    dibuat_pada: parseSheetString(getCell(values, headerMap, 'dibuat_pada')),
    diubah_oleh: parseSheetString(getCell(values, headerMap, 'diubah_oleh')),
    diubah_pada: parseSheetString(getCell(values, headerMap, 'diubah_pada')),
    dihapus: parseSheetBoolean(getCell(values, headerMap, 'dihapus'), false),
  };
}

function evaluateMon04Warning(params: {
  brandId: string;
  brandNama: string;
  bulan: string;
  activeEntries: readonly EntryRecord[];
  activeMonthlyRecords: readonly MonthlyRecapRecord[];
}): Mon04Warning | null {
  if (!params.bulan) return null;
  const monthly = params.activeMonthlyRecords.find(
    (m) => !m.dihapus && m.brand_id === params.brandId && m.bulan === params.bulan,
  );
  if (!monthly) return null;

  let entriesTotalRevenue = 0;
  for (const entry of params.activeEntries) {
    if (
      !entry.dihapus &&
      entry.brand_id === params.brandId &&
      deriveEntryMonthWib(entry.tanggal_mulai) === params.bulan
    ) {
      entriesTotalRevenue += entry.revenue;
    }
  }

  return toMon04Warning(
    checkMon04Warning({
      brandId: params.brandId,
      brandName: params.brandNama,
      month: params.bulan,
      entriesRevenue: entriesTotalRevenue,
      monthlyRevenue: monthly.total_revenue,
    }),
  );
}

function buildLinkedEntrySummary(
  entry: EntryRecord,
  activeCosts: EntryCostRecord[],
): MonthlyLinkedEntrySummary {
  const entryMetrics = calculateEntryMetrics({
    revenue: entry.revenue,
    jumlah_order: entry.jumlah_order,
    margin_snapshot: entry.margin_snapshot,
    tujuan: entry.tujuan,
    costs: activeCosts,
  });
  return {
    id: entry.id,
    nama: entry.nama,
    tipe: entry.tipe,
    tujuan: entry.tujuan,
    tanggal_mulai: entry.tanggal_mulai,
    tanggal_selesai: entry.tanggal_selesai,
    revenue: entry.revenue,
    jumlah_order: entry.jumlah_order,
    totalBiaya: entryMetrics.totalBiaya,
    biayaAds: entryMetrics.biayaAds,
  };
}

function enrichMonthlyRecapWithMetrics(
  recap: MonthlyRecapRecord,
  linkedEntries: MonthlyLinkedEntrySummary[],
  brandMap: Map<string, BrandRecord>,
): MonthlyRecapWithMetrics {
  const brand = brandMap.get(recap.brand_id);
  const brandNama = brand?.nama ?? recap.brand_id;
  const brandAktif = brand?.aktif ?? false;

  const sortedEntries = [...linkedEntries].sort((a, b) => {
    if (a.tanggal_mulai !== b.tanggal_mulai) {
      return b.tanggal_mulai.localeCompare(a.tanggal_mulai);
    }
    return a.nama.localeCompare(b.nama);
  });

  const metrics = calculateMonthlyMetrics({
    total_revenue: recap.total_revenue,
    total_order: recap.total_order,
    biaya_ads_alwayson: recap.biaya_ads_alwayson,
    margin_snapshot: recap.margin_snapshot,
    entries: sortedEntries,
  });

  const mon04Warning = toMon04Warning(
    checkMon04Warning({
      brandId: recap.brand_id,
      brandName: brandNama,
      month: recap.bulan,
      entriesRevenue: metrics.entriesRevenue,
      monthlyRevenue: recap.total_revenue,
    }),
  );

  return {
    ...recap,
    brand_nama: brandNama,
    brand_aktif: brandAktif,
    entryCount: sortedEntries.length,
    entriesRevenue: metrics.entriesRevenue,
    entriesTotalBiaya: metrics.entriesTotalBiaya,
    entriesBiayaAds: metrics.entriesBiayaAds,
    linkedEntries: sortedEntries,
    metrics,
    mon04Warning,
  };
}

function enrichEntryWithMetrics(
  entry: EntryRecord,
  activeCosts: EntryCostRecord[],
  brandMap: Map<string, BrandRecord>,
): EntryWithMetrics {
  const brand = brandMap.get(entry.brand_id);
  const brandNama = brand?.nama ?? entry.brand_id;
  const brandAktif = brand?.aktif ?? false;
  const bulan = deriveEntryMonthWib(entry.tanggal_mulai);
  const metrics = calculateEntryMetrics({
    revenue: entry.revenue,
    jumlah_order: entry.jumlah_order,
    margin_snapshot: entry.margin_snapshot,
    tujuan: entry.tujuan,
    costs: activeCosts,
  });

  return {
    ...entry,
    brand_nama: brandNama,
    brand_aktif: brandAktif,
    bulan,
    costs: activeCosts,
    metrics,
  };
}

function cellRange(tab: SheetTabName, headerMap: Map<string, number>, col: string, rowNumber: number): string {
  const idx = headerMap.get(col);
  if (idx === undefined) {
    throw new SheetsServiceError(`Missing column ${col} on tab ${tab}.`, 503, 'SHEETS_SCHEMA_INVALID');
  }
  return `'${tab}'!${columnIndexToA1(idx)}${rowNumber}`;
}

const NON_CACHEABLE_TABS = new Set<SheetTabName>(['Users', 'Sessions']);
const WORKSPACE_RESET_TABS: readonly SheetTabName[] = [
  'Brands',
  'Entries',
  'EntryCosts',
  'Monthly',
];
const WORKSPACE_PRESERVED_TABS: readonly SheetTabName[] = [
  'Users',
  'Sessions',
  'Categories',
  'Options',
  'Glossary',
];

export interface GoogleSheetsRepositoryOptions {
  readCacheTtlMs?: number;
  now?: () => number;
}

/**
 * Live Google Sheets API v4 repository implementing NuraDataRepository.
 * Uses batchGet for multi-tab reads, RAW writes, and atomic batchUpdate for related mutations.
 * Never falls back silently to development fixtures on error.
 */
export class GoogleSheetsRepository implements NuraDataRepository {
  readonly mode = 'google_sheets' as const;
  private readonly client: SheetsClientAdapter;
  private readonly readCacheTtlMs: number;
  private readonly clock: () => number;
  private readonly tabCache = new Map<SheetTabName, { expiresAt: number; data: ParsedTabData }>();

  constructor(client: SheetsClientAdapter, options: GoogleSheetsRepositoryOptions = {}) {
    this.client = client;
    this.readCacheTtlMs = options.readCacheTtlMs ?? 10_000;
    this.clock = options.now ?? (() => Date.now());
  }

  invalidateReadCache(tabs?: readonly SheetTabName[]): void {
    if (!tabs || tabs.length === 0) {
      this.tabCache.clear();
      return;
    }
    for (const tab of tabs) {
      this.tabCache.delete(tab);
    }
  }

  private async batchGetParsedTabs(
    tabs: readonly SheetTabName[],
    options: { bypassCache?: boolean } = {},
  ): Promise<Map<SheetTabName, ParsedTabData>> {
    const nowMs = this.clock();
    const result = new Map<SheetTabName, ParsedTabData>();
    const missingTabs: SheetTabName[] = [];

    for (const tab of tabs) {
      const canUseCache =
        !options.bypassCache && this.readCacheTtlMs > 0 && !NON_CACHEABLE_TABS.has(tab);
      if (canUseCache) {
        const cached = this.tabCache.get(tab);
        if (cached && cached.expiresAt > nowMs) {
          result.set(tab, cached.data);
          continue;
        }
      }
      if (!missingTabs.includes(tab)) {
        missingTabs.push(tab);
      }
    }

    if (missingTabs.length > 0) {
      const ranges = missingTabs.map((tab) => `'${tab}'!A:Z`);
      const fetched = await this.client.batchGetValues(ranges);
      missingTabs.forEach((tab, idx) => {
        const parsed = parseTabValues(tab, fetched[idx]?.values ?? []);
        result.set(tab, parsed);
        if (this.readCacheTtlMs > 0 && !NON_CACHEABLE_TABS.has(tab)) {
          this.tabCache.set(tab, {
            expiresAt: nowMs + this.readCacheTtlMs,
            data: parsed,
          });
        }
      });
    }

    return result;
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
    const tabs = await this.batchGetParsedTabs(['Brands', 'Categories', 'Options']);
    const brandsTab = tabs.get('Brands')!;
    const categoriesTab = tabs.get('Categories')!;
    const optionsTab = tabs.get('Options')!;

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
    const tabs = await this.batchGetParsedTabs(['Brands']);
    const tab = tabs.get('Brands')!;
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
    this.invalidateReadCache(['Brands']);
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
    this.invalidateReadCache(['Brands']);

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
    const tabs = await this.batchGetParsedTabs(['Glossary'], { bypassCache: true });
    const tab = tabs.get('Glossary')!;
    return tab.rows
      .map((r) => mapGlossaryRow(r.values, tab.validation.headerIndexMap))
      .filter((item) => Boolean(item.id) && item.aktif && (!publicOnly || item.tampil_publik))
      .sort((a, b) => a.urutan - b.urutan);
  }

  /**
   * ENC-03: Computes real "Example from Your Data" metrics strictly from the latest active
   * Monthly recap and latest active Entry using shared/calc.ts. Returns null when no records exist.
   */
  async getGlossaryLiveExamples(): Promise<GlossaryLiveExamples | null> {
    const tabs = await this.batchGetParsedTabs(['Monthly', 'Entries', 'EntryCosts', 'Brands']);
    const monthlyTab = tabs.get('Monthly')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const brandsTab = tabs.get('Brands')!;

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const activeCostsByEntryId = new Map<string, EntryCostRecord[]>();
    for (const r of costsTab.rows) {
      const c = mapEntryCostRow(r.values, costsTab.validation.headerIndexMap);
      if (!c.id || !c.entry_id || c.dihapus) continue;
      const list = activeCostsByEntryId.get(c.entry_id) ?? [];
      list.push(c);
      activeCostsByEntryId.set(c.entry_id, list);
    }

    const activeEntries = entriesTab.rows
      .map((r) => mapEntryRow(r.values, entriesTab.validation.headerIndexMap))
      .filter((e) => Boolean(e.id) && !e.dihapus)
      .map((e) => enrichEntryWithMetrics(e, activeCostsByEntryId.get(e.id) ?? [], brandMap))
      .sort((a, b) => {
        if (a.tanggal_mulai !== b.tanggal_mulai) {
          return b.tanggal_mulai.localeCompare(a.tanggal_mulai);
        }
        return b.dibuat_pada.localeCompare(a.dibuat_pada);
      });

    const activeMonthly = monthlyTab.rows
      .map((r) => mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap))
      .filter((m) => Boolean(m.id) && !m.dihapus)
      .sort((a, b) => {
        if (a.bulan !== b.bulan) return b.bulan.localeCompare(a.bulan);
        return b.dibuat_pada.localeCompare(a.dibuat_pada);
      });

    if (activeMonthly.length === 0 && activeEntries.length === 0) {
      return null;
    }

    let latestMonthly: GlossaryLiveExamples['latestMonthly'] = null;
    if (activeMonthly.length > 0) {
      const topMonthly = activeMonthly[0];
      const linked = activeEntries
        .filter((e) => e.brand_id === topMonthly.brand_id && e.bulan === topMonthly.bulan)
        .map((e) => ({
          revenue: e.revenue,
          totalBiaya: e.metrics.totalBiaya,
          biayaAds: e.metrics.biayaAds,
        }));
      const metrics = calculateMonthlyMetrics({
        total_revenue: topMonthly.total_revenue,
        total_order: topMonthly.total_order,
        biaya_ads_alwayson: topMonthly.biaya_ads_alwayson,
        margin_snapshot: topMonthly.margin_snapshot,
        entries: linked,
      });
      latestMonthly = {
        id: topMonthly.id,
        brandId: topMonthly.brand_id,
        brandNama: brandMap.get(topMonthly.brand_id)?.nama ?? topMonthly.brand_id,
        bulan: topMonthly.bulan,
        marginSnapshot: topMonthly.margin_snapshot,
        revenue: topMonthly.total_revenue,
        totalOrder: topMonthly.total_order,
        biayaAdsAlwaysOn: topMonthly.biaya_ads_alwayson,
        totalBiaya: metrics.totalBiaya,
        biayaAds: metrics.biayaAds,
        roasGabungan: metrics.roasGabungan,
        beRoasGabungan: metrics.beRoasGabungan,
        mer: metrics.mer,
        roi: metrics.roi,
        cpa: metrics.cpa,
        aov: metrics.aov,
        sdk: metrics.sdk,
        sdkPercent: metrics.sdkPercent,
        lh: metrics.lh,
      };
    }

    let latestEntry: GlossaryLiveExamples['latestEntry'] = null;
    if (activeEntries.length > 0) {
      const topEntry = activeEntries[0];
      latestEntry = {
        id: topEntry.id,
        nama: topEntry.nama,
        brandNama: topEntry.brand_nama,
        bulan: topEntry.bulan,
        marginSnapshot: topEntry.margin_snapshot,
        revenue: topEntry.revenue,
        jumlahOrder: topEntry.jumlah_order,
        totalBiaya: topEntry.metrics.totalBiaya,
        biayaAds: topEntry.metrics.biayaAds,
        roas: topEntry.metrics.roas,
        beRoas: topEntry.metrics.beRoas,
        roi: topEntry.metrics.roi,
        cpa: topEntry.metrics.cpa,
        aov: topEntry.metrics.aov,
        sdk: topEntry.metrics.sdk,
        sdkPercent: topEntry.metrics.sdkPercent,
        lh: topEntry.metrics.labaSetelahHpp,
      };
    }

    return { latestMonthly, latestEntry };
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

  // ---------------------------------------------------------------------------
  // Phase 03: Campaign/Event Entries & EntryCosts CRUD + MON-04 Warning
  // ---------------------------------------------------------------------------

  private async appendCostRows(rows: Array<Array<string | number>>): Promise<void> {
    if (rows.length === 0) return;
    if (this.client.appendRows) {
      await this.client.appendRows('EntryCosts', rows);
      return;
    }
    for (const row of rows) {
      await this.client.appendRow('EntryCosts', row);
    }
  }

  async listEntries(filters: EntryFilterParams = {}): Promise<{
    entries: EntryWithMetrics[];
    summary: EntryListSummary;
  }> {
    const tabs = await this.batchGetParsedTabs(['Entries', 'EntryCosts', 'Brands']);
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const brandsTab = tabs.get('Brands')!;

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const activeCostsByEntryId = new Map<string, EntryCostRecord[]>();
    for (const r of costsTab.rows) {
      const c = mapEntryCostRow(r.values, costsTab.validation.headerIndexMap);
      if (!c.id || !c.entry_id || c.dihapus) continue;
      const list = activeCostsByEntryId.get(c.entry_id) ?? [];
      list.push(c);
      activeCostsByEntryId.set(c.entry_id, list);
    }

    const searchLower = filters.search?.trim().toLowerCase() ?? '';
    const enriched: EntryWithMetrics[] = [];

    for (const r of entriesTab.rows) {
      const entry = mapEntryRow(r.values, entriesTab.validation.headerIndexMap);
      if (!entry.id || entry.dihapus) continue;

      const costs = activeCostsByEntryId.get(entry.id) ?? [];
      const item = enrichEntryWithMetrics(entry, costs, brandMap);

      if (filters.brandId && filters.brandId !== 'all' && item.brand_id !== filters.brandId) {
        continue;
      }
      if (filters.month && item.bulan !== filters.month) {
        continue;
      }
      if (filters.tipe && filters.tipe !== 'all' && item.tipe !== filters.tipe) {
        continue;
      }
      if (filters.tujuan && filters.tujuan !== 'all' && !item.tujuan.includes(filters.tujuan)) {
        continue;
      }
      if (searchLower && !item.nama.toLowerCase().includes(searchLower)) {
        continue;
      }

      enriched.push(item);
    }

    enriched.sort((a, b) => {
      if (a.tanggal_mulai !== b.tanggal_mulai) {
        return b.tanggal_mulai.localeCompare(a.tanggal_mulai);
      }
      if (a.dibuat_pada !== b.dibuat_pada) {
        return b.dibuat_pada.localeCompare(a.dibuat_pada);
      }
      return b.id.localeCompare(a.id);
    });

    const summary: EntryListSummary = {
      totalEntries: enriched.length,
      totalRevenue: enriched.reduce((sum, e) => sum + e.revenue, 0),
      totalBiaya: enriched.reduce((sum, e) => sum + e.metrics.totalBiaya, 0),
    };

    return { entries: enriched, summary };
  }

  async getEntryById(id: string): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null> {
    const tabs = await this.batchGetParsedTabs(['Entries', 'EntryCosts', 'Brands', 'Monthly']);
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const brandsTab = tabs.get('Brands')!;
    const monthlyTab = tabs.get('Monthly')!;

    const allEntries = entriesTab.rows
      .map((r) => mapEntryRow(r.values, entriesTab.validation.headerIndexMap))
      .filter((e) => Boolean(e.id));

    const matching = allEntries.filter((e) => e.id === id && !e.dihapus);
    if (matching.length === 0) return null;
    if (matching.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this entry ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = matching[0];

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const activeCosts = costsTab.rows
      .map((r) => mapEntryCostRow(r.values, costsTab.validation.headerIndexMap))
      .filter((c) => c.id && c.entry_id === target.id && !c.dihapus);

    const activeMonthlyRecords = monthlyTab.rows
      .map((r) => mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap))
      .filter((m) => m.id && !m.dihapus);

    const enriched = enrichEntryWithMetrics(target, activeCosts, brandMap);
    const activeEntries = allEntries.filter((e) => !e.dihapus);

    const mon04Warning = evaluateMon04Warning({
      brandId: enriched.brand_id,
      brandNama: enriched.brand_nama,
      bulan: enriched.bulan,
      activeEntries,
      activeMonthlyRecords,
    });

    return { entry: enriched, mon04Warning };
  }

  async createEntry(params: CreateEntryRepoParams): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    const tabs = await this.batchGetParsedTabs(
      ['Brands', 'Categories', 'Options', 'Entries', 'EntryCosts', 'Monthly'],
      { bypassCache: true },
    );

    const brandsTab = tabs.get('Brands')!;
    const categoriesTab = tabs.get('Categories')!;
    const optionsTab = tabs.get('Options')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const monthlyTab = tabs.get('Monthly')!;

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const brand = brandMap.get(params.brand_id);
    if (!brand || !brand.aktif) {
      throw new SheetsServiceError(
        'Selected brand does not exist or is inactive.',
        400,
        'INVALID_BRAND',
      );
    }

    const activeOptions = optionsTab.rows
      .map((r) => mapOptionRow(r.values, optionsTab.validation.headerIndexMap))
      .filter((o) => o.id && o.aktif);

    const validTipeCodes = new Set(
      activeOptions.filter((o) => o.jenis === 'tipe').map((o) => o.kode),
    );
    if (!validTipeCodes.has(params.tipe)) {
      throw new SheetsServiceError(
        'Selected entry type is invalid or inactive.',
        400,
        'INVALID_OPTION',
      );
    }

    const validTujuanCodes = new Set(
      activeOptions.filter((o) => o.jenis === 'tujuan').map((o) => o.kode),
    );
    for (const goal of params.tujuan) {
      if (!validTujuanCodes.has(goal)) {
        throw new SheetsServiceError(
          `Selected goal "${goal}" is invalid or inactive.`,
          400,
          'INVALID_OPTION',
        );
      }
    }

    const categoryMap = new Map<string, CategoryRecord>();
    for (const r of categoriesTab.rows) {
      const c = mapCategoryRow(r.values, categoriesTab.validation.headerIndexMap);
      if (c.id) categoryMap.set(c.id, c);
    }

    const newCostRecords: EntryCostRecord[] = [];
    for (const item of params.costs) {
      const cat = categoryMap.get(item.kategori_id);
      if (!cat || !cat.aktif) {
        throw new SheetsServiceError(
          'One or more selected cost categories are invalid or inactive.',
          400,
          'INVALID_CATEGORY',
        );
      }
      newCostRecords.push({
        id: crypto.randomUUID(),
        entry_id: params.id,
        kategori_id: cat.id,
        kategori_nama: cat.nama,
        kategori_nama_en: cat.nama_en || cat.nama,
        is_ads: cat.is_ads,
        nominal: item.nominal,
        dihapus: false,
      });
    }

    const existingEntries = entriesTab.rows
      .map((r) => mapEntryRow(r.values, entriesTab.validation.headerIndexMap))
      .filter((e) => Boolean(e.id));

    if (existingEntries.some((e) => e.id === params.id)) {
      throw new SheetsServiceError(
        'Duplicate entry identifier detected.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const marginSnapshot = roundMarginDecimal(brand.margin);
    const createdEntry: EntryRecord = {
      id: params.id,
      brand_id: brand.id,
      tipe: params.tipe,
      nama: normalizeEntryName(params.nama),
      tujuan: [...params.tujuan],
      catatan: params.catatan,
      tanggal_mulai: params.tanggal_mulai,
      tanggal_selesai: params.tanggal_selesai,
      revenue: params.revenue,
      jumlah_order: params.jumlah_order,
      margin_snapshot: marginSnapshot,
      dibuat_oleh: params.actorUsername,
      dibuat_pada: params.nowIso,
      diubah_oleh: params.actorUsername,
      diubah_pada: params.nowIso,
      dihapus: false,
      costs: newCostRecords,
    };

    const entryRow = buildRowByHeaders(entriesTab.validation.headers, {
      id: createdEntry.id,
      brand_id: createdEntry.brand_id,
      tipe: createdEntry.tipe,
      nama: createdEntry.nama,
      tujuan: createdEntry.tujuan.join(','),
      catatan: createdEntry.catatan,
      tanggal_mulai: createdEntry.tanggal_mulai,
      tanggal_selesai: createdEntry.tanggal_selesai,
      revenue: createdEntry.revenue,
      jumlah_order: createdEntry.jumlah_order,
      margin_snapshot: createdEntry.margin_snapshot,
      dibuat_oleh: createdEntry.dibuat_oleh,
      dibuat_pada: createdEntry.dibuat_pada,
      diubah_oleh: createdEntry.diubah_oleh,
      diubah_pada: createdEntry.diubah_pada,
      dihapus: createdEntry.dihapus,
    });

    await this.client.appendRow('Entries', entryRow);

    if (newCostRecords.length > 0) {
      const costRows = newCostRecords.map((c) =>
        buildRowByHeaders(costsTab.validation.headers, {
          id: c.id,
          entry_id: c.entry_id,
          kategori_id: c.kategori_id,
          kategori_nama: c.kategori_nama,
          is_ads: c.is_ads,
          nominal: c.nominal,
          dihapus: c.dihapus,
          kategori_nama_en: c.kategori_nama_en ?? c.kategori_nama,
        }),
      );
      await this.appendCostRows(costRows);
    }

    this.invalidateReadCache(['Entries', 'EntryCosts']);

    const enriched = enrichEntryWithMetrics(createdEntry, newCostRecords, brandMap);
    const activeMonthlyRecords = monthlyTab.rows
      .map((r) => mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap))
      .filter((m) => m.id && !m.dihapus);

    const activeEntriesIncludingNew = [
      ...existingEntries.filter((e) => !e.dihapus),
      createdEntry,
    ];

    const mon04Warning = evaluateMon04Warning({
      brandId: enriched.brand_id,
      brandNama: enriched.brand_nama,
      bulan: enriched.bulan,
      activeEntries: activeEntriesIncludingNew,
      activeMonthlyRecords,
    });

    return { entry: enriched, mon04Warning };
  }

  async updateEntry(params: UpdateEntryRepoParams): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    const tabs = await this.batchGetParsedTabs(
      ['Brands', 'Categories', 'Options', 'Entries', 'EntryCosts', 'Monthly'],
      { bypassCache: true },
    );

    const brandsTab = tabs.get('Brands')!;
    const categoriesTab = tabs.get('Categories')!;
    const optionsTab = tabs.get('Options')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const monthlyTab = tabs.get('Monthly')!;

    const eMap = entriesTab.validation.headerIndexMap;
    const cMap = costsTab.validation.headerIndexMap;

    const mappedEntries = entriesTab.rows.map((r) => ({
      rowNumber: r.rowNumber,
      entry: mapEntryRow(r.values, eMap),
    }));

    const targetMatches = mappedEntries.filter(
      (item) => item.entry.id === params.id && !item.entry.dihapus,
    );
    if (targetMatches.length === 0) {
      throw new SheetsServiceError('Entry not found.', 404, 'ENTRY_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this entry ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    const current = target.entry;

    if (current.diubah_pada !== params.expectedUpdatedAt) {
      throw new SheetsServiceError(
        'Entry data was updated by someone else. Reload the latest data and try again.',
        409,
        'STALE_UPDATE_CONFLICT',
      );
    }

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    // PRD 4.4 Margin snapshot rule on Edit:
    // - Same brand_id: preserve existing margin_snapshot (even if brand margin changed or brand deactivated)
    // - Changed brand_id: new brand MUST be active and margin_snapshot updates to new brand's current margin
    let nextMarginSnapshot = current.margin_snapshot;
    if (params.brand_id !== current.brand_id) {
      const nextBrand = brandMap.get(params.brand_id);
      if (!nextBrand || !nextBrand.aktif) {
        throw new SheetsServiceError(
          'Selected brand does not exist or is inactive.',
          400,
          'INVALID_BRAND',
        );
      }
      nextMarginSnapshot = roundMarginDecimal(nextBrand.margin);
    }

    const activeOptions = optionsTab.rows
      .map((r) => mapOptionRow(r.values, optionsTab.validation.headerIndexMap))
      .filter((o) => o.id && o.aktif);

    const validTipeCodes = new Set(
      activeOptions.filter((o) => o.jenis === 'tipe').map((o) => o.kode),
    );
    if (params.tipe !== current.tipe && !validTipeCodes.has(params.tipe)) {
      throw new SheetsServiceError(
        'Selected entry type is invalid or inactive.',
        400,
        'INVALID_OPTION',
      );
    }

    const validTujuanCodes = new Set(
      activeOptions.filter((o) => o.jenis === 'tujuan').map((o) => o.kode),
    );
    const currentTujuanSet = new Set(current.tujuan);
    for (const goal of params.tujuan) {
      if (!currentTujuanSet.has(goal) && !validTujuanCodes.has(goal)) {
        throw new SheetsServiceError(
          `Selected goal "${goal}" is invalid or inactive.`,
          400,
          'INVALID_OPTION',
        );
      }
    }

    const categoryMap = new Map<string, CategoryRecord>();
    for (const r of categoriesTab.rows) {
      const c = mapCategoryRow(r.values, categoriesTab.validation.headerIndexMap);
      if (c.id) categoryMap.set(c.id, c);
    }

    const previousActiveCostRows = costsTab.rows
      .map((r) => ({ rowNumber: r.rowNumber, cost: mapEntryCostRow(r.values, cMap) }))
      .filter((item) => item.cost.entry_id === current.id && !item.cost.dihapus);

    const previousSnapshotByCatId = new Map<string, EntryCostRecord>();
    for (const item of previousActiveCostRows) {
      if (!previousSnapshotByCatId.has(item.cost.kategori_id)) {
        previousSnapshotByCatId.set(item.cost.kategori_id, item.cost);
      }
    }

    const newCostRecords: EntryCostRecord[] = [];
    for (const item of params.costs) {
      const cat = categoryMap.get(item.kategori_id);
      const prevSnapshot = previousSnapshotByCatId.get(item.kategori_id);

      if (cat && cat.aktif) {
        newCostRecords.push({
          id: crypto.randomUUID(),
          entry_id: current.id,
          kategori_id: cat.id,
          kategori_nama: cat.nama,
          kategori_nama_en: cat.nama_en || cat.nama,
          is_ads: cat.is_ads,
          nominal: item.nominal,
          dihapus: false,
        });
      } else if (prevSnapshot) {
        // Unchanged category ID that was later deactivated: preserve existing snapshot
        newCostRecords.push({
          id: crypto.randomUUID(),
          entry_id: current.id,
          kategori_id: prevSnapshot.kategori_id,
          kategori_nama: prevSnapshot.kategori_nama,
          kategori_nama_en: prevSnapshot.kategori_nama_en || prevSnapshot.kategori_nama,
          is_ads: prevSnapshot.is_ads,
          nominal: item.nominal,
          dihapus: false,
        });
      } else {
        throw new SheetsServiceError(
          'One or more selected cost categories are invalid or inactive.',
          400,
          'INVALID_CATEGORY',
        );
      }
    }

    const updatedEntry: EntryRecord = {
      ...current,
      brand_id: params.brand_id,
      tipe: params.tipe,
      nama: normalizeEntryName(params.nama),
      tujuan: [...params.tujuan],
      catatan: params.catatan,
      tanggal_mulai: params.tanggal_mulai,
      tanggal_selesai: params.tanggal_selesai,
      revenue: params.revenue,
      jumlah_order: params.jumlah_order,
      margin_snapshot: nextMarginSnapshot,
      diubah_oleh: params.actorUsername,
      diubah_pada: params.nowIso,
      costs: newCostRecords,
    };

    const batchUpdates: BatchUpdateValueEntry[] = [
      { range: cellRange('Entries', eMap, 'brand_id', target.rowNumber), values: [[updatedEntry.brand_id]] },
      { range: cellRange('Entries', eMap, 'tipe', target.rowNumber), values: [[updatedEntry.tipe]] },
      { range: cellRange('Entries', eMap, 'nama', target.rowNumber), values: [[updatedEntry.nama]] },
      { range: cellRange('Entries', eMap, 'tujuan', target.rowNumber), values: [[updatedEntry.tujuan.join(',')]] },
      { range: cellRange('Entries', eMap, 'catatan', target.rowNumber), values: [[updatedEntry.catatan]] },
      { range: cellRange('Entries', eMap, 'tanggal_mulai', target.rowNumber), values: [[updatedEntry.tanggal_mulai]] },
      { range: cellRange('Entries', eMap, 'tanggal_selesai', target.rowNumber), values: [[updatedEntry.tanggal_selesai]] },
      { range: cellRange('Entries', eMap, 'revenue', target.rowNumber), values: [[updatedEntry.revenue]] },
      { range: cellRange('Entries', eMap, 'jumlah_order', target.rowNumber), values: [[updatedEntry.jumlah_order]] },
      { range: cellRange('Entries', eMap, 'margin_snapshot', target.rowNumber), values: [[updatedEntry.margin_snapshot]] },
      { range: cellRange('Entries', eMap, 'diubah_oleh', target.rowNumber), values: [[updatedEntry.diubah_oleh]] },
      { range: cellRange('Entries', eMap, 'diubah_pada', target.rowNumber), values: [[updatedEntry.diubah_pada]] },
    ];

    // Soft-delete previous active EntryCosts rows in the same batched update
    for (const prev of previousActiveCostRows) {
      batchUpdates.push({
        range: cellRange('EntryCosts', cMap, 'dihapus', prev.rowNumber),
        values: [[formatSheetBoolean(true)]],
      });
    }

    await this.client.batchUpdateValues(batchUpdates);

    if (newCostRecords.length > 0) {
      const costRows = newCostRecords.map((c) =>
        buildRowByHeaders(costsTab.validation.headers, {
          id: c.id,
          entry_id: c.entry_id,
          kategori_id: c.kategori_id,
          kategori_nama: c.kategori_nama,
          is_ads: c.is_ads,
          nominal: c.nominal,
          dihapus: c.dihapus,
          kategori_nama_en: c.kategori_nama_en ?? c.kategori_nama,
        }),
      );
      await this.appendCostRows(costRows);
    }

    this.invalidateReadCache(['Entries', 'EntryCosts']);

    const enriched = enrichEntryWithMetrics(updatedEntry, newCostRecords, brandMap);
    const activeMonthlyRecords = monthlyTab.rows
      .map((r) => mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap))
      .filter((m) => m.id && !m.dihapus);

    const activeEntriesAfterUpdate = mappedEntries
      .map((item) => (item.entry.id === updatedEntry.id ? updatedEntry : item.entry))
      .filter((e) => e.id && !e.dihapus);

    const mon04Warning = evaluateMon04Warning({
      brandId: enriched.brand_id,
      brandNama: enriched.brand_nama,
      bulan: enriched.bulan,
      activeEntries: activeEntriesAfterUpdate,
      activeMonthlyRecords,
    });

    return { entry: enriched, mon04Warning };
  }

  async deleteEntry(params: DeleteEntryRepoParams): Promise<{
    id: string;
    deletedCostRows: number;
  }> {
    const tabs = await this.batchGetParsedTabs(['Entries', 'EntryCosts'], { bypassCache: true });
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const eMap = entriesTab.validation.headerIndexMap;
    const cMap = costsTab.validation.headerIndexMap;

    const targetMatches = entriesTab.rows
      .map((r) => ({ rowNumber: r.rowNumber, entry: mapEntryRow(r.values, eMap) }))
      .filter((item) => item.entry.id === params.id && !item.entry.dihapus);

    if (targetMatches.length === 0) {
      throw new SheetsServiceError('Entry not found.', 404, 'ENTRY_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this entry ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    if (params.expectedUpdatedAt !== undefined && target.entry.diubah_pada !== params.expectedUpdatedAt) {
      throw new SheetsServiceError(
        'Entry data was updated by someone else. Reload the latest data and try again.',
        409,
        'STALE_UPDATE_CONFLICT',
      );
    }

    const updates: BatchUpdateValueEntry[] = [
      {
        range: cellRange('Entries', eMap, 'dihapus', target.rowNumber),
        values: [[formatSheetBoolean(true)]],
      },
      {
        range: cellRange('Entries', eMap, 'diubah_oleh', target.rowNumber),
        values: [[params.actorUsername]],
      },
      {
        range: cellRange('Entries', eMap, 'diubah_pada', target.rowNumber),
        values: [[params.nowIso]],
      },
    ];

    let deletedCostRows = 0;
    for (const r of costsTab.rows) {
      const cost = mapEntryCostRow(r.values, cMap);
      if (cost.entry_id === params.id && !cost.dihapus) {
        updates.push({
          range: cellRange('EntryCosts', cMap, 'dihapus', r.rowNumber),
          values: [[formatSheetBoolean(true)]],
        });
        deletedCostRows += 1;
      }
    }

    await this.client.batchUpdateValues(updates);
    this.invalidateReadCache(['Entries', 'EntryCosts']);

    return { id: params.id, deletedCostRows };
  }

  // ---------------------------------------------------------------------------
  // Phase 04: Monthly Recap CRUD + Monthly Calculations + MON-03 & MON-04
  // ---------------------------------------------------------------------------

  private buildActiveLinkedEntriesMap(
    entriesTab: ParsedTabData,
    costsTab: ParsedTabData,
  ): Map<string, MonthlyLinkedEntrySummary[]> {
    const activeCostsByEntryId = new Map<string, EntryCostRecord[]>();
    for (const r of costsTab.rows) {
      const c = mapEntryCostRow(r.values, costsTab.validation.headerIndexMap);
      if (!c.id || !c.entry_id || c.dihapus) continue;
      const list = activeCostsByEntryId.get(c.entry_id) ?? [];
      list.push(c);
      activeCostsByEntryId.set(c.entry_id, list);
    }

    const grouped = new Map<string, MonthlyLinkedEntrySummary[]>();
    for (const r of entriesTab.rows) {
      const entry = mapEntryRow(r.values, entriesTab.validation.headerIndexMap);
      if (!entry.id || entry.dihapus) continue;
      const bulan = deriveEntryMonthWib(entry.tanggal_mulai);
      if (!bulan) continue;
      const key = `${entry.brand_id}::${bulan}`;
      const costs = activeCostsByEntryId.get(entry.id) ?? [];
      const summary = buildLinkedEntrySummary(entry, costs);
      const list = grouped.get(key) ?? [];
      list.push(summary);
      grouped.set(key, list);
    }

    return grouped;
  }

  async listMonthlyRecaps(filters: MonthlyFilterParams = {}): Promise<MonthlyRecapWithMetrics[]> {
    const tabs = await this.batchGetParsedTabs(['Monthly', 'Entries', 'EntryCosts', 'Brands']);
    const monthlyTab = tabs.get('Monthly')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const brandsTab = tabs.get('Brands')!;

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const linkedEntriesMap = this.buildActiveLinkedEntriesMap(entriesTab, costsTab);

    const recaps: MonthlyRecapWithMetrics[] = [];
    for (const r of monthlyTab.rows) {
      const recap = mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap);
      if (!recap.id || recap.dihapus) continue;

      if (filters.brandId && filters.brandId !== 'all' && recap.brand_id !== filters.brandId) {
        continue;
      }
      if (filters.month && recap.bulan !== filters.month) {
        continue;
      }
      if (filters.year && !recap.bulan.startsWith(`${filters.year}-`)) {
        continue;
      }

      const linked = linkedEntriesMap.get(`${recap.brand_id}::${recap.bulan}`) ?? [];
      recaps.push(enrichMonthlyRecapWithMetrics(recap, linked, brandMap));
    }

    recaps.sort((a, b) => {
      if (a.bulan !== b.bulan) {
        return b.bulan.localeCompare(a.bulan);
      }
      return a.brand_nama.localeCompare(b.brand_nama);
    });

    return recaps;
  }

  async getMonthlyRecapById(id: string): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null> {
    const tabs = await this.batchGetParsedTabs(['Monthly', 'Entries', 'EntryCosts', 'Brands']);
    const monthlyTab = tabs.get('Monthly')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const brandsTab = tabs.get('Brands')!;

    const matching = monthlyTab.rows
      .map((r) => mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap))
      .filter((m) => m.id === id && !m.dihapus);

    if (matching.length === 0) return null;
    if (matching.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this monthly recap ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = matching[0];

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const linkedEntriesMap = this.buildActiveLinkedEntriesMap(entriesTab, costsTab);
    const linked = linkedEntriesMap.get(`${target.brand_id}::${target.bulan}`) ?? [];
    const enriched = enrichMonthlyRecapWithMetrics(target, linked, brandMap);

    return { recap: enriched, mon04Warning: enriched.mon04Warning };
  }

  async createMonthlyRecap(params: CreateMonthlyRepoParams): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    const tabs = await this.batchGetParsedTabs(
      ['Brands', 'Monthly', 'Entries', 'EntryCosts'],
      { bypassCache: true },
    );

    const brandsTab = tabs.get('Brands')!;
    const monthlyTab = tabs.get('Monthly')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const brand = brandMap.get(params.brand_id);
    if (!brand || !brand.aktif) {
      throw new SheetsServiceError(
        'Selected brand does not exist or is inactive.',
        400,
        'INVALID_BRAND',
      );
    }

    const existingRecaps = monthlyTab.rows
      .map((r) => mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap))
      .filter((m) => Boolean(m.id));

    if (existingRecaps.some((m) => m.id === params.id)) {
      throw new SheetsServiceError(
        'Duplicate monthly recap identifier detected.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    // MON-03: Enforce unique active (brand_id, bulan)
    const duplicateActive = existingRecaps.some(
      (m) => !m.dihapus && m.brand_id === params.brand_id && m.bulan === params.bulan,
    );
    if (duplicateActive) {
      throw new SheetsServiceError(
        'An active monthly recap already exists for this brand and month.',
        409,
        'DUPLICATE_MONTHLY_RECAP',
      );
    }

    const created: MonthlyRecapRecord = {
      id: params.id,
      brand_id: brand.id,
      bulan: params.bulan,
      total_revenue: params.total_revenue,
      total_order: params.total_order,
      biaya_ads_alwayson: params.biaya_ads_alwayson,
      margin_snapshot: roundMarginDecimal(brand.margin),
      catatan: params.catatan,
      dibuat_oleh: params.actorUsername,
      dibuat_pada: params.nowIso,
      diubah_oleh: params.actorUsername,
      diubah_pada: params.nowIso,
      dihapus: false,
    };

    const row = buildRowByHeaders(monthlyTab.validation.headers, {
      id: created.id,
      brand_id: created.brand_id,
      bulan: created.bulan,
      total_revenue: created.total_revenue,
      total_order: created.total_order,
      biaya_ads_alwayson: created.biaya_ads_alwayson,
      margin_snapshot: created.margin_snapshot,
      catatan: created.catatan,
      dibuat_oleh: created.dibuat_oleh,
      dibuat_pada: created.dibuat_pada,
      diubah_oleh: created.diubah_oleh,
      diubah_pada: created.diubah_pada,
      dihapus: created.dihapus,
    });

    await this.client.appendRow('Monthly', row);
    this.invalidateReadCache(['Monthly']);

    const linkedEntriesMap = this.buildActiveLinkedEntriesMap(entriesTab, costsTab);
    const linked = linkedEntriesMap.get(`${created.brand_id}::${created.bulan}`) ?? [];
    const enriched = enrichMonthlyRecapWithMetrics(created, linked, brandMap);

    return { recap: enriched, mon04Warning: enriched.mon04Warning };
  }

  async updateMonthlyRecap(params: UpdateMonthlyRepoParams): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    const tabs = await this.batchGetParsedTabs(
      ['Brands', 'Monthly', 'Entries', 'EntryCosts'],
      { bypassCache: true },
    );

    const brandsTab = tabs.get('Brands')!;
    const monthlyTab = tabs.get('Monthly')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const mMap = monthlyTab.validation.headerIndexMap;

    const targetMatches = monthlyTab.rows
      .map((r) => ({ rowNumber: r.rowNumber, recap: mapMonthlyRow(r.values, mMap) }))
      .filter((item) => item.recap.id === params.id && !item.recap.dihapus);

    if (targetMatches.length === 0) {
      throw new SheetsServiceError('Monthly recap not found.', 404, 'MONTHLY_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this monthly recap ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    const current = target.recap;

    if (current.diubah_pada !== params.expectedUpdatedAt) {
      throw new SheetsServiceError(
        'Monthly recap was updated by someone else. Reload the latest data and try again.',
        409,
        'STALE_UPDATE_CONFLICT',
      );
    }

    // Preserve brand_id, bulan, and margin_snapshot immutably
    const updated: MonthlyRecapRecord = {
      ...current,
      total_revenue: params.total_revenue,
      total_order: params.total_order,
      biaya_ads_alwayson: params.biaya_ads_alwayson,
      catatan: params.catatan,
      diubah_oleh: params.actorUsername,
      diubah_pada: params.nowIso,
    };

    const updates: BatchUpdateValueEntry[] = [
      { range: cellRange('Monthly', mMap, 'total_revenue', target.rowNumber), values: [[updated.total_revenue]] },
      { range: cellRange('Monthly', mMap, 'total_order', target.rowNumber), values: [[updated.total_order]] },
      { range: cellRange('Monthly', mMap, 'biaya_ads_alwayson', target.rowNumber), values: [[updated.biaya_ads_alwayson]] },
      { range: cellRange('Monthly', mMap, 'catatan', target.rowNumber), values: [[updated.catatan]] },
      { range: cellRange('Monthly', mMap, 'diubah_oleh', target.rowNumber), values: [[updated.diubah_oleh]] },
      { range: cellRange('Monthly', mMap, 'diubah_pada', target.rowNumber), values: [[updated.diubah_pada]] },
    ];

    await this.client.batchUpdateValues(updates);
    this.invalidateReadCache(['Monthly']);

    const brandMap = new Map<string, BrandRecord>();
    for (const r of brandsTab.rows) {
      const b = mapBrandRow(r.values, brandsTab.validation.headerIndexMap);
      if (b.id) brandMap.set(b.id, b);
    }

    const linkedEntriesMap = this.buildActiveLinkedEntriesMap(entriesTab, costsTab);
    const linked = linkedEntriesMap.get(`${updated.brand_id}::${updated.bulan}`) ?? [];
    const enriched = enrichMonthlyRecapWithMetrics(updated, linked, brandMap);

    return { recap: enriched, mon04Warning: enriched.mon04Warning };
  }

  async deleteMonthlyRecap(params: DeleteMonthlyRepoParams): Promise<{ id: string }> {
    const tabs = await this.batchGetParsedTabs(['Monthly'], { bypassCache: true });
    const monthlyTab = tabs.get('Monthly')!;
    const mMap = monthlyTab.validation.headerIndexMap;

    const targetMatches = monthlyTab.rows
      .map((r) => ({ rowNumber: r.rowNumber, recap: mapMonthlyRow(r.values, mMap) }))
      .filter((item) => item.recap.id === params.id && !item.recap.dihapus);

    if (targetMatches.length === 0) {
      throw new SheetsServiceError('Monthly recap not found.', 404, 'MONTHLY_NOT_FOUND');
    }
    if (targetMatches.length > 1) {
      throw new SheetsServiceError(
        'Multiple spreadsheet rows share this monthly recap ID. Resolve the duplicate in Google Sheets first.',
        409,
        'DATA_INTEGRITY_CONFLICT',
      );
    }

    const target = targetMatches[0];
    if (params.expectedUpdatedAt !== undefined && target.recap.diubah_pada !== params.expectedUpdatedAt) {
      throw new SheetsServiceError(
        'Monthly recap was updated by someone else. Reload the latest data and try again.',
        409,
        'STALE_UPDATE_CONFLICT',
      );
    }

    // Soft-delete ONLY the Monthly row; never touches Entries or EntryCosts
    await this.client.batchUpdateValues([
      {
        range: cellRange('Monthly', mMap, 'dihapus', target.rowNumber),
        values: [[formatSheetBoolean(true)]],
      },
      {
        range: cellRange('Monthly', mMap, 'diubah_oleh', target.rowNumber),
        values: [[params.actorUsername]],
      },
      {
        range: cellRange('Monthly', mMap, 'diubah_pada', target.rowNumber),
        values: [[params.nowIso]],
      },
    ]);

    this.invalidateReadCache(['Monthly']);
    return { id: params.id };
  }

  // ---------------------------------------------------------------------------
  // Phase 05: Live Dashboard Aggregation, Period Comparison & G1-G8 Charts
  // ---------------------------------------------------------------------------

  async getLiveDashboard(params: LiveDashboardQueryParams): Promise<LiveDashboardResponse> {
    // Single batched Sheets read across all read-only analytical tabs
    const tabs = await this.batchGetParsedTabs([
      'Monthly',
      'Entries',
      'EntryCosts',
      'Brands',
      'Categories',
      'Options',
    ]);

    const monthlyTab = tabs.get('Monthly')!;
    const entriesTab = tabs.get('Entries')!;
    const costsTab = tabs.get('EntryCosts')!;
    const brandsTab = tabs.get('Brands')!;

    const allBrands = brandsTab.rows
      .map((r) => mapBrandRow(r.values, brandsTab.validation.headerIndexMap))
      .filter((b) => Boolean(b.id));
    const brandMap = new Map<string, BrandRecord>(allBrands.map((b) => [b.id, b]));

    const activeCostsByEntryId = new Map<string, EntryCostRecord[]>();
    for (const r of costsTab.rows) {
      const c = mapEntryCostRow(r.values, costsTab.validation.headerIndexMap);
      if (!c.id || !c.entry_id || c.dihapus) continue;
      const list = activeCostsByEntryId.get(c.entry_id) ?? [];
      list.push(c);
      activeCostsByEntryId.set(c.entry_id, list);
    }

    const activeEntries: EntryWithMetrics[] = [];
    const entryTotalsByKey = new Map<
      string,
      { tb: number; ba: number; revenue: number; entries: EntryWithMetrics[] }
    >();
    const referencedBrandIds = new Set<string>();

    for (const r of entriesTab.rows) {
      const entry = mapEntryRow(r.values, entriesTab.validation.headerIndexMap);
      if (!entry.id || entry.dihapus) continue;
      const costs = activeCostsByEntryId.get(entry.id) ?? [];
      const enriched = enrichEntryWithMetrics(entry, costs, brandMap);
      activeEntries.push(enriched);
      referencedBrandIds.add(enriched.brand_id);

      if (enriched.bulan) {
        const key = `${enriched.brand_id}::${enriched.bulan}`;
        const bucket = entryTotalsByKey.get(key) ?? {
          tb: 0,
          ba: 0,
          revenue: 0,
          entries: [],
        };
        bucket.tb += enriched.metrics.totalBiaya;
        bucket.ba += enriched.metrics.biayaAds;
        bucket.revenue += enriched.revenue;
        bucket.entries.push(enriched);
        entryTotalsByKey.set(key, bucket);
      }
    }

    const activeMonthly: MonthlyRecapRecord[] = [];
    for (const r of monthlyTab.rows) {
      const m = mapMonthlyRow(r.values, monthlyTab.validation.headerIndexMap);
      if (!m.id || m.dihapus) continue;
      activeMonthly.push(m);
      referencedBrandIds.add(m.brand_id);
    }

    // Active brands + inactive historical brands that have active Monthly or Entries records
    const availableBrands: DashboardAvailableBrand[] = allBrands
      .filter((b) => b.aktif || referencedBrandIds.has(b.id))
      .sort((a, b) => {
        if (a.aktif !== b.aktif) return a.aktif ? -1 : 1;
        return a.nama.localeCompare(b.nama);
      })
      .map((b) => ({
        id: b.id,
        nama: b.nama,
        margin: b.margin,
        aktif: b.aktif,
      }));

    const matchBrand = (brandId: string) =>
      params.brand === 'all' || brandId === params.brand;

    const comparison = getComparisonPeriod(params.from, params.to);
    const months = listMonthsInRange(params.from, params.to);

    const toAggItem = (recap: MonthlyRecapRecord): DashboardAggregationItem => {
      const bucket = entryTotalsByKey.get(`${recap.brand_id}::${recap.bulan}`);
      return {
        total_revenue: recap.total_revenue,
        total_order: recap.total_order,
        biaya_ads_alwayson: recap.biaya_ads_alwayson,
        margin_snapshot: recap.margin_snapshot,
        entries_tb: bucket?.tb ?? 0,
        entries_ba: bucket?.ba ?? 0,
      };
    };

    const currentRecaps = activeMonthly.filter(
      (m) => matchBrand(m.brand_id) && m.bulan >= params.from && m.bulan <= params.to,
    );
    const previousRecaps = params.compare
      ? activeMonthly.filter(
          (m) =>
            matchBrand(m.brand_id) &&
            m.bulan >= comparison.from &&
            m.bulan <= comparison.to,
        )
      : [];

    const current = aggregateDashboardPeriod(currentRecaps.map(toAggItem));
    const previous = params.compare
      ? aggregateDashboardPeriod(previousRecaps.map(toAggItem))
      : null;
    const deltas = calculatePeriodDeltas(current, previous);

    // Missing Monthly Recaps detection
    const missingMonths: string[] = [];
    const partialDetails: DashboardMissingRecapDetail[] = [];

    if (params.brand !== 'all') {
      const bName = brandMap.get(params.brand)?.nama ?? params.brand;
      for (const month of months) {
        if (!currentRecaps.some((r) => r.brand_id === params.brand && r.bulan === month)) {
          missingMonths.push(month);
          partialDetails.push({
            brandId: params.brand,
            brandName: bName,
            month,
          });
        }
      }
    } else {
      const activeBrandsList = allBrands
        .filter((b) => b.aktif)
        .sort((a, b) => a.nama.localeCompare(b.nama));
      for (const month of months) {
        const recapsInMonth = currentRecaps.filter((r) => r.bulan === month);
        if (recapsInMonth.length === 0) {
          missingMonths.push(month);
        }
        for (const activeBrand of activeBrandsList) {
          if (!recapsInMonth.some((r) => r.brand_id === activeBrand.id)) {
            partialDetails.push({
              brandId: activeBrand.id,
              brandName: activeBrand.nama,
              month,
            });
          }
        }
      }
    }

    // MON-04 warnings across included current-period recaps
    const mon04Warnings: Mon04Warning[] = [];
    const sortedCurrentRecaps = [...currentRecaps].sort((a, b) => {
      if (a.bulan !== b.bulan) return b.bulan.localeCompare(a.bulan);
      const aName = brandMap.get(a.brand_id)?.nama ?? a.brand_id;
      const bName = brandMap.get(b.brand_id)?.nama ?? b.brand_id;
      return aName.localeCompare(bName);
    });
    for (const recap of sortedCurrentRecaps) {
      const bucket = entryTotalsByKey.get(`${recap.brand_id}::${recap.bulan}`);
      const warning = toMon04Warning(
        checkMon04Warning({
          brandId: recap.brand_id,
          brandName: brandMap.get(recap.brand_id)?.nama ?? recap.brand_id,
          month: recap.bulan,
          entriesRevenue: bucket?.revenue ?? 0,
          monthlyRevenue: recap.total_revenue,
        }),
      );
      if (warning) mon04Warnings.push(warning);
    }

    // G1-G5 chronological monthly series (null gaps when !hasRecap or zero denominator)
    const monthlySeries: DashboardSeriesPoint[] = months.map((month) => {
      const recapsInMonth = currentRecaps.filter((r) => r.bulan === month);
      if (recapsInMonth.length === 0) {
        return {
          month,
          hasRecap: false,
          revenue: null,
          totalBiaya: null,
          biayaAds: null,
          sdk: null,
          lh: null,
          roasGabungan: null,
          beRoasGabungan: null,
          roi: null,
          mer: null,
          cpa: null,
          aov: null,
        };
      }
      const agg = aggregateDashboardPeriod(recapsInMonth.map(toAggItem));
      return {
        month,
        hasRecap: true,
        revenue: agg.metrics.revenue,
        totalBiaya: agg.metrics.totalBiaya,
        biayaAds: agg.metrics.biayaAds,
        sdk: agg.metrics.sdk,
        lh: agg.metrics.lh,
        roasGabungan: agg.metrics.roasGabungan,
        beRoasGabungan: agg.metrics.beRoasGabungan,
        roi: agg.metrics.roi,
        mer: agg.metrics.mer,
        cpa: agg.metrics.cpa,
        aov: agg.metrics.aov,
      };
    });

    // G6 Cost Composition reconciled with TB_total across included monthly recaps + Ads Always-On
    const includedRecapKeys = new Set(currentRecaps.map((r) => `${r.brand_id}::${r.bulan}`));
    const costAcc = new Map<
      string,
      { kategori: string; kategoriEn: string; isAds: boolean; nominal: number }
    >();

    for (const key of includedRecapKeys) {
      const bucket = entryTotalsByKey.get(key);
      if (!bucket) continue;
      for (const entry of bucket.entries) {
        for (const cost of entry.costs) {
          if (cost.dihapus || cost.nominal <= 0) continue;
          const accKey = `${cost.kategori_nama}::${cost.is_ads}`;
          const existing = costAcc.get(accKey);
          if (existing) {
            existing.nominal += cost.nominal;
          } else {
            costAcc.set(accKey, {
              kategori: cost.kategori_nama,
              kategoriEn: cost.kategori_nama_en || cost.kategori_nama,
              isAds: cost.is_ads,
              nominal: cost.nominal,
            });
          }
        }
      }
    }

    const totalAlwaysOn = currentRecaps.reduce((sum, r) => sum + r.biaya_ads_alwayson, 0);
    if (totalAlwaysOn > 0) {
      costAcc.set('__ALWAYS_ON__', {
        kategori: 'Biaya Ads Always-On',
        kategoriEn: 'Always-On Ads',
        isAds: true,
        nominal: totalAlwaysOn,
      });
    }

    const costTotal = Array.from(costAcc.values()).reduce((sum, item) => sum + item.nominal, 0);
    const costComposition: DashboardCostCompositionItem[] = Array.from(costAcc.values())
      .filter((item) => item.nominal > 0)
      .map((item) => ({
        ...item,
        percentage: costTotal > 0 ? (item.nominal / costTotal) * 100 : 0,
      }))
      .sort((a, b) => b.nominal - a.nominal);

    // G7 Entry Comparison & Period Entries Table (active entries matching brand filter in [from..to])
    const periodEntries = activeEntries
      .filter((e) => matchBrand(e.brand_id) && e.bulan >= params.from && e.bulan <= params.to)
      .sort((a, b) => {
        if (a.tanggal_mulai !== b.tanggal_mulai) {
          return b.tanggal_mulai.localeCompare(a.tanggal_mulai);
        }
        if (a.dibuat_pada !== b.dibuat_pada) {
          return b.dibuat_pada.localeCompare(a.dibuat_pada);
        }
        return b.id.localeCompare(a.id);
      });

    const entryComparison: DashboardEntryComparisonItem[] = periodEntries.map((e) => ({
      id: e.id,
      nama: e.nama,
      brandId: e.brand_id,
      brandNama: e.brand_nama,
      tipe: e.tipe,
      lh: e.metrics.labaSetelahHpp,
      roi: e.metrics.roi,
      revenue: e.revenue,
      totalBiaya: e.metrics.totalBiaya,
    }));

    // G8 Brand Comparison (populated ONLY when brand === 'all')
    const brandComparison: DashboardBrandComparisonItem[] = [];
    if (params.brand === 'all') {
      const recapsByBrand = new Map<string, MonthlyRecapRecord[]>();
      for (const r of currentRecaps) {
        const list = recapsByBrand.get(r.brand_id) ?? [];
        list.push(r);
        recapsByBrand.set(r.brand_id, list);
      }

      for (const [brandId, recaps] of recapsByBrand.entries()) {
        const agg = aggregateDashboardPeriod(recaps.map(toAggItem));
        const brandRec = brandMap.get(brandId);
        brandComparison.push({
          brandId,
          brandName: brandRec?.nama ?? brandId,
          brandAktif: brandRec?.aktif ?? false,
          revenue: agg.components.revenue,
          totalBiaya: agg.components.totalBiaya,
          sdk: agg.metrics.sdk ?? 0,
          lh: agg.metrics.lh ?? 0,
          roasGabungan: agg.metrics.roasGabungan,
          beRoasGabungan: agg.metrics.beRoasGabungan,
          mer: agg.metrics.mer,
          roi: agg.metrics.roi,
        });
      }
      brandComparison.sort((a, b) => b.revenue - a.revenue);
    }

    // Reconciled per-recap breakdown for interactive KPI Breakdown Modal (zero extra Sheets reads)
    const recapsBreakdown: DashboardRecapBreakdownItem[] = sortedCurrentRecaps.map((recap) => {
      const bucket = entryTotalsByKey.get(`${recap.brand_id}::${recap.bulan}`);
      const m = calculateMonthlyMetrics({
        total_revenue: recap.total_revenue,
        total_order: recap.total_order,
        biaya_ads_alwayson: recap.biaya_ads_alwayson,
        margin_snapshot: recap.margin_snapshot,
        entries_tb: bucket?.tb ?? 0,
        entries_ba: bucket?.ba ?? 0,
        entries_revenue: bucket?.revenue ?? 0,
      });
      const grossProfit = Math.round(recap.total_revenue * recap.margin_snapshot * 1_000_000) / 1_000_000;
      return {
        id: recap.id,
        month: recap.bulan,
        brandId: recap.brand_id,
        brandName: brandMap.get(recap.brand_id)?.nama ?? recap.brand_id,
        marginSnapshot: recap.margin_snapshot,
        revenue: recap.total_revenue,
        orders: recap.total_order,
        entriesRevenue: m.entriesRevenue,
        entriesTotalBiaya: m.entriesTotalBiaya,
        biayaAdsAlwaysOn: m.biayaAdsAlwaysOn,
        totalBiaya: m.totalBiaya,
        biayaAds: m.biayaAds,
        grossProfit: Object.is(grossProfit, -0) ? 0 : grossProfit,
        sdk: m.sdk,
        sdkPercent: m.sdkPercent,
        lh: m.lh,
        roasGabungan: m.roasGabungan,
        beRoasGabungan: m.beRoasGabungan,
        mer: m.mer,
        roi: m.roi,
        cpa: m.cpa,
        aov: m.aov,
        roasIndicator: m.roasIndicator,
      };
    });

    return {
      isDevelopmentPreview: false,
      dataSource: 'google_sheets',
      filters: {
        brand: params.brand,
        from: params.from,
        to: params.to,
        compare: params.compare,
        comparisonFrom: comparison.from,
        comparisonTo: comparison.to,
      },
      availableBrands,
      current,
      previous,
      deltas,
      warnings: {
        missingRecaps: {
          missingMonths,
          partialDetails,
        },
        mon04Warnings,
      },
      monthlySeries,
      costComposition,
      entryComparison,
      entries: periodEntries,
      brandComparison,
      recapsBreakdown,
    };
  }

  async getWorkspaceResetPreview(): Promise<WorkspaceResetPreview> {
    const tabs = await this.batchGetParsedTabs(WORKSPACE_RESET_TABS, { bypassCache: true });
    const brandsCount = tabs.get('Brands')!.rows.length;
    const entriesCount = tabs.get('Entries')!.rows.length;
    const entryCostsCount = tabs.get('EntryCosts')!.rows.length;
    const monthlyCount = tabs.get('Monthly')!.rows.length;

    return {
      brandsCount,
      entriesCount,
      entryCostsCount,
      monthlyCount,
      totalRowsToClear: brandsCount + entriesCount + entryCostsCount + monthlyCount,
      preservedTabs: [...WORKSPACE_PRESERVED_TABS],
    };
  }

  async resetWorkspaceData(params: {
    actorUsername: string;
    nowIso: string;
  }): Promise<WorkspaceResetResult> {
    if (!this.client.clearRanges) {
      throw new SheetsServiceError(
        'Spreadsheet batch clear operation is unavailable.',
        503,
        'SHEETS_UNAVAILABLE',
      );
    }

    const preview = await this.getWorkspaceResetPreview();
    const clearRanges = WORKSPACE_RESET_TABS.map((tab) => `'${tab}'!A2:Z`);
    await this.client.clearRanges(clearRanges);
    this.invalidateReadCache();

    return {
      cleared: {
        brands: preview.brandsCount,
        entries: preview.entriesCount,
        entryCosts: preview.entryCostsCount,
        monthly: preview.monthlyCount,
        totalRowsCleared: preview.totalRowsToClear,
      },
      preservedTabs: [...WORKSPACE_PRESERVED_TABS],
      executedAt: params.nowIso,
      executedBy: params.actorUsername,
    };
  }
}
