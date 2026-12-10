export type SheetTabName =
  | 'Users'
  | 'Brands'
  | 'Categories'
  | 'Options'
  | 'Entries'
  | 'EntryCosts'
  | 'Monthly'
  | 'Glossary'
  | 'Sessions';

export interface SheetTabDefinition {
  name: SheetTabName;
  requiredColumns: readonly string[];
  bilingualColumns: readonly string[];
  allColumns: readonly string[];
}

/**
 * Centralized Google Sheets schema definition (Dokumen Master v1.0 Section 6 + Phase 01B extensions).
 * Shared by scripts/setup-sheet.ts and GoogleSheetsRepository to guarantee consistent mapping.
 */
export const SHEET_SCHEMA: Record<SheetTabName, SheetTabDefinition> = {
  Users: {
    name: 'Users',
    requiredColumns: [
      'id',
      'username',
      'nama',
      'password_hash',
      'role',
      'aktif',
      'wajib_ganti_password',
      'gagal_login',
      'terkunci_sampai',
      'login_terakhir',
      'dibuat_pada',
      'dibuat_oleh',
    ],
    bilingualColumns: [],
    allColumns: [
      'id',
      'username',
      'nama',
      'password_hash',
      'role',
      'aktif',
      'wajib_ganti_password',
      'gagal_login',
      'terkunci_sampai',
      'login_terakhir',
      'dibuat_pada',
      'dibuat_oleh',
    ],
  },
  Brands: {
    name: 'Brands',
    requiredColumns: [
      'id',
      'nama',
      'margin',
      'aktif',
      'dibuat_pada',
      'diubah_pada',
      'diubah_oleh',
    ],
    bilingualColumns: [],
    allColumns: [
      'id',
      'nama',
      'margin',
      'aktif',
      'dibuat_pada',
      'diubah_pada',
      'diubah_oleh',
    ],
  },
  Categories: {
    name: 'Categories',
    requiredColumns: ['id', 'nama', 'is_ads', 'urutan', 'aktif'],
    bilingualColumns: ['nama_en'],
    allColumns: ['id', 'nama', 'is_ads', 'urutan', 'aktif', 'nama_en'],
  },
  Options: {
    name: 'Options',
    requiredColumns: ['id', 'jenis', 'kode', 'label', 'urutan', 'aktif'],
    bilingualColumns: ['label_en'],
    allColumns: ['id', 'jenis', 'kode', 'label', 'urutan', 'aktif', 'label_en'],
  },
  Entries: {
    name: 'Entries',
    requiredColumns: [
      'id',
      'brand_id',
      'tipe',
      'nama',
      'tujuan',
      'catatan',
      'tanggal_mulai',
      'tanggal_selesai',
      'revenue',
      'jumlah_order',
      'margin_snapshot',
      'dibuat_oleh',
      'dibuat_pada',
      'diubah_oleh',
      'diubah_pada',
      'dihapus',
    ],
    bilingualColumns: [],
    allColumns: [
      'id',
      'brand_id',
      'tipe',
      'nama',
      'tujuan',
      'catatan',
      'tanggal_mulai',
      'tanggal_selesai',
      'revenue',
      'jumlah_order',
      'margin_snapshot',
      'dibuat_oleh',
      'dibuat_pada',
      'diubah_oleh',
      'diubah_pada',
      'dihapus',
    ],
  },
  EntryCosts: {
    name: 'EntryCosts',
    requiredColumns: [
      'id',
      'entry_id',
      'kategori_id',
      'kategori_nama',
      'is_ads',
      'nominal',
      'dihapus',
    ],
    bilingualColumns: ['kategori_nama_en'],
    allColumns: [
      'id',
      'entry_id',
      'kategori_id',
      'kategori_nama',
      'is_ads',
      'nominal',
      'dihapus',
      'kategori_nama_en',
    ],
  },
  Monthly: {
    name: 'Monthly',
    requiredColumns: [
      'id',
      'brand_id',
      'bulan',
      'total_revenue',
      'total_order',
      'biaya_ads_alwayson',
      'margin_snapshot',
      'catatan',
      'dibuat_oleh',
      'dibuat_pada',
      'diubah_oleh',
      'diubah_pada',
      'dihapus',
    ],
    bilingualColumns: [],
    allColumns: [
      'id',
      'brand_id',
      'bulan',
      'total_revenue',
      'total_order',
      'biaya_ads_alwayson',
      'margin_snapshot',
      'catatan',
      'dibuat_oleh',
      'dibuat_pada',
      'diubah_oleh',
      'diubah_pada',
      'dihapus',
    ],
  },
  Glossary: {
    name: 'Glossary',
    requiredColumns: [
      'id',
      'slug',
      'istilah',
      'ringkasan',
      'definisi',
      'rumus',
      'contoh',
      'cara_membaca',
      'urutan',
      'tampil_publik',
      'aktif',
    ],
    bilingualColumns: [
      'istilah_en',
      'ringkasan_en',
      'definisi_en',
      'rumus_en',
      'contoh_en',
      'cara_membaca_en',
    ],
    allColumns: [
      'id',
      'slug',
      'istilah',
      'ringkasan',
      'definisi',
      'rumus',
      'contoh',
      'cara_membaca',
      'urutan',
      'tampil_publik',
      'aktif',
      'istilah_en',
      'ringkasan_en',
      'definisi_en',
      'rumus_en',
      'contoh_en',
      'cara_membaca_en',
    ],
  },
  Sessions: {
    name: 'Sessions',
    requiredColumns: ['id', 'user_id', 'dibuat_pada', 'berakhir_pada', 'dicabut_pada'],
    bilingualColumns: [],
    allColumns: ['id', 'user_id', 'dibuat_pada', 'berakhir_pada', 'dicabut_pada'],
  },
};

