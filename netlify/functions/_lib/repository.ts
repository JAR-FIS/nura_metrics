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
} from '../../../shared/calc';
import { CANONICAL_GLOSSARY_TERMS } from '../../../shared/glossary-seed';
import type {
  BrandRecord,
  CategoryRecord,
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
  EntryWithMetrics,
  GlossaryItem,
  GlossaryLiveExamples,
  LiveDashboardResponse,
  Mon04Warning,
  MonthlyFilterParams,
  MonthlyLinkedEntrySummary,
  MonthlyRecapWithMetrics,
  OptionRecord,
  PublicUserSummary,
  SessionRecord,
  SessionUser,
  UserRecord,
  UserRole,
  WorkspaceResetPreview,
  WorkspaceResetResult,
} from '../../../shared/types';

export interface LiveDashboardQueryParams {
  brand: string;
  from: string;
  to: string;
  compare: boolean;
}

export interface CreateMonthlyRepoParams {
  id: string;
  brand_id: string;
  bulan: string;
  total_revenue: number;
  total_order: number;
  biaya_ads_alwayson: number;
  catatan: string;
  actorUsername: string;
  nowIso: string;
}

export interface UpdateMonthlyRepoParams {
  id: string;
  total_revenue: number;
  total_order: number;
  biaya_ads_alwayson: number;
  catatan: string;
  expectedUpdatedAt: string;
  actorUsername: string;
  nowIso: string;
}

export interface DeleteMonthlyRepoParams {
  id: string;
  expectedUpdatedAt?: string;
  actorUsername: string;
  nowIso: string;
}

export interface EntryCostInput {
  kategori_id: string;
  nominal: number;
}

export interface CreateEntryRepoParams {
  id: string;
  brand_id: string;
  tipe: string;
  nama: string;
  tujuan: string[];
  catatan: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  revenue: number;
  jumlah_order: number;
  costs: EntryCostInput[];
  actorUsername: string;
  nowIso: string;
}

export interface UpdateEntryRepoParams {
  id: string;
  brand_id: string;
  tipe: string;
  nama: string;
  tujuan: string[];
  catatan: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  revenue: number;
  jumlah_order: number;
  costs: EntryCostInput[];
  expectedUpdatedAt: string;
  actorUsername: string;
  nowIso: string;
}

export interface DeleteEntryRepoParams {
  id: string;
  expectedUpdatedAt?: string;
  actorUsername: string;
  nowIso: string;
}

/**
 * Persistent repository interface implemented by GoogleSheetsRepository (live mode)
 * and DevFixtureRepository (strictly isolated non-production preview mode).
 */
export interface NuraDataRepository {
  readonly mode: 'development_fixtures' | 'google_sheets';
  checkConnectivity?(): Promise<{ ok: boolean; existingTabs: string[] }>;
  getMetaData(): Promise<{
    brands: BrandRecord[];
    categories: CategoryRecord[];
    options: OptionRecord[];
  }>;
  getBrands(): Promise<BrandRecord[]>;
  getCategories(): Promise<CategoryRecord[]>;
  getOptions(): Promise<OptionRecord[]>;
  getGlossary(options: { publicOnly: boolean }): Promise<GlossaryItem[]>;
  getGlossaryLiveExamples?(): Promise<GlossaryLiveExamples | null>;
  getDashboardPreview(params: {
    brandId: string;
    periodKey: string;
    comparePrevious: boolean;
  }): Promise<DashboardPreviewResponse>;
  getLiveDashboard?(params: LiveDashboardQueryParams): Promise<LiveDashboardResponse>;
  findUserByUsername?(normalizedUsername: string): Promise<UserRecord | null>;
  listUsers?(): Promise<PublicUserSummary[]>;
  getUserAndSession?(
    userId: string,
    sessionId: string,
  ): Promise<{ user: UserRecord | null; session: SessionRecord | null }>;
  recordFailedLogin?(params: {
    userId: string;
    gagalLogin: number;
    terkunciSampai: string;
  }): Promise<void>;
  recordSuccessfulLoginAndCreateSession?(params: {
    userId: string;
    loginTerakhir: string;
    session: SessionRecord;
  }): Promise<void>;
  revokeSession?(sessionId: string, revokedAt: string): Promise<void>;
  revokeAllUserSessions?(userId: string, revokedAt: string): Promise<number>;
  updatePasswordAndRotateSession?(params: {
    userId: string;
    newPasswordHash: string;
    revokedAt: string;
    newSession: SessionRecord;
  }): Promise<void>;
  createBrand?(params: {
    id: string;
    nama: string;
    margin: number;
    actorUsername: string;
    nowIso: string;
  }): Promise<BrandRecord>;
  updateBrand?(params: {
    id: string;
    nama?: string;
    margin?: number;
    aktif?: boolean;
    expectedUpdatedAt: string;
    actorUsername: string;
    nowIso: string;
  }): Promise<BrandRecord>;
  createUser?(params: {
    id: string;
    username: string;
    nama: string;
    passwordHash: string;
    role: UserRole;
    actorUsername: string;
    nowIso: string;
  }): Promise<PublicUserSummary>;
  updateUserStatus?(params: {
    userId: string;
    aktif: boolean;
    expectedAktif?: boolean;
    actorUserId: string;
    revokedAt: string;
  }): Promise<{ user: PublicUserSummary; revokedSessions: number }>;
  resetUserPassword?(params: {
    userId: string;
    newPasswordHash: string;
    actorUserId: string;
    revokedAt: string;
  }): Promise<{ user: PublicUserSummary; revokedSessions: number }>;
  listEntries?(filters?: EntryFilterParams): Promise<{
    entries: EntryWithMetrics[];
    summary: EntryListSummary;
  }>;
  getEntryById?(id: string): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null>;
  createEntry?(params: CreateEntryRepoParams): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }>;
  updateEntry?(params: UpdateEntryRepoParams): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  }>;
  deleteEntry?(params: DeleteEntryRepoParams): Promise<{
    id: string;
    deletedCostRows: number;
  }>;
  listMonthlyRecaps?(filters?: MonthlyFilterParams): Promise<MonthlyRecapWithMetrics[]>;
  getMonthlyRecapById?(id: string): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null>;
  createMonthlyRecap?(params: CreateMonthlyRepoParams): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }>;
  updateMonthlyRecap?(params: UpdateMonthlyRepoParams): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }>;
  deleteMonthlyRecap?(params: DeleteMonthlyRepoParams): Promise<{
    id: string;
  }>;
  getWorkspaceResetPreview?(): Promise<WorkspaceResetPreview>;
  resetWorkspaceData?(params: {
    actorUsername: string;
    nowIso: string;
  }): Promise<WorkspaceResetResult>;
  invalidateReadCache?(): void;
  getDevPreviewUser?(role: UserRole): SessionUser;
}

/**
 * Fail-closed repository used when live Google Sheets mode is required but configuration is missing/invalid.
 */
export class UnconfiguredProductionRepository implements NuraDataRepository {
  readonly mode = 'google_sheets' as const;

