export type UserRole = 'superadmin' | 'user';

export type EntryTypeCode = 'CAMPAIGN' | 'EVENT_PAMERAN' | 'EVENT_BULANAN';

export type EntryGoalCode = 'CLOSING' | 'ENGAGEMENT' | 'FOLLOWERS' | 'VIRAL';

export type IndicatorTone = 'positive' | 'negative' | 'warning' | 'neutral';

export type EntryIndicatorColor = 'green' | 'red' | 'neutral';

export type EntryIndicatorReason =
  | 'above_breakeven'
  | 'below_breakeven'
  | 'no_ads'
  | 'non_closing';

export interface EntryMetrics {
  totalBiaya: number;
  biayaAds: number;
  roas: number | null;
  beRoas: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  sdk: number;
  sdkPercent: number | null;
  labaSetelahHpp: number;
  indicator: EntryIndicatorColor;
  indicatorTone: IndicatorTone;
  indicatorReason: EntryIndicatorReason;
}

export interface Mon04Warning {
  code: 'MON_04_ENTRY_REVENUE_EXCEEDS_MONTHLY';
  brand_id: string;
  brand_nama: string;
  bulan: string; // YYYY-MM (pure calendar month)
  entries_total_revenue: number;
  monthly_total_revenue: number;
  difference: number;
}

export interface Mon04CheckResult {
  brandId: string;
  brandName: string;
  month: string;
  entriesRevenue: number;
  monthlyRevenue: number;
  difference: number;
}

export type MonetaryIndicatorColor = 'green' | 'red';

export interface MonthlyMetrics {
  entriesTotalBiaya: number;
  entriesBiayaAds: number;
  entriesRevenue: number;
  biayaAdsAlwaysOn: number;
  totalBiaya: number; // TB_bln = entries_tb + AO
  biayaAds: number; // BA_bln = entries_ba + AO
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  mer: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  sdk: number;
  sdkPercent: number | null;
  lh: number;
  labaSetelahHpp: number;
  roasIndicator: EntryIndicatorColor;
  roasIndicatorTone: IndicatorTone;
  sdkIndicator: MonetaryIndicatorColor;
  sdkIndicatorTone: IndicatorTone;
  lhIndicator: MonetaryIndicatorColor;
  lhIndicatorTone: IndicatorTone;
}

export interface MonthlyLinkedEntrySummary {
  id: string;
  nama: string;
  tipe: string;
  tujuan: string[];
  tanggal_mulai: string;
  tanggal_selesai: string;
  revenue: number;
  jumlah_order: number;
  totalBiaya: number;
  biayaAds: number;
}

export interface MonthlyRecapWithMetrics extends MonthlyRecapRecord {
  brand_nama: string;
  brand_aktif: boolean;
  entryCount: number;
  entriesRevenue: number;
  entriesTotalBiaya: number;
  entriesBiayaAds: number;
  linkedEntries: MonthlyLinkedEntrySummary[];
  metrics: MonthlyMetrics;
  mon04Warning: Mon04Warning | null;
}

export interface MonthlyFilterParams {
  brandId?: string;
  month?: string;
  year?: string;
}

export type DataSourceMode = 'development_fixtures' | 'google_sheets';

export interface SessionUser {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  wajib_ganti_password: boolean;
  isDevelopmentPreview?: boolean;
}

export interface UserRecord {
  id: string;
  username: string;
  nama: string;
  password_hash: string;
  role: UserRole;
  aktif: boolean;
  wajib_ganti_password: boolean;
  gagal_login: number;
  terkunci_sampai: string;
  login_terakhir: string;
  dibuat_pada: string;
  dibuat_oleh: string;
}

export interface PublicUserSummary {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  aktif: boolean;
  wajib_ganti_password?: boolean;
  login_terakhir?: string;
  dibuat_pada?: string;
}

export interface SessionRecord {
  id: string;
  user_id: string;
  dibuat_pada: string;
  berakhir_pada: string;
  dicabut_pada: string;
}

export interface BrandRecord {
  id: string;
  nama: string;
  margin: number; // Decimal 0 < margin <= 1 (e.g. 0.40 = 40%)
  aktif: boolean;
  dibuat_pada: string;
  diubah_pada: string;
  diubah_oleh: string;
}

