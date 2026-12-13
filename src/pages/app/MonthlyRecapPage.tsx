import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  Info,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { SupportedLocale } from '@shared/format';
import {
  createMonthlySchema,
  marginDecimalToPercentNumber,
  updateMonthlySchema,
} from '@shared/schemas';
import type {
  MonthlyLinkedEntrySummary,
  MonthlyRecapWithMetrics,
} from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppSelect } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import {
  formatIntegerInputDisplay,
  parseFormattedIntegerInput,
} from '@/features/entries/entry-helpers';
import { MonthlyConflictDialog } from '@/features/monthly/MonthlyConflictDialog';
import { MonthlyDeleteDialog } from '@/features/monthly/MonthlyDeleteDialog';
import {
  MonthlyLinkedEntriesCard,
  MonthlyLiveSummary,
} from '@/features/monthly/MonthlyLiveSummary';
import { MonthlyRecapTable } from '@/features/monthly/MonthlyRecapTable';
import { mapMonthlyApiError } from '@/features/monthly/monthly-helpers';
import { ApiError, apiClient } from '@/lib/api';
import { getLocalCurrentMonth } from '@/lib/date-format';
import { cn } from '@/lib/utils';

export function MonthlyRecapPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const queryClient = useQueryClient();
  const toast = useToast();
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const [searchParams] = useSearchParams();

  const defaultMonth = useMemo(() => getLocalCurrentMonth(), []);
  const initialBrandParam = searchParams.get('brand') || '';
  const initialMonthParam = searchParams.get('month') || '';
  const validInitialMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(initialMonthParam)
    ? initialMonthParam
    : defaultMonth;

  // Workspace selector state (auto-detects Create vs Edit mode per PRD 4.5)
  const [selectedBrandId, setSelectedBrandId] = useState<string>(initialBrandParam);
  const [selectedMonth, setSelectedMonth] = useState<string>(validInitialMonth);

  // Form inputs
  const [totalRevenue, setTotalRevenue] = useState<number>(0);
  const [totalOrder, setTotalOrder] = useState<number>(0);
  const [biayaAdsAlwaysOn, setBiayaAdsAlwaysOn] = useState<number>(0);
  const [catatan, setCatatan] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Dialogs
  const [conflictOpen, setConflictOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MonthlyRecapWithMetrics | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Saved table filters
  const [filterBrandId, setFilterBrandId] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterMonth, setFilterMonth] = useState('');

  // Queries
  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const brandsQuery = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.getBrands(),
  });

  const monthlyQuery = useQuery({
    queryKey: ['monthly'],
    queryFn: () => apiClient.getMonthlyRecaps(),
  });

  const activeBrands = metaQuery.data?.brands ?? [];
  const allBrands = brandsQuery.data?.brands ?? activeBrands;
  const options = metaQuery.data?.options ?? [];
  const allRecaps = monthlyQuery.data?.recaps ?? [];

  // Default to first active brand once meta loads
  useEffect(() => {
    if (!selectedBrandId && activeBrands.length > 0) {
      setSelectedBrandId(activeBrands[0].id);
    }
  }, [selectedBrandId, activeBrands]);

  // Auto-detect existing active recap for (selectedBrandId, selectedMonth)
  const matchedRecap = useMemo(
    () =>
      allRecaps.find(
        (r) => r.brand_id === selectedBrandId && r.bulan === selectedMonth,
      ) ?? null,
    [allRecaps, selectedBrandId, selectedMonth],
  );

  const isEditMode = Boolean(matchedRecap);

  // Hydrate form inputs whenever the selected pair or matched recap timestamp changes
  const matchedKey = matchedRecap
    ? `${matchedRecap.id}:${matchedRecap.diubah_pada}`
    : `new:${selectedBrandId}:${selectedMonth}`;

  useEffect(() => {
    if (matchedRecap) {
      setTotalRevenue(matchedRecap.total_revenue);
      setTotalOrder(matchedRecap.total_order);
      setBiayaAdsAlwaysOn(matchedRecap.biaya_ads_alwayson);
      setCatatan(matchedRecap.catatan);
    } else {
      setTotalRevenue(0);
      setTotalOrder(0);
      setBiayaAdsAlwaysOn(0);
      setCatatan('');
    }
    setFieldErrors({});
    setFormError(null);
  }, [matchedKey]);

  // Fetch linked active entries for the selected (brand, month) so live preview works in Create Mode too
  const linkedEntriesQuery = useQuery({
    queryKey: ['entries', { brandId: selectedBrandId, month: selectedMonth }],
    queryFn: () =>
      apiClient.getEntries({
        brandId: selectedBrandId,
        month: selectedMonth,
      }),
    enabled: Boolean(selectedBrandId && /^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)),
  });

  const linkedEntries: MonthlyLinkedEntrySummary[] = useMemo(() => {
    if (linkedEntriesQuery.data?.entries) {
      return linkedEntriesQuery.data.entries.map((e) => ({
        id: e.id,
        nama: e.nama,
        tipe: e.tipe,
        tujuan: e.tujuan,
        tanggal_mulai: e.tanggal_mulai,
        tanggal_selesai: e.tanggal_selesai,
        revenue: e.revenue,
        jumlah_order: e.jumlah_order,
        totalBiaya: e.metrics.totalBiaya,
        biayaAds: e.metrics.biayaAds,
      }));
    }
    return matchedRecap?.linkedEntries ?? [];
  }, [linkedEntriesQuery.data?.entries, matchedRecap]);

  // Selectable brands: active brands + historical inactive brand if currently editing its recap
  const selectableBrands = useMemo(() => {
    const list = [...activeBrands];
    if (
      matchedRecap &&
      !list.some((b) => b.id === matchedRecap.brand_id)
    ) {
      list.unshift({
        id: matchedRecap.brand_id,
        nama: matchedRecap.brand_nama,
        margin: matchedRecap.margin_snapshot,
        aktif: false,
        dibuat_pada: '',
        diubah_pada: '',
        diubah_oleh: '',
      });
    }
    return list;
  }, [activeBrands, matchedRecap]);

  const selectedBrand = useMemo(
    () =>
      selectableBrands.find((b) => b.id === selectedBrandId) ??
      allBrands.find((b) => b.id === selectedBrandId) ??
      null,
    [selectableBrands, allBrands, selectedBrandId],
  );

  const effectiveMarginSnapshot = matchedRecap
    ? matchedRecap.margin_snapshot
    : (selectedBrand?.margin ?? 0);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const r of allRecaps) {
      const yr = r.bulan.slice(0, 4);
      if (/^\d{4}$/.test(yr)) years.add(yr);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [allRecaps]);

  // Mutations
  const invalidateMonthlyCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['monthly'] }),
      queryClient.invalidateQueries({ queryKey: ['entries'] }),
      queryClient.invalidateQueries({ queryKey: ['entry'] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (payload: {
      brand_id: string;
      bulan: string;
      total_revenue: number;
      total_order: number;
      biaya_ads_alwayson: number;
      catatan: string;
    }) => apiClient.createMonthlyRecap(payload),
    onSuccess: async (res) => {
      await invalidateMonthlyCaches();
      setFormError(null);
      toast.success(
        t('monthly.createSuccess', {
          brand: res.recap.brand_nama,
          month: res.recap.bulan,
        }),
      );
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.code === 'DUPLICATE_MONTHLY_RECAP') {
        await queryClient.invalidateQueries({ queryKey: ['monthly'] });
      }
      setFormError(mapMonthlyApiError(err, t));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (params: {
      id: string;
      total_revenue: number;
      total_order: number;
      biaya_ads_alwayson: number;
      catatan: string;
      expectedUpdatedAt: string;
    }) =>
      apiClient.updateMonthlyRecap(params.id, {
        total_revenue: params.total_revenue,
        total_order: params.total_order,
        biaya_ads_alwayson: params.biaya_ads_alwayson,
        catatan: params.catatan,
        expectedUpdatedAt: params.expectedUpdatedAt,
      }),
    onSuccess: async (res) => {
      await invalidateMonthlyCaches();
      setFormError(null);
      toast.success(
        t('monthly.updateSuccess', {
          brand: res.recap.brand_nama,
          month: res.recap.bulan,
        }),
      );
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'STALE_UPDATE_CONFLICT') {
        setConflictOpen(true);
        return;
      }
      setFormError(mapMonthlyApiError(err, t));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (target: MonthlyRecapWithMetrics) =>
      apiClient.deleteMonthlyRecap(target.id, {
        expectedUpdatedAt: target.diubah_pada,
      }),
    onSuccess: async (_res, target) => {
      await invalidateMonthlyCaches();
      setDeleteTarget(null);
      setDeleteError(null);
      toast.success(
        t('monthly.deleteSuccess', {
          brand: target.brand_nama,
          month: target.bulan,
        }),
      );
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'STALE_UPDATE_CONFLICT') {
        setDeleteTarget(null);
        setConflictOpen(true);
        return;
      }
      setDeleteError(mapMonthlyApiError(err, t));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (matchedRecap) {
      const payload = {
        total_revenue: totalRevenue,
        total_order: totalOrder,
        biaya_ads_alwayson: biayaAdsAlwaysOn,
        catatan: catatan.trim(),
        expectedUpdatedAt: matchedRecap.diubah_pada,
      };
      const parsed = updateMonthlySchema.safeParse(payload);
      if (!parsed.success) {
        const errs: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path.join('.') || 'form';
          if (!errs[key]) errs[key] = issue.message;
        }
        setFieldErrors(errs);
        return;
      }
      setFieldErrors({});
      updateMutation.mutate({
        id: matchedRecap.id,
        ...parsed.data,
      });
      return;
    }

    const payload = {
      brand_id: selectedBrandId,
      bulan: selectedMonth,
      total_revenue: totalRevenue,
      total_order: totalOrder,
      biaya_ads_alwayson: biayaAdsAlwaysOn,
      catatan: catatan.trim(),
    };
    const parsed = createMonthlySchema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'form';
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    createMutation.mutate(parsed.data);
  };

  const handleLoadRecapIntoWorkspace = (recap: MonthlyRecapWithMetrics) => {
    setSelectedBrandId(recap.brand_id);
    setSelectedMonth(recap.bulan);
    setFormError(null);
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleResetForm = () => {
    if (matchedRecap) {
      setTotalRevenue(matchedRecap.total_revenue);
      setTotalOrder(matchedRecap.total_order);
      setBiayaAdsAlwaysOn(matchedRecap.biaya_ads_alwayson);
      setCatatan(matchedRecap.catatan);
    } else {
      setTotalRevenue(0);
      setTotalOrder(0);
      setBiayaAdsAlwaysOn(0);
      setCatatan('');
    }
    setFieldErrors({});
    setFormError(null);
  };

  const handleReloadAfterConflict = async () => {
    setConflictOpen(false);
    setFormError(null);
    setDeleteError(null);
    await monthlyQuery.refetch();
  };

  const formatMarginPct = (decimal: number) =>
    new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
      maximumFractionDigits: 2,
    }).format(marginDecimalToPercentNumber(decimal));

  const renderFieldError = (key: string) => {
    const msgKey = fieldErrors[key];
    if (!msgKey) return null;
    return (
      <p className="text-xs text-error" role="alert">
        {t(msgKey)}
      </p>
    );
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Page Header */}
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
          {t('pages.monthlyRecapTitle')}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t('pages.monthlyRecapSubtitle')}
        </p>
      </div>

      {/* Interactive Workspace: Left (Form + Linked Entries) + Right (Sticky Live Summary) */}
      <div ref={workspaceRef} className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        {/* Left Panel: Form + Linked Entries stacked with gap-5 */}
        <div className="xl:col-span-7 min-w-0 space-y-5">
          {metaQuery.isLoading ? (
            <Skeleton className="h-96 w-full rounded-lg" />
          ) : (
            <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
              <CardHeader className="space-y-3 border-b border-border/60 bg-surface-low/50 p-5 sm:p-6 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <CalendarCheck className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <div className="space-y-0.5">
                      <CardTitle className="font-display text-base font-semibold">
                        {isEditMode
                          ? t('monthly.workspaceTitleEdit')
                          : t('monthly.workspaceTitleCreate')}
                      </CardTitle>
                      <CardDescription>
                        {isEditMode
                          ? t('monthly.workspaceSubtitleEdit')
                          : t('monthly.workspaceSubtitleCreate')}
                      </CardDescription>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                      isEditMode
                        ? 'border-primary/20 bg-info-container text-on-info-container'
                        : 'border-border/70 bg-surface-container text-muted-foreground',
                    )}
                  >
                    {isEditMode ? t('monthly.modeEditBadge') : t('monthly.modeCreateBadge')}
                  </span>
                </div>
              </CardHeader>

              <CardContent className="p-5 sm:p-6">
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-md border border-error/30 bg-error-container px-3.5 py-3 text-xs text-on-error-container"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {activeBrands.length === 0 && !isEditMode && (
                    <div className="flex items-start gap-2.5 rounded-md border border-warning/35 bg-warning-container p-3 text-xs text-on-warning-container">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <span>{t('entries.noActiveBrandsWarning')}</span>
                    </div>
                  )}

                  {/* Brand + Month selector (Auto-detects Create vs Edit) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="monthly-brand">{t('monthly.brandLabel')}</Label>
                      <AppSelect
                        id="monthly-brand"
                        value={selectedBrandId}
                        onChange={setSelectedBrandId}
                        placeholder={t('monthly.brandPlaceholder')}
                        error={Boolean(fieldErrors.brand_id)}
                        options={selectableBrands.map((brand) => ({
                          value: brand.id,
                          label: `${brand.nama} (${formatMarginPct(brand.margin)}%)`,
                          badge: !brand.aktif ? t('entries.brandInactiveTag') : undefined,
                        }))}
                      />
                      {renderFieldError('brand_id')}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="monthly-month">{t('monthly.monthLabel')}</Label>
                      <Input
                        id="monthly-month"
                        type="month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        aria-invalid={Boolean(fieldErrors.bulan)}
                        className="bg-surface-low font-mono tabular-nums"
                      />
                      {renderFieldError('bulan')}
                    </div>
                  </div>

                  {/* Margin Snapshot helper */}
                  {selectedBrand && (
                    <div className="inline-flex items-start gap-2 rounded-md border border-primary/15 bg-info-container/70 px-3 py-2 text-xs text-on-info-container">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>
                        {isEditMode
                          ? t('monthly.marginEditHelper', {
                              margin: formatMarginPct(effectiveMarginSnapshot),
                            })
                          : t('monthly.marginCreateHelper', {
                              margin: formatMarginPct(effectiveMarginSnapshot),
                            })}
                      </span>
                    </div>
                  )}

                  {/* 3-Column Financial Inputs (Total Revenue, Total Order, Ads Always-On) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="monthly-revenue">{t('monthly.totalRevenueLabel')}</Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-muted-foreground">
                          Rp
                        </span>
                        <Input
                          id="monthly-revenue"
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerInputDisplay(totalRevenue, locale)}
                          onChange={(e) =>
                            setTotalRevenue(parseFormattedIntegerInput(e.target.value))
                          }
                          className="bg-surface-low pl-9 text-right tabular-nums font-semibold"
                          aria-invalid={Boolean(fieldErrors.total_revenue)}
                        />
                      </div>
                      {renderFieldError('total_revenue')}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="monthly-orders">{t('monthly.totalOrderLabel')}</Label>
                      <div className="relative">
                        <Input
                          id="monthly-orders"
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerInputDisplay(totalOrder, locale)}
                          onChange={(e) =>
                            setTotalOrder(parseFormattedIntegerInput(e.target.value))
                          }
                          className="bg-surface-low pr-14 text-right tabular-nums font-semibold"
                          aria-invalid={Boolean(fieldErrors.total_order)}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-medium text-muted-foreground">
                          order
                        </span>
                      </div>
                      {renderFieldError('total_order')}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="monthly-alwayson">{t('monthly.adsAlwaysOnLabel')}</Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-muted-foreground">
                          Rp
                        </span>
                        <Input
                          id="monthly-alwayson"
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerInputDisplay(biayaAdsAlwaysOn, locale)}
                          onChange={(e) =>
                            setBiayaAdsAlwaysOn(parseFormattedIntegerInput(e.target.value))
                          }
                          className="bg-surface-low pl-9 text-right tabular-nums font-semibold"
                          aria-invalid={Boolean(fieldErrors.biaya_ads_alwayson)}
                        />
                      </div>
                      {renderFieldError('biaya_ads_alwayson')}
                    </div>
                  </div>

                  {/* BR-08 & BR-09 Explanatory Helper Box */}
                  <div className="space-y-1.5 rounded-md border border-border/70 bg-surface-low px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                    <p>{t('monthly.totalRevenueHelper')}</p>
                    <p className="text-muted-foreground/90">{t('monthly.adsAlwaysOnHelper')}</p>
                  </div>

                  {/* Notes */}
                  <div className="space-y-1.5">
                    <Label htmlFor="monthly-notes">{t('monthly.notesLabel')}</Label>
                    <textarea
                      id="monthly-notes"
                      rows={3}
                      maxLength={1000}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder={t('monthly.notesPlaceholder')}
                      className="flex w-full rounded-md border border-input bg-surface-low px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors motion-interactive focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    {renderFieldError('catatan')}
                  </div>

                  {/* Form Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="submit"
                        disabled={
                          isSaving ||
                          !selectedBrandId ||
                          !selectedMonth ||
                          (!isEditMode && activeBrands.length === 0)
                        }
                      >
                        {isSaving
                          ? t('pages.savingButton')
                          : isEditMode
                            ? t('monthly.saveUpdate')
                            : t('monthly.saveCreate')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isSaving}
                        onClick={handleResetForm}
                      >
                        {t('common.cancel')}
                      </Button>
                    </div>

                    {matchedRecap && (
                      <div className="flex items-center gap-2">
                        {!matchedRecap.brand_aktif && activeBrands.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedBrandId(activeBrands[0].id);
                              setSelectedMonth(defaultMonth);
                            }}
                          >
                            <PlusCircle className="h-4 w-4" />
                            <span>{t('monthly.switchToNewButton')}</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isSaving}
                          className="border-error/30 text-error hover:bg-error-container hover:text-on-error-container"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(matchedRecap);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>{t('monthly.deleteButton')}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Linked Entries Card directly underneath the form in left column */}
          <MonthlyLinkedEntriesCard
            brandName={selectedBrand?.nama ?? matchedRecap?.brand_nama ?? ''}
            month={selectedMonth}
            linkedEntries={linkedEntries}
            isLoadingEntries={linkedEntriesQuery.isLoading}
            options={options}
          />
        </div>

        {/* Right Panel: Sticky Live Monthly Calculation Summary */}
        <div className="xl:col-span-5 min-w-0">
          <MonthlyLiveSummary
            brandId={selectedBrandId}
            brandName={selectedBrand?.nama ?? matchedRecap?.brand_nama ?? ''}
            month={selectedMonth}
            totalRevenue={totalRevenue}
            totalOrder={totalOrder}
            biayaAdsAlwaysOn={biayaAdsAlwaysOn}
            marginSnapshot={effectiveMarginSnapshot}
            linkedEntries={linkedEntries}
          />
        </div>
      </div>

      {/* Saved Monthly Recaps Table / Mobile Cards */}
      <MonthlyRecapTable
        recaps={allRecaps}
        allBrands={allBrands}
        availableYears={availableYears}
        isLoading={monthlyQuery.isLoading}
        isError={monthlyQuery.isError}
        filterBrandId={filterBrandId}
        filterYear={filterYear}
        filterMonth={filterMonth}
        selectedRecapId={matchedRecap?.id ?? null}
        onFilterBrandChange={setFilterBrandId}
        onFilterYearChange={setFilterYear}
        onFilterMonthChange={setFilterMonth}
        onResetFilters={() => {
          setFilterBrandId('all');
          setFilterYear('all');
          setFilterMonth('');
        }}
        onRetry={() => monthlyQuery.refetch()}
        onEdit={handleLoadRecapIntoWorkspace}
        onDelete={(recap) => {
          setDeleteError(null);
          setDeleteTarget(recap);
        }}
      />

      {/* Soft Delete Dialog */}
      <MonthlyDeleteDialog
        open={Boolean(deleteTarget)}
        brandName={deleteTarget?.brand_nama ?? ''}
        month={deleteTarget?.bulan ?? ''}
        isDeleting={deleteMutation.isPending}
        serverError={deleteError}
        onOpenChange={(next) => {
          if (!next) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => {
          if (!deleteTarget) return;
          setDeleteError(null);
          deleteMutation.mutate(deleteTarget);
        }}
      />

      {/* 409 Stale Update Conflict Dialog */}
      <MonthlyConflictDialog
        open={conflictOpen}
        onOpenChange={setConflictOpen}
        onReload={handleReloadAfterConflict}
      />
    </div>
  );
}
