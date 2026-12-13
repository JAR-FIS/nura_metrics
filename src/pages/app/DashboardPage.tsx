import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CalendarPlus,
  Info,
  Plus,
  RefreshCw,
  Store,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatIDR, type SupportedLocale } from '@shared/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppSelect } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { DashboardChartsGrid } from '@/features/dashboard/DashboardChartsGrid';
import { DashboardEntriesSection } from '@/features/dashboard/DashboardEntriesSection';
import { DashboardKpiSection } from '@/features/dashboard/DashboardKpiSection';
import {
  buildDashboardQueryString,
  formatMonthRangeLabel,
  getPresetMonthRange,
  inferPeriodPreset,
  type DashboardKpiSlug,
  type PeriodPreset,
} from '@/features/dashboard/dashboard-helpers';
import { apiClient } from '@/lib/api';
import { formatMonthLabel, getLocalCurrentMonth } from '@/lib/date-format';
import { cn } from '@/lib/utils';

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentMonth = useMemo(() => getLocalCurrentMonth(), []);
  const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

  const initialBrand = searchParams.get('brand') || 'all';
  const rawFrom = searchParams.get('from') || '';
  const rawTo = searchParams.get('to') || '';
  const initialFrom = monthRegex.test(rawFrom) ? rawFrom : currentMonth;
  const initialTo = monthRegex.test(rawTo) && rawTo >= initialFrom ? rawTo : initialFrom;
  const initialCompare = searchParams.get('compare') !== 'false';
  const initialPreset = inferPeriodPreset(initialFrom, initialTo, currentMonth);

  const [brandFilter, setBrandFilter] = useState<string>(initialBrand);
  const [preset, setPreset] = useState<PeriodPreset>(initialPreset);
  const [fromMonth, setFromMonth] = useState<string>(initialFrom);
  const [toMonth, setToMonth] = useState<string>(initialTo);
  const [comparePrevious, setComparePrevious] = useState<boolean>(initialCompare);

  const isRangeValid =
    monthRegex.test(fromMonth) && monthRegex.test(toMonth) && fromMonth <= toMonth;

  // Keep URL query params cleanly synchronized with active dashboard filters
  useEffect(() => {
    if (!isRangeValid) return;
    const nextQs = buildDashboardQueryString({
      brand: brandFilter,
      from: fromMonth,
      to: toMonth,
      compare: comparePrevious,
    });
    if (searchParams.toString() !== nextQs) {
      setSearchParams(new URLSearchParams(nextQs), { replace: true });
    }
  }, [brandFilter, fromMonth, toMonth, comparePrevious, isRangeValid, searchParams, setSearchParams]);

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const dashboardQuery = useQuery({
    queryKey: ['dashboard-live', brandFilter, fromMonth, toMonth, comparePrevious],
    queryFn: () =>
      apiClient.getLiveDashboard({
        brand: brandFilter,
        from: fromMonth,
        to: toMonth,
        compare: comparePrevious,
      }),
    enabled: isRangeValid,
  });

  const data = dashboardQuery.data;
  const options = metaQuery.data?.options ?? [];
  const availableBrands = data?.availableBrands ?? metaQuery.data?.brands ?? [];

  const handleSelectPreset = (nextPreset: PeriodPreset) => {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') {
      const range = getPresetMonthRange(nextPreset, currentMonth);
      setFromMonth(range.from);
      setToMonth(range.to);
    }
  };

  const presetItems: Array<{ id: PeriodPreset; label: string }> = [
    { id: 'this_month', label: t('dashboard.presetThisMonth') },
    { id: 'last_month', label: t('dashboard.presetLastMonth') },
    { id: 'last_3_months', label: t('dashboard.presetLast3Months') },
    { id: 'this_year', label: t('dashboard.presetThisYear') },
    { id: 'custom', label: t('dashboard.presetCustom') },
  ];

  const comparisonRangeLabel = data
    ? formatMonthRangeLabel(data.filters.comparisonFrom, data.filters.comparisonTo, locale)
    : '';

  const handleOpenKpiBreakdown = (slug: DashboardKpiSlug) => {
    const qs = buildDashboardQueryString({
      brand: brandFilter,
      from: fromMonth,
      to: toMonth,
      compare: comparePrevious,
    });
    navigate(`/app/kpi/${slug}?${qs}`);
  };

  const missingRecaps = data?.warnings.missingRecaps;
  const hasMissingRecapWarning = Boolean(
    missingRecaps &&
      (missingRecaps.missingMonths.length > 0 || missingRecaps.partialDetails.length > 0),
  );

  // Build deep-link to /app/rekap pre-selecting the first missing brand & month
  const firstMissingTarget = missingRecaps?.partialDetails[0];
  const fillRecapHref = useMemo(() => {
    const qs = new URLSearchParams();
    if (firstMissingTarget?.brandId) {
      qs.set('brand', firstMissingTarget.brandId);
    } else if (brandFilter !== 'all') {
      qs.set('brand', brandFilter);
    }
    const targetMonth =
      firstMissingTarget?.month ?? missingRecaps?.missingMonths[0] ?? fromMonth;
    if (targetMonth) {
      qs.set('month', targetMonth);
    }
    const str = qs.toString();
    return str ? `/app/rekap?${str}` : '/app/rekap';
  }, [firstMissingTarget, missingRecaps?.missingMonths, brandFilter, fromMonth]);

  const isCompletelyEmpty = Boolean(
    data && !data.current.hasData && data.entries.length === 0,
  );

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Page Intro + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('dashboard.title')}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t('dashboard.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Button asChild variant="outline" size="sm">
            <Link to="/app/rekap">
              <CalendarPlus className="h-4 w-4" />
              <span>{t('nav.monthlyRecap')}</span>
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/app/entri/baru">
              <Plus className="h-4 w-4" />
              <span>{t('nav.newEntry')}</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Top Filter Bar */}
      <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            {/* Brand Selector */}
            <div className="space-y-2 w-full lg:w-64 shrink-0">
              <Label
                htmlFor="dashboard-brand-filter"
                className="text-xs font-medium text-muted-foreground"
              >
                {t('dashboard.filterBrand')}
              </Label>
              <AppSelect
                id="dashboard-brand-filter"
                value={brandFilter}
                onChange={setBrandFilter}
                aria-label={t('dashboard.filterBrand')}
                leftIcon={<Store className="h-4 w-4" />}
                options={[
                  { value: 'all', label: t('common.allBrands') },
                  ...availableBrands.map((brand) => ({
                    value: brand.id,
                    label: brand.nama,
                    badge: !brand.aktif ? t('entries.brandInactiveTag') : undefined,
                  })),
                ]}
              />
            </div>

            {/* Period Presets */}
            <div className="space-y-2 flex-1 min-w-0">
              <Label className="text-xs font-medium text-muted-foreground">
                {t('dashboard.filterPeriod')}
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {presetItems.map((item) => {
                  const active = preset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectPreset(item.id)}
                      className={cn(
                        'rounded-md border px-3.5 py-2 text-xs font-medium transition-colors motion-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-primary-container bg-primary-container text-on-primary-container shadow-xs'
                          : 'border-border/80 bg-surface-low text-foreground hover:bg-surface-container',
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Custom Month Range Inputs */}
          {preset === 'custom' && (
            <div className="grid grid-cols-1 gap-3 border-t border-border/70 pt-4 sm:grid-cols-2 lg:max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="dashboard-from-month" className="text-xs">
                  {t('dashboard.fromMonthLabel')}
                </Label>
                <Input
                  id="dashboard-from-month"
                  type="month"
                  value={fromMonth}
                  onChange={(e) => setFromMonth(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dashboard-to-month" className="text-xs">
                  {t('dashboard.toMonthLabel')}
                </Label>
                <Input
                  id="dashboard-to-month"
                  type="month"
                  value={toMonth}
                  min={fromMonth || undefined}
                  onChange={(e) => setToMonth(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              {!isRangeValid && (
                <p className="text-xs text-error sm:col-span-2" role="alert">
                  {t('validation.endMonthAfterStart')}
                </p>
              )}
            </div>
          )}

          {/* Comparison Switch & Active Range Summary */}
          <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Switch
                id="dashboard-compare-toggle"
                checked={comparePrevious}
                onCheckedChange={setComparePrevious}
              />
              <Label
                htmlFor="dashboard-compare-toggle"
                className="text-xs font-medium text-foreground cursor-pointer"
              >
                {t('dashboard.compareToggle')}
              </Label>
            </div>

            {isRangeValid && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center rounded-full border border-primary/15 bg-info-container px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-info-container tabular-nums">
                  {formatMonthRangeLabel(fromMonth, toMonth, locale)}
                </span>
                {comparePrevious && comparisonRangeLabel ? (
                  <span className="inline-flex items-center rounded-full border border-border/80 bg-surface-container px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {t('dashboard.comparingAgainst', { range: comparisonRangeLabel })}
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Loading Skeleton */}
      {dashboardQuery.isLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n} className="rounded-lg border-border/80 bg-surface">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-9 w-9 rounded-[10px]" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-8 w-40" />
                  <Skeleton className="h-3.5 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Card key={n} className="rounded-lg border-border/80 bg-surface">
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-9 w-9 rounded-[10px]" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-7 w-28" />
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 w-full rounded-lg" />
            <Skeleton className="h-72 w-full rounded-lg" />
          </div>
        </div>
      )}

      {/* Error State */}
      {dashboardQuery.isError && (
        <Card className="rounded-lg border-error/30 bg-surface shadow-sm">
          <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  {t('common.errorTitle')}
                </h3>
                <p className="text-sm text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void dashboardQuery.refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('common.retry')}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Live Dashboard Content */}
      {data && !dashboardQuery.isLoading && (
        <>
          {/* Warning Banner 1: Missing / Partial Monthly Recaps */}
          {hasMissingRecapWarning && !isCompletelyEmpty && (
            <div
              role="alert"
              className="flex flex-col gap-4 rounded-lg border border-warning/35 bg-warning-container p-4 text-on-warning-container shadow-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/80 text-warning">
                  <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="space-y-1 text-sm min-w-0">
                  <p className="font-display text-sm font-semibold text-on-warning-container">
                    {t('dashboard.warningMissingRecapTitle')}
                  </p>
                  {missingRecaps && missingRecaps.missingMonths.length > 0 && (
                    <p className="text-xs leading-relaxed text-on-warning-container/90">
                      {t('dashboard.warningMissingRecapPlural', {
                        count: missingRecaps.missingMonths.length,
                        months: missingRecaps.missingMonths
                          .map((m) => formatMonthLabel(m, locale))
                          .join(', '),
                      })}
                    </p>
                  )}
                  {missingRecaps &&
                    missingRecaps.partialDetails.length > 0 &&
                    (brandFilter === 'all' || missingRecaps.missingMonths.length === 0) && (
                      <p className="text-xs leading-relaxed text-on-warning-container/90">
                        {t('dashboard.warningPartialRecapDesc', {
                          items:
                            missingRecaps.partialDetails
                              .slice(0, 6)
                              .map((d) => `${d.brandName} (${d.month})`)
                              .join(', ') +
                            (missingRecaps.partialDetails.length > 6
                              ? ` +${missingRecaps.partialDetails.length - 6}`
                              : ''),
                        })}
                      </p>
                    )}
                </div>
              </div>
              <Button asChild size="sm" className="self-start sm:self-auto shrink-0">
                <Link to={fillRecapHref}>{t('dashboard.fillMonthlyRecapCta')}</Link>
              </Button>
            </div>
          )}

          {/* Warning Banner 2: MON-04 Warnings */}
          {data.warnings.mon04Warnings.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3.5 rounded-lg border border-warning/35 bg-warning-container p-4 text-sm text-on-warning-container shadow-xs"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/80 text-warning">
                <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <p className="font-display text-sm font-semibold text-on-warning-container">
                  {t('dashboard.warningMon04Title')}
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-on-warning-container/90">
                  {data.warnings.mon04Warnings.map((w) => (
                    <li key={`${w.brand_id}-${w.bulan}`}>
                      {t('dashboard.warningMon04Item', {
                        brand: w.brand_nama,
                        month: w.bulan,
                        entriesRevenue: formatIDR(w.entries_total_revenue, locale),
                        monthlyRevenue: formatIDR(w.monthly_total_revenue, locale),
                        difference: formatIDR(w.difference, locale),
                      })}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Completely Empty Period State (Zero Fixture Fallback!) */}
          {isCompletelyEmpty ? (
            <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
              <CardContent className="flex flex-col items-center justify-center gap-4 py-14 px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-md border border-primary/15 bg-info-container text-primary">
                  <BarChart3 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-lg">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {t('dashboard.emptyPeriodTitle')}
                  </h3>
                  <p className="text-sm text-muted-foreground">{t('dashboard.emptyPeriodDesc')}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button asChild size="sm">
                    <Link to={fillRecapHref}>
                      <CalendarPlus className="h-4 w-4" />
                      <span>{t('dashboard.fillMonthlyRecapCta')}</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/entri/baru">
                      <Plus className="h-4 w-4" />
                      <span>{t('nav.newEntry')}</span>
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Period has entries but zero monthly recaps notice */}
              {!data.current.hasData && data.entries.length > 0 && (
                <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-info-container px-4 py-3 text-xs text-on-info-container">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="leading-relaxed">{t('dashboard.emptyPeriodNoRecapButEntries')}</span>
                </div>
              )}

              {/* Zero-Ads contextual notice (when recaps exist but total Ads spend is 0) */}
              {data.current.hasData &&
                data.current.components.biayaAds === 0 &&
                data.current.components.revenue > 0 && (
                  <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-info-container px-4 py-3 text-xs text-on-info-container">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="leading-relaxed">{t('dashboard.noAdsNotice')}</span>
                  </div>
                )}

              {/* Primary (4 Tonal) + Efficiency (6 Outlined) Clickable KPI Cards */}
              <DashboardKpiSection
                current={data.current}
                deltas={data.deltas}
                compareEnabled={data.filters.compare}
                comparisonRangeLabel={comparisonRangeLabel}
                onSelectKpi={handleOpenKpiBreakdown}
              />

              {/* Charts Grid (G1–G8) */}
              <section aria-labelledby="charts-heading" className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3
                    id="charts-heading"
                    className="font-display text-base font-semibold tracking-tight text-foreground"
                  >
                    {t('dashboard.sectionCharts')}
                  </h3>
                </div>
                <DashboardChartsGrid
                  brandFilter={data.filters.brand}
                  monthlySeries={data.monthlySeries}
                  costComposition={data.costComposition}
                  entryComparison={data.entryComparison}
                  brandComparison={data.brandComparison}
                  options={options}
                />
              </section>

              {/* Period Entries Table (clickable rows -> /app/entri/:id) */}
              <DashboardEntriesSection entries={data.entries} options={options} />
            </>
          )}
        </>
      )}
    </div>
  );
}
