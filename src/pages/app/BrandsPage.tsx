import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Store,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatPercent, type SupportedLocale } from '@shared/format';
import type { BrandRecord } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { AppSelect } from '@/components/ui/select';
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
  SortableTableHead,
  TablePagination,
  useTableSortAndPagination,
} from '@/components/ui/table-controls';
import { useToast } from '@/components/ui/toast';
import { BrandFormDialog } from '@/features/brands/BrandFormDialog';
import { BrandStatusDialog } from '@/features/brands/BrandStatusDialog';
import { ApiError, apiClient } from '@/lib/api';
import { formatLocalDateTime } from '@/lib/date-format';

type StatusFilter = 'all' | 'active' | 'inactive';

export function BrandsPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const queryClient = useQueryClient();
  const toast = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingBrand, setEditingBrand] = useState<BrandRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<BrandRecord | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.getBrands(),
  });

  const brands = data?.brands ?? [];

  const summary = useMemo(() => {
    const active = brands.filter((b) => b.aktif).length;
    return {
      total: brands.length,
      active,
      inactive: brands.length - active,
    };
  }, [brands]);

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return brands.filter((brand) => {
      if (statusFilter === 'active' && !brand.aktif) return false;
      if (statusFilter === 'inactive' && brand.aktif) return false;
      if (q && !brand.nama.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [brands, searchQuery, statusFilter]);

  const getBrandCreatedAt = useCallback((item: BrandRecord) => item.dibuat_pada, []);
  const {
    sortOrder,
    setSortOrder,
    currentPage,
    setCurrentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedBrands,
  } = useTableSortAndPagination(filteredBrands, getBrandCreatedAt, `${searchQuery}|${statusFilter}`);

  const mapBrandError = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.code === 'DUPLICATE_ACTIVE_BRAND') return t('brands.errorDuplicateActive');
      if (error.code === 'STALE_UPDATE_CONFLICT') return t('brands.errorStaleConflict');
      if (error.code === 'DATA_INTEGRITY_CONFLICT') return t('brands.errorIntegrityConflict');
      if (error.code === 'BRAND_NOT_FOUND') return t('brands.errorNotFound');
      if (error.code === 'FIXTURE_MODE_READONLY') return t('brands.errorFixtureReadonly');
      if (error.code === 'FORBIDDEN_ORIGIN') return t('login.forbiddenOrigin');
      if (error.status === 503) return t('login.serviceUnavailable');
    }
    return t('brands.errorGeneric');
  };

  const invalidateMasterCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['brands'] }),
      queryClient.invalidateQueries({ queryKey: ['meta'] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (payload: { nama: string; margin: number }) => apiClient.createBrand(payload),
    onSuccess: async (res) => {
      await invalidateMasterCaches();
      setFormOpen(false);
      setFormError(null);
      toast.success(t('brands.createSuccess', { name: res.brand.nama }));
    },
    onError: (err) => {
      setFormError(mapBrandError(err));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (params: {
      id: string;
      nama?: string;
      margin?: number;
      aktif?: boolean;
      expectedUpdatedAt: string;
    }) =>
      apiClient.updateBrand(params.id, {
        nama: params.nama,
        margin: params.margin,
        aktif: params.aktif,
        expectedUpdatedAt: params.expectedUpdatedAt,
      }),
    onSuccess: async (res, variables) => {
      await invalidateMasterCaches();
      if (variables.aktif !== undefined) {
        setStatusTarget(null);
        setStatusError(null);
        toast.success(
          variables.aktif
            ? t('brands.reactivateSuccess', { name: res.brand.nama })
            : t('brands.deactivateSuccess', { name: res.brand.nama }),
        );
      } else {
        setFormOpen(false);
        setEditingBrand(null);
        setFormError(null);
        toast.success(t('brands.updateSuccess', { name: res.brand.nama }));
      }
    },
    onError: async (err, variables) => {
      const message = mapBrandError(err);
      if (err instanceof ApiError && err.code === 'STALE_UPDATE_CONFLICT') {
        await invalidateMasterCaches();
      }
      if (variables.aktif !== undefined) {
        setStatusError(message);
      } else {
        setFormError(message);
      }
    },
  });

  const openCreateDialog = () => {
    setFormMode('create');
    setEditingBrand(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditDialog = (brand: BrandRecord) => {
    setFormMode('edit');
    setEditingBrand(brand);
    setFormError(null);
    setFormOpen(true);
  };

  const openStatusDialog = (brand: BrandRecord) => {
    setStatusError(null);
    setStatusTarget(brand);
  };

  const handleFormSubmit = (values: { nama: string; margin: number }) => {
    setFormError(null);
    if (formMode === 'create') {
      createMutation.mutate(values);
    } else if (editingBrand) {
      updateMutation.mutate({
        id: editingBrand.id,
        nama: values.nama,
        margin: values.margin,
        expectedUpdatedAt: editingBrand.diubah_pada,
      });
    }
  };

  const handleConfirmStatusToggle = () => {
    if (!statusTarget || updateMutation.isPending) return;
    setStatusError(null);
    updateMutation.mutate({
      id: statusTarget.id,
      aktif: !statusTarget.aktif,
      expectedUpdatedAt: statusTarget.diubah_pada,
    });
  };

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="space-y-6 lg:space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('pages.brandsTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t('pages.brandsSubtitle')}
          </p>
        </div>
        <Button onClick={openCreateDialog} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          <span>{t('brands.addButton')}</span>
        </Button>
      </div>

      {/* 3 Tonal Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/85 text-primary">
              <Store className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-on-info-container/80">
                {t('brands.summaryTotal')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums">
                {isLoading ? '–' : summary.total}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-success/25 bg-success-container text-on-success-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-success/25 bg-surface/85 text-success">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-on-success-container/80">
                {t('brands.summaryActive')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums">
                {isLoading ? '–' : summary.active}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border/80 bg-surface-container text-foreground shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-border/80 bg-surface text-muted-foreground">
              <PauseCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {t('brands.summaryInactive')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight text-muted-foreground tabular-nums">
                {isLoading ? '–' : summary.inactive}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters + Table Card */}
      <Card className="rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="border-b border-border/60 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('brands.searchPlaceholder')}
                  aria-label={t('brands.searchPlaceholder')}
                  className="bg-surface-low pl-9"
                />
              </div>

              <div className="flex items-center gap-2">
                <AppSelect
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value as StatusFilter)}
                  aria-label={t('brands.filterStatusLabel')}
                  className="w-full sm:w-44"
                  options={[
                    { value: 'all', label: t('brands.filterAll') },
                    { value: 'active', label: t('brands.filterActive') },
                    { value: 'inactive', label: t('brands.filterInactive') },
                  ]}
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 px-4 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-semibold text-foreground">
                  {t('common.errorTitle')}
                </p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </div>
          ) : brands.length === 0 ? (
            <div className="p-5">
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 bg-surface-low py-12 px-4 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                  <Store className="h-5 w-5" />
                </div>
                <p className="max-w-md text-sm text-muted-foreground">{t('pages.brandsEmpty')}</p>
                <Button size="sm" onClick={openCreateDialog}>
                  <Plus className="h-4 w-4" />
                  <span>{t('brands.addButton')}</span>
                </Button>
              </div>
            </div>
          ) : filteredBrands.length === 0 ? (
            <div className="p-5">
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 bg-surface-low py-10 px-4 text-center">
                <p className="text-sm text-muted-foreground">{t('brands.noFilterMatch')}</p>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                  >
                    {t('brands.resetFilters')}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-surface-low hover:bg-surface-low">
                      <TableHead className="pl-6">{t('brands.colBrandName')}</TableHead>
                      <TableHead className="text-right">{t('brands.colMargin')}</TableHead>
                      <TableHead className="text-right">{t('brands.colEstimatedHpp')}</TableHead>
                      <TableHead>{t('brands.colStatus')}</TableHead>
                      <SortableTableHead sortOrder={sortOrder} onSortOrderChange={setSortOrder}>
                        {t('brands.colLastUpdated')}
                      </SortableTableHead>
                      <TableHead className="w-20 pr-6 text-right">{t('brands.colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedBrands.map((brand) => {
                      const estimatedHppRatio = Math.max(0, 1 - brand.margin);
                      return (
                        <TableRow
                          key={brand.id}
                          className={
                            brand.aktif
                              ? 'transition-colors motion-interactive hover:bg-surface-low/80'
                              : 'opacity-75 transition-colors motion-interactive hover:bg-surface-low/80'
                          }
                        >
                          <TableCell className="pl-6">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                                <Store className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <span className="font-medium text-foreground">{brand.nama}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-display text-base font-semibold text-foreground tabular-nums">
                            {formatPercent(brand.margin, locale, 1)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                            {formatPercent(estimatedHppRatio, locale, 1)}
                          </TableCell>
                          <TableCell>
                            <span
                              className={
                                brand.aktif
                                  ? 'inline-flex items-center gap-1.5 rounded-full border border-success/20 bg-success-container px-2.5 py-0.5 text-xs font-medium text-on-success-container'
                                  : 'inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-container px-2.5 py-0.5 text-xs font-medium text-muted-foreground'
                              }
                            >
                              {brand.aktif ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                              ) : (
                                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {brand.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            <div className="font-mono tabular-nums">
                              {formatLocalDateTime(brand.diubah_pada, locale)}
                            </div>
                            {brand.diubah_oleh && (
                              <div className="font-mono text-[11px] text-muted-foreground/85">
                                {t('brands.updatedByPrefix', { username: brand.diubah_oleh })}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={t('brands.actionsLabel', { name: brand.nama })}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => openEditDialog(brand)}>
                                  <Pencil className="h-4 w-4" />
                                  <span>{t('brands.editAction')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onSelect={() => openStatusDialog(brand)}
                                  className={brand.aktif ? 'text-error focus:text-error' : ''}
                                >
                                  <Power className="h-4 w-4" />
                                  <span>
                                    {brand.aktif
                                      ? t('brands.deactivateAction')
                                      : t('brands.reactivateAction')}
                                  </span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards (Zero horizontal overflow at 390x844) */}
              <div className="space-y-3 p-4 md:hidden">
                {paginatedBrands.map((brand) => {
                  const estimatedHppRatio = Math.max(0, 1 - brand.margin);
                  return (
                    <div
                      key={brand.id}
                      className="rounded-lg border border-border/80 bg-surface-low p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                            <Store className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground break-words">{brand.nama}</p>
                            <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {formatLocalDateTime(brand.diubah_pada, locale)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={
                            brand.aktif
                              ? 'shrink-0 inline-flex items-center gap-1 rounded-full border border-success/20 bg-success-container px-2 py-0.5 text-[11px] font-medium text-on-success-container'
                              : 'shrink-0 inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface-container px-2 py-0.5 text-[11px] font-medium text-muted-foreground'
                          }
                        >
                          {brand.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2.5 text-xs">
                        <div>
                          <span className="text-muted-foreground">{t('brands.colMargin')}</span>
                          <p className="font-display text-base font-bold tabular-nums text-foreground">
                            {formatPercent(brand.margin, locale, 1)}
                          </p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">{t('brands.colEstimatedHpp')}</span>
                          <p className="font-mono text-sm font-medium tabular-nums text-muted-foreground">
                            {formatPercent(estimatedHppRatio, locale, 1)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(brand)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>{t('brands.editAction')}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openStatusDialog(brand)}
                          className={
                            brand.aktif
                              ? 'border-error/30 text-error hover:bg-error-container hover:text-on-error-container'
                              : ''
                          }
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>
                            {brand.aktif
                              ? t('brands.deactivateAction')
                              : t('brands.reactivateAction')}
                          </span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                sortOrder={sortOrder}
                onSortOrderChange={setSortOrder}
              />
            </>
          )}
        </CardContent>
      </Card>

      <BrandFormDialog
        open={formOpen}
        mode={formMode}
        brand={editingBrand}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        serverError={formError}
        onOpenChange={(next) => {
          setFormOpen(next);
          if (!next) {
            setFormError(null);
            setEditingBrand(null);
          }
        }}
        onSubmit={handleFormSubmit}
      />

      <BrandStatusDialog
        brand={statusTarget}
        isSubmitting={updateMutation.isPending}
        serverError={statusError}
        onOpenChange={(next) => {
          if (!next) {
            setStatusTarget(null);
            setStatusError(null);
          }
        }}
        onConfirm={handleConfirmStatusToggle}
      />
    </div>
  );
}
