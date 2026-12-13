import { useMemo } from 'react';
import { ArrowUpRight, Calculator, Info, ListOrdered } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  calculateMonthlyMetrics,
  checkMon04Warning,
  toMon04Warning,
} from '@shared/calc';
import {
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { marginDecimalToPercentNumber } from '@shared/schemas';
import type { MonthlyLinkedEntrySummary, OptionRecord } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricInfoTooltip } from '@/components/ui/metric-info-tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { getOptionLabel } from '@/features/entries/entry-helpers';
import { Mon04WarningBanner } from '@/features/entries/Mon04WarningBanner';
import { formatCalendarDate } from '@/lib/date-format';
import { cn } from '@/lib/utils';
import { getMonthlyRoasIndicatorLabel } from './monthly-helpers';

interface MonthlyLiveSummaryProps {
  brandId: string;
  brandName: string;
  month: string;
  totalRevenue: number;
  totalOrder: number;
  biayaAdsAlwaysOn: number;
  marginSnapshot: number;
  linkedEntries: MonthlyLinkedEntrySummary[];
}

/**
 * Right-column sticky live monthly calculation summary.
 * Delegates 100% of monthly formulas and MON-04 checks to shared/calc.ts.
 */
export function MonthlyLiveSummary({
  brandId,
  brandName,
  month,
  totalRevenue,
  totalOrder,
  biayaAdsAlwaysOn,
  marginSnapshot,
  linkedEntries,
}: MonthlyLiveSummaryProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const metrics = useMemo(
    () =>
      calculateMonthlyMetrics({
        total_revenue: totalRevenue,
        total_order: totalOrder,
        biaya_ads_alwayson: biayaAdsAlwaysOn,
        margin_snapshot: marginSnapshot,
        entries: linkedEntries,
      }),
    [totalRevenue, totalOrder, biayaAdsAlwaysOn, marginSnapshot, linkedEntries],
  );

  const mon04Warning = useMemo(
    () =>
      toMon04Warning(
        checkMon04Warning({
          brandId,
          brandName: brandName || brandId,
          month,
          entriesRevenue: metrics.entriesRevenue,
          monthlyRevenue: totalRevenue,
        }),
      ),
    [brandId, brandName, month, metrics.entriesRevenue, totalRevenue],
  );

  const marginPercentText = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    maximumFractionDigits: 2,
  }).format(marginDecimalToPercentNumber(marginSnapshot));

  return (
    <div className="space-y-4 xl:sticky xl:top-20">
      {/* Non-blocking MON-04 Warning Banner */}
      {mon04Warning && <Mon04WarningBanner warning={mon04Warning} />}

      {/* Live Monthly Calculations Tonal Panel */}
      <Card className="rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
        <CardHeader className="p-5 sm:p-6 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/90 text-primary">
                <Calculator className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-display text-base font-semibold text-on-info-container">
                    {t('monthly.liveSummaryTitle')}
                  </CardTitle>
                  {month && (
                    <span className="inline-flex rounded-full border border-primary/20 bg-surface/85 px-2 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                      {month}
                    </span>
                  )}
                </div>
                <CardDescription className="text-on-info-container/80">
                  {t('monthly.liveSummarySubtitle', { margin: marginPercentText })}
                </CardDescription>
              </div>
            </div>
            <IndicatorStatus
              tone={
                metrics.roasIndicator === 'green'
                  ? 'positive'
                  : metrics.roasIndicator === 'red'
                    ? 'negative'
                    : 'neutral'
              }
              label={getMonthlyRoasIndicatorLabel(metrics, t)}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6 pt-1">
          {/* Primary side-by-side: SDK (+ SDK%) & Laba setelah HPP (LH) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <div
              className={cn(
                'min-w-0 rounded-lg border p-4 shadow-xs',
                metrics.sdkIndicator === 'green'
                  ? 'border-success/25 bg-success-container text-on-success-container'
                  : 'border-error/25 bg-error-container text-on-error-container',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-xs font-medium leading-snug opacity-85">
                  {t('monthly.sdkLabel')}
                </p>
                <MetricInfoTooltip metricKey="sdk" className="shrink-0" />
              </div>
              <p className="mt-2 font-display text-lg sm:text-xl font-bold tracking-tight tabular-nums break-words">
                {formatIDR(metrics.sdk, locale)}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-[11px] font-medium opacity-85 tabular-nums">
                  SDK%: {formatPercent(metrics.sdkPercent, locale, 1)}
                </p>
                <IndicatorStatus
                  tone={metrics.sdkIndicator === 'green' ? 'positive' : 'negative'}
                  label={
                    metrics.sdkIndicator === 'green'
                      ? t('dashboard.statusSurplus')
                      : t('dashboard.statusDeficit')
                  }
                />
              </div>
            </div>

            <div
              className={cn(
                'min-w-0 rounded-lg border p-4 shadow-xs',
                metrics.lhIndicator === 'green'
                  ? 'border-success/25 bg-success-container text-on-success-container'
                  : 'border-error/25 bg-error-container text-on-error-container',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-xs font-medium leading-snug opacity-85">
                  {t('monthly.lhLabel')}
                </p>
                <MetricInfoTooltip metricKey="lh" className="shrink-0" />
              </div>
              <p className="mt-2 font-display text-lg sm:text-xl font-bold tracking-tight tabular-nums break-words">
                {formatIDR(metrics.lh, locale)}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-[11px] font-medium opacity-85 tabular-nums">
                  ROI: {formatPercent(metrics.roi, locale, 1)}
                </p>
                <IndicatorStatus
                  tone={metrics.lhIndicator === 'green' ? 'positive' : 'negative'}
                  label={
                    metrics.lhIndicator === 'green'
                      ? t('dashboard.statusProfit')
                      : t('dashboard.statusLoss')
                  }
                />
              </div>
            </div>
          </div>

          {/* ROAS Gabungan & MER (strictly neutral surface) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-border/70 bg-surface p-3.5 text-foreground shadow-xs space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-muted-foreground">
                  {t('monthly.roasGabunganLabel')}
                </p>
                <MetricInfoTooltip metricKey="roasGabungan" className="shrink-0" />
              </div>
              <p className="font-display text-xl font-bold tabular-nums text-foreground">
                {formatRatio(metrics.roasGabungan, locale)}
              </p>
              <div className="flex items-center justify-between gap-1.5">
                <p className="min-w-0 text-[11px] text-muted-foreground tabular-nums">
                  {t('monthly.beRoasGabunganLabel')}: {formatRatio(metrics.beRoasGabungan, locale)}
                </p>
                <MetricInfoTooltip metricKey="beRoasGabungan" className="h-5 w-5 shrink-0" />
              </div>
            </div>

            <div className="min-w-0 rounded-lg border border-border/70 bg-surface p-3.5 text-foreground shadow-xs space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-muted-foreground">
                  {t('monthly.merLabel')}
                </p>
                <MetricInfoTooltip metricKey="mer" className="shrink-0" />
              </div>
              <p className="font-display text-xl font-bold tabular-nums text-foreground">
                {formatRatio(metrics.mer, locale)}
              </p>
              <div className="flex items-center justify-between gap-1.5">
                <p className="min-w-0 text-[11px] text-muted-foreground tabular-nums">
                  {t('monthly.roiLabel')}: {formatPercent(metrics.roi, locale, 1)}
                </p>
                <MetricInfoTooltip metricKey="roi" className="h-5 w-5 shrink-0" />
              </div>
            </div>
          </div>

          {/* CPA & AOV */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-border/70 bg-surface p-3.5 text-foreground shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-muted-foreground">
                  {t('monthly.cpaLabel')}
                </p>
                <MetricInfoTooltip metricKey="cpa" className="shrink-0" />
              </div>
              <p className="mt-1.5 font-display text-lg font-bold tabular-nums text-foreground break-words">
                {formatIDR(metrics.cpa, locale)}
              </p>
              <p className="text-[11px] text-muted-foreground">{t('monthly.cpaSubLabel')}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-border/70 bg-surface p-3.5 text-foreground shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-muted-foreground">
                  {t('monthly.aovLabel')}
                </p>
                <MetricInfoTooltip metricKey="aov" className="shrink-0" />
              </div>
              <p className="mt-1.5 font-display text-lg font-bold tabular-nums text-foreground break-words">
                {formatIDR(metrics.aov, locale)}
              </p>
              <p className="text-[11px] text-muted-foreground">Revenue ÷ Order</p>
            </div>
          </div>

          {/* Total Biaya Bulanan & Biaya Ads Bulanan */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 text-xs">
            <div className="min-w-0 rounded-lg border border-primary/15 bg-surface/85 p-3.5 text-foreground space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 font-medium leading-snug text-muted-foreground">
                  {t('monthly.totalBiayaBulanan')}
                </p>
                <MetricInfoTooltip metricKey="totalBiayaBulanan" className="shrink-0" />
              </div>
              <p className="font-display text-base font-bold tabular-nums text-foreground break-words">
                {formatIDR(metrics.totalBiaya, locale)}
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground tabular-nums">
                {t('monthly.totalBiayaFormula')} ({formatIDR(metrics.entriesTotalBiaya, locale)} +{' '}
                {formatIDR(metrics.biayaAdsAlwaysOn, locale)})
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-primary/15 bg-surface/85 p-3.5 text-foreground space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 font-medium leading-snug text-muted-foreground">
                  {t('monthly.biayaAdsBulanan')}
                </p>
                <MetricInfoTooltip metricKey="biayaAdsBulanan" className="shrink-0" />
              </div>
              <p className="font-display text-base font-bold tabular-nums text-foreground break-words">
                {formatIDR(metrics.biayaAds, locale)}
              </p>
              <p className="text-[11px] leading-relaxed text-muted-foreground tabular-nums">
                {t('monthly.biayaAdsFormula')} ({formatIDR(metrics.entriesBiayaAds, locale)} +{' '}
                {formatIDR(metrics.biayaAdsAlwaysOn, locale)})
              </p>
            </div>
          </div>

          {/* Zero-cost / No-Ads contextual helpers */}
          {metrics.totalBiaya === 0 ? (
            <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-surface/90 px-3 py-2.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{t('monthly.zeroCostHelper')}</span>
            </div>
          ) : metrics.biayaAds === 0 ? (
            <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-surface/90 px-3 py-2.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{t('monthly.noAdsHelper')}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

interface MonthlyLinkedEntriesCardProps {
  brandName: string;
  month: string;
  linkedEntries: MonthlyLinkedEntrySummary[];
  isLoadingEntries: boolean;
  options: OptionRecord[];
}

/**
 * Linked Entries Card rendered directly underneath the Monthly Recap form
 * in the left column (xl:col-span-7) so both columns end at balanced heights.
 */
export function MonthlyLinkedEntriesCard({
  brandName,
  month,
  linkedEntries,
  isLoadingEntries,
  options,
}: MonthlyLinkedEntriesCardProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';

  const totals = useMemo(() => {
    let entriesRevenue = 0;
    let entriesTotalBiaya = 0;
    let entriesBiayaAds = 0;
    for (const entry of linkedEntries) {
      entriesRevenue += entry.revenue;
      entriesTotalBiaya += entry.totalBiaya;
      entriesBiayaAds += entry.biayaAds;
    }
    return { entriesRevenue, entriesTotalBiaya, entriesBiayaAds };
  }, [linkedEntries]);

  return (
    <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
              <ListOrdered className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <CardTitle className="font-display text-base font-semibold">
                {t('monthly.linkedEntriesTitle')}
              </CardTitle>
              {brandName && month && (
                <CardDescription>
                  {t('monthly.linkedEntriesSubtitle', { brand: brandName, month })}
                </CardDescription>
              )}
            </div>
          </div>
          <span className="inline-flex shrink-0 rounded-full border border-border/70 bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
            {t('monthly.linkedEntriesCount', { count: linkedEntries.length })}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {isLoadingEntries ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full rounded-md" />
            <Skeleton className="h-12 w-full rounded-md" />
          </div>
        ) : linkedEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/80 bg-surface-low px-4 py-5 text-center text-xs leading-relaxed text-muted-foreground">
            {t('monthly.linkedEntriesEmpty')}
          </div>
        ) : (
          <>
            <div className="divide-y divide-border/70 rounded-lg border border-border/80 bg-surface-low/40 overflow-hidden">
              {linkedEntries.map((entry) => (
                <Link
                  key={entry.id}
                  to={`/app/entri/${entry.id}`}
                  className="flex flex-col gap-1.5 px-3.5 py-3 transition-colors motion-interactive hover:bg-info-container/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground break-words">
                        {entry.nama}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {getOptionLabel(options, 'tipe', entry.tipe, isEnglish)} ·{' '}
                        <span className="tabular-nums">
                          {formatCalendarDate(entry.tanggal_mulai, locale)}
                          {entry.tanggal_selesai !== entry.tanggal_mulai
                            ? ` – ${formatCalendarDate(entry.tanggal_selesai, locale)}`
                            : ''}
                        </span>
                      </p>
                    </div>
                    <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] pt-1">
                    <div>
                      <span className="text-muted-foreground">Rev: </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatIDR(entry.revenue, locale)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">TB: </span>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatIDR(entry.totalBiaya, locale)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">BA: </span>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatIDR(entry.biayaAds, locale)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Linked Entries Subtotal Strip */}
            <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-border/80 bg-surface-container/60 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {t('monthly.subtotalEntriesRevenue')}
                </p>
                <p className="font-display text-sm font-bold tabular-nums text-foreground">
                  {formatIDR(totals.entriesRevenue, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {t('monthly.subtotalEntriesTb')}
                </p>
                <p className="font-display text-sm font-bold tabular-nums text-foreground">
                  {formatIDR(totals.entriesTotalBiaya, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {t('monthly.subtotalEntriesBa')}
                </p>
                <p className="font-display text-sm font-bold tabular-nums text-foreground">
                  {formatIDR(totals.entriesBiayaAds, locale)}
                </p>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
