import type { TFunction } from 'i18next';
import type { SupportedLocale } from '@shared/format';
import type { EntryMetrics, OptionRecord } from '@shared/types';
import { ApiError } from '@/lib/api';

export function getEntryIndicatorLabel(metrics: EntryMetrics, t: TFunction): string {
  switch (metrics.indicatorReason) {
    case 'above_breakeven':
      return t('entries.indicatorAboveBreakeven');
    case 'below_breakeven':
      return t('entries.indicatorBelowBreakeven');
    case 'no_ads':
      return t('entries.indicatorNoAds');
    case 'non_closing':
    default:
      return t('entries.indicatorNonClosing');
  }
}

export function mapEntryApiError(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    if (error.code === 'STALE_UPDATE_CONFLICT') return t('entries.errorStaleConflict');
    if (error.code === 'INVALID_BRAND') return t('entries.errorInvalidBrand');
    if (error.code === 'INVALID_CATEGORY') return t('entries.errorInvalidCategory');
    if (error.code === 'INVALID_OPTION') return t('entries.errorInvalidOption');
    if (error.code === 'ENTRY_NOT_FOUND') return t('entries.errorNotFound');
    if (error.code === 'FIXTURE_MODE_READONLY') return t('entries.errorFixtureReadonly');
    if (error.code === 'FORBIDDEN_ORIGIN') return t('login.forbiddenOrigin');
    if (error.status === 503) return t('login.serviceUnavailable');
  }
  return t('entries.errorGeneric');
}

export function parseFormattedIntegerInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return parsed;
}

export function formatIntegerInputDisplay(
  value: number,
  locale: SupportedLocale = 'id',
): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.trunc(value));
}

export function getOptionLabel(
  options: readonly OptionRecord[],
  jenis: 'tipe' | 'tujuan',
  kode: string,
  isEnglish: boolean,
): string {
  const match = options.find((o) => o.jenis === jenis && o.kode === kode);
  if (match) {
    return (isEnglish && match.label_en) || match.label;
  }
  return kode;
}
