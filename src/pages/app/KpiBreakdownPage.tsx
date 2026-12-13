import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Banknote,
  Calendar,
  Info,
  Percent,
  PiggyBank,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { marginDecimalToPercentNumber } from '@shared/schemas';
import type { DashboardDeltaValue } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { StickyBreadcrumbBar } from '@/components/layout/StickyBreadcrumbBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  MetricInfoTooltip,
  type MetricTooltipKey,
} from '@/components/ui/metric-info-tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  buildDashboardQueryString,
  formatDashboardDelta,
  formatMonthRangeLabel,
  isDashboardKpiSlug,
  type DashboardKpiSlug,
} from '@/features/dashboard/dashboard-helpers';
import { apiClient } from '@/lib/api';
import { formatMonthLabel, getLocalCurrentMonth } from '@/lib/date-format';
import { cn } from '@/lib/utils';

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function KpiBreakdownPage() {
  const { metric } = useParams<{ metric: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';

  const currentMonth = useMemo(() => getLocalCurrentMonth(), []);
  const brandFilter = searchParams.get('brand') || 'all';
  const rawFrom = searchParams.get('from') || '';
  const rawTo = searchParams.get('to') || '';
  const fromMonth = MONTH_REGEX.test(rawFrom) ? rawFrom : currentMonth;
  const toMonth = MONTH_REGEX.test(rawTo) && rawTo >= fromMonth ? rawTo : fromMonth;
  const comparePrevious = searchParams.get('compare') !== 'false';

  const [costTab, setCostTab] = useState<'category' | 'monthBrand'>('category');

  const validSlug: DashboardKpiSlug | null = isDashboardKpiSlug(metric) ? metric : null;

  useEffect(() => {
    if (validSlug === 'total-biaya') {
      setCostTab('category');
    }
  }, [validSlug]);

  const queryString = useMemo(
    () =>
      buildDashboardQueryString({
        brand: brandFilter,
        from: fromMonth,
        to: toMonth,
        compare: comparePrevious,
      }),
    [brandFilter, fromMonth, toMonth, comparePrevious],
  );
  const backToDashboard = `/app?${queryString}`;

  const dashboardQuery = useQuery({
    queryKey: ['dashboard-live', brandFilter, fromMonth, toMonth, comparePrevious],
    queryFn: () =>
      apiClient.getLiveDashboard({
        brand: brandFilter,
        from: fromMonth,
        to: toMonth,
        compare: comparePrevious,
      }),
    enabled: Boolean(validSlug),
  });

  const data = dashboardQuery.data;
  const recapsBreakdown = data?.recapsBreakdown ?? [];
  const costComposition = data?.costComposition ?? [];

  const periodLabel = formatMonthRangeLabel(fromMonth, toMonth, locale);
  const comparisonRangeLabel = data
    ? formatMonthRangeLabel(data.filters.comparisonFrom, data.filters.comparisonTo, locale)
    : '';
  const brandFilterLabel = useMemo(() => {
    if (brandFilter === 'all') return t('common.allBrands');
    return data?.availableBrands.find((b) => b.id === brandFilter)?.nama ?? brandFilter;
  }, [brandFilter, data?.availableBrands, t]);

  const switcherItems: Array<{ slug: DashboardKpiSlug; shortLabel: string }> = [
    { slug: 'revenue', shortLabel: t('dashboard.kpiRevenue') },
    { slug: 'total-biaya', shortLabel: t('dashboard.kpiTotalBiaya') },
    { slug: 'sdk', shortLabel: 'SDK' },
    { slug: 'lh', shortLabel: t('dashboard.kpiLabaSetelahHpp') },
    { slug: 'roas', shortLabel: t('dashboard.kpiRoasGabungan') },
    { slug: 'mer', shortLabel: t('dashboard.kpiMer') },
    { slug: 'roi', shortLabel: t('dashboard.kpiRoi') },
    { slug: 'cpa', shortLabel: t('dashboard.kpiCpa') },
    { slug: 'aov', shortLabel: t('dashboard.kpiAov') },
    { slug: 'orders', shortLabel: t('dashboard.kpiTotalOrder') },
  ];

  const getSlugMeta = (slug: DashboardKpiSlug): {
    title: string;
    tooltipKey: MetricTooltipKey;
    Icon: React.ComponentType<{ className?: string }>;
  } => {
    switch (slug) {
      case 'revenue':
        return { title: t('dashboard.kpiRevenue'), tooltipKey: 'revenue', Icon: Banknote };
      case 'total-biaya':
        return { title: t('dashboard.kpiTotalBiaya'), tooltipKey: 'totalBiaya', Icon: Receipt };
      case 'sdk':
        return { title: t('dashboard.kpiSdk'), tooltipKey: 'sdk', Icon: PiggyBank };
      case 'lh':
        return { title: t('dashboard.kpiLabaSetelahHpp'), tooltipKey: 'lh', Icon: WalletCards };
      case 'roas':
        return { title: t('dashboard.kpiRoasGabungan'), tooltipKey: 'roasGabungan', Icon: TrendingUp };
      case 'mer':
        return { title: t('dashboard.kpiMer'), tooltipKey: 'mer', Icon: Activity };
      case 'roi':
        return { title: t('dashboard.kpiRoi'), tooltipKey: 'roi', Icon: Percent };
      case 'cpa':
        return {
          title: `${t('dashboard.kpiCpa')} (${t('dashboard.cpaSubLabel')})`,
          tooltipKey: 'cpa',
          Icon: Tag,
        };
      case 'aov':
        return { title: t('dashboard.kpiAov'), tooltipKey: 'aov', Icon: ShoppingBag };
      case 'orders':
        return { title: t('dashboard.kpiTotalOrder'), tooltipKey: 'orders', Icon: ShoppingCart };
    }
  };

  if (!validSlug) {
    return (
      <div>
        <StickyBreadcrumbBar
          backTo={backToDashboard}
          items={[
            { label: t('nav.dashboard'), to: backToDashboard },
            { label: t('nav.kpiBreakdown') },
          ]}
        />
        <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
          <CardContent className="flex flex-col items-center justify-center gap-4 py-14 px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="font-display text-lg font-semibold text-foreground">
                {t('kpiBreakdown.unknownTitle')}
              </h2>
              <p className="text-sm text-muted-foreground">{t('kpiBreakdown.unknownDesc')}</p>
            </div>
            <Button asChild size="sm">
              <Link to={backToDashboard}>{t('kpiBreakdown.backToDashboard')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const meta = getSlugMeta(validSlug);
  const HeroIcon = meta.Icon;

  const m = data?.current.metrics;
  const c = data?.current.components;
  const d = data?.deltas;

  const totalEntriesRevenue = recapsBreakdown.reduce((sum, item) => sum + item.entriesRevenue, 0);
  const totalEntriesCost = recapsBreakdown.reduce((sum, item) => sum + item.entriesTotalBiaya, 0);
  const totalAlwaysOn = recapsBreakdown.reduce((sum, item) => sum + item.biayaAdsAlwaysOn, 0);

  const formatMarginPct = (decimal: number) =>
    `${new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
      maximumFractionDigits: 1,
    }).format(marginDecimalToPercentNumber(decimal))}%`;

  const effectiveMarginStr =
    m && m.effectiveMargin !== null
      ? new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }).format(m.effectiveMargin * 100)
      : null;

  const headlineValue = (() => {
    if (!m) return '–';
    switch (validSlug) {
      case 'revenue':
        return formatIDR(m.revenue, locale);
      case 'total-biaya':
        return formatIDR(m.totalBiaya, locale);
      case 'sdk':
        return formatIDR(m.sdk, locale);
      case 'lh':
        return formatIDR(m.lh, locale);
      case 'roas':
        return formatRatio(m.roasGabungan, locale);
      case 'mer':
        return formatRatio(m.mer, locale);
      case 'roi':
        return formatPercent(m.roi, locale, 1);
      case 'cpa':
        return formatIDR(m.cpa, locale);
      case 'aov':
        return formatIDR(m.aov, locale);
      case 'orders':
        return formatInteger(m.orders, locale);
    }
  })();

  const activeDelta: DashboardDeltaValue | null = (() => {
    if (!d) return null;
    switch (validSlug) {
      case 'revenue':
        return d.revenue;
      case 'total-biaya':
        return d.totalBiaya;
      case 'sdk':
        return d.sdk;
      case 'lh':
        return d.lh;
      case 'roas':
        return d.roasGabungan;
      case 'mer':
        return d.mer;
      case 'roi':
        return d.roi;
      case 'cpa':
        return d.cpa;
      case 'aov':
        return d.aov;
      case 'orders':
        return d.orders;
    }
  })();

  const renderRoasStatusPill = (indicator: 'green' | 'red' | 'neutral') => {
    const tone = indicator === 'green' ? 'positive' : indicator === 'red' ? 'negative' : 'neutral';
    const label =
      indicator === 'green'
        ? t('monthly.statusAbove')
        : indicator === 'red'
          ? t('monthly.statusBelow')
          : t('monthly.statusNeutral');
    return <IndicatorStatus tone={tone} label={label} />;
  };

  const heroStatusBadge = (() => {
    if (!data?.current.hasData || !m) return null;
    if (validSlug === 'sdk') {
      return (
        <IndicatorStatus
          tone={m.sdkIndicator === 'green' ? 'positive' : 'negative'}
          label={
            m.sdkIndicator === 'green' ? t('dashboard.statusSurplus') : t('dashboard.statusDeficit')
          }
        />
      );
    }
    if (validSlug === 'lh') {
      return (
        <IndicatorStatus
          tone={m.lhIndicator === 'green' ? 'positive' : 'negative'}
          label={
            m.lhIndicator === 'green' ? t('dashboard.statusProfit') : t('dashboard.statusLoss')
          }
        />
      );
    }
    if (validSlug === 'roas') {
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
      return <IndicatorStatus tone={roasTone} label={roasLabel} />;
    }
    return null;
  })();

  const buildRecapLink = (brandId: string, month: string) =>
    `/app/rekap?brand=${encodeURIComponent(brandId)}&month=${encodeURIComponent(month)}`;

  return (
    <div>
      <StickyBreadcrumbBar
        backTo={backToDashboard}
        items={[
          { label: t('nav.dashboard'), to: backToDashboard },
          { label: t('kpiBreakdown.breadcrumbTitle', { metric: meta.title }) },
        ]}
      />

      <div className="space-y-6">
        {/* Horizontal KPI Switcher Strip */}
        <nav
          aria-label={t('kpiBreakdown.switcherAria')}
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {switcherItems.map((item) => {
            const active = item.slug === validSlug;
            return (
              <button
                key={item.slug}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(`/app/kpi/${item.slug}?${queryString}`)}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors motion-interactive cursor-pointer',
                  active
                    ? 'border-primary-container bg-primary-container text-on-primary-container shadow-xs'
                    : 'border-border/80 bg-surface text-muted-foreground hover:bg-surface-container hover:text-foreground',
                )}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </nav>

        {/* Loading State */}
        {dashboardQuery.isLoading ? (
          <div className="space-y-5">
            <Skeleton className="h-40 w-full rounded-lg" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        ) : dashboardQuery.isError || !data || !m || !c ? (
          <Card className="rounded-lg border-error/30 bg-surface shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-semibold text-foreground">
                  {t('common.errorTitle')}
                </p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => dashboardQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Summary Hero Card */}
            <Card className="rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
              <CardContent className="p-6 space-y-4">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-primary/20 bg-surface/90 text-primary">
                      <HeroIcon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-on-info-container break-words">
                          {meta.title}
                        </h2>
                        <MetricInfoTooltip metricKey={meta.tooltipKey} />
                        {heroStatusBadge}
                      </div>
                      <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-on-info-container/85">
                        {t(`metricTooltips.${meta.tooltipKey}.desc`)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-surface/85 px-2.5 py-0.5 font-medium text-foreground">
                          <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>{periodLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-surface/85 px-2.5 py-0.5 font-medium text-foreground">
                          <Store className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>{brandFilterLabel}</span>
                        </span>
                        <span className="inline-flex items-center rounded-full border border-border/70 bg-surface/80 px-2.5 py-0.5 font-medium text-muted-foreground">
                          {t(`metricTooltips.${meta.tooltipKey}.formula`)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-primary/20 bg-surface/90 px-5 py-3.5 text-left md:text-right shrink-0">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {t('kpiBreakdown.currentTotal')}
                    </p>
                    <p className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                      {headlineValue}
                    </p>
                    {comparePrevious && activeDelta && (
                      <p
                        className={cn(
                          'mt-1 text-xs font-medium tabular-nums',
                          activeDelta.value === null
                            ? 'text-muted-foreground'
                            : activeDelta.tone === 'positive'
                              ? 'text-success'
                              : activeDelta.tone === 'negative'
                                ? 'text-error'
                                : 'text-muted-foreground',
                        )}
                      >
                        {formatDashboardDelta(activeDelta, locale)}{' '}
                        <span className="font-normal text-muted-foreground">
                          {t('dashboard.comparingAgainst', { range: comparisonRangeLabel })}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Detailed Breakdown Card */}
            <Card className="rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
              <CardContent className="p-0">
                {validSlug === 'total-biaya' && (
                  <div className="border-b border-border/60 bg-surface-low/50 px-5 py-3.5">
                    <div className="inline-flex rounded-md border border-border/80 bg-surface p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setCostTab('category')}
                        className={cn(
                          'rounded-sm px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                          costTab === 'category'
                            ? 'bg-primary-container text-on-primary-container shadow-xs'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {t('kpiBreakdown.tabByCategory')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCostTab('monthBrand')}
                        className={cn(
                          'rounded-sm px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                          costTab === 'monthBrand'
                            ? 'bg-primary-container text-on-primary-container shadow-xs'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {t('kpiBreakdown.tabByMonthBrand')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Total Biaya — Category View */}
                {validSlug === 'total-biaya' && costTab === 'category' ? (
                  costComposition.length === 0 ? (
                    <div className="p-6">
                      <div className="rounded-lg border border-dashed border-border/80 bg-surface-low p-8 text-center text-sm text-muted-foreground">
                        {t('kpiBreakdown.emptyCategory')}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="hidden md:block">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colCategory')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colType')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colNominal')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('kpiBreakdown.colShare')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {costComposition.map((item) => (
                              <TableRow key={`${item.kategori}-${item.isAds}`}>
                                <TableCell className="pl-6 font-medium text-foreground">
                                  {isEnglish ? item.kategoriEn || item.kategori : item.kategori}
                                </TableCell>
                                <TableCell>
                                  <span
                                    className={cn(
                                      'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium',
                                      item.isAds
                                        ? 'border-primary/20 bg-info-container text-on-info-container'
                                        : 'border-border/70 bg-surface-container text-muted-foreground',
                                    )}
                                  >
                                    {item.isAds ? t('entries.adsBadge') : t('entries.nonAdsBadge')}
                                  </span>
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums">
                                  {formatIDR(item.nominal, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right text-muted-foreground tabular-nums">
                                  {formatPercent(item.percentage / 100, locale, 1)}
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">
                                {t('kpiBreakdown.totalRow')}
                              </TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell className="pr-6 text-right tabular-nums">100%</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </div>

                      {/* Mobile Category Cards */}
                      <div className="space-y-3 p-4 md:hidden">
                        {costComposition.map((item) => (
                          <div
                            key={`${item.kategori}-${item.isAds}`}
                            className="rounded-lg border border-border/80 bg-surface-low p-4 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-semibold text-sm text-foreground">
                                {isEnglish ? item.kategoriEn || item.kategori : item.kategori}
                              </p>
                              <span
                                className={cn(
                                  'shrink-0 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium',
                                  item.isAds
                                    ? 'border-primary/20 bg-info-container text-on-info-container'
                                    : 'border-border/70 bg-surface-container text-muted-foreground',
                                )}
                              >
                                {item.isAds ? t('entries.adsBadge') : t('entries.nonAdsBadge')}
                              </span>
                            </div>
                            <div className="flex items-baseline justify-between text-xs">
                              <span className="font-display text-base font-bold tabular-nums text-foreground">
                                {formatIDR(item.nominal, locale)}
                              </span>
                              <span className="text-muted-foreground tabular-nums">
                                {formatPercent(item.percentage / 100, locale, 1)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )
                ) : recapsBreakdown.length === 0 ? (
                  <div className="p-6">
                    <div className="rounded-lg border border-dashed border-border/80 bg-surface-low p-8 text-center text-sm text-muted-foreground">
                      {t('kpiBreakdown.emptyRecaps')}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Desktop Reconciled Breakdown Tables */}
                    <div className="hidden md:block overflow-x-auto">
                      {validSlug === 'revenue' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRevenue')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colContribution')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colOrders')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatIDR(row.revenue, locale)}
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                                  {c.revenue > 0 ? formatPercent(row.revenue / c.revenue, locale, 1) : '–'}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatInteger(row.orders, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatIDR(c.revenue, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {c.revenue > 0 ? '100%' : '–'}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatInteger(c.orders, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'total-biaya' && costTab === 'monthBrand' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colEntriesCost')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colAlwaysOn')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colTotalCost')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.entriesTotalBiaya, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.biayaAdsAlwaysOn, locale)}
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatIDR(row.totalBiaya, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(totalEntriesCost, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(totalAlwaysOn, locale)}
                              </TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'sdk' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRevenue')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colTotalCost')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colSdk')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colSdkPercent')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.revenue, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.totalBiaya, locale)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-right font-semibold tabular-nums whitespace-nowrap',
                                    row.sdk < 0 ? 'text-error' : 'text-success',
                                  )}
                                >
                                  {formatIDR(row.sdk, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatPercent(row.sdkPercent, locale, 1)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.revenue, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell
                                className={cn(
                                  'text-right font-display text-base tabular-nums whitespace-nowrap',
                                  (m.sdk ?? 0) < 0 ? 'text-error' : 'text-success',
                                )}
                              >
                                {formatIDR(m.sdk, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatPercent(m.sdkPercent, locale, 1)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'lh' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRevenue')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colMargin')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colGrossProfit')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colTotalCost')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colLh')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.revenue, locale)}
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                                  {formatMarginPct(row.marginSnapshot)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.grossProfit, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.totalBiaya, locale)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-right font-semibold tabular-nums whitespace-nowrap',
                                    row.lh < 0 ? 'text-error' : 'text-success',
                                  )}
                                >
                                  {formatIDR(row.lh, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.revenue, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {effectiveMarginStr ? `${effectiveMarginStr}%` : '–'}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.grossProfit, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell
                                className={cn(
                                  'text-right font-display text-base tabular-nums whitespace-nowrap',
                                  (m.lh ?? 0) < 0 ? 'text-error' : 'text-success',
                                )}
                              >
                                {formatIDR(m.lh, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'roas' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRevenue')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colAdsSpend')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRoas')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colBeRoas')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colStatus')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.revenue, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.biayaAds, locale)}
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatRatio(row.roasGabungan, locale)}
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                                  {formatRatio(row.beRoasGabungan, locale)}
                                </TableCell>
                                <TableCell className="whitespace-nowrap">
                                  {renderRoasStatusPill(row.roasIndicator)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.revenue, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.biayaAds, locale)}
                              </TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatRatio(m.roasGabungan, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatRatio(m.beRoasGabungan, locale)}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                {renderRoasStatusPill(m.roasIndicator)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'mer' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRevenue')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colTotalCost')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colMer')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.revenue, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.totalBiaya, locale)}
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatRatio(row.mer, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.revenue, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatRatio(m.mer, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'roi' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colGrossProfit')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colTotalCost')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colLh')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRoi')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.grossProfit, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.totalBiaya, locale)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-right tabular-nums whitespace-nowrap',
                                    row.lh < 0 ? 'text-error' : 'text-success',
                                  )}
                                >
                                  {formatIDR(row.lh, locale)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-right font-semibold tabular-nums whitespace-nowrap',
                                    row.roi !== null && row.roi < 0 ? 'text-error' : 'text-foreground',
                                  )}
                                >
                                  {formatPercent(row.roi, locale, 1)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.grossProfit, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(m.lh, locale)}
                              </TableCell>
                              <TableCell
                                className={cn(
                                  'text-right font-display text-base tabular-nums whitespace-nowrap',
                                  m.roi !== null && m.roi < 0 ? 'text-error' : 'text-success',
                                )}
                              >
                                {formatPercent(m.roi, locale, 1)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'cpa' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colTotalCost')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colOrders')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colCpa')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.totalBiaya, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatInteger(row.orders, locale)}
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatIDR(row.cpa, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.totalBiaya, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatInteger(c.orders, locale)}
                              </TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatIDR(m.cpa, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'aov' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colRevenue')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colOrders')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colAov')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.revenue, locale)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatInteger(row.orders, locale)}
                                </TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatIDR(row.aov, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(c.revenue, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatInteger(c.orders, locale)}
                              </TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatIDR(m.aov, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}

                      {validSlug === 'orders' && (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-surface-low hover:bg-surface-low">
                              <TableHead className="pl-6">{t('kpiBreakdown.colMonth')}</TableHead>
                              <TableHead>{t('kpiBreakdown.colBrand')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colOrders')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colContribution')}</TableHead>
                              <TableHead className="text-right">{t('kpiBreakdown.colAov')}</TableHead>
                              <TableHead className="pr-6 text-right">{t('monthly.colActions')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {recapsBreakdown.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell className="pl-6 whitespace-nowrap font-medium">
                                  {formatMonthLabel(row.month, locale)}
                                </TableCell>
                                <TableCell>{row.brandName}</TableCell>
                                <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                                  {formatInteger(row.orders, locale)}
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                                  {c.orders > 0 ? formatPercent(row.orders / c.orders, locale, 1) : '–'}
                                </TableCell>
                                <TableCell className="text-right tabular-nums whitespace-nowrap">
                                  {formatIDR(row.aov, locale)}
                                </TableCell>
                                <TableCell className="pr-6 text-right whitespace-nowrap">
                                  <Link
                                    to={buildRecapLink(row.brandId, row.month)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                  >
                                    <span>{t('kpiBreakdown.openRecapAction')}</span>
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </Link>
                                </TableCell>
                              </TableRow>
                            ))}
                            <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                              <TableCell colSpan={2} className="pl-6">{t('kpiBreakdown.totalRow')}</TableCell>
                              <TableCell className="text-right font-display text-base tabular-nums whitespace-nowrap">
                                {formatInteger(c.orders, locale)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {c.orders > 0 ? '100%' : '–'}
                              </TableCell>
                              <TableCell className="text-right tabular-nums whitespace-nowrap">
                                {formatIDR(m.aov, locale)}
                              </TableCell>
                              <TableCell className="pr-6" />
                            </TableRow>
                          </TableBody>
                        </Table>
                      )}
                    </div>

                    {/* Mobile Breakdown Cards (Zero horizontal overflow at 390x844) */}
                    <div className="space-y-3 p-4 md:hidden">
                      {recapsBreakdown.map((row) => (
                        <div
                          key={row.id}
                          className="rounded-lg border border-border/80 bg-surface-low p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-foreground break-words">
                                {row.brandName}
                              </p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {formatMonthLabel(row.month, locale)} · {formatMarginPct(row.marginSnapshot)}
                              </p>
                            </div>
                            <Link
                              to={buildRecapLink(row.brandId, row.month)}
                              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              <span>{t('kpiBreakdown.openRecapAction')}</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>

                          <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2.5 text-xs">
                            <div>
                              <span className="text-muted-foreground">{t('kpiBreakdown.colRevenue')}</span>
                              <p className="font-semibold tabular-nums text-foreground">
                                {formatIDR(row.revenue, locale)}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">{t('kpiBreakdown.colTotalCost')}</span>
                              <p className="font-semibold tabular-nums text-foreground">
                                {formatIDR(row.totalBiaya, locale)}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">{t('kpiBreakdown.colLh')}</span>
                              <p
                                className={cn(
                                  'font-semibold tabular-nums',
                                  row.lh < 0 ? 'text-error' : 'text-success',
                                )}
                              >
                                {formatIDR(row.lh, locale)}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">ROAS / ROI</span>
                              <p className="font-semibold tabular-nums text-foreground">
                                {formatRatio(row.roasGabungan, locale)} · {formatPercent(row.roi, locale, 1)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Reconciling Footnotes */}
            {validSlug === 'revenue' && recapsBreakdown.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-info-container/60 px-4 py-3 text-xs leading-relaxed text-on-info-container">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  {t('kpiBreakdown.entriesRevenueNote', {
                    amount: formatIDR(totalEntriesRevenue, locale),
                  })}
                </span>
              </div>
            )}

            {validSlug === 'lh' && effectiveMarginStr !== null && (
              <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-info-container/60 px-4 py-3 text-xs leading-relaxed text-on-info-container">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{t('kpiBreakdown.effectiveMarginNote', { margin: effectiveMarginStr })}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
