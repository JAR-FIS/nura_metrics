import { useCallback, useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarRange,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import { marginDecimalToPercentNumber } from '@shared/schemas';
import type { BrandRecord, MonthlyRecapWithMetrics } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { formatMonthLabel } from '@/lib/date-format';
import { cn } from '@/lib/utils';

interface MonthlyRecapTableProps {
  recaps: MonthlyRecapWithMetrics[];
  allBrands: BrandRecord[];
  availableYears: string[];
  isLoading: boolean;
  isError: boolean;
  filterBrandId: string;
  filterYear: string;
  filterMonth: string;
  selectedRecapId?: string | null;
  onFilterBrandChange: (value: string) => void;
  onFilterYearChange: (value: string) => void;
  onFilterMonthChange: (value: string) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onEdit: (recap: MonthlyRecapWithMetrics) => void;
  onDelete: (recap: MonthlyRecapWithMetrics) => void;
}

export function MonthlyRecapTable({
  recaps,
  allBrands,
  availableYears,
  isLoading,
  isError,
  filterBrandId,
  filterYear,
  filterMonth,
  selectedRecapId,
  onFilterBrandChange,
  onFilterYearChange,
  onFilterMonthChange,
  onResetFilters,
  onRetry,
  onEdit,
  onDelete,
}: MonthlyRecapTableProps) {
  const { t, i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';

  const hasActiveFilters =
    filterBrandId !== 'all' || filterYear !== 'all' || filterMonth.length > 0;

  const filteredRecaps = useMemo(
    () =>
      recaps.filter((recap) => {
        if (filterBrandId !== 'all' && recap.brand_id !== filterBrandId) return false;
        if (filterYear !== 'all' && !recap.bulan.startsWith(`${filterYear}-`)) return false;
        if (filterMonth && recap.bulan !== filterMonth) return false;
        return true;
      }),
    [recaps, filterBrandId, filterYear, filterMonth],
  );

  const getRecapCreatedAt = useCallback((item: MonthlyRecapWithMetrics) => item.dibuat_pada, []);
  const filterResetKey = `${filterBrandId}|${filterYear}|${filterMonth}`;
  const {
    sortOrder,
    setSortOrder,
    currentPage,
    setCurrentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedRecaps,
  } = useTableSortAndPagination(filteredRecaps, getRecapCreatedAt, filterResetKey);

  const formatMarginPct = (decimal: number) =>
    `${new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
      maximumFractionDigits: 2,
    }).format(marginDecimalToPercentNumber(decimal))}%`;

  const getCompactStatus = (recap: MonthlyRecapWithMetrics) => {
    if (recap.metrics.roasIndicator === 'green') {
      return {
        tone: 'positive' as const,
        pillLabel: t('monthly.statusAbove'),
        qualifier: t('monthly.statusQualAbove'),
      };
    }
    if (recap.metrics.roasIndicator === 'red') {
      return {
        tone: 'negative' as const,
        pillLabel: t('monthly.statusBelow'),
        qualifier: t('monthly.statusQualBelow'),
      };
    }
    return {
      tone: 'neutral' as const,
      pillLabel: t('monthly.statusNeutral'),
      qualifier: t('monthly.statusQualNoAds'),
    };
  };

  return (
    <Card className="rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
      <CardHeader className="border-b border-border/60 bg-surface-low/50 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
            <CalendarRange className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <CardTitle className="font-display text-base font-semibold">
              {t('monthly.savedListTitle')}
            </CardTitle>
            <CardDescription>{t('monthly.savedListSubtitle')}</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Filter Bar */}
        <div className="border-b border-border/60 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <AppSelect
                value={filterBrandId}
                onChange={onFilterBrandChange}
                aria-label={t('monthly.filterBrand')}
                options={[
                  { value: 'all', label: t('monthly.filterAllBrands') },
                  ...allBrands.map((brand) => ({
                    value: brand.id,
                    label: brand.nama,
                    badge: !brand.aktif ? t('entries.brandInactiveTag') : undefined,
                  })),
                ]}
              />
            </div>

            <div className="lg:col-span-3">
              <AppSelect
                value={filterYear}
                onChange={onFilterYearChange}
                aria-label={t('monthly.filterYear')}
                options={[
                  { value: 'all', label: t('monthly.filterAllYears') },
                  ...availableYears.map((yr) => ({ value: yr, label: yr })),
                ]}
              />
            </div>

            <div className="lg:col-span-3">
              <Input
                type="month"
                value={filterMonth}
                onChange={(e) => onFilterMonthChange(e.target.value)}
                aria-label={t('monthly.filterMonth')}
                className="bg-surface-low font-mono tabular-nums"
              />
            </div>

            <div className="flex items-center lg:col-span-2 lg:justify-end">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetFilters}
                  className="w-full lg:w-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('monthly.resetFilters')}</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Content states */}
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
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('common.retry')}</span>
            </Button>
          </div>
        ) : recaps.length === 0 ? (
          <div className="p-5">
            <div className="rounded-lg border border-dashed border-border/80 bg-surface-low py-10 px-4 text-center space-y-1">
              <p className="font-display text-sm font-semibold text-foreground">
                {t('monthly.emptyListTitle')}
              </p>
              <p className="text-xs text-muted-foreground">{t('monthly.emptyListDesc')}</p>
            </div>
          </div>
        ) : filteredRecaps.length === 0 ? (
          <div className="p-5">
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 bg-surface-low py-10 px-4 text-center">
              <p className="text-sm text-muted-foreground">{t('monthly.emptyFilterMatch')}</p>
              <Button variant="outline" size="sm" onClick={onResetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('monthly.resetFilters')}</span>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Zero-Horizontal-Scroll Desktop Table (>= 1024px) */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-surface-low hover:bg-surface-low">
                    <SortableTableHead
                      sortOrder={sortOrder}
                      onSortOrderChange={setSortOrder}
                      className="pl-5 pr-2"
                    >
                      {t('monthly.colMonth')} &amp; {t('monthly.colBrand')}
                    </SortableTableHead>
                    <TableHead className="px-2 text-right">{t('monthly.colRevenue')}</TableHead>
                    <TableHead className="px-2 text-right">{t('monthly.colTotalCost')}</TableHead>
                    <TableHead className="px-2 text-right leading-tight">
                      {t('monthly.colRoasLine1')}
                      <br />
                      {t('monthly.colRoasLine2')}
                    </TableHead>
                    <TableHead className="px-2 text-right">
                      {t('monthly.colMer')} &amp; {t('monthly.colRoi')}
                    </TableHead>
                    <TableHead className="px-2 text-right">{t('monthly.colLh')}</TableHead>
                    <TableHead className="px-2">{t('monthly.colStatus')}</TableHead>
                    <TableHead className="w-14 pl-2 pr-4 text-right">
                      {t('monthly.colActions')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRecaps.map((recap) => {
                    const isSelected = selectedRecapId === recap.id;
                    const status = getCompactStatus(recap);
                    return (
                      <TableRow
                        key={recap.id}
                        className={cn(
                          'transition-colors motion-interactive',
                          isSelected
                            ? 'bg-info-container/45 hover:bg-info-container/60'
                            : 'hover:bg-surface-low/80',
                        )}
                      >
                        <TableCell className="pl-5 pr-2 align-middle">
                          <div className="font-semibold text-foreground leading-snug">
                            {formatMonthLabel(recap.bulan, locale)}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground/90">
                              {recap.brand_nama}
                            </span>
                            {!recap.brand_aktif && (
                              <span className="inline-flex rounded-full border border-border/70 bg-surface-container px-1.5 py-0.2 text-[10px] font-medium text-muted-foreground">
                                {t('entries.brandInactiveTag')}
                              </span>
                            )}
                            <span className="inline-flex rounded-full border border-border/70 bg-surface-low px-1.5 py-0.2 font-mono text-[10px] tabular-nums">
                              {formatMarginPct(recap.margin_snapshot)}
                            </span>
                            <span className="text-[11px] tabular-nums">
                              · {t('monthly.linkedEntriesCount', { count: recap.entryCount })}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="px-2 text-right font-semibold tabular-nums whitespace-nowrap align-middle text-foreground">
                          {formatIDR(recap.total_revenue, locale)}
                        </TableCell>

                        <TableCell className="px-2 text-right tabular-nums whitespace-nowrap align-middle">
                          <div className="font-medium text-foreground">
                            {formatIDR(recap.metrics.totalBiaya, locale)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {t('monthly.entriesCostTag', {
                              entries: formatIDR(recap.entriesTotalBiaya, locale),
                              ao: formatIDR(recap.biaya_ads_alwayson, locale),
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="px-2 text-right tabular-nums whitespace-nowrap align-middle">
                          <div className="font-semibold text-foreground">
                            {formatRatio(recap.metrics.roasGabungan, locale)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            BE: {formatRatio(recap.metrics.beRoasGabungan, locale)}
                          </div>
                        </TableCell>

                        <TableCell className="px-2 text-right tabular-nums whitespace-nowrap align-middle">
                          <div className="font-medium text-foreground">
                            MER {formatRatio(recap.metrics.mer, locale)}
                          </div>
                          <div
                            className={cn(
                              'text-[11px] font-medium',
                              recap.metrics.roi !== null && recap.metrics.roi < 0
                                ? 'text-error'
                                : 'text-muted-foreground',
                            )}
                          >
                            ROI {formatPercent(recap.metrics.roi, locale, 1)}
                          </div>
                        </TableCell>

                        <TableCell
                          className={cn(
                            'px-2 text-right font-semibold tabular-nums whitespace-nowrap align-middle',
                            recap.metrics.lh < 0 ? 'text-error' : 'text-success',
                          )}
                        >
                          {formatIDR(recap.metrics.lh, locale)}
                        </TableCell>

                        <TableCell className="px-2 align-middle whitespace-nowrap">
                          <div className="flex flex-col items-start">
                            <IndicatorStatus tone={status.tone} label={status.pillLabel} />
                            <span className="mt-1 text-[11px] leading-tight text-muted-foreground">
                              {status.qualifier}
                            </span>
                            {recap.mon04Warning && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-container px-2 py-0.5 text-[10px] font-semibold text-on-warning-container">
                                <AlertTriangle className="h-3 w-3 text-warning" />
                                {t('monthly.mon04ShortBadge')}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="pl-2 pr-4 text-right align-middle whitespace-nowrap">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('monthly.actionsAria', {
                                  brand: recap.brand_nama,
                                  month: recap.bulan,
                                })}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => onEdit(recap)}>
                                <Pencil className="h-4 w-4" />
                                <span>{t('monthly.editAction')}</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => onDelete(recap)}
                                className="text-error focus:text-error"
                              >
                                <Trash2 className="h-4 w-4" />
                                <span>{t('monthly.deleteAction')}</span>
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
              {paginatedRecaps.map((recap) => {
                const isSelected = selectedRecapId === recap.id;
                const status = getCompactStatus(recap);
                return (
                  <div
                    key={recap.id}
                    className={cn(
                      'rounded-lg border border-border/80 bg-surface-low p-4 space-y-3',
                      isSelected && 'border-primary/40 bg-info-container/40',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-foreground break-words">
                          {recap.brand_nama}
                          {!recap.brand_aktif ? ` (${t('entries.brandInactiveTag')})` : ''}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {formatMonthLabel(recap.bulan, locale)}{' '}
                          <span className="font-mono">({recap.bulan})</span> ·{' '}
                          <span className="font-mono">{formatMarginPct(recap.margin_snapshot)}</span>{' '}
                          · {t('monthly.linkedEntriesCount', { count: recap.entryCount })}
                        </p>
                      </div>
                      {recap.mon04Warning && (
                        <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-container px-2 py-0.5 text-[10px] font-semibold text-on-warning-container">
                          <AlertTriangle className="h-3 w-3 text-warning" />
                          {t('monthly.mon04ShortBadge')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <IndicatorStatus tone={status.tone} label={status.pillLabel} />
                      <span className="text-[11px] text-muted-foreground">{status.qualifier}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2.5 text-xs">
                      <div>
                        <span className="text-muted-foreground">{t('monthly.colRevenue')}</span>
                        <p className="font-display text-sm font-semibold tabular-nums text-foreground">
                          {formatIDR(recap.total_revenue, locale)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{t('monthly.colTotalCost')}</span>
                        <p className="font-display text-sm font-medium tabular-nums text-foreground">
                          {formatIDR(recap.metrics.totalBiaya, locale)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">ROAS / MER</span>
                        <p className="font-medium tabular-nums text-foreground">
                          {formatRatio(recap.metrics.roasGabungan, locale)} ·{' '}
                          {formatRatio(recap.metrics.mer, locale)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">{t('monthly.colLh')}</span>
                        <p
                          className={cn(
                            'font-display text-sm font-semibold tabular-nums',
                            recap.metrics.lh < 0 ? 'text-error' : 'text-success',
                          )}
                        >
                          {formatIDR(recap.metrics.lh, locale)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(recap)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{t('monthly.editAction')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-error/30 text-error hover:bg-error-container hover:text-on-error-container"
                        onClick={() => onDelete(recap)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t('monthly.deleteAction')}</span>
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
  );
}
