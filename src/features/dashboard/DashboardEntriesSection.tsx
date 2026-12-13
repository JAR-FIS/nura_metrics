import { useCallback } from 'react';
import { Calendar, CalendarDays, ListOrdered, Megaphone, Store } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  formatIDR,
  formatPercent,
  formatRatio,
  type SupportedLocale,
} from '@shared/format';
import type { EntryWithMetrics, OptionRecord } from '@shared/types';
import { IndicatorStatus } from '@/components/dashboard/IndicatorStatus';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  getEntryIndicatorLabel,
  getOptionLabel,
} from '@/features/entries/entry-helpers';
import { formatCalendarDate } from '@/lib/date-format';
import { cn } from '@/lib/utils';

interface DashboardEntriesSectionProps {
  entries: EntryWithMetrics[];
  options: OptionRecord[];
}

export function DashboardEntriesSection({
  entries,
  options,
}: DashboardEntriesSectionProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const locale: SupportedLocale = i18n.language === 'en' ? 'en' : 'id';
  const isEnglish = locale === 'en';

  const getEntryCreatedAt = useCallback((item: EntryWithMetrics) => item.dibuat_pada, []);
  const {
    sortOrder,
    setSortOrder,
    currentPage,
    setCurrentPage,
    totalPages,
    totalItems,
    pageSize,
    paginatedItems: paginatedEntries,
  } = useTableSortAndPagination(entries, getEntryCreatedAt, String(entries.length));

  const renderDateRange = (entry: EntryWithMetrics) => {
    if (entry.tanggal_mulai === entry.tanggal_selesai) {
      return formatCalendarDate(entry.tanggal_mulai, locale);
    }
    return `${formatCalendarDate(entry.tanggal_mulai, locale)} – ${formatCalendarDate(entry.tanggal_selesai, locale)}`;
  };

  const renderTypePill = (tipe: string) => {
    const Icon =
      tipe === 'EVENT_PAMERAN' ? Store : tipe === 'EVENT_BULANAN' ? CalendarDays : Megaphone;
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-info-container px-2 py-0.5 text-[11px] font-medium leading-4 text-on-info-container whitespace-nowrap">
        <Icon className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
        <span>{getOptionLabel(options, 'tipe', tipe, isEnglish)}</span>
      </span>
    );
  };

  return (
    <section aria-labelledby="period-entries-heading">
      <Card className="rounded-lg border-border/80 bg-surface shadow-sm overflow-hidden">
        <CardHeader className="flex flex-col gap-3 border-b border-border/60 bg-surface-low/50 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/15 bg-info-container text-primary">
              <ListOrdered className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <CardTitle id="period-entries-heading" className="font-display text-base font-semibold">
                {t('dashboard.sectionPeriodEntries')}
              </CardTitle>
              <CardDescription>{t('dashboard.sectionPeriodEntriesDesc')}</CardDescription>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="self-start sm:self-auto shrink-0">
            <Link to="/app/entri">{t('dashboard.viewAllEntriesCta')}</Link>
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          {entries.length === 0 ? (
            <div className="p-6">
              <div className="rounded-md border border-dashed border-border/80 bg-surface-low p-8 text-center text-sm text-muted-foreground">
                {t('dashboard.tableEmpty')}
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
                            className="text-left text-sm font-semibold text-foreground leading-snug hover:text-primary hover:underline cursor-pointer break-words"
                          >
                            {entry.nama}
                          </button>
                          <p className="mt-0.5 text-xs text-muted-foreground">{entry.brand_nama}</p>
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
                            'text-right tabular-nums font-semibold whitespace-nowrap align-middle',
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
                    className="w-full text-left rounded-lg border border-border/80 bg-surface-low p-4 transition-colors motion-interactive hover:border-primary/40 hover:bg-info-container/30 cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug break-words">
                          {entry.nama}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{entry.brand_nama}</p>
                      </div>
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-primary/15 bg-info-container px-2 py-0.5 text-[11px] font-medium leading-4 text-on-info-container tabular-nums">
                        <Calendar className="h-3 w-3" />
                        {entry.bulan}
                      </span>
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
    </section>
  );
}
