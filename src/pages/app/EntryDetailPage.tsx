import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Banknote,
  Calendar,
  Clock,
  FileText,
  Pencil,
  Percent,
  PiggyBank,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { marginDecimalToPercentNumber } from '@shared/schemas';
import type { Mon04Warning } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { StickyBreadcrumbBar } from '@/components/layout/StickyBreadcrumbBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricInfoTooltip } from '@/components/ui/metric-info-tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EntryConflictDialog } from '@/features/entries/EntryConflictDialog';
import { EntryDeleteDialog } from '@/features/entries/EntryDeleteDialog';
import { EntryForm, type EntryFormSubmitPayload } from '@/features/entries/EntryForm';
import {
  getEntryIndicatorLabel,
  getOptionLabel,
  mapEntryApiError,
} from '@/features/entries/entry-helpers';
import { Mon04WarningBanner } from '@/features/entries/Mon04WarningBanner';
import { ApiError, apiClient } from '@/lib/api';
import { formatCalendarDate, formatLocalDateTime } from '@/lib/date-format';
import { cn } from '@/lib/utils';

interface EntryDetailLocationState {
  successNotice?: string;
  mon04Warning?: Mon04Warning | null;
}

interface EntryDetailPageProps {
  initialEditMode?: boolean;
}

