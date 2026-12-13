import type {
  DashboardAggregateMetrics,
  DashboardDeltaValue,
  DashboardPeriodComponents,
  DashboardPeriodDeltas,
  DashboardPeriodSummary,
  DeltaPolarity,
  DeltaUnit,
  EntryIndicatorColor,
  EntryIndicatorReason,
  EntryMetrics,
  IndicatorTone,
  Mon04CheckResult,
  Mon04Warning,
  MonetaryIndicatorColor,
  MonthlyMetrics,
} from './types';

/**
 * Single Source of Truth for Nura Metrics financial calculation formulas.
 * Pure functions only — zero I/O, zero NaN/Infinity outputs.
 * Imported by BOTH backend API handlers and frontend live form previews.
 */

const FLOAT_EPSILON = 1e-12;

function sanitizeFinite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Eliminates IEEE-754 binary floating-point artifacts (e.g. 100_000_000 * 0.55 = 55000000.00000001)
 * while preserving exact decimal precision up to 6 fractional digits.
 */
function normalizeDecimalNoise(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function sanitizeNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : null;
}

/**
 * Derives the pure calendar accounting month (YYYY-MM) directly from tanggal_mulai (YYYY-MM-DD)
 * without any timezone offset drift.
 */
export function deriveEntryMonth(tanggalMulai: string): string {
  const trimmed = tanggalMulai.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  return '';
}

/** Backwards-compatible alias for deriveEntryMonth. */
export const deriveEntryMonthWib = deriveEntryMonth;

export interface EntryCostCalcInput {
  nominal: number;
  is_ads: boolean;
  dihapus?: boolean;
}

export interface EntryCalcInput {
  revenue: number;
  jumlah_order: number;
  margin_snapshot: number;
  tujuan: readonly string[];
  costs: readonly EntryCostCalcInput[];
}

/**
 * BR-14: Entry-level color indicator applies ONLY when goal includes CLOSING and Biaya Ads > 0.
 * Otherwise always returns neutral.
 */
export function getEntryIndicatorTone(
  tujuan: readonly string[],
  roas: number | null,
  beRoas: number | null,
): IndicatorTone {
  const hasClosing = tujuan.includes('CLOSING');
  if (!hasClosing || roas === null || beRoas === null) {
    return 'neutral';
  }
  return roas + FLOAT_EPSILON >= beRoas ? 'positive' : 'negative';
}

export function mapIndicatorToneToColor(tone: IndicatorTone): EntryIndicatorColor {
  if (tone === 'positive') return 'green';
  if (tone === 'negative') return 'red';
  return 'neutral';
}

/**
 * Canonical per-entry financial calculation engine (Dokumen Master §2.2–2.6, BR-11, BR-13, BR-14).
 *
 * - TB (Total Biaya)       = sum(nominal) of active cost rows (dihapus !== true)
 * - BA (Biaya Ads)         = sum(nominal) of active cost rows where is_ads === true
 * - Margin                 = entry.margin_snapshot (decimal 0 < margin <= 1)
 * - ROAS                   = BA > 0 ? revenue / BA : null
 * - BE-ROAS                = BA > 0 && margin > 0 ? TB / (BA * margin) : null
 * - ROI                    = TB > 0 ? (revenue * margin - TB) / TB : null
 * - CPA (Cost per Order)   = jumlah_order > 0 ? TB / jumlah_order : null
 * - AOV                    = jumlah_order > 0 ? revenue / jumlah_order : null
 * - SDK                    = revenue - TB
 * - SDK%                   = TB > 0 ? SDK / TB : null
 * - LH (Laba setelah HPP)  = revenue * margin - TB
 * - Indicator (BR-14)      = CLOSING && BA > 0 ? (ROAS >= BE-ROAS ? green : red) : neutral
 */
