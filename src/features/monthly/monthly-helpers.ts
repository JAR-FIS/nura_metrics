import type { TFunction } from 'i18next';
import type { MonthlyMetrics } from '@shared/types';
import { ApiError } from '@/lib/api';

export function getMonthlyRoasIndicatorLabel(metrics: MonthlyMetrics, t: TFunction): string {
  if (metrics.roasIndicator === 'green') return t('monthly.indicatorAboveBreakeven');
  if (metrics.roasIndicator === 'red') return t('monthly.indicatorBelowBreakeven');
  return t('monthly.indicatorNoAds');
}

export function mapMonthlyApiError(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    if (error.code === 'DUPLICATE_MONTHLY_RECAP') return t('monthly.errorDuplicate');
    if (error.code === 'STALE_UPDATE_CONFLICT') return t('monthly.errorStaleConflict');
    if (error.code === 'IMMUTABLE_FIELD') return t('monthly.errorImmutableField');
    if (error.code === 'INVALID_BRAND') return t('monthly.errorInvalidBrand');
    if (error.code === 'MONTHLY_NOT_FOUND') return t('monthly.errorNotFound');
    if (error.code === 'FIXTURE_MODE_READONLY') return t('monthly.errorFixtureReadonly');
    if (error.code === 'FORBIDDEN_ORIGIN') return t('login.forbiddenOrigin');
    if (error.status === 503) return t('login.serviceUnavailable');
  }
  return t('monthly.errorGeneric');
}
