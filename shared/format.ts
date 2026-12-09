/**
 * Shared formatting utilities for Nura Metrics.
 * Business rules:
 * - BR-13: Zero-divisor or unavailable ratios MUST render as "–" (en-dash), never 0 or Infinity.
 * - BR-15: Currency is IDR whole integers (e.g. Rp150.000.000).
 * - Section 2.5: ROAS, BE-ROAS, MER use 2 decimal places with "x" suffix; percentages use 1 decimal place.
 */

export const UNAVAILABLE_SYMBOL = '–';

export type SupportedLocale = 'id' | 'en';

function getIntlLocale(locale: SupportedLocale = 'id'): string {
  return locale === 'en' ? 'en-US' : 'id-ID';
}

export function formatIDR(value: number | null | undefined, locale: SupportedLocale = 'id'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_SYMBOL;
  }
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat(getIntlLocale(locale), {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  const prefix = rounded < 0 ? '-Rp' : 'Rp';
  return `${prefix}${absFormatted}`;
}

export function formatCompactIDR(value: number | null | undefined, locale: SupportedLocale = 'id'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_SYMBOL;
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const suffixM = locale === 'en' ? 'M' : ' jt';
  const suffixB = locale === 'en' ? 'B' : ' M';
  const suffixK = locale === 'en' ? 'K' : ' rb';

  if (abs >= 1_000_000_000) {
    const num = new Intl.NumberFormat(getIntlLocale(locale), {
      maximumFractionDigits: 1,
    }).format(abs / 1_000_000_000);
    return `${sign}Rp${num}${suffixB}`;
  }
  if (abs >= 1_000_000) {
    const num = new Intl.NumberFormat(getIntlLocale(locale), {
      maximumFractionDigits: 1,
    }).format(abs / 1_000_000);
    return `${sign}Rp${num}${suffixM}`;
  }
  if (abs >= 1_000) {
    const num = new Intl.NumberFormat(getIntlLocale(locale), {
      maximumFractionDigits: 0,
    }).format(abs / 1_000);
    return `${sign}Rp${num}${suffixK}`;
  }
  return formatIDR(value, locale);
}

export function formatRatio(value: number | null | undefined, locale: SupportedLocale = 'id'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_SYMBOL;
  }
  const formatted = new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted}x`;
}

export function formatPercent(
  ratioValue: number | null | undefined,
  locale: SupportedLocale = 'id',
  decimals = 1,
): string {
  if (ratioValue === null || ratioValue === undefined || !Number.isFinite(ratioValue)) {
    return UNAVAILABLE_SYMBOL;
  }
  const percentNumber = ratioValue * 100;
  const formatted = new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(percentNumber);
  return `${formatted}%`;
}

export function formatInteger(value: number | null | undefined, locale: SupportedLocale = 'id'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_SYMBOL;
  }
  return new Intl.NumberFormat(getIntlLocale(locale), {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatDelta(
  value: number | null | undefined,
  unit: 'percent' | 'pp',
  locale: SupportedLocale = 'id',
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_SYMBOL;
  }
  const sign = value > 0 ? '+' : '';
  const formatted = new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return unit === 'pp' ? `${sign}${formatted} pp` : `${sign}${formatted}%`;
}