export interface CategoryRecord {
  id: string;
  nama: string;
  nama_en?: string;
  is_ads: boolean;
  urutan: number;
  aktif: boolean;
}

export interface OptionRecord {
  id: string;
  jenis: 'tipe' | 'tujuan';
  kode: string;
  label: string;
  label_en?: string;
  urutan: number;
  aktif: boolean;
}

export interface EntryCostRecord {
  id: string;
  entry_id: string;
  kategori_id: string;
  kategori_nama: string;
  kategori_nama_en?: string;
  is_ads: boolean;
  nominal: number;
  dihapus: boolean;
}

export interface EntryRecord {
  id: string;
  brand_id: string;
  brand_nama?: string;
  tipe: string;
  nama: string;
  tujuan: string[];
  catatan: string;
  tanggal_mulai: string; // YYYY-MM-DD (pure calendar date)
  tanggal_selesai: string; // YYYY-MM-DD (pure calendar date)
  revenue: number; // Integer IDR
  jumlah_order: number; // Integer >= 0
  margin_snapshot: number; // Decimal 0..1
  dibuat_oleh: string;
  dibuat_pada: string;
  diubah_oleh: string;
  diubah_pada: string;
  dihapus: boolean;
  costs: EntryCostRecord[];
}

export interface EntryWithMetrics extends EntryRecord {
  brand_nama: string;
  brand_aktif: boolean;
  bulan: string; // YYYY-MM derived from tanggal_mulai (pure calendar month)
  metrics: EntryMetrics;
}

export interface EntryListSummary {
  totalEntries: number;
  totalRevenue: number;
  totalBiaya: number;
}

export interface EntryFilterParams {
  brandId?: string;
  month?: string;
  tipe?: string;
  tujuan?: string;
  search?: string;
}

export interface MonthlyRecapRecord {
  id: string;
  brand_id: string;
  bulan: string; // YYYY-MM
  total_revenue: number;
  total_order: number;
  biaya_ads_alwayson: number;
  margin_snapshot: number;
  catatan: string;
  dibuat_oleh: string;
  dibuat_pada: string;
  diubah_oleh: string;
  diubah_pada: string;
  dihapus: boolean;
}

export interface GlossaryItem {
  id: string;
  slug: string;
  istilah: string;
  istilah_en?: string;
  ringkasan: string;
  ringkasan_en?: string;
  definisi: string;
  definisi_en?: string;
  rumus: string;
  rumus_en?: string;
  contoh?: string;
  contoh_en?: string;
  cara_membaca?: string;
  cara_membaca_en?: string;
  urutan: number;
  tampil_publik: boolean;
  aktif: boolean;
}

/**
 * Explicit allowlist shape returned by GET /api/public/glossary.
 * Never includes internal metadata or business records.
 */
export interface PublicGlossaryItem {
  id: string;
  slug: string;
  istilah: string;
  istilah_en?: string;
  ringkasan: string;
  ringkasan_en?: string;
  definisi: string;
  definisi_en?: string;
  rumus: string;
  rumus_en?: string;
  contoh?: string;
  contoh_en?: string;
  cara_membaca?: string;
  cara_membaca_en?: string;
  urutan: number;
}

export interface GlossaryLiveExamples {
  latestMonthly: {
    id: string;
    brandId: string;
    brandNama: string;
    bulan: string;
    marginSnapshot: number;
    revenue: number;
    totalOrder: number;
    biayaAdsAlwaysOn: number;
    totalBiaya: number;
    biayaAds: number;
    roasGabungan: number | null;
    beRoasGabungan: number | null;
    mer: number | null;
    roi: number | null;
    cpa: number | null;
    aov: number | null;
    sdk: number;
    sdkPercent: number | null;
    lh: number;
  } | null;
  latestEntry: {
    id: string;
    nama: string;
    brandNama: string;
    bulan: string;
    marginSnapshot: number;
    revenue: number;
    jumlahOrder: number;
    totalBiaya: number;
    biayaAds: number;
    roas: number | null;
    beRoas: number | null;
    roi: number | null;
    cpa: number | null;
    aov: number | null;
    sdk: number;
    sdkPercent: number | null;
    lh: number;
  } | null;
}

