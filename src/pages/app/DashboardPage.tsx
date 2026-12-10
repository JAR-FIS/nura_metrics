import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Info, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getMonetaryIndicatorTone,
  getMonthlyRoasIndicatorTone,
} from '@shared/calc';
import {
  formatDelta,
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { DashboardCharts } from '@/components/dashboard/DashboardCharts';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { RecentEntriesTable } from '@/components/dashboard/RecentEntriesTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

type PeriodOptionKey = '2026-12' | 'last-3-months' | '2026-10-no-ads' | '2026-11-missing-recap';

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodOptionKey>('2026-12');
  const [comparePrevious, setComparePrevious] = useState<boolean>(true);

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const dashboardQuery = useQuery({
    queryKey: ['dashboard-preview', brandFilter, periodFilter, comparePrevious],
    queryFn: () =>
      apiClient.getDashboardPreview({
        brand: brandFilter,
        period: periodFilter,
        compare: comparePrevious,
      }),
  });

  const data = dashboardQuery.data;
  const brands = metaQuery.data?.brands ?? [];

  const renderDeltaText = (
    value: number | null | undefined,
    unit: 'percent' | 'pp',
    invertPolarity = false,
  ) => {
    if (!comparePrevious) return null;
    if (value === null || value === undefined) {
      return (
        <span className="text-xs text-muted-foreground tabular-nums">
          {t('common.notAvailable')} {t('dashboard.vsPrevious')}
        </span>
      );
    }
    const isGood = invertPolarity ? value <= 0 : value >= 0;
    return (
      <span
        className={cn(
          'text-xs font-medium tabular-nums',
          isGood ? 'text-positive' : 'text-negative',
        )}
      >
        {formatDelta(value, unit, locale)}{' '}
        <span className="font-normal text-muted-foreground">{t('dashboard.vsPrevious')}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Intro + Primary Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {t('dashboard.title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('dashboard.subtitle')}</p>
        </div>
        <Button asChild size="sm" className="self-start sm:self-auto">
          <Link to="/app/entri/baru">
            <Plus className="h-4 w-4" />
            <span>{t('nav.newEntry')}</span>
          </Link>
        </Button>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:flex lg:items-end">
            <div className="space-y-1.5 sm:min-w-[200px]">
              <Label htmlFor="dashboard-brand-filter" className="text-xs text-muted-foreground">
                {t('dashboard.filterBrand')}
              </Label>
              <Select value={brandFilter} onValueChange={setBrandFilter}>
                <SelectTrigger id="dashboard-brand-filter" aria-label={t('dashboard.filterBrand')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('common.allBrands')}</SelectItem>
                  {brands.map((brand) => (
                    <SelectItem key={brand.id} value={brand.id}>
                      {brand.nama} ({Math.round(brand.margin * 100)}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:min-w-[260px]">
              <Label htmlFor="dashboard-period-filter" className="text-xs text-muted-foreground">
                {t('dashboard.filterPeriod')}
              </Label>
              <Select
                value={periodFilter}
                onValueChange={(val) => setPeriodFilter(val as PeriodOptionKey)}
              >
                <SelectTrigger id="dashboard-period-filter" aria-label={t('dashboard.filterPeriod')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2026-12">{t('dashboard.periodDec2026')}</SelectItem>
                  <SelectItem value="last-3-months">{t('dashboard.periodLast3Months')}</SelectItem>
                  <SelectItem value="2026-10-no-ads">{t('dashboard.periodOctNoAds')}</SelectItem>
                  <SelectItem value="2026-11-missing-recap">{t('dashboard.periodNovMissing')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1 lg:pb-2">
            <Switch
              id="dashboard-compare-toggle"
              checked={comparePrevious}
              onCheckedChange={setComparePrevious}
            />
            <Label
              htmlFor="dashboard-compare-toggle"
              className="text-xs font-medium text-muted-foreground cursor-pointer"
            >
              {t('dashboard.compareToggle')}
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Loading State */}
      {dashboardQuery.isLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n}>
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-8 w-40" />
                  <Skeleton className="h-3.5 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Card key={n}>
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-7 w-28" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {dashboardQuery.isError && (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">{t('common.errorTitle')}</h3>
              <p className="text-sm text-muted-foreground">{t('common.errorDescription')}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void dashboardQuery.refetch()}>
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Live Google Sheets Phase 01B Truthful Empty / Upcoming Analytics State */}
      {data && !dashboardQuery.isLoading && data.isLivePlaceholder && (
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.liveConnectedTitle')}</CardTitle>
            <CardDescription>{t('dashboard.liveConnectedDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border border-border bg-secondary/50 px-4 py-3 text-xs text-muted-foreground">
              {t('dashboard.liveMasterSummary', {
                brands: metaQuery.data?.brands.length ?? 0,
                categories: metaQuery.data?.categories.length ?? 0,
                options: metaQuery.data?.options.length ?? 0,
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/app/brand">{t('nav.brands')}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/app/ensiklopedia">{t('nav.encyclopedia')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Populated Dashboard Visual Foundation (Isolated Development Fixture Mode Only) */}
      {data && !dashboardQuery.isLoading && !data.isLivePlaceholder && (
        <>
          {/* Conditional Warning Banner (Missing Monthly Recap — DSH-06) */}
          {data.warnings.length > 0 && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning-surface p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold text-foreground">{t('dashboard.warningMissingRecapTitle')}</p>
                  <p className="text-muted-foreground">
                    {t('dashboard.warningMissingRecapDesc', {
                      bulan: data.warnings[0].bulan,
                      brand: data.warnings[0].brandNama ?? t('common.allBrands'),
                    })}
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
                <Link to="/app/rekap">{t('dashboard.fillMonthlyRecapCta')}</Link>
              </Button>
            </div>
          )}

          {/* Special State Notice: Zero Ads Spend (Kasus 4) */}
          {data.warnings.length === 0 && data.summary.biayaAds === 0 && data.summary.revenue > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-secondary/50 px-4 py-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{t('dashboard.noAdsNotice')}</span>
            </div>
          )}

          {/* Section 1: Four Primary Financial Cards */}
          <section aria-labelledby="primary-kpi-heading" className="space-y-3">
            <h3 id="primary-kpi-heading" className="text-xs font-semibold text-muted-foreground">
              {t('dashboard.sectionPrimaryKpi')}
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* Revenue */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiRevenue')}</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatIDR(data.summary.revenue, locale)}
                  </p>
                  <div className="pt-0.5">
                    {renderDeltaText(data.summary.deltas.revenuePct, 'percent')}
                  </div>
                </CardContent>
              </Card>

              {/* Total Biaya */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiTotalBiaya')}</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatIDR(data.summary.totalBiaya, locale)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {t('dashboard.adsSpendPrefix')}: {formatIDR(data.summary.biayaAds, locale)}
                    </span>
                    {renderDeltaText(data.summary.deltas.totalBiayaPct, 'percent', true)}
                  </div>
                </CardContent>
              </Card>

              {/* Surplus/Defisit Kotor */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiSdk')}</p>
                    <IndicatorStatus
                      tone={getMonetaryIndicatorTone(data.summary.sdk)}
                      label={data.summary.sdk >= 0 ? t('dashboard.statusSurplus') : t('dashboard.statusDeficit')}
                    />
                  </div>
                  <p
                    className={cn(
                      'text-2xl font-bold tracking-tight tabular-nums',
                      data.summary.sdk >= 0 ? 'text-positive' : 'text-negative',
                    )}
                  >
                    {formatIDR(data.summary.sdk, locale)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                    <span className="tabular-nums text-muted-foreground">
                      {formatPercent(data.summary.sdkPercent, locale, 1)} {t('dashboard.ofTotalCost')}
                    </span>
                    {renderDeltaText(data.summary.deltas.sdkPct, 'percent')}
                  </div>
                </CardContent>
              </Card>

              {/* Laba setelah HPP */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t('dashboard.kpiLabaSetelahHpp')}
                    </p>
                    <IndicatorStatus
                      tone={getMonetaryIndicatorTone(data.summary.labaSetelahHpp)}
                      label={
                        data.summary.labaSetelahHpp >= 0
                          ? t('dashboard.statusProfit')
                          : t('dashboard.statusLoss')
                      }
                    />
                  </div>
                  <p
                    className={cn(
                      'text-2xl font-bold tracking-tight tabular-nums',
                      data.summary.labaSetelahHpp >= 0 ? 'text-positive' : 'text-negative',
                    )}
                  >
                    {formatIDR(data.summary.labaSetelahHpp, locale)}
                  </p>
                  <div className="pt-0.5">
                    {renderDeltaText(data.summary.deltas.labaSetelahHppPct, 'percent')}
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Section 2: Six Efficiency Cards */}
          <section aria-labelledby="efficiency-kpi-heading" className="space-y-3">
            <h3 id="efficiency-kpi-heading" className="text-xs font-semibold text-muted-foreground">
              {t('dashboard.sectionEfficiencyKpi')}
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* ROAS Gabungan */}
              {(() => {
                const roasTone = getMonthlyRoasIndicatorTone(
                  data.summary.roasGabungan,
                  data.summary.beRoasGabungan,
                );
                const roasLabel =
                  roasTone === 'positive'
                    ? t('dashboard.statusAboveBreakEven')
                    : roasTone === 'negative'
                      ? t('dashboard.statusBelowBreakEven')
                      : t('dashboard.statusNeutralNoAds');

                return (
                  <Card>
                    <CardContent className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          {t('dashboard.kpiRoasGabungan')}
                        </p>
                        <IndicatorStatus tone={roasTone} label={roasLabel} />
                      </div>
                      <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                        {formatRatio(data.summary.roasGabungan, locale)}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="tabular-nums">
                          {t('dashboard.breakEvenPrefix')}: {formatRatio(data.summary.beRoasGabungan, locale)}
                        </span>
                        {renderDeltaText(data.summary.deltas.roasGabunganPct, 'percent')}
                      </div>
                    </CardContent>
                  </Card>
                );
              })()}

              {/* MER */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiMer')}</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatRatio(data.summary.mer, locale)}
                  </p>
                  <div>{renderDeltaText(data.summary.deltas.merPct, 'percent')}</div>
                </CardContent>
              </Card>

              {/* ROI */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiRoi')}</p>
                  <p
                    className={cn(
                      'text-2xl font-bold tracking-tight tabular-nums',
                      data.summary.roi === null
                        ? 'text-foreground'
                        : data.summary.roi >= 0
                          ? 'text-positive'
                          : 'text-negative',
                    )}
                  >
                    {formatPercent(data.summary.roi, locale, 1)}
                  </p>
                  <div>{renderDeltaText(data.summary.deltas.roiPp, 'pp')}</div>
                </CardContent>
              </Card>

              {/* CPA */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiCpa')}</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatIDR(data.summary.cpa, locale)}
                  </p>
                  <div>{renderDeltaText(data.summary.deltas.cpaPct, 'percent', true)}</div>
                </CardContent>
              </Card>

              {/* AOV */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiAov')}</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatIDR(data.summary.aov, locale)}
                  </p>
                  <div>{renderDeltaText(data.summary.deltas.aovPct, 'percent')}</div>
                </CardContent>
              </Card>

              {/* Total Order */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{t('dashboard.kpiTotalOrder')}</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatInteger(data.summary.totalOrder, locale)}
                  </p>
                  <div>{renderDeltaText(data.summary.deltas.totalOrderPct, 'percent')}</div>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Section 3: Charts */}
          <section aria-labelledby="charts-heading" className="space-y-3">
            <h3 id="charts-heading" className="text-xs font-semibold text-muted-foreground">
              {t('dashboard.sectionCharts')}
            </h3>
            <DashboardCharts
              monthlySeries={data.monthlySeries}
              costComposition={data.costComposition}
            />
          </section>

          {/* Section 4: Recent Campaign / Event Table */}
          <section aria-labelledby="recent-entries-heading">
            <Card>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <CardTitle id="recent-entries-heading">{t('dashboard.sectionRecentEntries')}</CardTitle>
                  <CardDescription>{t('devBanner.shortLabel')}</CardDescription>
                </div>
                <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
                  <Link to="/app/entri">{t('nav.entries')}</Link>
                </Button>
              </CardHeader>
              <CardContent>
                <RecentEntriesTable entries={data.recentEntries} />
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
