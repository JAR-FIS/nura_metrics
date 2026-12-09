import type { EntryGoalCode, IndicatorTone } from './types';

/**
 * Phase 01A calculation foundation helpers.
 * Complete financial calculation & cross-period aggregation formulas (Sections 2.2 - 2.6)
 * will be finalized in subsequent implementation phases.
 */

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}

/**
 * BR-14: Entry-level color indicator applies ONLY when goal includes CLOSING and Biaya Ads > 0.
 * Otherwise always returns neutral.
 */
export function getEntryIndicatorTone(
  tujuan: EntryGoalCode[],
  roas: number | null,
  beRoas: number | null,
): IndicatorTone {
  const hasClosing = tujuan.includes('CLOSING');
  if (!hasClosing || roas === null || beRoas === null) {
    return 'neutral';
  }
  return roas >= beRoas ? 'positive' : 'negative';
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
  return roasGabungan >= beRoasGabungan ? 'positive' : 'negative';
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