  private failClosed(): never {
    const err = new Error('Server configuration or persistent storage adapter is not initialized.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  async checkConnectivity(): Promise<{ ok: boolean; existingTabs: string[] }> {
    return this.failClosed();
  }
  async getMetaData(): Promise<{
    brands: BrandRecord[];
    categories: CategoryRecord[];
    options: OptionRecord[];
  }> {
    return this.failClosed();
  }
  async getBrands(): Promise<BrandRecord[]> {
    return this.failClosed();
  }
  async getCategories(): Promise<CategoryRecord[]> {
    return this.failClosed();
  }
  async getOptions(): Promise<OptionRecord[]> {
    return this.failClosed();
  }
  async getGlossary(): Promise<GlossaryItem[]> {
    return this.failClosed();
  }
  async getGlossaryLiveExamples(): Promise<GlossaryLiveExamples | null> {
    return this.failClosed();
  }
  async getDashboardPreview(): Promise<DashboardPreviewResponse> {
    return this.failClosed();
  }
  async getLiveDashboard(): Promise<LiveDashboardResponse> {
    return this.failClosed();
  }
  async createBrand(): Promise<BrandRecord> {
    return this.failClosed();
  }
  async updateBrand(): Promise<BrandRecord> {
    return this.failClosed();
  }
  async createUser(): Promise<PublicUserSummary> {
    return this.failClosed();
  }
  async updateUserStatus(): Promise<{ user: PublicUserSummary; revokedSessions: number }> {
    return this.failClosed();
  }
  async resetUserPassword(): Promise<{ user: PublicUserSummary; revokedSessions: number }> {
    return this.failClosed();
  }
  async listEntries(): Promise<{ entries: EntryWithMetrics[]; summary: EntryListSummary }> {
    return this.failClosed();
  }
  async getEntryById(): Promise<{ entry: EntryWithMetrics; mon04Warning: Mon04Warning | null } | null> {
    return this.failClosed();
  }
  async createEntry(): Promise<{ entry: EntryWithMetrics; mon04Warning: Mon04Warning | null }> {
    return this.failClosed();
  }
  async updateEntry(): Promise<{ entry: EntryWithMetrics; mon04Warning: Mon04Warning | null }> {
    return this.failClosed();
  }
  async deleteEntry(): Promise<{ id: string; deletedCostRows: number }> {
    return this.failClosed();
  }
  async listMonthlyRecaps(): Promise<MonthlyRecapWithMetrics[]> {
    return this.failClosed();
  }
  async getMonthlyRecapById(): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null> {
    return this.failClosed();
  }
  async createMonthlyRecap(): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return this.failClosed();
  }
  async updateMonthlyRecap(): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  }> {
    return this.failClosed();
  }
  async deleteMonthlyRecap(): Promise<{ id: string }> {
    return this.failClosed();
  }
  async getWorkspaceResetPreview(): Promise<WorkspaceResetPreview> {
    return this.failClosed();
  }
  async resetWorkspaceData(): Promise<WorkspaceResetResult> {
    return this.failClosed();
  }
}

/**
 * Explicitly isolated Phase 01A development fixture repository.
 * Sample figures align with Dokumen Master v1.0 Section 2.6 test cases (Kasus 1–4)
 * for Brand Nusantara (40% margin) plus a secondary fixture brand (Brand Arunika, 35% margin).
 * NEVER instantiated in production runtimes.
 */
export class DevFixtureRepository implements NuraDataRepository {
  readonly mode = 'development_fixtures' as const;

  private readonly brands: BrandRecord[] = [
    {
      id: 'brand-nusantara',
      nama: 'Brand Nusantara',
      margin: 0.4,
      aktif: true,
      dibuat_pada: '2026-09-01T02:00:00.000Z',
      diubah_pada: '2026-11-15T04:30:00.000Z',
      diubah_oleh: 'rina',
    },
    {
      id: 'brand-arunika',
      nama: 'Brand Arunika',
      margin: 0.35,
      aktif: true,
      dibuat_pada: '2026-09-10T02:00:00.000Z',
      diubah_pada: '2026-11-20T07:15:00.000Z',
      diubah_oleh: 'dimas',
    },
  ];

  private readonly categories: CategoryRecord[] = [
    { id: 'cat-ads', nama: 'Ads', is_ads: true, urutan: 1, aktif: true },
    { id: 'cat-giveaway', nama: 'Giveaway', is_ads: false, urutan: 2, aktif: true },
    { id: 'cat-properti', nama: 'Properti Campaign', is_ads: false, urutan: 3, aktif: true },
    { id: 'cat-kol', nama: 'KOL/Endorse', is_ads: false, urutan: 4, aktif: true },
    { id: 'cat-booth', nama: 'Sewa Booth/Stand', is_ads: false, urutan: 5, aktif: true },
    { id: 'cat-lainnya', nama: 'Lainnya', is_ads: false, urutan: 6, aktif: true },
  ];

  private readonly options: OptionRecord[] = [
    { id: 'opt-t1', jenis: 'tipe', kode: 'CAMPAIGN', label: 'Campaign', urutan: 1, aktif: true },
    { id: 'opt-t2', jenis: 'tipe', kode: 'EVENT_PAMERAN', label: 'Event Pameran', urutan: 2, aktif: true },
    { id: 'opt-t3', jenis: 'tipe', kode: 'EVENT_BULANAN', label: 'Event Bulanan', urutan: 3, aktif: true },
    { id: 'opt-g1', jenis: 'tujuan', kode: 'CLOSING', label: 'Closing/Penjualan', urutan: 1, aktif: true },
    { id: 'opt-g2', jenis: 'tujuan', kode: 'ENGAGEMENT', label: 'Engagement', urutan: 2, aktif: true },
    { id: 'opt-g3', jenis: 'tujuan', kode: 'FOLLOWERS', label: 'Followers', urutan: 3, aktif: true },
    { id: 'opt-g4', jenis: 'tujuan', kode: 'VIRAL', label: 'Viral/Awareness', urutan: 4, aktif: true },
  ];