export interface DashboardEntryPreview {
  id: string;
  nama: string;
  brandId: string;
  brandNama: string;
  tipe: EntryTypeCode;
  tujuan: EntryGoalCode[];
  tanggalMulai: string;
  tanggalSelesai: string;
  bulan: string;
  revenue: number;
  totalBiaya: number;
  biayaAds: number;
  jumlahOrder: number;
  marginSnapshot: number;
  roas: number | null;
  beRoas: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  sdk: number;
  sdkPercent: number | null;
  labaSetelahHpp: number;
  indicator: IndicatorTone;
  catatan: string;
  costs: Array<{ kategoriNama: string; isAds: boolean; nominal: number }>;
}

export interface DashboardMonthlyPoint {
  bulan: string; // YYYY-MM
  label: string;
  hasRecap: boolean;
  revenue: number;
  totalBiaya: number;
  biayaAds: number;
  sdk: number;
  labaSetelahHpp: number;
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  mer: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  totalOrder: number;
}

export interface CostCompositionItem {
  kategori: string;
  isAds: boolean;
  nominal: number;
  sharePercent: number;
}

export interface DashboardKpiSummary {
  revenue: number;
  totalBiaya: number;
  biayaAds: number;
  sdk: number;
  sdkPercent: number | null;
  labaSetelahHpp: number;
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  mer: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  totalOrder: number;
  deltas: {
    revenuePct: number | null;
    totalBiayaPct: number | null;
    sdkPct: number | null;
    labaSetelahHppPct: number | null;
    roasGabunganPct: number | null;
    merPct: number | null;
    roiPp: number | null;
    cpaPct: number | null;
    aovPct: number | null;
    totalOrderPct: number | null;
  };
}

export interface DashboardWarning {
  code: 'MISSING_MONTHLY_RECAP' | 'MON_04_ENTRY_REVENUE_EXCEEDS_MONTHLY';
  bulan: string;
  brandNama?: string;
}

export interface DashboardPreviewResponse {
  isDevelopmentPreview: boolean;
  isLivePlaceholder?: boolean;
  dataSource: DataSourceMode;
  brandId: string;
  periodKey: string;
  comparePrevious: boolean;
  warnings: DashboardWarning[];
  summary: DashboardKpiSummary;
  monthlySeries: DashboardMonthlyPoint[];
  costComposition: CostCompositionItem[];
  recentEntries: DashboardEntryPreview[];
}

// -----------------------------------------------------------------------------
// Phase 05: Live Dashboard Aggregation, Period Comparison & G1-G8 Chart Types
// -----------------------------------------------------------------------------

export type DeltaUnit = 'percent' | 'pp';
export type DeltaPolarity = 'higher_better' | 'lower_better' | 'neutral';

export interface DashboardDeltaValue {
  value: number | null; // Ratio for 'percent' (e.g. 0.25 = +25%); percentage points for 'pp' (e.g. 12.5 = +12.5 pp)
  unit: DeltaUnit;
  polarity: DeltaPolarity;
  tone: IndicatorTone;
}

export interface DashboardPeriodComponents {
  revenue: number;
  orders: number;
  totalBiaya: number;
  biayaAds: number;
  grossProfit: number;
}

export interface DashboardAggregateMetrics {
  revenue: number | null;
  orders: number | null;
  totalBiaya: number | null;
  biayaAds: number | null;
  grossProfit: number | null;
  effectiveMargin: number | null;
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  mer: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  sdk: number | null;
  sdkPercent: number | null;
  lh: number | null;
  roasIndicator: EntryIndicatorColor;
  roasIndicatorTone: IndicatorTone;
  sdkIndicator: EntryIndicatorColor;
  sdkIndicatorTone: IndicatorTone;
  lhIndicator: EntryIndicatorColor;
  lhIndicatorTone: IndicatorTone;
}

export interface DashboardPeriodSummary {
  hasData: boolean;
  recapCount: number;
  components: DashboardPeriodComponents;
  metrics: DashboardAggregateMetrics;
}