export const MASTER_SHEET_TABS: readonly SheetTabName[] = [
  'Users',
  'Brands',
  'Categories',
  'Options',
  'Entries',
  'EntryCosts',
  'Monthly',
  'Glossary',
  'Sessions',
] as const;

/**
 * Default master categories (Dokumen Master §6.4).
 * Setup script inserts missing rows only and never duplicates existing rows.
 */
export const DEFAULT_CATEGORIES = [
  { nama: 'Ads', nama_en: 'Ads', is_ads: true, urutan: 1, aktif: true },
  { nama: 'Giveaway', nama_en: 'Giveaway', is_ads: false, urutan: 2, aktif: true },
  { nama: 'Properti Campaign', nama_en: 'Campaign Props', is_ads: false, urutan: 3, aktif: true },
  { nama: 'KOL/Endorse', nama_en: 'KOL/Endorsement', is_ads: false, urutan: 4, aktif: true },
  { nama: 'Sewa Booth/Stand', nama_en: 'Booth/Stand Rental', is_ads: false, urutan: 5, aktif: true },
  { nama: 'Lainnya', nama_en: 'Others', is_ads: false, urutan: 6, aktif: true },
] as const;

/**
 * Default master options (Dokumen Master §6.5).
 * Setup script inserts missing rows only and never duplicates existing rows.
 */
export const DEFAULT_OPTIONS = [
  { jenis: 'tipe', kode: 'CAMPAIGN', label: 'Campaign', label_en: 'Campaign', urutan: 1, aktif: true },
  { jenis: 'tipe', kode: 'EVENT_PAMERAN', label: 'Event Pameran', label_en: 'Exhibition Event', urutan: 2, aktif: true },
  { jenis: 'tipe', kode: 'EVENT_BULANAN', label: 'Event Bulanan', label_en: 'Monthly Event', urutan: 3, aktif: true },
  { jenis: 'tujuan', kode: 'CLOSING', label: 'Closing/Penjualan', label_en: 'Closing/Sales', urutan: 1, aktif: true },
  { jenis: 'tujuan', kode: 'ENGAGEMENT', label: 'Engagement', label_en: 'Engagement', urutan: 2, aktif: true },
  { jenis: 'tujuan', kode: 'FOLLOWERS', label: 'Followers', label_en: 'Followers', urutan: 3, aktif: true },
  { jenis: 'tujuan', kode: 'VIRAL', label: 'Viral/Awareness', label_en: 'Viral/Awareness', urutan: 4, aktif: true },
] as const;