export function calculateEntryMetrics(input: EntryCalcInput): EntryMetrics {
  const revenue = sanitizeNonNegative(input.revenue);
  const jumlahOrder = sanitizeNonNegative(input.jumlah_order);
  const margin =
    Number.isFinite(input.margin_snapshot) && input.margin_snapshot > 0 && input.margin_snapshot <= 1
      ? input.margin_snapshot
      : 0;

  let totalBiaya = 0;
  let biayaAds = 0;

  for (const cost of input.costs) {
    if (cost.dihapus === true) continue;
    const nominal = sanitizeNonNegative(cost.nominal);
    totalBiaya += nominal;
    if (cost.is_ads === true) {
      biayaAds += nominal;
    }
  }

  const roas = biayaAds > 0 ? safeDivide(revenue, biayaAds) : null;
  const beRoas = biayaAds > 0 && margin > 0 ? safeDivide(totalBiaya, biayaAds * margin) : null;
  const labaSetelahHpp = normalizeDecimalNoise(revenue * margin - totalBiaya);
  const roi = totalBiaya > 0 ? safeDivide(labaSetelahHpp, totalBiaya) : null;
  const cpa = jumlahOrder > 0 ? safeDivide(totalBiaya, jumlahOrder) : null;
  const aov = jumlahOrder > 0 ? safeDivide(revenue, jumlahOrder) : null;
  const sdk = sanitizeFinite(revenue - totalBiaya);
  const sdkPercent = totalBiaya > 0 ? safeDivide(sdk, totalBiaya) : null;

  const hasClosing = input.tujuan.includes('CLOSING');
  const indicatorTone = getEntryIndicatorTone(input.tujuan, roas, beRoas);
  const indicator = mapIndicatorToneToColor(indicatorTone);

  let indicatorReason: EntryIndicatorReason;
  if (!hasClosing) {
    indicatorReason = 'non_closing';
  } else if (biayaAds <= 0 || roas === null || beRoas === null) {
    indicatorReason = 'no_ads';
  } else if (indicatorTone === 'positive') {
    indicatorReason = 'above_breakeven';
  } else {
    indicatorReason = 'below_breakeven';
  }

  return {
    totalBiaya,
    biayaAds,
    roas,
    beRoas,
    roi,
    cpa,
    aov,
    sdk,
    sdkPercent,
    labaSetelahHpp,
    indicator,
    indicatorTone,
    indicatorReason,
  };
}

/**
 * Section 2.5: Monthly-level ROAS Gabungan vs Break-even ROAS indicator.
 */
export function getMonthlyRoasIndicatorTone(
  roasGabungan: number | null,
  beRoasGabungan: number | null,
): IndicatorTone {
  if (roasGabungan === null || beRoasGabungan === null) {
    return 'neutral';
  }
  return roasGabungan + FLOAT_EPSILON >= beRoasGabungan ? 'positive' : 'negative';
}

/**
 * Section 2.5: SDK and Laba setelah HPP are positive (green) when >= 0, negative (red) when < 0.
 */
export function getMonetaryIndicatorTone(value: number | null): IndicatorTone {
  if (value === null || !Number.isFinite(value)) {
    return 'neutral';
  }
  return value >= 0 ? 'positive' : 'negative';
}

export function mapMonetaryToneToColor(value: number): MonetaryIndicatorColor {
  return sanitizeFinite(value) >= 0 ? 'green' : 'red';
}

export interface MonthlyEntryAggregateInput {
  revenue: number;
  totalBiaya: number;
  biayaAds: number;
  dihapus?: boolean;
}

export interface MonthlyCalcInput {
  total_revenue: number;
  total_order: number;
  biaya_ads_alwayson?: number;
  margin_snapshot: number;
  entries?: readonly MonthlyEntryAggregateInput[];
  entries_tb?: number;
  entries_ba?: number;
  entries_revenue?: number;
}