  private readonly glossary: GlossaryItem[] = [
    {
      id: 'gl-1',
      slug: 'roas-gabungan',
      istilah: 'ROAS Gabungan',
      ringkasan: 'Perbandingan total revenue bulanan terhadap seluruh biaya kategori Ads pada bulan tersebut.',
      definisi:
        'ROAS bulanan memakai Total Revenue bulanan (seluruh penjualan termasuk di luar campaign), dibagi total Biaya Ads (entri bertanda Ads + Biaya Ads Always-On).',
      rumus: 'Rev_bln ÷ BA_bln',
      contoh: 'Desember: Rp150.000.000 ÷ Rp13.000.000 = 11,54x (Kasus 3).',
      cara_membaca: 'Bandingkan dengan Break-even ROAS Gabungan. Nilai ≥ BE-ROAS berarti efisiensi iklan menutup biaya setelah HPP.',
      urutan: 1,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-2',
      slug: 'break-even-roas',
      istilah: 'Break-even ROAS',
      ringkasan: 'Nilai ROAS minimum agar Laba setelah HPP bernilai impas (≥ 0).',
      definisi:
        'Titik impas ROAS yang memperhitungkan total biaya campaign/bulanan, biaya kategori Ads, dan persentase margin tetap brand.',
      rumus: 'TB ÷ (BA × Margin)',
      contoh: 'Kasus 1: Rp10.000.000 ÷ (Rp8.000.000 × 0,40) = 3,13x.',
      cara_membaca: 'Selama ROAS berada di atas Break-even ROAS, Laba setelah HPP bernilai positif.',
      urutan: 2,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-3',
      slug: 'mer',
      istilah: 'MER (Marketing Efficiency Ratio)',
      ringkasan: 'Rasio efisiensi pemasaran menyeluruh di level bulanan terhadap seluruh total biaya.',
      definisi:
        'Mengukur berapa kali lipat Total Revenue bulanan yang dihasilkan dari setiap Rupiah Total Biaya pemasaran (iklan maupun non-iklan). Tidak dihitung per entri.',
      rumus: 'Rev_bln ÷ TB_bln',
      contoh: 'Kasus 3: Rp150.000.000 ÷ Rp22.000.000 = 6,82x.',
      cara_membaca: 'Semakin tinggi MER, semakin efisien kontribusi seluruh anggaran pemasaran terhadap total penjualan.',
      urutan: 3,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-4',
      slug: 'surplus-defisit-kotor',
      istilah: 'Surplus/Defisit Kotor (SDK)',
      ringkasan: 'Selisih antara Revenue dan Total Biaya sebelum memperhitungkan HPP.',
      definisi:
        'KPI utama untuk melihat selisih langsung pemasukan terhadap pengeluaran pemasaran. Selalu ditampilkan berdampingan dengan Laba setelah HPP agar tidak salah dibaca sebagai laba bersih.',
      rumus: 'Revenue − TB',
      contoh: 'Kasus 2 (Event Pameran): Rp12.000.000 − Rp7.000.000 = Rp5.000.000 (surplus kotor), sementara Laba setelah HPP negatif Rp2.200.000.',
      cara_membaca: 'Hijau bila ≥ 0, merah bila negatif. Selalu cek Laba setelah HPP di sebelahnya.',
      urutan: 4,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-5',
      slug: 'laba-setelah-hpp',
      istilah: 'Laba setelah HPP (LH)',
      ringkasan: 'Estimasi laba setelah mengurangi HPP (via margin snapshot) dan Total Biaya.',
      definisi:
        'Dihitung dari Revenue dikali Margin Snapshot brand dikurangi Total Biaya. Memberi gambaran profitabilitas yang lebih mendekati kenyataan.',
      rumus: 'Revenue × Margin − TB',
      contoh: 'Kasus 3: Rp150.000.000 × 0,40 − Rp22.000.000 = Rp38.000.000.',
      cara_membaca: 'Hijau bila ≥ 0, merah bila negatif.',
      urutan: 5,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-6',
      slug: 'roi',
      istilah: 'ROI (Return on Investment)',
      ringkasan: 'Persentase pengembalian Laba setelah HPP dibandingkan Total Biaya.',
      definisi:
        'Mengukur persentase laba bersih pemasaran (setelah HPP) atas seluruh biaya yang dikeluarkan.',
      rumus: '(Revenue × Margin − TB) ÷ TB',
      contoh: 'Kasus 1: (Rp40jt × 40% − Rp10jt) ÷ Rp10jt = 60,0%.',
      cara_membaca: 'Positif berarti investasi menghasilkan laba setelah HPP; negatif berarti defisit setelah HPP.',
      urutan: 6,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-7',
      slug: 'cpa',
      istilah: 'CPA (Cost per Order)',
      ringkasan: 'Rata-rata total biaya pemasaran untuk menghasilkan satu order/closing.',
      definisi:
        'Di Nura Metrics (BR-11), CPA adalah biaya per order (bukan CAC per pelanggan baru). Bernilai 0 bila Total Biaya = 0 dan Order > 0.',
      rumus: 'TB ÷ Order',
      contoh: 'Kasus 3: Rp22.000.000 ÷ 600 = Rp36.667 per order.',
      cara_membaca: 'Semakin rendah CPA dibanding margin per order (AOV × Margin), semakin sehat unit ekonomi.',
      urutan: 7,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-8',
      slug: 'aov',
      istilah: 'AOV (Average Order Value)',
      ringkasan: 'Rata-rata nominal penjualan per satu order.',
      definisi:
        'Nilai rata-rata transaksi pelanggan setelah diskon/voucher dan sebelum retur/cancel.',
      rumus: 'Revenue ÷ Order',
      contoh: 'Kasus 3: Rp150.000.000 ÷ 600 = Rp250.000.',
      cara_membaca: 'Digunakan bersama CPA dan Margin untuk mengevaluasi ruang biaya akuisisi.',
      urutan: 8,
      tampil_publik: true,
      aktif: true,
    },
    {
      id: 'gl-9',
      slug: 'snapshot-margin',
      istilah: 'Snapshot Margin',
      ringkasan: 'Salinan persentase margin brand yang dikunci saat entri atau rekap bulanan dibuat.',
      definisi:
        'Sesuai BR-03, perubahan margin pada master Brand hanya berlaku untuk entri dan rekap baru agar riwayat keuangan lama tidak berubah.',
      rumus: 'margin_snapshot = Brands.margin (saat dibuat)',
      contoh: 'Brand Nusantara bermargin 40% (0,40) disalin ke semua entri Desember 2026.',
      cara_membaca: 'Hanya terlihat di tampilan internal untuk audit histori margin.',
      urutan: 9,
      tampil_publik: false,
      aktif: true,
    },
  ];

  getDevPreviewUser(role: UserRole): SessionUser {
    if (role === 'user') {
      return {
        id: 'dev-user-rina',
        username: 'rina',
        nama: 'Rina Putri',
        role: 'user',
        wajib_ganti_password: false,
        isDevelopmentPreview: true,
      };
    }
    return {
      id: 'dev-superadmin-nura',
      username: 'admin.nura',
      nama: 'Nadya Kusuma',
      role: 'superadmin',
      wajib_ganti_password: false,
      isDevelopmentPreview: true,
    };
  }

  async getMetaData(): Promise<{
    brands: BrandRecord[];
    categories: CategoryRecord[];
    options: OptionRecord[];
  }> {
    return {
      brands: this.brands.filter((b) => b.aktif),
      categories: this.categories.filter((c) => c.aktif),
      options: this.options.filter((o) => o.aktif),
    };
  }

  async getBrands(): Promise<BrandRecord[]> {
    return this.brands;
  }

  async getCategories(): Promise<CategoryRecord[]> {
    return this.categories;
  }

  async getOptions(): Promise<OptionRecord[]> {
    return this.options;
  }

  async listUsers(): Promise<PublicUserSummary[]> {
    return [
      {
        id: 'dev-superadmin-nura',
        username: 'admin.nura',
        nama: 'Nadya Kusuma',
        role: 'superadmin',
        aktif: true,
        wajib_ganti_password: false,
      },
      {
        id: 'dev-user-rina',
        username: 'rina',
        nama: 'Rina Putri',
        role: 'user',
        aktif: true,
        wajib_ganti_password: false,
      },
      {
        id: 'dev-user-dimas',
        username: 'dimas',
        nama: 'Dimas Pratama',
        role: 'user',
        aktif: true,
        wajib_ganti_password: false,
      },
    ];
  }

  async getGlossary({ publicOnly }: { publicOnly: boolean }): Promise<GlossaryItem[]> {
    const items: GlossaryItem[] = CANONICAL_GLOSSARY_TERMS.map((term, idx) => ({
      id: `gl-${idx + 1}`,
      ...term,
    }));
    return items.filter((item) => item.aktif && (!publicOnly || item.tampil_publik));
  }