/**
 * Converts a 0-based column index to A1 notation (0 -> A, 25 -> Z, 26 -> AA).
 */
export function columnIndexToA1(index: number): string {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error(`Invalid column index: ${index}`);
  }
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export interface HeaderValidationResult {
  tab: SheetTabName;
  headers: string[];
  missingColumns: string[];
  duplicateHeaders: string[];
  emptyHeaderIndices: number[];
  unknownHeaders: string[];
  headerIndexMap: Map<string, number>;
  isValidForReads: boolean;
  isFullyUpToDate: boolean;
}

/**
 * Inspects actual row-1 headers of a tab against SHEET_SCHEMA.
 * Preserves existing column order and detects duplicates, empty gaps, missing columns, and unexpected headers.
 */
export function validateTabHeaders(
  tab: SheetTabName,
  rawHeaderRow: readonly unknown[],
): HeaderValidationResult {
  const schema = SHEET_SCHEMA[tab];
  const headers = rawHeaderRow.map((cell) => String(cell ?? '').trim());
  // Trim trailing empty cells from Google Sheets row output
  while (headers.length > 0 && headers[headers.length - 1] === '') {
    headers.pop();
  }

  const seen = new Set<string>();
  const duplicateHeaders: string[] = [];
  const emptyHeaderIndices: number[] = [];
  const headerIndexMap = new Map<string, number>();

  headers.forEach((col, idx) => {
    if (!col) {
      emptyHeaderIndices.push(idx);
      return;
    }
    if (seen.has(col)) {
      if (!duplicateHeaders.includes(col)) {
        duplicateHeaders.push(col);
      }
      return;
    }
    seen.add(col);
    headerIndexMap.set(col, idx);
  });

  const allowedSet = new Set(schema.allColumns);
  const missingColumns = schema.allColumns.filter((col) => !headerIndexMap.has(col));
  const missingRequiredColumns = schema.requiredColumns.filter((col) => !headerIndexMap.has(col));
  const unknownHeaders = headers.filter((col) => col !== '' && !allowedSet.has(col));

  const isValidForReads =
    duplicateHeaders.length === 0 &&
    emptyHeaderIndices.length === 0 &&
    missingRequiredColumns.length === 0;

  const isFullyUpToDate =
    isValidForReads && missingColumns.length === 0 && unknownHeaders.length === 0;

  return {
    tab,
    headers,
    missingColumns,
    duplicateHeaders,
    emptyHeaderIndices,
    unknownHeaders,
    headerIndexMap,
    isValidForReads,
    isFullyUpToDate,
  };
}

export function parseSheetString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function parseSheetBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  const normalized = parseSheetString(value).toUpperCase();
  if (normalized === 'TRUE' || normalized === '1' || normalized === 'YES') return true;
  if (normalized === 'FALSE' || normalized === '0' || normalized === 'NO') return false;
  return fallback;
}

export function parseSheetInteger(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  const raw = parseSheetString(value);
  if (!raw) return fallback;
  const cleaned = raw.replace(/\s+/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

/**
 * Parses decimal values from Google Sheets consistently, supporting:
 * - standard decimals ("0.4", "0.40")
 * - Indonesian decimal commas ("0,40")
 * - percentage strings ("40%", "40,5%") -> 0.4, 0.405
 */
export function parseSheetDecimal(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  const raw = parseSheetString(value);
  if (!raw) return fallback;
  const isPercent = raw.endsWith('%');
  const numericPart = raw.replace(/%$/, '').replace(/\s+/g, '').replace(',', '.');
  const parsed = Number(numericPart);
  if (!Number.isFinite(parsed)) return fallback;
  return isPercent ? parsed / 100 : parsed;
}

export function formatSheetBoolean(value: boolean): 'TRUE' | 'FALSE' {
  return value ? 'TRUE' : 'FALSE';
}

export function buildRowByHeaders(
  headers: readonly string[],
  valuesByColumn: Record<string, string | number | boolean>,
): Array<string | number> {
  return headers.map((col) => {
    const val = valuesByColumn[col];
    if (val === undefined || val === null) return '';
    if (typeof val === 'boolean') return formatSheetBoolean(val);
    return val;
  });
}