/**
 * Canonical monthly per-brand financial calculation engine (Dokumen Master §2.3–2.6, BR-08, BR-09, BR-11, BR-13, BR-14).
 *
 * - Rev_bln (total_revenue) already includes all brand sales (never add entries_revenue on top).
 * - TB_bln = entries_tb + biaya_ads_alwayson
 * - BA_bln = entries_ba + biaya_ads_alwayson
 * - ROAS Gabungan      = BA_bln > 0 ? Rev_bln / BA_bln : null
 * - BE-ROAS Gabungan   = BA_bln > 0 && Margin > 0 ? TB_bln / (BA_bln * Margin) : null
 * - MER                = TB_bln > 0 ? Rev_bln / TB_bln : null
 * - ROI                = TB_bln > 0 ? (Rev_bln * Margin - TB_bln) / TB_bln : null
 * - CPA (Cost/Order)   = Order_bln > 0 ? TB_bln / Order_bln : null (0 when TB_bln === 0 && Order_bln > 0)
 * - AOV                = Order_bln > 0 ? Rev_bln / Order_bln : null
 * - SDK                = Rev_bln - TB_bln
 * - SDK%               = TB_bln > 0 ? SDK / TB_bln : null (mathematically MER - 1)
 * - LH (Laba stlh HPP) = Rev_bln * Margin - TB_bln
 */
export function calculateMonthlyMetrics(input: MonthlyCalcInput): MonthlyMetrics {
  const totalRevenue = sanitizeNonNegative(input.total_revenue);
  const totalOrder = sanitizeNonNegative(input.total_order);
  const biayaAdsAlwaysOn = sanitizeNonNegative(input.biaya_ads_alwayson ?? 0);
  const margin =
    Number.isFinite(input.margin_snapshot) && input.margin_snapshot > 0 && input.margin_snapshot <= 1
      ? input.margin_snapshot
      : 0;

  let entriesTotalBiaya = 0;
  let entriesBiayaAds = 0;
  let entriesRevenue = 0;

  if (input.entries) {
    for (const entry of input.entries) {
      if (entry.dihapus === true) continue;
      entriesTotalBiaya += sanitizeNonNegative(entry.totalBiaya);
      entriesBiayaAds += sanitizeNonNegative(entry.biayaAds);
      entriesRevenue += sanitizeNonNegative(entry.revenue);
    }
  } else {
    entriesTotalBiaya = sanitizeNonNegative(input.entries_tb ?? 0);
    entriesBiayaAds = sanitizeNonNegative(input.entries_ba ?? 0);
    entriesRevenue = sanitizeNonNegative(input.entries_revenue ?? 0);
  }

  const totalBiaya = sanitizeFinite(entriesTotalBiaya + biayaAdsAlwaysOn);
  const biayaAds = sanitizeFinite(entriesBiayaAds + biayaAdsAlwaysOn);

  const roasGabungan = biayaAds > 0 ? safeDivide(totalRevenue, biayaAds) : null;
  const beRoasGabungan =
    biayaAds > 0 && margin > 0 ? safeDivide(totalBiaya, biayaAds * margin) : null;
  const mer = totalBiaya > 0 ? safeDivide(totalRevenue, totalBiaya) : null;
  const lh = normalizeDecimalNoise(totalRevenue * margin - totalBiaya);
  const roi = totalBiaya > 0 ? safeDivide(lh, totalBiaya) : null;
  const cpa = totalOrder > 0 ? safeDivide(totalBiaya, totalOrder) : null;
  const aov = totalOrder > 0 ? safeDivide(totalRevenue, totalOrder) : null;
  const sdk = sanitizeFinite(totalRevenue - totalBiaya);
  const sdkPercent = totalBiaya > 0 ? safeDivide(sdk, totalBiaya) : null;

  const roasIndicatorTone = getMonthlyRoasIndicatorTone(roasGabungan, beRoasGabungan);
  const roasIndicator = mapIndicatorToneToColor(roasIndicatorTone);
  const sdkIndicator = mapMonetaryToneToColor(sdk);
  const sdkIndicatorTone = getMonetaryIndicatorTone(sdk);
  const lhIndicator = mapMonetaryToneToColor(lh);
  const lhIndicatorTone = getMonetaryIndicatorTone(lh);

  return {
    entriesTotalBiaya,
    entriesBiayaAds,
    entriesRevenue,
    biayaAdsAlwaysOn,
    totalBiaya,
    biayaAds,
    roasGabungan,
    beRoasGabungan,
    mer,
    roi,
    cpa,
    aov,
    sdk,
    sdkPercent,
    lh,
    labaSetelahHpp: lh,
    roasIndicator,
    roasIndicatorTone,
    sdkIndicator,
    sdkIndicatorTone,
    lhIndicator,
    lhIndicatorTone,
  };
}

