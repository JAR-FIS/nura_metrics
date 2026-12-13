import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Banknote,
  Calendar,
  CalendarDays,
  ListOrdered,
  Megaphone,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatInteger,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type { EntryFilterParams, EntryWithMetrics } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import {
  getEntryIndicatorLabel,
  getOptionLabel,
} from '@/features/entries/entry-helpers';
import { apiClient } from '@/lib/api';
import { formatCalendarDate } from '@/lib/date-format';
import { cn } from '@/lib/utils';

interface EntriesLocationState {
  deletedNotice?: string;
}

export function EntriesPage() {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [brandId, setBrandId] = useState('all');
  const [month, setMonth] = useState('');
  const [tipe, setTipe] = useState('all');
  const [tujuan, setTujuan] = useState('all');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Show auto-dismissing toast after deleting an entry and clear router state
  useEffect(() => {
    const state = location.state as EntriesLocationState | null;
    if (state?.deletedNotice) {
      toast.success(state.deletedNotice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, toast]);

  const filters: EntryFilterParams = useMemo(
    () => ({
      brandId: brandId !== 'all' ? brandId : undefined,
      month: month || undefined,
      tipe: tipe !== 'all' ? tipe : undefined,
      tujuan: tujuan !== 'all' ? tujuan : undefined,
      search: debouncedSearch || undefined,
    }),
    [brandId, month, tipe, tujuan, debouncedSearch],
  );

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    brandId !== 'all' ||
    month.length > 0 ||
    tipe !== 'all' ||
    tujuan !== 'all';

  const entriesQuery = useQuery({
    queryKey: ['entries', filters],
    queryFn: () => apiClient.getEntries(filters),
  });

  const brandsQuery = useQuery({
    queryKey: ['brands'],
    queryFn: () => apiClient.getBrands(),
  });

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const entries = entriesQuery.data?.entries ?? [];
  const getEntryCreatedAt = useCallback((item: EntryWithMetrics) => item.dibuat_pada, []);
  const filterResetKey = `${brandId}|${month}|${tipe}|${tujuan}|${debouncedSearch}`;
  const {
    sortOrder,
    setSortOrder,
    currentPage,
    setCurrentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedEntries,
  } = useTableSortAndPagination(entries, getEntryCreatedAt, filterResetKey);
  const summary = entriesQuery.data?.summary ?? {
    totalEntries: 0,
    totalRevenue: 0,
    totalBiaya: 0,
  };
  const allBrands = brandsQuery.data?.brands ?? [];
  const options = metaQuery.data?.options ?? [];
  const typeOptions = useMemo(
    () => options.filter((o) => o.jenis === 'tipe').sort((a, b) => a.urutan - b.urutan),
    [options],
  );
  const goalOptions = useMemo(
    () => options.filter((o) => o.jenis === 'tujuan').sort((a, b) => a.urutan - b.urutan),
    [options],
  );

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setBrandId('all');
    setMonth('');
    setTipe('all');
    setTujuan('all');
  };

  const renderDateRange = (entry: EntryWithMetrics) => {
    if (entry.tanggal_mulai === entry.tanggal_selesai) {
      return formatCalendarDate(entry.tanggal_mulai, locale);
    }
    return `${formatCalendarDate(entry.tanggal_mulai, locale)} – ${formatCalendarDate(entry.tanggal_selesai, locale)}`;
  };

  const renderTypePill = (entryTipe: string) => {
    const Icon =
      entryTipe === 'EVENT_PAMERAN'
        ? Store
        : entryTipe === 'EVENT_BULANAN'
          ? CalendarDays
          : Megaphone;
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-info-container px-2 py-0.5 text-[11px] font-medium leading-4 text-on-info-container whitespace-nowrap">
        <Icon className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
        <span>{getOptionLabel(options, 'tipe', entryTipe, isEnglish)}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('pages.entriesTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('pages.entriesSubtitle')}</p>
        </div>
        <Button asChild className="w-full sm:w-auto">
          <Link to="/app/entri/baru">
            <Plus className="h-4 w-4" />
            <span>{t('entries.addButton')}</span>
          </Link>
        </Button>
      </div>

      {/* Compact 3-Column Tonal Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="rounded-lg border-primary/20 bg-info-container text-on-info-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/85 text-primary">
              <ListOrdered className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-on-info-container/80">
                {t('entries.summaryTotalEntries')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums">
                {entriesQuery.isLoading ? '–' : formatInteger(summary.totalEntries, locale)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-primary/20 bg-secondary-container text-on-secondary-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-surface/85 text-primary">
              <Banknote className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-on-secondary-container/80">
                {t('entries.summaryTotalRevenue')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums truncate">
                {entriesQuery.isLoading ? '–' : formatIDR(summary.totalRevenue, locale)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-warning/25 bg-warning-container text-on-warning-container shadow-sm">
          <CardContent className="flex items-center gap-3.5 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-warning/25 bg-surface/85 text-warning">
              <Receipt className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-on-warning-container/80">
                {t('entries.summaryTotalCost')}
              </p>
              <p className="mt-0.5 font-display text-2xl font-bold tracking-tight tabular-nums truncate">
                {entriesQuery.isLoading ? '–' : formatIDR(summary.totalBiaya, locale)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar Card */}
      <Card className="rounded-lg border-border/80 bg-surface shadow-sm">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search */}
            <div className="relative sm:col-span-2 lg:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('entries.searchPlaceholder')}
                aria-label={t('entries.searchPlaceholder')}
                className="bg-surface-low pl-9"
              />
            </div>

            {/* Brand Filter (active + historical inactive brands) */}
            <div className="lg:col-span-2">
              <AppSelect
                value={brandId}
                onChange={setBrandId}
                aria-label={t('entries.filterBrand')}
                options={[
                  { value: 'all', label: t('entries.filterAllBrands') },
                  ...allBrands.map((b) => ({
                    value: b.id,
                    label: b.nama,
                    badge: !b.aktif ? t('entries.brandInactiveTag') : undefined,
                  })),
                ]}
              />
            </div>

            {/* Month Filter (YYYY-MM) */}
            <div className="lg:col-span-2">
              <Input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label={t('entries.filterMonth')}
                className="bg-surface-low tabular-nums"
              />
            </div>

            {/* Type Filter */}
            <div className="lg:col-span-2">
              <AppSelect
                value={tipe}
                onChange={setTipe}
                aria-label={t('entries.filterType')}
                options={[
                  { value: 'all', label: t('entries.filterAllTypes') },
                  ...typeOptions.map((opt) => ({
                    value: opt.kode,
                    label: (isEnglish && opt.label_en) || opt.label,
                  })),
                ]}
              />
            </div>

            {/* Goal Filter */}
            <div className="lg:col-span-2">
              <AppSelect
                value={tujuan}
                onChange={setTujuan}
                aria-label={t('entries.filterGoal')}
                options={[
                  { value: 'all', label: t('entries.filterAllGoals') },
                  ...goalOptions.map((opt) => ({
                    value: opt.kode,
                    label: (isEnglish && opt.label_en) || opt.label,
                  })),
                ]}
              />
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex justify-end border-t border-border/60 pt-2.5">
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('entries.resetFilters')}</span>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Entries Data Card */}
      <Card className="rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {/* Content States */}
          {entriesQuery.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
          ) : entriesQuery.isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 px-4 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-semibold text-foreground">
                  {t('common.errorTitle')}
                </p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => entriesQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-6">
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 bg-surface-low py-12 px-4 text-center">
                {hasActiveFilters ? (
                  <>
                    <p className="text-sm text-muted-foreground">{t('entries.emptyFilterMatch')}</p>
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t('entries.resetFilters')}</span>
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
                      <ListOrdered className="h-5 w-5" />
                    </div>
                    <div className="space-y-1 max-w-md">
                      <p className="font-display text-base font-semibold text-foreground">
                        {t('entries.emptyTitle')}
                      </p>
                      <p className="text-xs text-muted-foreground">{t('entries.emptyDescription')}</p>
                    </div>
                    <Button asChild size="sm">
                      <Link to="/app/entri/baru">
                        <Plus className="h-4 w-4" />
                        <span>{t('entries.addButton')}</span>
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Compact 6-Column Zero-Horizontal-Scroll Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-surface-low hover:bg-surface-low">
                      <TableHead className="pl-5">
                        {t('dashboard.tableColName')} &amp; {t('dashboard.tableColBrand')}
                      </TableHead>
                      <SortableTableHead sortOrder={sortOrder} onSortOrderChange={setSortOrder}>
                        {t('dashboard.tableColDate')}
                      </SortableTableHead>
                      <TableHead className="text-right">
                        {t('dashboard.tableColRevenue')} / {t('dashboard.tableColTotalCost')}
                      </TableHead>
                      <TableHead className="text-right">
                        {t('dashboard.tableColRoas')} &amp; {t('dashboard.tableColRoi')}
                      </TableHead>
                      <TableHead className="text-right">{t('dashboard.tableColLh')}</TableHead>
                      <TableHead className="pr-5 text-right">{t('dashboard.tableColStatus')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedEntries.map((entry) => (
                      <TableRow
                        key={entry.id}
                        className="cursor-pointer transition-colors motion-interactive hover:bg-surface-low/80"
                        onClick={() => navigate(`/app/entri/${entry.id}`)}
                      >
                        <TableCell className="pl-5 max-w-[320px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/app/entri/${entry.id}`);
                            }}
                            className="text-left text-sm font-semibold text-foreground leading-snug hover:text-primary hover:underline focus-visible:outline-none focus-visible:underline cursor-pointer break-words"
                          >
                            {entry.nama}
                          </button>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{entry.brand_nama}</span>
                            {!entry.brand_aktif && (
                              <span className="inline-flex rounded-full border border-border/70 bg-surface-container px-1.5 py-0.2 text-[10px] font-medium text-muted-foreground">
                                {t('entries.brandInactiveTag')}
                              </span>
                            )}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {renderTypePill(entry.tipe)}
                            {entry.tujuan.map((code) => (
                              <span
                                key={code}
                                className="inline-flex items-center rounded-full border border-border/70 bg-surface-container px-2 py-0.5 text-[11px] font-medium leading-4 text-muted-foreground whitespace-nowrap"
                              >
                                {getOptionLabel(options, 'tujuan', code, isEnglish)}
                              </span>
                            ))}
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-nowrap align-middle">
                          <div className="text-xs font-medium text-foreground tabular-nums">
                            {renderDateRange(entry)}
                          </div>
                          {entry.bulan && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-primary/15 bg-info-container px-2 py-0.5 text-[10px] font-medium text-on-info-container tabular-nums">
                              {entry.bulan}
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-right whitespace-nowrap align-middle tabular-nums">
                          <div className="font-semibold text-foreground">
                            {formatIDR(entry.revenue, locale)}
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {t('dashboard.tableColTotalCost')}:{' '}
                            {formatIDR(entry.metrics.totalBiaya, locale)}
                          </div>
                        </TableCell>

                        <TableCell className="text-right whitespace-nowrap align-middle tabular-nums">
                          <div className="font-semibold text-foreground">
                            ROAS {formatRatio(entry.metrics.roas, locale)}
                          </div>
                          <div
                            className={cn(
                              'mt-0.5 text-xs font-medium',
                              entry.metrics.roi !== null && entry.metrics.roi < 0
                                ? 'text-error'
                                : entry.metrics.roi !== null && entry.metrics.roi > 0
                                  ? 'text-success'
                                  : 'text-muted-foreground',
                            )}
                          >
                            ROI {formatPercent(entry.metrics.roi, locale, 1)}
                          </div>
                        </TableCell>

                        <TableCell
                          className={cn(
                            'text-right font-semibold tabular-nums whitespace-nowrap align-middle',
                            entry.metrics.labaSetelahHpp < 0 ? 'text-error' : 'text-success',
                          )}
                        >
                          {formatIDR(entry.metrics.labaSetelahHpp, locale)}
                        </TableCell>

                        <TableCell className="pr-5 text-right whitespace-nowrap align-middle">
                          <IndicatorStatus
                            tone={
                              entry.metrics.indicator === 'green'
                                ? 'positive'
                                : entry.metrics.indicator === 'red'
                                  ? 'negative'
                                  : 'neutral'
                            }
                            label={getEntryIndicatorLabel(entry.metrics, t)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards (Zero horizontal overflow at 390x844) */}
              <div className="space-y-3 p-4 md:hidden">
                {paginatedEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => navigate(`/app/entri/${entry.id}`)}
                    className="w-full text-left rounded-lg border border-border/80 bg-surface-low p-4 transition-colors motion-interactive hover:border-primary/40 hover:bg-info-container/30 cursor-pointer space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug break-words">
                          {entry.nama}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {entry.brand_nama}
                          {!entry.brand_aktif ? ` (${t('entries.brandInactiveTag')})` : ''}
                        </p>
                      </div>
                      {entry.bulan && (
                        <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-primary/15 bg-info-container px-2 py-0.5 text-[11px] font-medium leading-4 text-on-info-container tabular-nums">
                          <Calendar className="h-3 w-3" />
                          {entry.bulan}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {renderTypePill(entry.tipe)}
                      {entry.tujuan.map((code) => (
                        <span
                          key={code}
                          className="inline-flex items-center rounded-full border border-border/70 bg-surface-container px-2 py-0.5 text-[11px] font-medium leading-4 text-muted-foreground whitespace-nowrap"
                        >
                          {getOptionLabel(options, 'tujuan', code, isEnglish)}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-mono tabular-nums">{renderDateRange(entry)}</span>
                      <IndicatorStatus
                        tone={
                          entry.metrics.indicator === 'green'
                            ? 'positive'
                            : entry.metrics.indicator === 'red'
                              ? 'negative'
                              : 'neutral'
                        }
                        label={getEntryIndicatorLabel(entry.metrics, t)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2.5 text-xs">
                      <div>
                        <span className="text-muted-foreground">{t('dashboard.tableColRevenue')}</span>
                        <p className="font-display text-sm font-semibold tabular-nums text-foreground">
                          {formatIDR(entry.revenue, locale)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{t('dashboard.tableColTotalCost')}</span>
                        <p className="font-display text-sm font-medium tabular-nums text-foreground">
                          {formatIDR(entry.metrics.totalBiaya, locale)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">ROAS / ROI</span>
                        <p className="font-medium tabular-nums text-foreground">
                          {formatRatio(entry.metrics.roas, locale)} ·{' '}
                          {formatPercent(entry.metrics.roi, locale, 1)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{t('dashboard.tableColLh')}</span>
                        <p
                          className={cn(
                            'font-display text-sm font-semibold tabular-nums',
                            entry.metrics.labaSetelahHpp < 0 ? 'text-error' : 'text-success',
                          )}
                        >
                          {formatIDR(entry.metrics.labaSetelahHpp, locale)}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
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
    </div>
  );
}
