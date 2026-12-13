import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  GitCompareArrows,
  LineChart as LineChartIcon,
  Percent,
  PieChart as PieChartIcon,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import {
  UNAVAILABLE_SYMBOL,
  formatCompactIDR,
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type {
  DashboardBrandComparisonItem,
  DashboardCostCompositionItem,
  DashboardEntryComparisonItem,
  DashboardSeriesPoint,
  OptionRecord,
} from '@shared/types';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { getOptionLabel } from '@/features/entries/entry-helpers';
import { formatMonthLabel } from '@/lib/date-format';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

interface DashboardChartsGridProps {
  brandFilter: string;
  monthlySeries: DashboardSeriesPoint[];
  costComposition: DashboardCostCompositionItem[];
  entryComparison: DashboardEntryComparisonItem[];
  brandComparison: DashboardBrandComparisonItem[];
  options: OptionRecord[];
}

export function DashboardChartsGrid({
  brandFilter,
  monthlySeries,
  costComposition,
  entryComparison,
  brandComparison,
  options,
}: DashboardChartsGridProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';
  const isDark = theme === 'dark';

  const [entryMetricMode, setEntryMetricMode] = useState<'lh' | 'roi'>('lh');

  // Blue Executive theme-aware chart palette
  const gridColor = isDark ? '#334155' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#475569';
  const tooltipBg = isDark ? '#1E293B' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#CBD5E1';
  const tooltipText = isDark ? '#F1F5F9' : '#1A1B23';

  const primaryColor = isDark ? '#60A5FA' : '#1D4ED8';
  const costColor = isDark ? '#94A3B8' : '#4D5B94';
  const positiveColor = isDark ? '#34D399' : '#047857';
  const negativeColor = isDark ? '#F87171' : '#BA1A1A';
  const warningColor = isDark ? '#FBBF24' : '#B45309';
  const secondaryLineColor = isDark ? '#38BDF8' : '#0284C7';
  const purpleColor = isDark ? '#A78BFA' : '#4F46E5';

  const piePalette = isDark
    ? ['#60A5FA', '#94A3B8', '#34D399', '#FBBF24', '#38BDF8', '#FB7185', '#A78BFA']
    : ['#1D4ED8', '#4D5B94', '#047857', '#B45309', '#0284C7', '#E11D48', '#4F46E5'];

  const entryTypeColor = (tipe: string): string => {
    if (tipe === 'EVENT_PAMERAN') return warningColor;
    if (tipe === 'EVENT_BULANAN') return secondaryLineColor;
    return primaryColor;
  };

  const tooltipStyle = {
    backgroundColor: tooltipBg,
    borderColor: tooltipBorder,
    borderRadius: '12px',
    color: tooltipText,
    fontSize: '12px',
    boxShadow: '0 8px 24px -6px rgba(15, 23, 42, 0.16)',
    fontVariantNumeric: 'tabular-nums',
  };

  const chartSeries = useMemo(
    () =>
      monthlySeries.map((pt) => ({
        ...pt,
        label: formatMonthLabel(pt.month, locale),
        roiPct: pt.roi !== null ? Number((pt.roi * 100).toFixed(2)) : null,
      })),
    [monthlySeries, locale],
  );

  const hasAnyMonthlyRecap = useMemo(
    () => monthlySeries.some((pt) => pt.hasRecap),
    [monthlySeries],
  );

  // G7: Sorted descending by selected metric (LH or ROI)
  const g7Data = useMemo(() => {
    const mapped = entryComparison.map((item) => ({
      ...item,
      shortName: item.nama.length > 26 ? `${item.nama.slice(0, 24)}…` : item.nama,
      roiPct: item.roi !== null ? Number((item.roi * 100).toFixed(1)) : null,
    }));

    if (entryMetricMode === 'roi') {
      return mapped
        .filter((item) => item.roiPct !== null)
        .sort((a, b) => (b.roiPct ?? -Infinity) - (a.roiPct ?? -Infinity))
        .slice(0, 10);
    }

    return mapped.sort((a, b) => b.lh - a.lh).slice(0, 10);
  }, [entryComparison, entryMetricMode]);

  const showBrandComparison = brandFilter === 'all';

  const emptyBox = (message: string, heightClass = 'h-[260px]') => (
    <div
      className={cn(
        'flex items-center justify-center rounded-md border border-dashed border-border/80 bg-surface-low p-6 text-center text-sm text-muted-foreground',
        heightClass,
      )}
    >
      {message}
    </div>
  );

  const chartCardClass = 'rounded-lg border-border/80 bg-surface shadow-sm';
  const chartIconClass =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* G1: Revenue vs Total Biaya & SDK per Bulan */}
      <SpotlightCard className={chartCardClass}>
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex items-start gap-3">
            <div className={chartIconClass}>
              <BarChart3 className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG1Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG1Subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!hasAnyMonthlyRecap ? (
            emptyBox(t('dashboard.chartNoData'))
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCompactIDR(Number(v), locale)}
                    width={72}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [
                      value === null || value === undefined
                        ? UNAVAILABLE_SYMBOL
                        : formatIDR(Number(value), locale),
                      String(name),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Bar
                    dataKey="revenue"
                    name={t('dashboard.legendRevenue')}
                    fill={primaryColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="totalBiaya"
                    name={t('dashboard.legendTotalBiaya')}
                    fill={costColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Line
                    type="monotone"
                    dataKey="sdk"
                    name={t('dashboard.legendSdk')}
                    stroke={positiveColor}
                    strokeWidth={2}
                    connectNulls={false}
                    dot={{ r: 3.5, fill: positiveColor }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G2: ROAS Gabungan vs BE-ROAS per Bulan */}
      <SpotlightCard className={chartCardClass}>
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex items-start gap-3">
            <div className={chartIconClass}>
              <TrendingUp className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG2Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG2Subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!hasAnyMonthlyRecap ? (
            emptyBox(t('dashboard.chartNoData'))
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Number(v).toFixed(1)}x`}
                    width={52}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [
                      value === null || value === undefined
                        ? UNAVAILABLE_SYMBOL
                        : formatRatio(Number(value), locale),
                      String(name),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Line
                    type="monotone"
                    dataKey="roasGabungan"
                    name={t('dashboard.legendRoas')}
                    stroke={primaryColor}
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={{ r: 4, fill: primaryColor }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="beRoasGabungan"
                    name={t('dashboard.legendBeRoas')}
                    stroke={warningColor}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    connectNulls={false}
                    dot={{ r: 3.5, fill: warningColor }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G3: ROI per Bulan (%) */}
      <SpotlightCard className={chartCardClass}>
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex items-start gap-3">
            <div className={chartIconClass}>
              <Percent className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG3Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG3Subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!hasAnyMonthlyRecap ? (
            emptyBox(t('dashboard.chartNoData'))
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
                    width={52}
                  />
                  <ReferenceLine y={0} stroke={axisColor} strokeDasharray="3 3" />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [
                      value === null || value === undefined
                        ? UNAVAILABLE_SYMBOL
                        : formatPercent(Number(value) / 100, locale, 1),
                      t('dashboard.legendRoi'),
                    ]}
                  />
                  <Bar dataKey="roiPct" name={t('dashboard.legendRoi')} radius={[4, 4, 0, 0]} maxBarSize={36}>
                    {chartSeries.map((pt) => (
                      <Cell
                        key={pt.month}
                        fill={
                          pt.roiPct === null
                            ? costColor
                            : pt.roiPct >= 0
                              ? positiveColor
                              : negativeColor
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G4: MER per Bulan (x) */}
      <SpotlightCard className={chartCardClass}>
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex items-start gap-3">
            <div className={chartIconClass}>
              <Activity className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG4Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG4Subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!hasAnyMonthlyRecap ? (
            emptyBox(t('dashboard.chartNoData'))
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Number(v).toFixed(1)}x`}
                    width={52}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [
                      value === null || value === undefined
                        ? UNAVAILABLE_SYMBOL
                        : formatRatio(Number(value), locale),
                      t('dashboard.legendMer'),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Line
                    type="monotone"
                    dataKey="mer"
                    name={t('dashboard.legendMer')}
                    stroke={secondaryLineColor}
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={{ r: 4, fill: secondaryLineColor }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G5: CPA & AOV per Bulan (Two independent scales inside one card) */}
      <SpotlightCard className={chartCardClass}>
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex items-start gap-3">
            <div className={chartIconClass}>
              <LineChartIcon className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG5Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG5Subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!hasAnyMonthlyRecap ? (
            emptyBox(t('dashboard.chartNoData'))
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* CPA Mini Chart */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  {t('dashboard.legendCpa')}
                </p>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartSeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: axisColor, fontSize: 10 }}
                        axisLine={{ stroke: gridColor }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: axisColor, fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCompactIDR(Number(v), locale)}
                        width={62}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [
                          value === null || value === undefined
                            ? UNAVAILABLE_SYMBOL
                            : formatIDR(Number(value), locale),
                          t('dashboard.legendCpa'),
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="cpa"
                        name={t('dashboard.legendCpa')}
                        stroke={warningColor}
                        strokeWidth={2}
                        connectNulls={false}
                        dot={{ r: 3.5, fill: warningColor }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* AOV Mini Chart */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  {t('dashboard.legendAov')}
                </p>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartSeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: axisColor, fontSize: 10 }}
                        axisLine={{ stroke: gridColor }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: axisColor, fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCompactIDR(Number(v), locale)}
                        width={62}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [
                          value === null || value === undefined
                            ? UNAVAILABLE_SYMBOL
                            : formatIDR(Number(value), locale),
                          t('dashboard.legendAov'),
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="aov"
                        name={t('dashboard.legendAov')}
                        stroke={purpleColor}
                        strokeWidth={2}
                        connectNulls={false}
                        dot={{ r: 3.5, fill: purpleColor }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G6: Komposisi Biaya per Kategori */}
      <SpotlightCard className={chartCardClass}>
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex items-start gap-3">
            <div className={chartIconClass}>
              <PieChartIcon className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG6Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG6Subtitle')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {costComposition.length === 0 ? (
            emptyBox(t('dashboard.chartEmptyCost'), 'h-[245px]')
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-[195px] w-full sm:w-[165px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={costComposition}
                      dataKey="nominal"
                      nameKey={isEnglish ? 'kategoriEn' : 'kategori'}
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={70}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {costComposition.map((entry, idx) => (
                        <Cell
                          key={`${entry.kategori}-${entry.isAds}`}
                          fill={piePalette[idx % piePalette.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => formatIDR(Number(value), locale)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex-1 space-y-2.5 min-w-0">
                {costComposition.map((item, idx) => (
                  <div
                    key={`${item.kategori}-${item.isAds}`}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className="mt-1 h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: piePalette[idx % piePalette.length] }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground leading-snug break-words">
                          {isEnglish ? item.kategoriEn : item.kategori}
                        </p>
                        <p className="text-muted-foreground whitespace-nowrap tabular-nums">
                          {item.isAds ? 'Ads (ROAS)' : 'Non-Ads'} · {item.percentage.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums text-foreground whitespace-nowrap">
                      {formatIDR(item.nominal, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G7: Perbandingan Entri (LH / ROI switcher, horizontal bars colored by entry type) */}
      <SpotlightCard className={cn(chartCardClass, !showBrandComparison && 'lg:col-span-2')}>
        <CardHeader className="flex flex-col gap-3 p-5 sm:p-6 pb-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <div className={chartIconClass}>
              <GitCompareArrows className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <CardTitle className="font-display text-base font-semibold">
                {t('dashboard.chartG7Title')}
              </CardTitle>
              <CardDescription>{t('dashboard.chartG7Subtitle')}</CardDescription>
            </div>
          </div>
          <div
            role="group"
            aria-label={t('dashboard.chartG7Title')}
            className="inline-flex rounded-md border border-border/80 bg-surface-container p-0.5 self-start shrink-0"
          >
            <button
              type="button"
              onClick={() => setEntryMetricMode('lh')}
              className={cn(
                'rounded-sm px-2.5 py-1 text-xs font-medium transition-colors motion-interactive cursor-pointer',
                entryMetricMode === 'lh'
                  ? 'bg-primary-container text-on-primary-container shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('dashboard.chartToggleLh')}
            </button>
            <button
              type="button"
              onClick={() => setEntryMetricMode('roi')}
              className={cn(
                'rounded-sm px-2.5 py-1 text-xs font-medium transition-colors motion-interactive cursor-pointer',
                entryMetricMode === 'roi'
                  ? 'bg-primary-container text-on-primary-container shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('dashboard.chartToggleRoi')}
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {g7Data.length === 0 ? (
            emptyBox(t('dashboard.chartNoEntries'))
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                {(['CAMPAIGN', 'EVENT_PAMERAN', 'EVENT_BULANAN'] as const).map((code) => (
                  <span key={code} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: entryTypeColor(code) }}
                    />
                    <span>{getOptionLabel(options, 'tipe', code, isEnglish)}</span>
                  </span>
                ))}
              </div>
              <div
                className="w-full"
                style={{ height: `${Math.max(220, g7Data.length * 38)}px` }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={g7Data}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                      tickFormatter={(v) =>
                        entryMetricMode === 'roi'
                          ? `${Number(v).toFixed(0)}%`
                          : formatCompactIDR(Number(v), locale)
                      }
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={130}
                    />
                    <ReferenceLine x={0} stroke={axisColor} strokeDasharray="3 3" />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => [
                        entryMetricMode === 'roi'
                          ? formatPercent(Number(value) / 100, locale, 1)
                          : formatIDR(Number(value), locale),
                        entryMetricMode === 'roi'
                          ? t('dashboard.legendRoi')
                          : t('dashboard.legendLh'),
                      ]}
                    />
                    <Bar
                      dataKey={entryMetricMode === 'roi' ? 'roiPct' : 'lh'}
                      radius={[0, 4, 4, 0]}
                      maxBarSize={24}
                    >
                      {g7Data.map((entry) => (
                        <Cell key={entry.id} fill={entryTypeColor(entry.tipe)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </CardContent>
      </SpotlightCard>

      {/* G8: Perbandingan Brand (rendered ONLY when brand === 'all') */}
      {showBrandComparison && (
        <SpotlightCard className={chartCardClass}>
          <CardHeader className="p-5 sm:p-6 pb-3">
            <div className="flex items-start gap-3">
              <div className={chartIconClass}>
                <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <CardTitle className="font-display text-base font-semibold">
                  {t('dashboard.chartG8Title')}
                </CardTitle>
                <CardDescription>{t('dashboard.chartG8Subtitle')}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {brandComparison.length === 0 ? (
              emptyBox(t('dashboard.chartNoBrands'))
            ) : (
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={brandComparison}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="brandName"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactIDR(Number(v), locale)}
                      width={72}
                    />
                    <ReferenceLine y={0} stroke={axisColor} strokeDasharray="3 3" />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value, name) => [
                        formatIDR(Number(value), locale),
                        String(name),
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                    <Bar
                      dataKey="revenue"
                      name={t('dashboard.legendRevenue')}
                      fill={primaryColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                    <Bar
                      dataKey="totalBiaya"
                      name={t('dashboard.legendTotalBiaya')}
                      fill={costColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                    <Bar
                      dataKey="lh"
                      name={t('dashboard.legendLh')}
                      fill={positiveColor}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </SpotlightCard>
      )}
    </div>
  );
}