/**
 * MON-04 non-blocking check helper:
 * Triggers when combined active entries revenue for (brand, month) exceeds monthly total_revenue.
 */
export function checkMon04Warning(params: {
  brandId: string;
  brandName: string;
  month: string;
  entriesRevenue: number;
  monthlyRevenue: number;
}): Mon04CheckResult | null {
  const entriesRevenue = sanitizeNonNegative(params.entriesRevenue);
  const monthlyRevenue = sanitizeNonNegative(params.monthlyRevenue);
  if (entriesRevenue > monthlyRevenue) {
    return {
      brandId: params.brandId,
      brandName: params.brandName,
      month: params.month,
      entriesRevenue,
      monthlyRevenue,
      difference: entriesRevenue - monthlyRevenue,
    };
  }
  return null;
}

export function toMon04Warning(check: Mon04CheckResult | null): Mon04Warning | null {
  if (!check) return null;
  return {
    code: 'MON_04_ENTRY_REVENUE_EXCEEDS_MONTHLY',
    brand_id: check.brandId,
    brand_nama: check.brandName,
    bulan: check.month,
    entries_total_revenue: check.entriesRevenue,
    monthly_total_revenue: check.monthlyRevenue,
    difference: check.difference,
  };
}

// -----------------------------------------------------------------------------
// Phase 05: Dashboard Cross-Month / Cross-Brand Aggregation & Period Comparison
// -----------------------------------------------------------------------------

const ISO_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Shifts a valid YYYY-MM string by `deltaMonths` across year boundaries.
 */
