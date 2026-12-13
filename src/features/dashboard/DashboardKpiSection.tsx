import { type KeyboardEvent } from 'react';
import {
  Activity,
  ArrowUpRight,
  Banknote,
  Gauge,
  Percent,
  PiggyBank,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type {
  DashboardDeltaValue,
  DashboardPeriodDeltas,
  DashboardPeriodSummary,
} from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { CardContent } from '@/components/ui/card';
import { MetricInfoTooltip } from '@/components/ui/metric-info-tooltip';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { cn } from '@/lib/utils';
import { formatDashboardDelta, type DashboardKpiSlug } from './dashboard-helpers';

interface DashboardKpiSectionProps {
  current: DashboardPeriodSummary;
  deltas: DashboardPeriodDeltas;
  compareEnabled: boolean;
  comparisonRangeLabel: string;
  onSelectKpi?: (kpiSlug: DashboardKpiSlug) => void;
}

export function DashboardKpiSection({
  current,
  deltas,
  compareEnabled,
  comparisonRangeLabel,
  onSelectKpi,
}: DashboardKpiSectionProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const m = current.metrics;
  const isClickable = Boolean(current.hasData && onSelectKpi);

  const getInteractiveCardProps = (kpiSlug: DashboardKpiSlug) => {
    if (!isClickable) return {};
    return {
      role: 'button' as const,
      tabIndex: 0,
      onClick: () => onSelectKpi?.(kpiSlug),
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectKpi?.(kpiSlug);
        }
      },
    };
  };

  const clickableCardClass = isClickable
    ? 'cursor-pointer hover:border-primary/45 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
    : '';

  const renderDetailCue = () =>
    isClickable ? (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium opacity-75">
        <span>{t('dashboard.clickForBreakdown')}</span>
        <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
      </span>
    ) : null;

  const renderDelta = (delta: DashboardDeltaValue, prefix?: string) => {
    if (!compareEnabled) return null;
    const text = formatDashboardDelta(delta, locale);
    const toneClass =
      delta.value === null
        ? 'text-muted-foreground'
        : delta.tone === 'positive'
          ? 'text-success'
          : delta.tone === 'negative'
            ? 'text-error'
            : 'text-muted-foreground';

    return (
      <span className={cn('text-xs font-medium tabular-nums', toneClass)}>
        {prefix ? <span className="font-normal opacity-75">{prefix} </span> : null}
        {text}{' '}
        <span className="font-normal opacity-75">
          {t('dashboard.comparingAgainst', { range: comparisonRangeLabel })}
        </span>
      </span>
    );
  };

  const effectiveMarginStr =
    m.effectiveMargin !== null
      ? new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }).format(m.effectiveMargin * 100)
      : null;

  const roasTone =
    m.roasIndicator === 'green'
      ? 'positive'
      : m.roasIndicator === 'red'
        ? 'negative'
        : 'neutral';

  const roasLabel =
    m.roasIndicator === 'green'
      ? t('dashboard.statusAboveBreakEven')
      : m.roasIndicator === 'red'
        ? t('dashboard.statusBelowBreakEven')
        : t('dashboard.statusNeutralNoAds');

  const sdkIsNegative = current.hasData && m.sdkIndicator === 'red';
  const lhIsNegative = current.hasData && m.lhIndicator === 'red';

  return (
    <div className="space-y-7">
      {/* Section 1: Ringkasan Finansial Utama — 4 Tonal KPI Cards */}
      <section aria-labelledby="primary-kpi-heading" className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
            <WalletCards className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3
            id="primary-kpi-heading"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t('dashboard.sectionPrimaryKpi')}
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Revenue */}
          <SpotlightCard
            {...getInteractiveCardProps('revenue')}
            className={cn(
              'rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm',
              clickableCardClass,
            )}
          >
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/85 text-primary">
                    <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="revenue" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-on-info-container/80">
                    {t('dashboard.kpiRevenue')}
                  </p>
                  <p className="font-display text-2xl font-bold tracking-tight text-on-info-container tabular-nums">
                    {formatIDR(m.revenue, locale)}
                  </p>
                  <p className="text-xs text-on-info-container/75 tabular-nums">
                    {t('dashboard.kpiTotalOrder')}: {formatInteger(m.orders, locale)}
                  </p>
                </div>
              </div>

              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-primary/15 pt-3">
                  {compareEnabled && renderDelta(deltas.revenue)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* Card 2: Total Biaya */}
          <SpotlightCard
            {...getInteractiveCardProps('total-biaya')}
            className={cn(
              'rounded-lg border-warning/25 bg-warning-container text-on-warning-container shadow-sm',
              clickableCardClass,
            )}
          >
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/85 text-warning">
                    <Receipt className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="totalBiaya" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-on-warning-container/80">
                    {t('dashboard.kpiTotalBiaya')}
                  </p>
                  <p className="font-display text-2xl font-bold tracking-tight text-on-warning-container tabular-nums">
                    {formatIDR(m.totalBiaya, locale)}
                  </p>
                  <p className="text-xs text-on-warning-container/80 tabular-nums">
                    {t('dashboard.adsSpendPrefix')}:{' '}
                    <strong className="font-semibold">{formatIDR(m.biayaAds, locale)}</strong>
                  </p>
                </div>
              </div>

              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-warning/25 pt-3">
                  {compareEnabled && renderDelta(deltas.totalBiaya)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* Card 3: Surplus/Defisit Kotor (SDK) */}
          <SpotlightCard
            {...getInteractiveCardProps('sdk')}
            className={cn(
              'rounded-lg shadow-sm',
              !current.hasData
                ? 'border-border/80 bg-surface text-foreground'
                : sdkIsNegative
                  ? 'border-error/25 bg-error-container text-on-error-container'
                  : 'border-primary/20 bg-secondary-container text-on-secondary-container',
              clickableCardClass,
            )}
          >
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-[10px] border bg-surface/85',
                      !current.hasData
                        ? 'border-border/70 text-muted-foreground'
                        : sdkIsNegative
                          ? 'border-error/25 text-error'
                          : 'border-primary/15 text-primary',
                    )}
                  >
                    <PiggyBank className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {current.hasData && (
                      <IndicatorStatus
                        tone={m.sdkIndicator === 'green' ? 'positive' : 'negative'}
                        label={
                          m.sdkIndicator === 'green'
                            ? t('dashboard.statusSurplus')
                            : t('dashboard.statusDeficit')
                        }
                      />
                    )}
                    <MetricInfoTooltip metricKey="sdk" />
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium opacity-80">{t('dashboard.kpiSdk')}</p>
                  <p className="font-display text-2xl font-bold tracking-tight tabular-nums">
                    {formatIDR(m.sdk, locale)}
                  </p>
                  <span className="inline-flex items-center rounded-full border border-border/50 bg-surface/80 px-2.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                    {t('dashboard.sdkPercentChip', {
                      pct: formatPercent(m.sdkPercent, locale, 1),
                    })}
                  </span>
                </div>
              </div>

              {(compareEnabled || isClickable) && (
                <div
                  className={cn(
                    'flex flex-col gap-1.5 border-t pt-3',
                    !current.hasData
                      ? 'border-border/60'
                      : sdkIsNegative
                        ? 'border-error/25'
                        : 'border-primary/15',
                  )}
                >
                  {compareEnabled && renderDelta(deltas.sdk)}
                  {compareEnabled && deltas.sdkPercent.value !== null && (
                    <span
                      className={cn(
                        'text-[11px] font-medium tabular-nums',
                        deltas.sdkPercent.tone === 'positive'
                          ? 'text-success'
                          : deltas.sdkPercent.tone === 'negative'
                            ? 'text-error'
                            : 'opacity-75',
                      )}
                    >
                      SDK%: {formatDashboardDelta(deltas.sdkPercent, locale)}
                    </span>
                  )}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* Card 4: Laba Setelah HPP (LH) */}
          <SpotlightCard
            {...getInteractiveCardProps('lh')}
            className={cn(
              'rounded-lg shadow-sm',
              !current.hasData
                ? 'border-border/80 bg-surface text-foreground'
                : lhIsNegative
                  ? 'border-error/25 bg-error-container text-on-error-container'
                  : 'border-success/25 bg-success-container text-on-success-container',
              clickableCardClass,
            )}
          >
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-[10px] border bg-surface/85',
                      !current.hasData
                        ? 'border-border/70 text-muted-foreground'
                        : lhIsNegative
                          ? 'border-error/25 text-error'
                          : 'border-success/25 text-success',
                    )}
                  >
                    <WalletCards className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {current.hasData && (
                      <IndicatorStatus
                        tone={m.lhIndicator === 'green' ? 'positive' : 'negative'}
                        label={
                          m.lhIndicator === 'green'
                            ? t('dashboard.statusProfit')
                            : t('dashboard.statusLoss')
                        }
                      />
                    )}
                    <MetricInfoTooltip metricKey="lh" />
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium opacity-80">
                    {t('dashboard.kpiLabaSetelahHpp')}
                  </p>
                  <p className="font-display text-2xl font-bold tracking-tight tabular-nums">
                    {formatIDR(m.lh, locale)}
                  </p>
                  {effectiveMarginStr !== null && (
                    <p className="text-[11px] opacity-80 tabular-nums">
                      {t('dashboard.effectiveMarginLabel', { margin: effectiveMarginStr })}
                    </p>
                  )}
                </div>
              </div>

              {(compareEnabled || isClickable) && (
                <div
                  className={cn(
                    'flex flex-col gap-1.5 border-t pt-3',
                    !current.hasData
                      ? 'border-border/60'
                      : lhIsNegative
                        ? 'border-error/25'
                        : 'border-success/25',
                  )}
                >
                  {compareEnabled && renderDelta(deltas.lh)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>
        </div>
      </section>

      {/* Section 2: Metrik Efisiensi Pemasaran — 6 Outlined Surface Cards */}
      <section aria-labelledby="efficiency-kpi-heading" className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
            <Gauge className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3
            id="efficiency-kpi-heading"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t('dashboard.sectionEfficiencyKpi')}
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {/* 1. ROAS Gabungan (strictly neutral surface & neutral badge when BA === 0) */}
          <SpotlightCard
            {...getInteractiveCardProps('roas')}
            className={clickableCardClass}
          >
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <TrendingUp className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <IndicatorStatus tone={roasTone} label={roasLabel} />
                    <MetricInfoTooltip metricKey="roasGabungan" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiRoasGabungan')}
                  </p>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
                      {formatRatio(m.roasGabungan, locale)}
                    </p>
                    <span className="inline-flex items-center rounded-full border border-border/80 bg-surface-container px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      {t('dashboard.breakEvenPrefix')}: {formatRatio(m.beRoasGabungan, locale)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                {current.hasData && m.roasGabungan === null ? (
                  <p className="text-[11px] text-muted-foreground">
                    {t('dashboard.noAdsPeriodHelper')}
                  </p>
                ) : (
                  renderDelta(deltas.roasGabungan) ?? (
                    <span className="text-[11px] text-muted-foreground">
                      {t('dashboard.breakEvenPrefix')}: {formatRatio(m.beRoasGabungan, locale)}
                    </span>
                  )
                )}
                {renderDetailCue()}
              </div>
            </CardContent>
          </SpotlightCard>

          {/* 2. MER */}
          <SpotlightCard {...getInteractiveCardProps('mer')} className={clickableCardClass}>
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <Activity className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="mer" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiMer')}
                  </p>
                  <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatRatio(m.mer, locale)}
                  </p>
                </div>
              </div>
              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                  {compareEnabled && renderDelta(deltas.mer)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* 3. ROI */}
          <SpotlightCard {...getInteractiveCardProps('roi')} className={clickableCardClass}>
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <Percent className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="roi" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiRoi')}
                  </p>
                  <p
                    className={cn(
                      'font-display text-2xl font-bold tracking-tight tabular-nums',
                      m.roi === null
                        ? 'text-foreground'
                        : m.roi >= 0
                          ? 'text-success'
                          : 'text-error',
                    )}
                  >
                    {formatPercent(m.roi, locale, 1)}
                  </p>
                </div>
              </div>
              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                  {compareEnabled && renderDelta(deltas.roi)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* 4. CPA (Cost per Order — lower is positive) */}
          <SpotlightCard {...getInteractiveCardProps('cpa')} className={clickableCardClass}>
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <Tag className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="cpa" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t('dashboard.kpiCpa')}
                    </p>
                    <span className="text-[11px] text-muted-foreground/85">
                      ({t('dashboard.cpaSubLabel')})
                    </span>
                  </div>
                  <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatIDR(m.cpa, locale)}
                  </p>
                </div>
              </div>
              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                  {compareEnabled && renderDelta(deltas.cpa)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* 5. AOV */}
          <SpotlightCard {...getInteractiveCardProps('aov')} className={clickableCardClass}>
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="aov" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiAov')}
                  </p>
                  <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatIDR(m.aov, locale)}
                  </p>
                </div>
              </div>
              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                  {compareEnabled && renderDelta(deltas.aov)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>

          {/* 6. Total Order */}
          <SpotlightCard {...getInteractiveCardProps('orders')} className={clickableCardClass}>
            <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <ShoppingCart className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <MetricInfoTooltip metricKey="orders" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiTotalOrder')}
                  </p>
                  <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatInteger(m.orders, locale)}
                  </p>
                </div>
              </div>
              {(compareEnabled || isClickable) && (
                <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                  {compareEnabled && renderDelta(deltas.orders)}
                  {renderDetailCue()}
                </div>
              )}
            </CardContent>
          </SpotlightCard>
        </div>
      </section>
    </div>
  );
}
