import { useMemo } from 'react';
import { Calculator } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { calculateEntryMetrics, type EntryCostCalcInput } from '@shared/calc';
import {
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricInfoTooltip } from '@/components/ui/metric-info-tooltip';
import { cn } from '@/lib/utils';
import { getEntryIndicatorLabel } from './entry-helpers';

interface EntryLivePreviewProps {
  revenue: number;
  jumlahOrder: number;
  marginSnapshot: number;
  tujuan: readonly string[];
  costs: readonly EntryCostCalcInput[];
}

/**
 * Sticky live calculation preview card.
 * Single source of truth: delegates 100% of formulas to shared/calc.ts.
 */
export function EntryLivePreview({
  revenue,
  jumlahOrder,
  marginSnapshot,
  tujuan,
  costs,
}: EntryLivePreviewProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const metrics = useMemo(
    () =>
      calculateEntryMetrics({
        revenue,
        jumlah_order: jumlahOrder,
        margin_snapshot: marginSnapshot,
        tujuan,
        costs,
      }),
    [revenue, jumlahOrder, marginSnapshot, tujuan, costs],
  );

  const marginPercentText = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    maximumFractionDigits: 2,
  }).format(marginSnapshot * 100);

  const isNeutralEntry = metrics.indicator === 'neutral';
  const entryStatusTone =
    metrics.indicator === 'green'
      ? 'positive'
      : metrics.indicator === 'red'
        ? 'negative'
        : 'neutral';

  return (
    <Card className="xl:sticky xl:top-32 rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
      <CardHeader className="p-6 pb-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/90 text-primary">
                <Calculator className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <CardTitle className="font-display text-base font-semibold text-on-info-container">
                {t('entries.livePreviewTitle')}
              </CardTitle>
            </div>
            <IndicatorStatus
              tone={entryStatusTone}
              label={getEntryIndicatorLabel(metrics, t)}
            />
          </div>
          <CardDescription className="text-xs leading-relaxed text-on-info-container/80 tabular-nums">
            {t('entries.livePreviewSubtitle', { margin: marginPercentText })}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 px-6 pb-6 pt-1">
        {/* SDK & Laba setelah HPP side-by-side */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
          <div
            className={cn(
              'min-w-0 rounded-lg border p-4 space-y-1.5 shadow-xs',
              isNeutralEntry
                ? 'border-border/80 bg-surface text-foreground'
                : metrics.sdk >= 0
                  ? 'border-success/25 bg-success-container text-on-success-container'
                  : 'border-error/25 bg-error-container text-on-error-container',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 flex-1 text-xs font-medium leading-snug opacity-80">
                {t('entries.sdkLabel')}
              </p>
              <MetricInfoTooltip metricKey="sdk" className="shrink-0" />
            </div>
            <p
              className={cn(
                'font-display text-xl font-bold tracking-tight tabular-nums break-words',
                isNeutralEntry && (metrics.sdk < 0 ? 'text-error' : 'text-foreground'),
              )}
            >
              {formatIDR(metrics.sdk, locale)}
            </p>
            <p className="text-xs opacity-85 tabular-nums">
              {t('entries.sdkPercentPrefix')}: {formatPercent(metrics.sdkPercent, locale, 1)}
            </p>
          </div>

          <div
            className={cn(
              'min-w-0 rounded-lg border p-4 space-y-1.5 shadow-xs',
              isNeutralEntry
                ? 'border-border/80 bg-surface text-foreground'
                : metrics.labaSetelahHpp >= 0
                  ? 'border-success/25 bg-success-container text-on-success-container'
                  : 'border-error/25 bg-error-container text-on-error-container',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 flex-1 text-xs font-medium leading-snug opacity-80">
                {t('entries.lhLabel')}
              </p>
              <MetricInfoTooltip metricKey="lh" className="shrink-0" />
            </div>
            <p
              className={cn(
                'font-display text-xl font-bold tracking-tight tabular-nums break-words',
                isNeutralEntry && (metrics.labaSetelahHpp < 0 ? 'text-error' : 'text-foreground'),
              )}
            >
              {formatIDR(metrics.labaSetelahHpp, locale)}
            </p>
            <p className="text-xs opacity-85 tabular-nums">
              ROI: {formatPercent(metrics.roi, locale, 1)}
            </p>
          </div>
        </div>

        {/* ROAS & BE-ROAS (always neutral surface) */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="rounded-lg border border-border/70 bg-surface p-4 space-y-1.5 text-foreground shadow-xs">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">ROAS</p>
              <MetricInfoTooltip metricKey="roas" />
            </div>
            <p className="font-display text-xl font-bold tabular-nums text-foreground">
              {formatRatio(metrics.roas, locale)}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-surface p-4 space-y-1.5 text-foreground shadow-xs">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">BE-ROAS</p>
              <MetricInfoTooltip metricKey="beRoas" />
            </div>
            <p className="font-display text-xl font-bold tabular-nums text-foreground">
              {formatRatio(metrics.beRoas, locale)}
            </p>
          </div>
        </div>

        {/* Efficiency metrics list */}
        <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-surface px-4 text-sm text-foreground shadow-xs">
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">ROI</span>
              <MetricInfoTooltip metricKey="roi" />
            </div>
            <span
              className={cn(
                'font-display text-base font-semibold tabular-nums',
                metrics.roi !== null && metrics.roi < 0 ? 'text-error' : 'text-foreground',
              )}
            >
              {formatPercent(metrics.roi, locale, 1)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">CPA</span>
              <span className="text-xs text-muted-foreground/80">
                ({t('entries.cpaSubLabel')})
              </span>
              <MetricInfoTooltip metricKey="cpa" />
            </div>
            <span className="font-display text-base font-semibold tabular-nums text-foreground">
              {formatIDR(metrics.cpa, locale)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">AOV</span>
              <MetricInfoTooltip metricKey="aov" />
            </div>
            <span className="font-display text-base font-semibold tabular-nums text-foreground">
              {formatIDR(metrics.aov, locale)}
            </span>
          </div>
        </div>

        {/* Cost subtotals */}
        <div className="rounded-lg border border-primary/15 bg-surface/85 px-4 py-3.5 text-xs text-foreground space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">{t('entries.subtotalTotalBiaya')}</span>
              <MetricInfoTooltip metricKey="totalBiaya" />
            </div>
            <span className="font-semibold tabular-nums text-foreground">
              {formatIDR(metrics.totalBiaya, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">{t('entries.subtotalBiayaAds')}</span>
              <MetricInfoTooltip metricKey="biayaAds" />
            </div>
            <span className="font-semibold tabular-nums text-foreground">
              {formatIDR(metrics.biayaAds, locale)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
