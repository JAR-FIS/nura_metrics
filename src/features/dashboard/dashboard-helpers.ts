import { shiftIsoMonth } from '@shared/calc';
import {
  UNAVAILABLE_SYMBOL,
  formatDelta,
  type SupportedLocale,
} from '@shared/format';
import type { DashboardDeltaValue } from '@shared/types';
import { formatMonthLabel } from '@/lib/date-format';

export type PeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'this_year'
  | 'custom';

export const DASHBOARD_KPI_SLUGS = [
  'revenue',
  'total-biaya',
  'sdk',
  'lh',
  'roas',
  'mer',
  'roi',
  'cpa',
  'aov',
  'orders',
] as const;

export type DashboardKpiSlug = (typeof DASHBOARD_KPI_SLUGS)[number];

export function isDashboardKpiSlug(value: string | undefined): value is DashboardKpiSlug {
  return Boolean(value && (DASHBOARD_KPI_SLUGS as readonly string[]).includes(value));
}

export function inferPeriodPreset(
  from: string,
  to: string,
  currentMonth: string,
): PeriodPreset {
  const candidates: Array<Exclude<PeriodPreset, 'custom'>> = [
    'this_month',
    'last_month',
    'last_3_months',
    'this_year',
  ];
  for (const preset of candidates) {
    const range = getPresetMonthRange(preset, currentMonth);
    if (range.from === from && range.to === to) {
      return preset;
    }
  }
  return 'custom';
}

export function buildDashboardQueryString(params: {
  brand: string;
  from: string;
  to: string;
  compare: boolean;
}): string {
  const qs = new URLSearchParams();
  qs.set('brand', params.brand || 'all');
  qs.set('from', params.from);
  qs.set('to', params.to);
  qs.set('compare', String(params.compare));
  return qs.toString();
}

export function getPresetMonthRange(
  preset: Exclude<PeriodPreset, 'custom'>,
  currentMonth: string,
): { from: string; to: string } {
  switch (preset) {
    case 'this_month':
      return { from: currentMonth, to: currentMonth };
    case 'last_month': {
      const prev = shiftIsoMonth(currentMonth, -1);
      return { from: prev, to: prev };
    }
    case 'last_3_months':
      return { from: shiftIsoMonth(currentMonth, -2), to: currentMonth };
    case 'this_year':
      return { from: `${currentMonth.slice(0, 4)}-01`, to: currentMonth };
  }
}

export function formatMonthRangeLabel(
  from: string,
  to: string,
  locale: SupportedLocale = 'id',
): string {
  const fromLabel = formatMonthLabel(from, locale);
  if (from === to) return fromLabel;
  return `${fromLabel} – ${formatMonthLabel(to, locale)}`;
}

export function formatDashboardDelta(
  delta: DashboardDeltaValue,
  locale: SupportedLocale = 'id',
): string {
  if (delta.value === null || !Number.isFinite(delta.value)) {
    return UNAVAILABLE_SYMBOL;
  }
  if (delta.unit === 'pp') {
    return formatDelta(delta.value, 'pp', locale);
  }
  return formatDelta(delta.value * 100, 'percent', locale);
}