  async getGlossaryLiveExamples(): Promise<GlossaryLiveExamples | null> {
    return null;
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
    const allEntries: DashboardPreviewResponse['recentEntries'] = [
      {
        id: 'ent-001',
        nama: 'Campaign Payday Sale Desember',
        brandId: 'brand-nusantara',
        brandNama: 'Brand Nusantara',
        tipe: 'CAMPAIGN',
        tujuan: ['CLOSING', 'ENGAGEMENT'],
        tanggalMulai: '2026-12-12',
        tanggalSelesai: '2026-12-14',
        bulan: '2026-12',
        revenue: 40_000_000,
        totalBiaya: 10_000_000,
        biayaAds: 8_000_000,
        jumlahOrder: 200,
        marginSnapshot: 0.4,
        roas: 5.0,
        beRoas: 3.125,
        roi: 0.6,
        cpa: 50_000,
        aov: 200_000,
        sdk: 30_000_000,
        sdkPercent: 3.0,
        labaSetelahHpp: 6_000_000,
        indicator: 'positive',
        catatan: 'Fixture Kasus 1 (Dokumen Master §2.6): Ads Rp8 jt + Giveaway Rp2 jt.',
        costs: [
          { kategoriNama: 'Ads', isAds: true, nominal: 8_000_000 },
          { kategoriNama: 'Giveaway', isAds: false, nominal: 2_000_000 },
        ],
      },
      {
        id: 'ent-002',
        nama: 'Event Pameran Akhir Tahun',
        brandId: 'brand-nusantara',
        brandNama: 'Brand Nusantara',
        tipe: 'EVENT_PAMERAN',
        tujuan: ['CLOSING'],
        tanggalMulai: '2026-12-18',
        tanggalSelesai: '2026-12-20',
        bulan: '2026-12',
        revenue: 12_000_000,
        totalBiaya: 7_000_000,
        biayaAds: 0,
        jumlahOrder: 40,
        marginSnapshot: 0.4,
        roas: null,
        beRoas: null,
        roi: -0.3143,
        cpa: 175_000,
        aov: 300_000,
        sdk: 5_000_000,
        sdkPercent: 0.7143,
        labaSetelahHpp: -2_200_000,
        indicator: 'neutral',
        catatan: 'Fixture Kasus 2 (Dokumen Master §2.6): Tanpa biaya Ads, SDK positif namun LH negatif.',
        costs: [
          { kategoriNama: 'Sewa Booth/Stand', isAds: false, nominal: 6_000_000 },
          { kategoriNama: 'Properti Campaign', isAds: false, nominal: 1_000_000 },
        ],
      },
      {
        id: 'ent-003',
        nama: 'Flash Sale Harbolnas 12.12',
        brandId: 'brand-arunika',
        brandNama: 'Brand Arunika',
        tipe: 'EVENT_BULANAN',
        tujuan: ['CLOSING', 'VIRAL'],
        tanggalMulai: '2026-12-11',
        tanggalSelesai: '2026-12-13',
        bulan: '2026-12',
        revenue: 56_000_000,
        totalBiaya: 16_000_000,
        biayaAds: 11_000_000,
        jumlahOrder: 224,
        marginSnapshot: 0.35,
        roas: 5.09,
        beRoas: 4.16,
        roi: 0.225,
        cpa: 71_429,
        aov: 250_000,
        sdk: 40_000_000,
        sdkPercent: 2.5,
        labaSetelahHpp: 3_600_000,
        indicator: 'positive',
        catatan: 'Promo 12.12 lintas TikTok, Shopee, dan Tokopedia.',
        costs: [
          { kategoriNama: 'Ads', isAds: true, nominal: 11_000_000 },
          { kategoriNama: 'KOL/Endorse', isAds: false, nominal: 4_000_000 },
          { kategoriNama: 'Giveaway', isAds: false, nominal: 1_000_000 },
        ],
      },
      {
        id: 'ent-004',
        nama: 'Kampanye Brand Awareness Q4',
        brandId: 'brand-arunika',
        brandNama: 'Brand Arunika',
        tipe: 'CAMPAIGN',
        tujuan: ['VIRAL', 'FOLLOWERS'],
        tanggalMulai: '2026-12-04',
        tanggalSelesai: '2026-12-09',
        bulan: '2026-12',
        revenue: 9_000_000,
        totalBiaya: 6_500_000,
        biayaAds: 4_500_000,
        jumlahOrder: 36,
        marginSnapshot: 0.35,
        roas: 2.0,
        beRoas: 4.13,
        roi: -0.5154,
        cpa: 180_556,
        aov: 250_000,
        sdk: 2_500_000,
        sdkPercent: 0.3846,
        labaSetelahHpp: -3_350_000,
        indicator: 'neutral',
        catatan: 'Tujuan non-Closing: sesuai BR-14 indikator tetap netral.',
        costs: [
          { kategoriNama: 'Ads', isAds: true, nominal: 4_500_000 },
          { kategoriNama: 'KOL/Endorse', isAds: false, nominal: 2_000_000 },
        ],
      },
      {
        id: 'ent-005',
        nama: 'Promo Payday November',
        brandId: 'brand-nusantara',
        brandNama: 'Brand Nusantara',
        tipe: 'EVENT_BULANAN',
        tujuan: ['CLOSING'],
        tanggalMulai: '2026-11-25',
        tanggalSelesai: '2026-11-28',
        bulan: '2026-11',
        revenue: 34_000_000,
        totalBiaya: 11_000_000,
        biayaAds: 9_000_000,
        jumlahOrder: 155,
        marginSnapshot: 0.4,
        roas: 3.78,
        beRoas: 3.06,
        roi: 0.2364,
        cpa: 70_968,
        aov: 219_355,
        sdk: 23_000_000,
        sdkPercent: 2.0909,
        labaSetelahHpp: 2_600_000,
        indicator: 'positive',
        catatan: 'Campaign akhir bulan November.',
        costs: [
          { kategoriNama: 'Ads', isAds: true, nominal: 9_000_000 },
          { kategoriNama: 'Giveaway', isAds: false, nominal: 2_000_000 },
        ],
      },
    ];

    const filteredEntries = allEntries.filter((entry) => {
      const brandMatches = brandId === 'all' || entry.brandId === brandId;
      if (!brandMatches) return false;
      if (periodKey === '2026-10-no-ads') return false;
      if (periodKey === '2026-12') return entry.bulan === '2026-12';
      if (periodKey === '2026-11-missing-recap') return entry.bulan === '2026-11';
      return true;
    });

    // Special case fixture: Kasus 4 (Bulan C tanpa entri & tanpa biaya Ads)
    if (periodKey === '2026-10-no-ads') {
      return {
        isDevelopmentPreview: true,
        dataSource: 'development_fixtures',
        brandId,
        periodKey,
        comparePrevious,
        warnings: [],
        summary: {
          revenue: 80_000_000,
          totalBiaya: 0,
          biayaAds: 0,
          sdk: 80_000_000,
          sdkPercent: null,
          labaSetelahHpp: 32_000_000,
          roasGabungan: null,
          beRoasGabungan: null,
          mer: null,
          roi: null,
          cpa: 0,
          aov: 250_000,
          totalOrder: 320,
          deltas: {
            revenuePct: comparePrevious ? -12.5 : null,
            totalBiayaPct: null,
            sdkPct: comparePrevious ? 6.4 : null,
            labaSetelahHppPct: comparePrevious ? 18.5 : null,
            roasGabunganPct: null,
            merPct: null,
            roiPp: null,
            cpaPct: null,
            aovPct: comparePrevious ? 4.2 : null,
            totalOrderPct: comparePrevious ? -16.0 : null,
          },
        },
        monthlySeries: [
          {
            bulan: '2026-08',
            label: 'Agu 2026',
            hasRecap: true,
            revenue: 98_000_000,
            totalBiaya: 16_000_000,
            biayaAds: 10_000_000,
            sdk: 82_000_000,
            labaSetelahHpp: 23_200_000,
            roasGabungan: 9.8,
            beRoasGabungan: 4.0,
            mer: 6.13,
            roi: 1.45,
            cpa: 41_026,
            aov: 251_282,
            totalOrder: 390,
          },
          {
            bulan: '2026-09',
            label: 'Sep 2026',
            hasRecap: true,
            revenue: 91_400_000,
            totalBiaya: 14_000_000,
            biayaAds: 9_000_000,
            sdk: 77_400_000,
            labaSetelahHpp: 22_560_000,
            roasGabungan: 10.16,
            beRoasGabungan: 3.89,
            mer: 6.53,
            roi: 1.61,
            cpa: 36_745,
            aov: 239_895,
            totalOrder: 381,
          },
          {
            bulan: '2026-10',
            label: 'Okt 2026',
            hasRecap: true,
            revenue: 80_000_000,
            totalBiaya: 0,
            biayaAds: 0,
            sdk: 80_000_000,
            labaSetelahHpp: 32_000_000,
            roasGabungan: null,
            beRoasGabungan: null,
            mer: null,
            roi: null,
            cpa: 0,
            aov: 250_000,
            totalOrder: 320,
          },
        ],
        costComposition: [],
        recentEntries: [],
      };
    }

    // Special case fixture: Month without monthly recap (DSH-06)
    if (periodKey === '2026-11-missing-recap') {
      return {
        isDevelopmentPreview: true,
        dataSource: 'development_fixtures',
        brandId,
        periodKey,
        comparePrevious,
        warnings: [
          {
            code: 'MISSING_MONTHLY_RECAP',
            bulan: '2026-11',
            brandNama: brandId === 'brand-arunika' ? 'Brand Arunika' : 'Brand Nusantara',
          },
        ],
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
        monthlySeries: [
          {
            bulan: '2026-09',
            label: 'Sep 2026',
            hasRecap: true,
            revenue: 112_000_000,
            totalBiaya: 18_500_000,
            biayaAds: 11_000_000,
            sdk: 93_500_000,
            labaSetelahHpp: 26_300_000,
            roasGabungan: 10.18,
            beRoasGabungan: 4.2,
            mer: 6.05,
            roi: 1.42,
            cpa: 40_217,
            aov: 243_478,
            totalOrder: 460,
          },
          {
            bulan: '2026-10',
            label: 'Okt 2026',
            hasRecap: true,
            revenue: 126_000_000,
            totalBiaya: 19_500_000,
            biayaAds: 12_000_000,
            sdk: 106_500_000,
            labaSetelahHpp: 30_900_000,
            roasGabungan: 10.5,
            beRoasGabungan: 4.06,
            mer: 6.46,
            roi: 1.58,
            cpa: 37_500,
            aov: 242_308,
            totalOrder: 520,
          },
          {
            bulan: '2026-11',
            label: 'Nov 2026',
            hasRecap: false,
            revenue: 0,
            totalBiaya: 0,
            biayaAds: 0,
            sdk: 0,
            labaSetelahHpp: 0,
            roasGabungan: null,
            beRoasGabungan: null,
            mer: null,
            roi: null,
            cpa: null,
            aov: null,
            totalOrder: 0,
          },
        ],
        costComposition: [],
        recentEntries: filteredEntries,
      };
    }

    // Standard fixture profiles by Brand (Kasus 3 for Brand Nusantara; Arunika; or Combined All Brands)
    if (brandId === 'brand-nusantara') {
      const is3Months = periodKey === 'last-3-months';
      return {
        isDevelopmentPreview: true,
        dataSource: 'development_fixtures',
        brandId,
        periodKey,
        comparePrevious,
        warnings: [],
        summary: is3Months
          ? {
              revenue: 358_000_000,
              totalBiaya: 52_000_000,
              biayaAds: 31_000_000,
              sdk: 306_000_000,
              sdkPercent: 5.8846,
              labaSetelahHpp: 91_200_000,
              roasGabungan: 11.55,
              beRoasGabungan: 4.19,
              mer: 6.88,
              roi: 1.7538,
              cpa: 35_862,
              aov: 246_897,
              totalOrder: 1450,
              deltas: {
                revenuePct: comparePrevious ? 14.2 : null,
                totalBiayaPct: comparePrevious ? 6.1 : null,
                sdkPct: comparePrevious ? 15.8 : null,
                labaSetelahHppPct: comparePrevious ? 19.4 : null,
                roasGabunganPct: comparePrevious ? 8.3 : null,
                merPct: comparePrevious ? 7.6 : null,
                roiPp: comparePrevious ? 12.4 : null,
                cpaPct: comparePrevious ? -5.2 : null,
                aovPct: comparePrevious ? 2.1 : null,
                totalOrderPct: comparePrevious ? 11.8 : null,
              },
            }
          : {
              // Exact Kasus 3 numbers from Dokumen Master §2.6
              revenue: 150_000_000,
              totalBiaya: 22_000_000,
              biayaAds: 13_000_000,
              sdk: 128_000_000,
              sdkPercent: 5.8182,
              labaSetelahHpp: 38_000_000,
              roasGabungan: 11.54,
              beRoasGabungan: 4.23,
              mer: 6.82,
              roi: 1.7273,
              cpa: 36_667,
              aov: 250_000,
              totalOrder: 600,
              deltas: {
                revenuePct: comparePrevious ? 17.2 : null,
                totalBiayaPct: comparePrevious ? 12.8 : null,
                sdkPct: comparePrevious ? 18.0 : null,
                labaSetelahHppPct: comparePrevious ? 19.9 : null,
                roasGabunganPct: comparePrevious ? 8.2 : null,
                merPct: comparePrevious ? 3.9 : null,
                roiPp: comparePrevious ? 10.2 : null,
                cpaPct: comparePrevious ? -1.4 : null,
                aovPct: comparePrevious ? 2.4 : null,
                totalOrderPct: comparePrevious ? 14.5 : null,
              },
            },
        monthlySeries: [
          {
            bulan: '2026-09',
            label: 'Sep 2026',
            hasRecap: true,
            revenue: 108_000_000,
            totalBiaya: 17_500_000,
            biayaAds: 10_500_000,
            sdk: 90_500_000,
            labaSetelahHpp: 25_700_000,
            roasGabungan: 10.29,
            beRoasGabungan: 4.17,
            mer: 6.17,
            roi: 1.4686,
            cpa: 39_773,
            aov: 245_455,
            totalOrder: 440,
          },
          {
            bulan: '2026-10',
            label: 'Okt 2026',
            hasRecap: true,
            revenue: 80_000_000,
            totalBiaya: 10_500_000,
            biayaAds: 6_000_000,
            sdk: 69_500_000,
            labaSetelahHpp: 21_500_000,
            roasGabungan: 13.33,
            beRoasGabungan: 4.38,
            mer: 7.62,
            roi: 2.0476,
            cpa: 32_813,
            aov: 250_000,
            totalOrder: 320,
          },
          {
            bulan: '2026-11',
            label: 'Nov 2026',
            hasRecap: true,
            revenue: 128_000_000,
            totalBiaya: 19_500_000,
            biayaAds: 12_000_000,
            sdk: 108_500_000,
            labaSetelahHpp: 31_700_000,
            roasGabungan: 10.67,
            beRoasGabungan: 4.06,
            mer: 6.56,
            roi: 1.6256,
            cpa: 37_214,
            aov: 244_275,
            totalOrder: 524,
          },
          {
            bulan: '2026-12',
            label: 'Des 2026',
            hasRecap: true,
            revenue: 150_000_000,
            totalBiaya: 22_000_000,
            biayaAds: 13_000_000,
            sdk: 128_000_000,
            labaSetelahHpp: 38_000_000,
            roasGabungan: 11.54,
            beRoasGabungan: 4.23,
            mer: 6.82,
            roi: 1.7273,
            cpa: 36_667,
            aov: 250_000,
            totalOrder: 600,
          },
        ],
        costComposition: [
          { kategori: 'Ads (Entri + Always-On)', isAds: true, nominal: 13_000_000, sharePercent: 59.1 },
          { kategori: 'Sewa Booth/Stand', isAds: false, nominal: 6_000_000, sharePercent: 27.3 },
          { kategori: 'Giveaway', isAds: false, nominal: 2_000_000, sharePercent: 9.1 },
          { kategori: 'Properti Campaign', isAds: false, nominal: 1_000_000, sharePercent: 4.5 },
        ],
        recentEntries: filteredEntries,
      };
    }

    if (brandId === 'brand-arunika') {
      return {
        isDevelopmentPreview: true,
        dataSource: 'development_fixtures',
        brandId,
        periodKey,
        comparePrevious,
        warnings: [],
        summary: {
          revenue: 112_000_000,
          totalBiaya: 26_500_000,
          biayaAds: 19_500_000,
          sdk: 85_500_000,
          sdkPercent: 3.2264,
          labaSetelahHpp: 12_700_000,
          roasGabungan: 5.74,
          beRoasGabungan: 3.88,
          mer: 4.23,
          roi: 0.4792,
          cpa: 58_889,
          aov: 248_889,
          totalOrder: 450,
          deltas: {
            revenuePct: comparePrevious ? 9.8 : null,
            totalBiayaPct: comparePrevious ? 14.2 : null,
            sdkPct: comparePrevious ? 8.5 : null,
            labaSetelahHppPct: comparePrevious ? 1.6 : null,
            roasGabunganPct: comparePrevious ? -3.4 : null,
            merPct: comparePrevious ? -3.8 : null,
            roiPp: comparePrevious ? -5.8 : null,
            cpaPct: comparePrevious ? 4.9 : null,
            aovPct: comparePrevious ? 1.0 : null,
            totalOrderPct: comparePrevious ? 8.7 : null,
          },
        },
        monthlySeries: [
          {
            bulan: '2026-09',
            label: 'Sep 2026',
            hasRecap: true,
            revenue: 86_000_000,
            totalBiaya: 20_000_000,
            biayaAds: 14_500_000,
            sdk: 66_000_000,
            labaSetelahHpp: 10_100_000,
            roasGabungan: 5.93,
            beRoasGabungan: 3.94,
            mer: 4.3,
            roi: 0.505,
            cpa: 56_338,
            aov: 242_254,
            totalOrder: 355,
          },
          {
            bulan: '2026-10',
            label: 'Okt 2026',
            hasRecap: true,
            revenue: 94_000_000,
            totalBiaya: 21_500_000,
            biayaAds: 15_500_000,
            sdk: 72_500_000,
            labaSetelahHpp: 11_400_000,
            roasGabungan: 6.06,
            beRoasGabungan: 3.96,
            mer: 4.37,
            roi: 0.5302,
            cpa: 55_844,
            aov: 244_156,
            totalOrder: 385,
          },
          {
            bulan: '2026-11',
            label: 'Nov 2026',
            hasRecap: true,
            revenue: 102_000_000,
            totalBiaya: 23_200_000,
            biayaAds: 17_200_000,
            sdk: 78_800_000,
            labaSetelahHpp: 12_500_000,
            roasGabungan: 5.93,
            beRoasGabungan: 3.85,
            mer: 4.4,
            roi: 0.5388,
            cpa: 56_039,
            aov: 246_377,
            totalOrder: 414,
          },
          {
            bulan: '2026-12',
            label: 'Des 2026',
            hasRecap: true,
            revenue: 112_000_000,
            totalBiaya: 26_500_000,
            biayaAds: 19_500_000,
            sdk: 85_500_000,
            labaSetelahHpp: 12_700_000,
            roasGabungan: 5.74,
            beRoasGabungan: 3.88,
            mer: 4.23,
            roi: 0.4792,
            cpa: 58_889,
            aov: 248_889,
            totalOrder: 450,
          },
        ],
        costComposition: [
          { kategori: 'Ads (Entri + Always-On)', isAds: true, nominal: 19_500_000, sharePercent: 73.6 },
          { kategori: 'KOL/Endorse', isAds: false, nominal: 6_000_000, sharePercent: 22.6 },
          { kategori: 'Giveaway', isAds: false, nominal: 1_000_000, sharePercent: 3.8 },
        ],
        recentEntries: filteredEntries,
      };
    }

    // Combined All Brands ("all") — aggregated from base components (Dokumen Master §2.4)
    const is3Months = periodKey === 'last-3-months';
    return {
      isDevelopmentPreview: true,
      dataSource: 'development_fixtures',
      brandId: 'all',
      periodKey,
      comparePrevious,
      warnings: [],
      summary: is3Months
        ? {
            revenue: 666_000_000,
            totalBiaya: 123_200_000,
            biayaAds: 83_200_000,
            sdk: 542_800_000,
            sdkPercent: 4.4058,
            labaSetelahHpp: 127_800_000,
            roasGabungan: 8.0,
            beRoasGabungan: 3.93,
            mer: 5.41,
            roi: 1.0373,
            cpa: 45_647,
            aov: 246_758,
            totalOrder: 2699,
            deltas: {
              revenuePct: comparePrevious ? 12.6 : null,
              totalBiayaPct: comparePrevious ? 9.4 : null,
              sdkPct: comparePrevious ? 13.4 : null,
              labaSetelahHppPct: comparePrevious ? 15.1 : null,
              roasGabunganPct: comparePrevious ? 4.8 : null,
              merPct: comparePrevious ? 3.0 : null,
              roiPp: comparePrevious ? 5.2 : null,
              cpaPct: comparePrevious ? -2.1 : null,
              aovPct: comparePrevious ? 1.8 : null,
              totalOrderPct: comparePrevious ? 10.6 : null,
            },
          }
        : {
            revenue: 262_000_000,
            totalBiaya: 48_500_000,
            biayaAds: 32_500_000,
            sdk: 213_500_000,
            sdkPercent: 4.4021,
            labaSetelahHpp: 50_700_000,
            roasGabungan: 8.06,
            beRoasGabungan: 3.94,
            mer: 5.4,
            roi: 1.0454,
            cpa: 46_190,
            aov: 249_524,
            totalOrder: 1050,
            deltas: {
              revenuePct: comparePrevious ? 13.9 : null,
              totalBiayaPct: comparePrevious ? 13.6 : null,
              sdkPct: comparePrevious ? 14.0 : null,
              labaSetelahHppPct: comparePrevious ? 14.7 : null,
              roasGabunganPct: comparePrevious ? 2.3 : null,
              merPct: comparePrevious ? 0.3 : null,
              roiPp: comparePrevious ? 1.0 : null,
              cpaPct: comparePrevious ? 1.5 : null,
              aovPct: comparePrevious ? 1.8 : null,
              totalOrderPct: comparePrevious ? 11.9 : null,
            },
          },
      monthlySeries: [
        {
          bulan: '2026-09',
          label: 'Sep 2026',
          hasRecap: true,
          revenue: 194_000_000,
          totalBiaya: 37_500_000,
          biayaAds: 25_000_000,
          sdk: 156_500_000,
          labaSetelahHpp: 35_800_000,
          roasGabungan: 7.76,
          beRoasGabungan: 3.97,
          mer: 5.17,
          roi: 0.9547,
          cpa: 47_170,
          aov: 244_025,
          totalOrder: 795,
        },
        {
          bulan: '2026-10',
          label: 'Okt 2026',
          hasRecap: true,
          revenue: 174_000_000,
          totalBiaya: 32_000_000,
          biayaAds: 21_500_000,
          sdk: 142_000_000,
          labaSetelahHpp: 32_900_000,
          roasGabungan: 8.09,
          beRoasGabungan: 4.0,
          mer: 5.44,
          roi: 1.0281,
          cpa: 45_390,
          aov: 246_809,
          totalOrder: 705,
        },
        {
          bulan: '2026-11',
          label: 'Nov 2026',
          hasRecap: true,
          revenue: 230_000_000,
          totalBiaya: 42_700_000,
          biayaAds: 29_200_000,
          sdk: 187_300_000,
          labaSetelahHpp: 44_200_000,
          roasGabungan: 7.88,
          beRoasGabungan: 3.87,
          mer: 5.39,
          roi: 1.0351,
          cpa: 45_522,
          aov: 245_203,
          totalOrder: 938,
        },
        {
          bulan: '2026-12',
          label: 'Des 2026',
          hasRecap: true,
          revenue: 262_000_000,
          totalBiaya: 48_500_000,
          biayaAds: 32_500_000,
          sdk: 213_500_000,
          labaSetelahHpp: 50_700_000,
          roasGabungan: 8.06,
          beRoasGabungan: 3.94,
          mer: 5.4,
          roi: 1.0454,
          cpa: 46_190,
          aov: 249_524,
          totalOrder: 1050,
        },
      ],
      costComposition: [
        { kategori: 'Ads (Entri + Always-On)', isAds: true, nominal: 32_500_000, sharePercent: 67.0 },
        { kategori: 'Sewa Booth/Stand', isAds: false, nominal: 6_000_000, sharePercent: 12.4 },
        { kategori: 'KOL/Endorse', isAds: false, nominal: 6_000_000, sharePercent: 12.4 },
        { kategori: 'Giveaway', isAds: false, nominal: 3_000_000, sharePercent: 6.2 },
        { kategori: 'Properti Campaign', isAds: false, nominal: 1_000_000, sharePercent: 2.0 },
      ],
      recentEntries: filteredEntries,
    };
  }

