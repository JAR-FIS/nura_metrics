import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  X,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BrandFormDialog } from '@/features/brands/BrandFormDialog';
import { BrandStatusDialog } from '@/features/brands/BrandStatusDialog';
import { ApiError, apiClient } from '@/lib/api';
import { formatJakartaDateTime } from '@/lib/date-format';

type StatusFilter = 'all' | 'active' | 'inactive';

interface NoticeState {
  tone: 'success' | 'error';
  message: string;
}

export function BrandsPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [notice, setNotice] = useState<NoticeState | null>(null);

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
      setNotice({
        tone: 'success',
        message: t('brands.createSuccess', { name: res.brand.nama }),
      });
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
        setNotice({
          tone: 'success',
          message: variables.aktif
            ? t('brands.reactivateSuccess', { name: res.brand.nama })
            : t('brands.deactivateSuccess', { name: res.brand.nama }),
        });
      } else {
        setFormOpen(false);
        setEditingBrand(null);
        setFormError(null);
        setNotice({
          tone: 'success',
          message: t('brands.updateSuccess', { name: res.brand.nama }),
        });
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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-foreground">{t('pages.brandsTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('pages.brandsSubtitle')}</p>
        </div>
        <Button onClick={openCreateDialog} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          <span>{t('brands.addButton')}</span>
        </Button>
      </div>

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={
            notice.tone === 'success'
              ? 'flex items-start justify-between gap-3 rounded-lg border border-positive/30 bg-positive-muted px-4 py-3 text-sm text-positive'
              : 'flex items-start justify-between gap-3 rounded-lg border border-negative/30 bg-negative-muted px-4 py-3 text-sm text-negative'
          }
        >
          <div className="flex items-start gap-2.5">
            {notice.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={t('common.close')}
            className="rounded p-0.5 opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">{t('brands.summaryTotal')}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {isLoading ? '–' : summary.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">{t('brands.summaryActive')}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-positive tabular-nums">
              {isLoading ? '–' : summary.active}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">{t('brands.summaryInactive')}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-muted-foreground tabular-nums">
              {isLoading ? '–' : summary.inactive}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters + Table */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('brands.searchPlaceholder')}
                aria-label={t('brands.searchPlaceholder')}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-2">
              <Select
                value={statusFilter}
                onValueChange={(value) => setStatusFilter(value as StatusFilter)}
              >
                <SelectTrigger className="w-full sm:w-44" aria-label={t('brands.filterStatusLabel')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('brands.filterAll')}</SelectItem>
                  <SelectItem value="active">{t('brands.filterActive')}</SelectItem>
                  <SelectItem value="inactive">{t('brands.filterInactive')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3 py-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <AlertCircle className="h-8 w-8 text-negative" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">{t('common.errorTitle')}</p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </div>
          ) : brands.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="max-w-md text-sm text-muted-foreground">{t('pages.brandsEmpty')}</p>
              <Button size="sm" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                <span>{t('brands.addButton')}</span>
              </Button>
            </div>
          ) : filteredBrands.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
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
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t('brands.colBrandName')}</TableHead>
                    <TableHead className="text-right">{t('brands.colMargin')}</TableHead>
                    <TableHead className="text-right">{t('brands.colEstimatedHpp')}</TableHead>
                    <TableHead>{t('brands.colStatus')}</TableHead>
                    <TableHead>{t('brands.colLastUpdated')}</TableHead>
                    <TableHead className="w-16 text-right">{t('brands.colActions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBrands.map((brand) => {
                    const estimatedHppRatio = Math.max(0, 1 - brand.margin);
                    return (
                      <TableRow key={brand.id} className={brand.aktif ? '' : 'opacity-75'}>
                        <TableCell className="font-medium text-foreground">{brand.nama}</TableCell>
                        <TableCell className="text-right font-semibold text-foreground tabular-nums">
                          {formatPercent(brand.margin, locale, 1)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {formatPercent(estimatedHppRatio, locale, 1)}
                        </TableCell>
                        <TableCell>
                          <span
                            className={
                              brand.aktif
                                ? 'inline-flex items-center rounded-full bg-positive-muted px-2.5 py-0.5 text-xs font-medium text-positive'
                                : 'inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground'
                            }
                          >
                            {brand.aktif ? t('pages.statusActive') : t('pages.statusInactive')}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <div className="tabular-nums">
                            {formatJakartaDateTime(brand.diubah_pada, locale)}
                          </div>
                          {brand.diubah_oleh && (
                            <div className="text-[11px] text-muted-foreground/80">
                              {t('brands.updatedByPrefix', { username: brand.diubah_oleh })}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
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
                                className={brand.aktif ? 'text-negative focus:text-negative' : ''}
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
