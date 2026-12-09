import { describe, expect, it } from 'vitest';
import {
  getEntryIndicatorTone,
  getMonetaryIndicatorTone,
  getMonthlyRoasIndicatorTone,
  safeDivide,
} from '../shared/calc';
import {
  UNAVAILABLE_SYMBOL,
  formatDelta,
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
} from '../shared/format';

describe('shared/format', () => {
  it('formats whole IDR values in Indonesian and English locales', () => {
    expect(formatIDR(150_000_000, 'id')).toBe('Rp150.000.000');
    expect(formatIDR(-2_200_000, 'id')).toBe('-Rp2.200.000');
    expect(formatIDR(0, 'id')).toBe('Rp0');
    expect(formatIDR(150_000_000, 'en')).toBe('Rp150,000,000');
    expect(formatIDR(null, 'id')).toBe(UNAVAILABLE_SYMBOL);
  });

  it('formats ROAS / MER ratios with 2 decimals and "x" suffix, or "–" when null', () => {
    expect(formatRatio(5, 'id')).toBe('5,00x');
    expect(formatRatio(11.54, 'id')).toBe('11,54x');
    expect(formatRatio(11.54, 'en')).toBe('11.54x');
    expect(formatRatio(null, 'id')).toBe('–');
  });

  it('formats percentages and deltas cleanly', () => {
    expect(formatPercent(0.6, 'id', 1)).toBe('60,0%');
    expect(formatPercent(-0.3143, 'id', 2)).toBe('-31,43%');
    expect(formatPercent(null, 'id')).toBe('–');
    expect(formatDelta(12.4, 'pp', 'id')).toBe('+12,4 pp');
    expect(formatDelta(-3.4, 'percent', 'en')).toBe('-3.4%');
    expect(formatInteger(600, 'id')).toBe('600');
  });
});

describe('shared/calc foundation helpers', () => {
  it('returns null on zero division per BR-13', () => {
    expect(safeDivide(40_000_000, 0)).toBeNull();
    expect(safeDivide(40_000_000, 8_000_000)).toBe(5);
  });

  it('applies BR-14 entry indicator rules strictly', () => {
    // Closing + ROAS >= BE-ROAS => positive
    expect(getEntryIndicatorTone(['CLOSING'], 5.0, 3.125)).toBe('positive');
    // Closing + ROAS < BE-ROAS => negative
    expect(getEntryIndicatorTone(['CLOSING'], 2.5, 3.125)).toBe('negative');
    // Closing + zero Ads (null ROAS) => neutral
    expect(getEntryIndicatorTone(['CLOSING'], null, null)).toBe('neutral');
    // Non-Closing even when ROAS < BE-ROAS => neutral
    expect(getEntryIndicatorTone(['VIRAL', 'FOLLOWERS'], 1.2, 4.0)).toBe('neutral');
  });

  it('applies monthly indicator tones correctly', () => {
    expect(getMonthlyRoasIndicatorTone(11.54, 4.23)).toBe('positive');
    expect(getMonthlyRoasIndicatorTone(3.2, 4.23)).toBe('negative');
    expect(getMonthlyRoasIndicatorTone(null, null)).toBe('neutral');
    expect(getMonetaryIndicatorTone(5_000_000)).toBe('positive');
    expect(getMonetaryIndicatorTone(0)).toBe('positive');
    expect(getMonetaryIndicatorTone(-2_200_000)).toBe('negative');
  });
});