export function shiftIsoMonth(isoMonth: string, deltaMonths: number): string {
  if (!ISO_MONTH_REGEX.test(isoMonth) || !Number.isInteger(deltaMonths)) {
    return isoMonth;
  }
  const [yStr, mStr] = isoMonth.split('-');
  const totalMonths = Number(yStr) * 12 + (Number(mStr) - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

/**
 * Returns an inclusive chronological list of YYYY-MM strings from `from` to `to`.
 * Returns [] if inputs are invalid or `from > to`.
 */
export function listMonthsInRange(from: string, to: string): string[] {
  if (!ISO_MONTH_REGEX.test(from) || !ISO_MONTH_REGEX.test(to) || from > to) {
    return [];
  }
  const months: string[] = [];
  let cursor = from;
  // Bounded safety guard against malformed loops
  let guard = 0;
  while (cursor <= to && guard < 1200) {
    months.push(cursor);
    if (cursor === to) break;
    cursor = shiftIsoMonth(cursor, 1);
    guard += 1;
  }
  return months;
}

/**
 * Returns the equal-length YYYY-MM range immediately preceding [from..to].
 * Examples:
 * - 2026-12..2026-12 -> 2026-11..2026-11
 * - 2026-10..2026-12 -> 2026-07..2026-09
 * - 2026-01..2026-03 -> 2025-10..2025-12
 */
export function getComparisonPeriod(from: string, to: string): { from: string; to: string } {
  const months = listMonthsInRange(from, to);
  if (months.length === 0) {
    return { from, to };
  }
  const span = months.length;
  return {
    from: shiftIsoMonth(from, -span),
    to: shiftIsoMonth(from, -1),
  };
}

export interface DashboardAggregationItem {
  total_revenue: number;
  total_order: number;
  biaya_ads_alwayson: number;
  margin_snapshot: number;
  entries_tb: number;
  entries_ba: number;
}

/**
 * Component-based cross-month / cross-brand aggregation (PRD 2.4 — NEVER averages ratios).
 * Returns null metrics and neutral indicators when `items` is empty.
 */
export function aggregateDashboardPeriod(
  items: readonly DashboardAggregationItem[],
): DashboardPeriodSummary {
  if (items.length === 0) {
    const emptyComponents: DashboardPeriodComponents = {
      revenue: 0,
      orders: 0,
      totalBiaya: 0,
      biayaAds: 0,
      grossProfit: 0,
    };
    const emptyMetrics: DashboardAggregateMetrics = {
      revenue: null,
      orders: null,
      totalBiaya: null,
      biayaAds: null,
      grossProfit: null,
      effectiveMargin: null,
      roasGabungan: null,
      beRoasGabungan: null,
      mer: null,
      roi: null,
      cpa: null,
      aov: null,
      sdk: null,
      sdkPercent: null,
      lh: null,
      roasIndicator: 'neutral',
      roasIndicatorTone: 'neutral',
      sdkIndicator: 'neutral',
      sdkIndicatorTone: 'neutral',
      lhIndicator: 'neutral',
      lhIndicatorTone: 'neutral',
    };
    return {
      hasData: false,
      recapCount: 0,
      components: emptyComponents,
      metrics: emptyMetrics,
    };
  }

  let revenue = 0;
  let orders = 0;
  let totalBiaya = 0;
  let biayaAds = 0;
  let grossProfitRaw = 0;

  for (const item of items) {
    const rev = sanitizeNonNegative(item.total_revenue);
    const ord = sanitizeNonNegative(item.total_order);
    const ao = sanitizeNonNegative(item.biaya_ads_alwayson);
    const eTb = sanitizeNonNegative(item.entries_tb);
    const eBa = sanitizeNonNegative(item.entries_ba);
    const margin =
      Number.isFinite(item.margin_snapshot) && item.margin_snapshot > 0 && item.margin_snapshot <= 1
        ? item.margin_snapshot
        : 0;

    revenue += rev;
    orders += ord;
    totalBiaya += eTb + ao;
    biayaAds += eBa + ao;
    grossProfitRaw += rev * margin;
  }

  const grossProfit = normalizeDecimalNoise(grossProfitRaw);
  const effectiveMargin = revenue > 0 ? safeDivide(grossProfit, revenue) : null;
  const roasGabungan = biayaAds > 0 ? safeDivide(revenue, biayaAds) : null;
  const beRoasGabungan =
    biayaAds > 0 && grossProfit > 0
      ? safeDivide(totalBiaya * revenue, biayaAds * grossProfit)
      : null;
  const mer = totalBiaya > 0 ? safeDivide(revenue, totalBiaya) : null;
  const lh = normalizeDecimalNoise(grossProfit - totalBiaya);
  const roi = totalBiaya > 0 ? safeDivide(lh, totalBiaya) : null;
  const cpa = orders > 0 ? safeDivide(totalBiaya, orders) : null;
  const aov = orders > 0 ? safeDivide(revenue, orders) : null;
  const sdk = normalizeDecimalNoise(revenue - totalBiaya);
  const sdkPercent = totalBiaya > 0 ? safeDivide(sdk, totalBiaya) : null;

  const roasIndicatorTone = getMonthlyRoasIndicatorTone(roasGabungan, beRoasGabungan);
  const roasIndicator = mapIndicatorToneToColor(roasIndicatorTone);
  const sdkIndicator = mapMonetaryToneToColor(sdk);
  const sdkIndicatorTone = getMonetaryIndicatorTone(sdk);
  const lhIndicator = mapMonetaryToneToColor(lh);
  const lhIndicatorTone = getMonetaryIndicatorTone(lh);

  return {
    hasData: true,
    recapCount: items.length,
    components: {
      revenue,
      orders,
      totalBiaya,
      biayaAds,
      grossProfit,
    },
    metrics: {
      revenue,
      orders,
      totalBiaya,
      biayaAds,
      grossProfit,
      effectiveMargin,
      roasGabungan,
      beRoasGabungan,
      mer,
      roi,
      cpa,
      aov,
      sdk,
      sdkPercent,
      lh,
      roasIndicator,
      roasIndicatorTone,
      sdkIndicator,
      sdkIndicatorTone,
      lhIndicator,
      lhIndicatorTone,
    },
  };
}

/**
 * Percent change ratio: (current - previous) / Math.abs(previous).
 * Returns null if either side is null or previous === 0 (never NaN/Infinity).
 */
export function calcPercentDelta(current: number | null, previous: number | null): number | null {
  if (
    current === null ||
    previous === null ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    previous === 0
  ) {
    return null;
  }
  const result = (current - previous) / Math.abs(previous);
  return Number.isFinite(result) ? result : null;
}

/**
 * Percentage-point difference (pp): (current - previous) * 100.
 */
export function calcPpDelta(current: number | null, previous: number | null): number | null {
  if (
    current === null ||
    previous === null ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous)
  ) {
    return null;
  }
  return normalizeDecimalNoise((current - previous) * 100);
}

export function getDeltaTone(value: number | null, polarity: DeltaPolarity): IndicatorTone {
  if (value === null || !Number.isFinite(value) || polarity === 'neutral') {
    return 'neutral';
  }
  if (Math.abs(value) < FLOAT_EPSILON) {
    return 'neutral';
  }
  if (polarity === 'lower_better') {
    return value < 0 ? 'positive' : 'negative';
  }
  return value > 0 ? 'positive' : 'negative';
}

function buildDelta(
  current: number | null,
  previous: number | null,
  unit: DeltaUnit,
  polarity: DeltaPolarity,
  hasBothPeriods: boolean,
): DashboardDeltaValue {
  if (!hasBothPeriods) {
    return { value: null, unit, polarity, tone: 'neutral' };
  }
  const value =
    unit === 'pp' ? calcPpDelta(current, previous) : calcPercentDelta(current, previous);
  return {
    value,
    unit,
    polarity,
    tone: getDeltaTone(value, polarity),
  };
}

/**
 * Computes period-over-period deltas across all dashboard KPIs (PRD 2.4).
 * When comparison period has no valid data, all deltas return null.
 */
export function calculatePeriodDeltas(
  current: DashboardPeriodSummary,
  previous: DashboardPeriodSummary | null,
): DashboardPeriodDeltas {
  const hasBoth = Boolean(current.hasData && previous && previous.hasData);
  const c = current.metrics;
  const p = previous?.metrics;

  return {
    revenue: buildDelta(c.revenue, p?.revenue ?? null, 'percent', 'higher_better', hasBoth),
    totalBiaya: buildDelta(c.totalBiaya, p?.totalBiaya ?? null, 'percent', 'neutral', hasBoth),
    sdk: buildDelta(c.sdk, p?.sdk ?? null, 'percent', 'higher_better', hasBoth),
    sdkPercent: buildDelta(c.sdkPercent, p?.sdkPercent ?? null, 'pp', 'higher_better', hasBoth),
    lh: buildDelta(c.lh, p?.lh ?? null, 'percent', 'higher_better', hasBoth),
    roasGabungan: buildDelta(
      c.roasGabungan,
      p?.roasGabungan ?? null,
      'percent',
      'higher_better',
      hasBoth,
    ),
    mer: buildDelta(c.mer, p?.mer ?? null, 'percent', 'higher_better', hasBoth),
    roi: buildDelta(c.roi, p?.roi ?? null, 'pp', 'higher_better', hasBoth),
    cpa: buildDelta(c.cpa, p?.cpa ?? null, 'percent', 'lower_better', hasBoth),
    aov: buildDelta(c.aov, p?.aov ?? null, 'percent', 'higher_better', hasBoth),
    orders: buildDelta(c.orders, p?.orders ?? null, 'percent', 'higher_better', hasBoth),
  };
}
