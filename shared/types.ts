export type UserRole = 'superadmin' | 'user';

export type EntryTypeCode = 'CAMPAIGN' | 'EVENT_PAMERAN' | 'EVENT_BULANAN';

export type EntryGoalCode = 'CLOSING' | 'ENGAGEMENT' | 'FOLLOWERS' | 'VIRAL';

export type IndicatorTone = 'positive' | 'negative' | 'warning' | 'neutral';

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
  tipe: EntryTypeCode;
  nama: string;
  tujuan: EntryGoalCode[];
  catatan: string;
  tanggal_mulai: string; // YYYY-MM-DD (Asia/Jakarta)
  tanggal_selesai: string; // YYYY-MM-DD (Asia/Jakarta)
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