export function EntryDetailPage({ initialEditMode = false }: EntryDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [editError, setEditError] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setIsEditing(initialEditMode);
  }, [initialEditMode, id]);

  useEffect(() => {
    const state = location.state as EntryDetailLocationState | null;
    if (state?.successNotice) {
      toast.success(state.successNotice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, toast]);

  const entryQuery = useQuery({
    queryKey: ['entry', id],
    queryFn: () => apiClient.getEntry(id!),
    enabled: Boolean(id),
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) return false;
      return failureCount < 1;
    },
  });

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const entry = entryQuery.data?.entry;
  const mon04Warning = entryQuery.data?.mon04Warning ?? null;
  const options = metaQuery.data?.options ?? [];

  const updateMutation = useMutation({
    mutationFn: (payload: EntryFormSubmitPayload) =>
      apiClient.updateEntry(id!, {
        ...payload,
        expectedUpdatedAt: entry!.diubah_pada,
      }),
    onSuccess: async (res) => {
      queryClient.setQueryData(['entry', id], {
        isDevelopmentPreview: res.isDevelopmentPreview,
        dataSource: res.dataSource,
        entry: res.entry,
        mon04Warning: res.mon04Warning,
      });
      await queryClient.invalidateQueries({ queryKey: ['entries'] });
      setEditError(null);
      setIsEditing(false);
      toast.success(t('entries.updateSuccess', { name: res.entry.nama }));
      if (initialEditMode) {
        navigate(`/app/entri/${res.entry.id}`, { replace: true });
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'STALE_UPDATE_CONFLICT') {
        setConflictOpen(true);
        return;
      }
      setEditError(mapEntryApiError(err, t));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiClient.deleteEntry(id!, {
        expectedUpdatedAt: entry?.diubah_pada,
      }),
    onSuccess: async () => {
      const deletedName = entry?.nama ?? '';
      await queryClient.invalidateQueries({ queryKey: ['entries'] });
      queryClient.removeQueries({ queryKey: ['entry', id] });
      navigate('/app/entri', {
        replace: true,
        state: {
          deletedNotice: t('entries.deleteSuccess', { name: deletedName }),
        },
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'STALE_UPDATE_CONFLICT') {
        setDeleteOpen(false);
        setConflictOpen(true);
        return;
      }
      setDeleteError(mapEntryApiError(err, t));
    },
  });

  const handleReloadAfterConflict = async () => {
    setConflictOpen(false);
    setEditError(null);
    setDeleteError(null);
    await entryQuery.refetch();
  };

  if (entryQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const isNotFound =
    entryQuery.isError &&
    entryQuery.error instanceof ApiError &&
    entryQuery.error.status === 404;

  if (isNotFound || (!entryQuery.isLoading && !entryQuery.isError && !entry)) {
    return (
      <div>
        <StickyBreadcrumbBar
          backTo="/app/entri"
          items={[
            { label: t('nav.dashboard'), to: '/app' },
            { label: t('nav.entries'), to: '/app/entri' },
            { label: t('nav.entryDetail') },
          ]}
        />
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">{t('entries.notFoundTitle')}</p>
              <p className="text-sm text-muted-foreground">{t('entries.notFoundDesc')}</p>
            </div>
            <Button asChild size="sm">
              <Link to="/app/entri">{t('entries.detailBackToList')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (entryQuery.isError || !entry) {
    return (
      <div>
        <StickyBreadcrumbBar
          backTo="/app/entri"
          items={[
            { label: t('nav.dashboard'), to: '/app' },
            { label: t('nav.entries'), to: '/app/entri' },
            { label: t('nav.entryDetail') },
          ]}
        />
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-negative" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">{t('common.errorTitle')}</p>
              <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => entryQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('common.retry')}</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const marginPercentText = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    maximumFractionDigits: 2,
  }).format(marginDecimalToPercentNumber(entry.margin_snapshot));

  const dateRangeText =
    entry.tanggal_mulai === entry.tanggal_selesai
      ? formatCalendarDate(entry.tanggal_mulai, locale)
      : `${formatCalendarDate(entry.tanggal_mulai, locale)} – ${formatCalendarDate(entry.tanggal_selesai, locale)}`;

  const entryStatusTone =
    entry.metrics.indicator === 'green'
      ? 'positive'
      : entry.metrics.indicator === 'red'
        ? 'negative'
        : 'neutral';
  const isNeutralEntry = entry.metrics.indicator === 'neutral';

  return (
    <div>
      <StickyBreadcrumbBar
        backTo="/app/entri"
        items={[
          { label: t('nav.dashboard'), to: '/app' },
          { label: t('nav.entries'), to: '/app/entri' },
          ...(isEditing
            ? [{ label: entry.nama, to: `/app/entri/${entry.id}` }, { label: t('entries.editButton') }]
            : [{ label: entry.nama }]),
        ]}
      />

      <div className="space-y-6 lg:space-y-7">
        {/* Top Header Card */}
        <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-3 min-w-0">
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground break-words">
                  {isEditing ? t('entries.editTitle') : entry.nama}
                </h2>

                {!isEditing ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center rounded-full border border-primary/15 bg-info-container px-2.5 py-1 font-semibold text-on-info-container">
                      {entry.brand_nama}
                      {!entry.brand_aktif ? ` (${t('entries.brandInactiveTag')})` : ''}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-border/70 bg-surface-container px-2.5 py-1 font-medium text-foreground">
                      {getOptionLabel(options, 'tipe', entry.tipe, isEnglish)}
                    </span>
                    {entry.tujuan.map((code) => (
                      <span
                        key={code}
                        className="inline-flex items-center rounded-full border border-primary/20 bg-secondary-container/70 px-2.5 py-1 font-medium text-on-secondary-container"
                      >
                        {getOptionLabel(options, 'tujuan', code, isEnglish)}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-low px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-primary" />
                      {dateRangeText} ({t('entries.detailMonthBadge', { month: entry.bulan })})
                    </span>
                    <span className="inline-flex items-center rounded-full border border-border/70 bg-surface-low px-2.5 py-1 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                      {t('pages.marginSnapshotPrefix')}: {marginPercentText}%
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('entries.editSubtitle')}</p>
                )}
              </div>

              {!isEditing && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditError(null);
                      setIsEditing(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                    <span>{t('entries.editButton')}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-error/30 text-error hover:bg-error-container hover:text-on-error-container"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{t('entries.deleteButton')}</span>
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Non-blocking MON-04 Warning Banner */}
        {mon04Warning && <Mon04WarningBanner warning={mon04Warning} />}

        {/* Edit Mode vs Detail Mode */}
        {isEditing ? (
          <EntryForm
            mode="edit"
            initialEntry={entry}
            activeBrands={metaQuery.data?.brands ?? []}
            activeCategories={metaQuery.data?.categories ?? []}
            activeOptions={options}
            isSubmitting={updateMutation.isPending}
            serverError={editError}
            onSubmit={(payload) => {
              setEditError(null);
              updateMutation.mutate(payload);
            }}
            onCancel={() => {
              setEditError(null);
              setIsEditing(false);
              if (initialEditMode) {
                navigate(`/app/entri/${entry.id}`, { replace: true });
              }
            }}
          />
        ) : (
          <>
            {/* 4 Tonal Financial Cards (Revenue, Total Biaya, SDK, LH) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card className="rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/85 text-primary">
                      <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="revenue" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-on-info-container/80">
                      {t('dashboard.kpiRevenue')}
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums">
                      {formatIDR(entry.revenue, locale)}
                    </p>
                    <p className="mt-1 text-xs text-on-info-container/75 tabular-nums">
                      {formatInteger(entry.jumlah_order, locale)} order
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-lg border-warning/25 bg-warning-container text-on-warning-container shadow-sm">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/85 text-warning">
                      <Receipt className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="totalBiaya" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-on-warning-container/80">
                      {t('entries.subtotalTotalBiaya')}
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums">
                      {formatIDR(entry.metrics.totalBiaya, locale)}
                    </p>
                    <p className="mt-1 text-xs text-on-warning-container/80 tabular-nums">
                      {t('entries.subtotalBiayaAds')}: {formatIDR(entry.metrics.biayaAds, locale)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card
                className={cn(
                  'rounded-lg shadow-sm',
                  isNeutralEntry
                    ? 'border-border/80 bg-surface text-foreground'
                    : entry.metrics.sdk >= 0
                      ? 'border-primary/20 bg-secondary-container text-on-secondary-container'
                      : 'border-error/25 bg-error-container text-on-error-container',
                )}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-[10px] border bg-surface/85',
                        isNeutralEntry
                          ? 'border-border/70 text-muted-foreground'
                          : entry.metrics.sdk >= 0
                            ? 'border-primary/15 text-primary'
                            : 'border-error/25 text-error',
                      )}
                    >
                      <PiggyBank className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="sdk" />
                  </div>
                  <div>
                    <p className="text-xs font-medium opacity-80">{t('entries.sdkLabel')}</p>
                    <p
                      className={cn(
                        'mt-1 font-display text-2xl font-bold tracking-tight tabular-nums',
                        isNeutralEntry && entry.metrics.sdk < 0 && 'text-error',
                      )}
                    >
                      {formatIDR(entry.metrics.sdk, locale)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] opacity-85 tabular-nums">
                      {t('entries.sdkPercentPrefix')}:{' '}
                      {formatPercent(entry.metrics.sdkPercent, locale, 1)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card
                className={cn(
                  'rounded-lg shadow-sm',
                  isNeutralEntry
                    ? 'border-border/80 bg-surface text-foreground'
                    : entry.metrics.labaSetelahHpp >= 0
                      ? 'border-success/25 bg-success-container text-on-success-container'
                      : 'border-error/25 bg-error-container text-on-error-container',
                )}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-[10px] border bg-surface/85',
                        isNeutralEntry
                          ? 'border-border/70 text-muted-foreground'
                          : entry.metrics.labaSetelahHpp >= 0
                            ? 'border-success/25 text-success'
                            : 'border-error/25 text-error',
                      )}
                    >
                      <WalletCards className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="lh" />
                  </div>
                  <div>
                    <p className="text-xs font-medium opacity-80">{t('entries.lhLabel')}</p>
                    <p
                      className={cn(
                        'mt-1 font-display text-2xl font-bold tracking-tight tabular-nums',
                        isNeutralEntry && entry.metrics.labaSetelahHpp < 0 && 'text-error',
                      )}
                    >
                      {formatIDR(entry.metrics.labaSetelahHpp, locale)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] opacity-85 tabular-nums">
                      {t('pages.marginSnapshotPrefix')}: {marginPercentText}%
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Efficiency Metrics Strip (ROAS, ROI, CPA, AOV, Orders) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Card className="rounded-lg border-border/80 bg-surface shadow-sm sm:col-span-2 lg:col-span-1">
                <CardContent className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <TrendingUp className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="roas" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">ROAS</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground">
                    {formatRatio(entry.metrics.roas, locale)}
                  </p>
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      BE-ROAS: {formatRatio(entry.metrics.beRoas, locale)}
                    </p>
                    <MetricInfoTooltip metricKey="beRoas" className="h-5 w-5" />
                  </div>
                  <div className="pt-0.5">
                    <IndicatorStatus
                      tone={entryStatusTone}
                      label={getEntryIndicatorLabel(entry.metrics, t)}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
                <CardContent className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <Percent className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="roi" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">ROI</p>
                  <p
                    className={cn(
                      'font-display text-xl font-bold tabular-nums',
                      entry.metrics.roi !== null && entry.metrics.roi < 0
                        ? 'text-error'
                        : 'text-foreground',
                    )}
                  >
                    {formatPercent(entry.metrics.roi, locale, 1)}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {t('entries.lhLabel')} ÷ TB
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
                <CardContent className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <Tag className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="cpa" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">CPA</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground">
                    {formatIDR(entry.metrics.cpa, locale)}
                  </p>
                  <p className="text-xs text-muted-foreground">{t('entries.cpaSubLabel')}</p>
                </CardContent>
              </Card>

              <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
                <CardContent className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="aov" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">AOV</p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground">
                    {formatIDR(entry.metrics.aov, locale)}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatInteger(entry.jumlah_order, locale)} order
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
                <CardContent className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <MetricInfoTooltip metricKey="orders" />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {t('dashboard.kpiTotalOrder')}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums text-foreground">
                    {formatInteger(entry.jumlah_order, locale)}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t('entries.subtotalBiayaAds')}: {formatIDR(entry.metrics.biayaAds, locale)}
                  </p>
                </CardContent>
              </Card>
            </div>

          {/* Cost Breakdown & Notes / Audit */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7 rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
              <CardHeader className="border-b border-border/60 bg-surface-low/50">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                    <Receipt className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5">
                    <CardTitle className="font-display text-base font-semibold">
                      {t('entries.detailCostSection')}
                    </CardTitle>
                    <CardDescription className="tabular-nums">
                      {t('entries.subtotalTotalBiaya')}: {formatIDR(entry.metrics.totalBiaya, locale)} ·{' '}
                      {t('entries.subtotalBiayaAds')}: {formatIDR(entry.metrics.biayaAds, locale)}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {entry.costs.length === 0 ? (
                  <div className="p-6">
                    <div className="rounded-md border border-dashed border-border/80 bg-surface-low px-4 py-6 text-center text-xs text-muted-foreground">
                      {t('entries.detailCostEmpty')}
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-surface-low hover:bg-surface-low">
                          <TableHead className="pl-6">{t('entries.costCategoryLabel')}</TableHead>
                          <TableHead>{t('dashboard.tableColType')}</TableHead>
                          <TableHead className="pr-6 text-right">
                            {t('entries.costNominalLabel')}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entry.costs.map((cost) => (
                          <TableRow key={cost.id}>
                            <TableCell className="pl-6 font-medium text-foreground">
                              {(isEnglish && cost.kategori_nama_en) || cost.kategori_nama}
                            </TableCell>
                            <TableCell>
                              <span
                                className={cn(
                                  'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium',
                                  cost.is_ads
                                    ? 'border-primary/20 bg-info-container text-on-info-container'
                                    : 'border-border/70 bg-surface-container text-muted-foreground',
                                )}
                              >
                                {cost.is_ads ? t('entries.adsBadge') : t('entries.nonAdsBadge')}
                              </span>
                            </TableCell>
                            <TableCell className="pr-6 text-right font-semibold tabular-nums">
                              {formatIDR(cost.nominal, locale)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-surface-low/80 font-semibold hover:bg-surface-low/80">
                          <TableCell colSpan={2} className="pl-6">
                            {t('entries.subtotalTotalBiaya')}
                          </TableCell>
                          <TableCell className="pr-6 text-right font-display text-base tabular-nums">
                            {formatIDR(entry.metrics.totalBiaya, locale)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-6 lg:col-span-5">
              {entry.catatan && (
                <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <CardTitle className="font-display text-base font-semibold">
                        {t('entries.detailNotesSection')}
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                      {entry.catatan}
                    </p>
                  </CardContent>
                </Card>
              )}

              <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <CardTitle className="font-display text-base font-semibold">
                      {t('entries.detailAuditSection')}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs leading-relaxed">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{t('entries.auditCreatedBy')}</span>
                    <span className="font-mono font-medium text-foreground">
                      @{entry.dibuat_oleh || '–'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{t('entries.auditCreatedAt')}</span>
                    <span className="font-mono tabular-nums text-foreground">
                      {formatLocalDateTime(entry.dibuat_pada, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <span className="text-muted-foreground">{t('entries.auditUpdatedBy')}</span>
                    <span className="font-mono font-medium text-foreground">
                      @{entry.diubah_oleh || '–'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{t('entries.auditUpdatedAt')}</span>
                    <span className="font-mono tabular-nums text-foreground">
                      {formatLocalDateTime(entry.diubah_pada, locale)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}

      {/* Soft Delete Confirmation Dialog */}
      <EntryDeleteDialog
        open={deleteOpen}
        entryName={entry.nama}
        isDeleting={deleteMutation.isPending}
        serverError={deleteError}
        onOpenChange={(next) => {
          setDeleteOpen(next);
          if (!next) setDeleteError(null);
        }}
        onConfirm={() => {
          setDeleteError(null);
          deleteMutation.mutate();
        }}
      />

      {/* Stale Update Conflict Dialog */}
      <EntryConflictDialog
        open={conflictOpen}
        onOpenChange={setConflictOpen}
        onReload={handleReloadAfterConflict}
      />
      </div>
    </div>
  );
}