  private getFixtureEntriesWithMetrics(): EntryWithMetrics[] {
    const raw: Array<{
      id: string;
      brand_id: string;
      tipe: string;
      nama: string;
      tujuan: string[];
      catatan: string;
      tanggal_mulai: string;
      tanggal_selesai: string;
      revenue: number;
      jumlah_order: number;
      margin_snapshot: number;
      dibuat_oleh: string;
      dibuat_pada: string;
      diubah_oleh: string;
      diubah_pada: string;
      costs: EntryCostRecord[];
    }> = [
      {
        id: 'ent-001',
        brand_id: 'brand-nusantara',
        tipe: 'CAMPAIGN',
        nama: 'Campaign Payday Sale Desember',
        tujuan: ['CLOSING', 'ENGAGEMENT'],
        catatan: 'Fixture Kasus 1 (Dokumen Master §2.6): Ads Rp8 jt + Giveaway Rp2 jt.',
        tanggal_mulai: '2026-12-12',
        tanggal_selesai: '2026-12-14',
        revenue: 40_000_000,
        jumlah_order: 200,
        margin_snapshot: 0.4,
        dibuat_oleh: 'rina',
        dibuat_pada: '2026-12-12T03:00:00.000Z',
        diubah_oleh: 'rina',
        diubah_pada: '2026-12-12T03:00:00.000Z',
        costs: [
          {
            id: 'cost-001-1',
            entry_id: 'ent-001',
            kategori_id: 'cat-ads',
            kategori_nama: 'Ads',
            kategori_nama_en: 'Ads',
            is_ads: true,
            nominal: 8_000_000,
            dihapus: false,
          },
          {
            id: 'cost-001-2',
            entry_id: 'ent-001',
            kategori_id: 'cat-giveaway',
            kategori_nama: 'Giveaway',
            kategori_nama_en: 'Giveaway',
            is_ads: false,
            nominal: 2_000_000,
            dihapus: false,
          },
        ],
      },
      {
        id: 'ent-002',
        brand_id: 'brand-nusantara',
        tipe: 'EVENT_PAMERAN',
        nama: 'Event Pameran Akhir Tahun',
        tujuan: ['CLOSING'],
        catatan: 'Fixture Kasus 2 (Dokumen Master §2.6): Tanpa biaya Ads, SDK positif namun LH negatif.',
        tanggal_mulai: '2026-12-18',
        tanggal_selesai: '2026-12-20',
        revenue: 12_000_000,
        jumlah_order: 40,
        margin_snapshot: 0.4,
        dibuat_oleh: 'rina',
        dibuat_pada: '2026-12-18T03:00:00.000Z',
        diubah_oleh: 'rina',
        diubah_pada: '2026-12-18T03:00:00.000Z',
        costs: [
          {
            id: 'cost-002-1',
            entry_id: 'ent-002',
            kategori_id: 'cat-booth',
            kategori_nama: 'Sewa Booth/Stand',
            kategori_nama_en: 'Booth/Stand Rental',
            is_ads: false,
            nominal: 6_000_000,
            dihapus: false,
          },
          {
            id: 'cost-002-2',
            entry_id: 'ent-002',
            kategori_id: 'cat-properti',
            kategori_nama: 'Properti Campaign',
            kategori_nama_en: 'Campaign Props',
            is_ads: false,
            nominal: 1_000_000,
            dihapus: false,
          },
        ],
      },
    ];

    const brandMap = new Map(this.brands.map((b) => [b.id, b]));
    return raw
      .map((item) => {
        const brand = brandMap.get(item.brand_id);
        return {
          ...item,
          brand_nama: brand?.nama ?? item.brand_id,
          brand_aktif: brand?.aktif ?? false,
          dihapus: false,
          bulan: deriveEntryMonthWib(item.tanggal_mulai),
          metrics: calculateEntryMetrics({
            revenue: item.revenue,
            jumlah_order: item.jumlah_order,
            margin_snapshot: item.margin_snapshot,
            tujuan: item.tujuan,
            costs: item.costs,
          }),
        };
      })
      .sort((a, b) => {
        if (a.tanggal_mulai !== b.tanggal_mulai) {
          return b.tanggal_mulai.localeCompare(a.tanggal_mulai);
        }
        return b.dibuat_pada.localeCompare(a.dibuat_pada);
      });
  }