export interface DashboardPeriodDeltas {
  revenue: DashboardDeltaValue;
  totalBiaya: DashboardDeltaValue;
  sdk: DashboardDeltaValue;
  sdkPercent: DashboardDeltaValue;
  lh: DashboardDeltaValue;
  roasGabungan: DashboardDeltaValue;
  mer: DashboardDeltaValue;
  roi: DashboardDeltaValue;
  cpa: DashboardDeltaValue;
  aov: DashboardDeltaValue;
  orders: DashboardDeltaValue;
}

export interface DashboardMissingRecapDetail {
  brandId: string;
  brandName: string;
  month: string; // YYYY-MM
}

export interface DashboardSeriesPoint {
  month: string; // YYYY-MM
  hasRecap: boolean;
  revenue: number | null;
  totalBiaya: number | null;
  biayaAds: number | null;
  sdk: number | null;
  lh: number | null;
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  roi: number | null;
  mer: number | null;
  cpa: number | null;
  aov: number | null;
}

export interface DashboardCostCompositionItem {
  kategori: string;
  kategoriEn: string;
  isAds: boolean;
  nominal: number;
  percentage: number; // 0..100
}

export interface DashboardEntryComparisonItem {
  id: string;
  nama: string;
  brandId: string;
  brandNama: string;
  tipe: string;
  lh: number;
  roi: number | null;
  revenue: number;
  totalBiaya: number;
}

export interface DashboardBrandComparisonItem {
  brandId: string;
  brandName: string;
  brandAktif: boolean;
  revenue: number;
  totalBiaya: number;
  sdk: number;
  lh: number;
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  mer: number | null;
  roi: number | null;
}

export interface DashboardAvailableBrand {
  id: string;
  nama: string;
  margin: number;
  aktif: boolean;
}

export interface DashboardRecapBreakdownItem {
  id: string;
  month: string; // YYYY-MM
  brandId: string;
  brandName: string;
  marginSnapshot: number;
  revenue: number;
  orders: number;
  entriesRevenue: number;
  entriesTotalBiaya: number;
  biayaAdsAlwaysOn: number;
  totalBiaya: number;
  biayaAds: number;
  grossProfit: number;
  sdk: number;
  sdkPercent: number | null;
  lh: number;
  roasGabungan: number | null;
  beRoasGabungan: number | null;
  mer: number | null;
  roi: number | null;
  cpa: number | null;
  aov: number | null;
  roasIndicator: EntryIndicatorColor;
}

export interface LiveDashboardResponse {
  isDevelopmentPreview: boolean;
  dataSource: DataSourceMode;
  filters: {
    brand: string;
    from: string;
    to: string;
    compare: boolean;
    comparisonFrom: string;
    comparisonTo: string;
  };
  availableBrands: DashboardAvailableBrand[];
  current: DashboardPeriodSummary;
  previous: DashboardPeriodSummary | null;
  deltas: DashboardPeriodDeltas;
  warnings: {
    missingRecaps: {
      missingMonths: string[];
      partialDetails: DashboardMissingRecapDetail[];
    };
    mon04Warnings: Mon04Warning[];
  };
  monthlySeries: DashboardSeriesPoint[];
  costComposition: DashboardCostCompositionItem[];
  entryComparison: DashboardEntryComparisonItem[];
  entries: EntryWithMetrics[];
  brandComparison: DashboardBrandComparisonItem[];
  recapsBreakdown: DashboardRecapBreakdownItem[];
}

export type ConnectivityStatus = 'connected' | 'unreachable' | 'unconfigured' | 'fixture_mode';

export interface RuntimeStatusResponse {
  app: string;
  phase: string;
  timezone: string;
  currency: string;
  isProduction: boolean;
  isDevelopmentPreview: boolean;
  dataSource: DataSourceMode;
  configured: boolean;
  connectivity: ConnectivityStatus;
}

export interface WorkspaceResetPreview {
  brandsCount: number;
  entriesCount: number;
  entryCostsCount: number;
  monthlyCount: number;
  totalRowsToClear: number;
  preservedTabs: string[];
}

export interface WorkspaceResetResult {
  cleared: {
    brands: number;
    entries: number;
    entryCosts: number;
    monthly: number;
    totalRowsCleared: number;
  };
  preservedTabs: string[];
  executedAt: string;
  executedBy: string;
}