  async listEntries(filters: EntryFilterParams = {}): Promise<{
    entries: EntryWithMetrics[];
    summary: EntryListSummary;
  }> {
    const all = this.getFixtureEntriesWithMetrics();
    const q = filters.search?.trim().toLowerCase() ?? '';
    const entries = all.filter((entry) => {
      if (filters.brandId && filters.brandId !== 'all' && entry.brand_id !== filters.brandId) {
        return false;
      }
      if (filters.month && entry.bulan !== filters.month) {
        return false;
      }
      if (filters.tipe && filters.tipe !== 'all' && entry.tipe !== filters.tipe) {
        return false;
      }
      if (filters.tujuan && filters.tujuan !== 'all' && !entry.tujuan.includes(filters.tujuan)) {
        return false;
      }
      if (q && !entry.nama.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const summary: EntryListSummary = {
      totalEntries: entries.length,
      totalRevenue: entries.reduce((acc, e) => acc + e.revenue, 0),
      totalBiaya: entries.reduce((acc, e) => acc + e.metrics.totalBiaya, 0),
    };
    return { entries, summary };
  }

  async getEntryById(id: string): Promise<{
    entry: EntryWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null> {
    const found = this.getFixtureEntriesWithMetrics().find((e) => e.id === id);
    if (!found) return null;
    return { entry: found, mon04Warning: null };
  }

  private getFixtureMonthlyRecaps(): MonthlyRecapWithMetrics[] {
    const allEntries = this.getFixtureEntriesWithMetrics();
    const brandMap = new Map(this.brands.map((b) => [b.id, b]));
    const rawRecaps = [
      {
        id: 'monthly-dev-2026-12',
        brand_id: 'brand-nusantara',
        bulan: '2026-12',
        total_revenue: 150_000_000,
        total_order: 600,
        biaya_ads_alwayson: 5_000_000,
        margin_snapshot: 0.4,
        catatan: 'Fixture Kasus 3 (Dokumen Master §2.6): Payday + Pameran + Ads Always-On Rp5 jt.',
        dibuat_oleh: 'rina',
        dibuat_pada: '2026-12-20T05:00:00.000Z',
        diubah_oleh: 'rina',
        diubah_pada: '2026-12-20T05:00:00.000Z',
        dihapus: false,
      },
      {
        id: 'monthly-dev-2026-10',
        brand_id: 'brand-nusantara',
        bulan: '2026-10',
        total_revenue: 80_000_000,
        total_order: 320,
        biaya_ads_alwayson: 0,
        margin_snapshot: 0.4,
        catatan: 'Fixture Kasus 4 (Dokumen Master §2.6): Bulan tanpa entri & tanpa Ads.',
        dibuat_oleh: 'rina',
        dibuat_pada: '2026-10-31T05:00:00.000Z',
        diubah_oleh: 'rina',
        diubah_pada: '2026-10-31T05:00:00.000Z',
        dihapus: false,
      },
    ];

    return rawRecaps
      .map((recap) => {
        const brand = brandMap.get(recap.brand_id);
        const brandNama = brand?.nama ?? recap.brand_id;
        const matchedEntries = allEntries.filter(
          (e) => e.brand_id === recap.brand_id && e.bulan === recap.bulan,
        );
        const linkedEntries: MonthlyLinkedEntrySummary[] = matchedEntries.map((e) => ({
          id: e.id,
          nama: e.nama,
          tipe: e.tipe,
          tujuan: e.tujuan,
          tanggal_mulai: e.tanggal_mulai,
          tanggal_selesai: e.tanggal_selesai,
          revenue: e.revenue,
          jumlah_order: e.jumlah_order,
          totalBiaya: e.metrics.totalBiaya,
          biayaAds: e.metrics.biayaAds,
        }));
        const metrics = calculateMonthlyMetrics({
          total_revenue: recap.total_revenue,
          total_order: recap.total_order,
          biaya_ads_alwayson: recap.biaya_ads_alwayson,
          margin_snapshot: recap.margin_snapshot,
          entries: linkedEntries,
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
          brand_aktif: brand?.aktif ?? false,
          entryCount: linkedEntries.length,
          entriesRevenue: metrics.entriesRevenue,
          entriesTotalBiaya: metrics.entriesTotalBiaya,
          entriesBiayaAds: metrics.entriesBiayaAds,
          linkedEntries,
          metrics,
          mon04Warning,
        };
      })
      .sort((a, b) => {
        if (a.bulan !== b.bulan) return b.bulan.localeCompare(a.bulan);
        return a.brand_nama.localeCompare(b.brand_nama);
      });
  }

  async listMonthlyRecaps(filters: MonthlyFilterParams = {}): Promise<MonthlyRecapWithMetrics[]> {
    return this.getFixtureMonthlyRecaps().filter((r) => {
      if (filters.brandId && filters.brandId !== 'all' && r.brand_id !== filters.brandId) {
        return false;
      }
      if (filters.month && r.bulan !== filters.month) {
        return false;
      }
      if (filters.year && !r.bulan.startsWith(`${filters.year}-`)) {
        return false;
      }
      return true;
    });
  }

  async getMonthlyRecapById(id: string): Promise<{
    recap: MonthlyRecapWithMetrics;
    mon04Warning: Mon04Warning | null;
  } | null> {
    const found = this.getFixtureMonthlyRecaps().find((r) => r.id === id);
    if (!found) return null;
    return { recap: found, mon04Warning: found.mon04Warning };
  }

  async getLiveDashboard(params: LiveDashboardQueryParams): Promise<LiveDashboardResponse> {
    const allRecaps = this.getFixtureMonthlyRecaps();
    const allEntries = this.getFixtureEntriesWithMetrics();
    const comparison = getComparisonPeriod(params.from, params.to);
    const months = listMonthsInRange(params.from, params.to);

    const matchBrand = (brandId: string) => params.brand === 'all' || brandId === params.brand;

    const currentRecaps = allRecaps.filter(
      (r) => matchBrand(r.brand_id) && r.bulan >= params.from && r.bulan <= params.to,
    );
    const previousRecaps = params.compare
      ? allRecaps.filter(
          (r) =>
            matchBrand(r.brand_id) && r.bulan >= comparison.from && r.bulan <= comparison.to,
        )
      : [];

    const toAggItem = (r: MonthlyRecapWithMetrics) => ({
      total_revenue: r.total_revenue,
      total_order: r.total_order,
      biaya_ads_alwayson: r.biaya_ads_alwayson,
      margin_snapshot: r.margin_snapshot,
      entries_tb: r.entriesTotalBiaya,
      entries_ba: r.entriesBiayaAds,
    });

    const current = aggregateDashboardPeriod(currentRecaps.map(toAggItem));
    const previous = params.compare
      ? aggregateDashboardPeriod(previousRecaps.map(toAggItem))
      : null;
    const deltas = calculatePeriodDeltas(current, previous);

    const missingMonths: string[] = [];
    const partialDetails: DashboardMissingRecapDetail[] = [];
    if (params.brand !== 'all') {
      const bName = this.brands.find((b) => b.id === params.brand)?.nama ?? params.brand;
      for (const m of months) {
        if (!currentRecaps.some((r) => r.bulan === m)) {
          missingMonths.push(m);
          partialDetails.push({ brandId: params.brand, brandName: bName, month: m });
        }
      }
    } else {
      const activeBrands = this.brands.filter((b) => b.aktif);
      for (const m of months) {
        const inMonth = currentRecaps.filter((r) => r.bulan === m);
        if (inMonth.length === 0) missingMonths.push(m);
        for (const b of activeBrands) {
          if (!inMonth.some((r) => r.brand_id === b.id)) {
            partialDetails.push({ brandId: b.id, brandName: b.nama, month: m });
          }
        }
      }
    }

    const monthlySeries: DashboardSeriesPoint[] = months.map((month) => {
      const inMonth = currentRecaps.filter((r) => r.bulan === month);
      if (inMonth.length === 0) {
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
      const agg = aggregateDashboardPeriod(inMonth.map(toAggItem));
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

    const periodEntries = allEntries.filter(
      (e) => matchBrand(e.brand_id) && e.bulan >= params.from && e.bulan <= params.to,
    );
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

    const includedKeys = new Set(currentRecaps.map((r) => `${r.brand_id}::${r.bulan}`));
    const costAcc = new Map<string, { kategori: string; kategoriEn: string; isAds: boolean; nominal: number }>();
    for (const entry of periodEntries) {
      if (!includedKeys.has(`${entry.brand_id}::${entry.bulan}`)) continue;
      for (const cost of entry.costs) {
        const k = `${cost.kategori_nama}::${cost.is_ads}`;
        const prev = costAcc.get(k);
        if (prev) {
          prev.nominal += cost.nominal;
        } else {
          costAcc.set(k, {
            kategori: cost.kategori_nama,
            kategoriEn: cost.kategori_nama_en || cost.kategori_nama,
            isAds: cost.is_ads,
            nominal: cost.nominal,
          });
        }
      }
    }
    const totalAo = currentRecaps.reduce((sum, r) => sum + r.biaya_ads_alwayson, 0);
    if (totalAo > 0) {
      costAcc.set('__ALWAYS_ON__', {
        kategori: 'Biaya Ads Always-On',
        kategoriEn: 'Always-On Ads',
        isAds: true,
        nominal: totalAo,
      });
    }
    const totalCostSum = Array.from(costAcc.values()).reduce((sum, item) => sum + item.nominal, 0);
    const costComposition: DashboardCostCompositionItem[] = Array.from(costAcc.values())
      .filter((item) => item.nominal > 0)
      .map((item) => ({
        ...item,
        percentage: totalCostSum > 0 ? (item.nominal / totalCostSum) * 100 : 0,
      }))
      .sort((a, b) => b.nominal - a.nominal);

    const brandComparison: DashboardBrandComparisonItem[] = [];
    if (params.brand === 'all') {
      const byBrand = new Map<string, MonthlyRecapWithMetrics[]>();
      for (const r of currentRecaps) {
        const list = byBrand.get(r.brand_id) ?? [];
        list.push(r);
        byBrand.set(r.brand_id, list);
      }
      for (const [bId, recaps] of byBrand.entries()) {
        const agg = aggregateDashboardPeriod(recaps.map(toAggItem));
        const b = this.brands.find((item) => item.id === bId);
        brandComparison.push({
          brandId: bId,
          brandName: b?.nama ?? bId,
          brandAktif: b?.aktif ?? false,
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

    const recapsBreakdown: DashboardRecapBreakdownItem[] = [...currentRecaps]
      .sort((a, b) => (a.bulan !== b.bulan ? b.bulan.localeCompare(a.bulan) : a.brand_nama.localeCompare(b.brand_nama)))
      .map((recap) => {
        const grossProfit = Math.round(recap.total_revenue * recap.margin_snapshot * 1_000_000) / 1_000_000;
        return {
          id: recap.id,
          month: recap.bulan,
          brandId: recap.brand_id,
          brandName: recap.brand_nama,
          marginSnapshot: recap.margin_snapshot,
          revenue: recap.total_revenue,
          orders: recap.total_order,
          entriesRevenue: recap.entriesRevenue,
          entriesTotalBiaya: recap.entriesTotalBiaya,
          biayaAdsAlwaysOn: recap.biaya_ads_alwayson,
          totalBiaya: recap.metrics.totalBiaya,
          biayaAds: recap.metrics.biayaAds,
          grossProfit: Object.is(grossProfit, -0) ? 0 : grossProfit,
          sdk: recap.metrics.sdk,
          sdkPercent: recap.metrics.sdkPercent,
          lh: recap.metrics.lh,
          roasGabungan: recap.metrics.roasGabungan,
          beRoasGabungan: recap.metrics.beRoasGabungan,
          mer: recap.metrics.mer,
          roi: recap.metrics.roi,
          cpa: recap.metrics.cpa,
          aov: recap.metrics.aov,
          roasIndicator: recap.metrics.roasIndicator,
        };
      });

    return {
      isDevelopmentPreview: true,
      dataSource: 'development_fixtures',
      filters: {
        brand: params.brand,
        from: params.from,
        to: params.to,
        compare: params.compare,
        comparisonFrom: comparison.from,
        comparisonTo: comparison.to,
      },
      availableBrands: this.brands.map((b) => ({
        id: b.id,
        nama: b.nama,
        margin: b.margin,
        aktif: b.aktif,
      })),
      current,
      previous,
      deltas,
      warnings: {
        missingRecaps: { missingMonths, partialDetails },
        mon04Warnings: currentRecaps
          .map((r) => r.mon04Warning)
          .filter((w): w is Mon04Warning => w !== null),
      },
      monthlySeries,
      costComposition,
      entryComparison,
      entries: periodEntries,
      brandComparison,
      recapsBreakdown,
    };
  }
}
