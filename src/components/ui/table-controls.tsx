import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { TableHead } from '@/components/ui/table';
import { cn } from '@/lib/utils';

export type CreatedTimeSortOrder = 'desc' | 'asc';

export const TABLE_PAGE_SIZE = 5;

/**
 * Reusable hook to sort rows by `dibuat_pada` (Asc/Desc) and paginate to max 5 rows/page.
 * Automatically resets to page 1 whenever the item list length, sort order, or filter key changes.
 */
export function useTableSortAndPagination<T>(
  items: readonly T[],
  getCreatedAt: (item: T) => string | undefined | null,
  resetKey = '',
  pageSize = TABLE_PAGE_SIZE,
) {
  const [sortOrder, setSortOrder] = useState<CreatedTimeSortOrder>('desc');
  const [currentPage, setCurrentPage] = useState(1);

  const sortedItems = useMemo(() => {
    const withIndex = items.map((item, idx) => ({
      item,
      idx,
      ts: getCreatedAt(item) ?? '',
    }));

    withIndex.sort((a, b) => {
      if (a.ts !== b.ts) {
        return sortOrder === 'desc' ? b.ts.localeCompare(a.ts) : a.ts.localeCompare(b.ts);
      }
      return sortOrder === 'desc' ? a.idx - b.idx : b.idx - a.idx;
    });

    return withIndex.map((entry) => entry.item);
  }, [items, getCreatedAt, sortOrder]);

  const totalItems = sortedItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    setCurrentPage(1);
  }, [resetKey, sortOrder, totalItems]);

  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedItems = useMemo(
    () => sortedItems.slice(startIndex, endIndex),
    [sortedItems, startIndex, endIndex],
  );

  return {
    sortOrder,
    setSortOrder,
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    totalItems,
    pageSize,
    startIndex,
    endIndex,
    paginatedItems,
  };
}

interface SortableTableHeadProps {
  children: ReactNode;
  sortOrder: CreatedTimeSortOrder;
  onSortOrderChange: (next: CreatedTimeSortOrder) => void;
  align?: 'left' | 'right';
  className?: string;
}

/**
 * Interactive desktop table header cell toggling created_time (`dibuat_pada`) Asc/Desc sorting.
 */
export function SortableTableHead({
  children,
  sortOrder,
  onSortOrderChange,
  align = 'left',
  className,
}: SortableTableHeadProps) {
  const { t } = useTranslation();
  const Icon = sortOrder === 'desc' ? ArrowDown : ArrowUp;
  const currentSortText =
    sortOrder === 'desc' ? t('table.sortNewestCreated') : t('table.sortOldestCreated');
  const tooltip = `${t('table.sortHeaderTooltip')} (${currentSortText})`;

  return (
    <TableHead
      aria-sort={sortOrder === 'desc' ? 'descending' : 'ascending'}
      className={className}
    >
      <button
        type="button"
        onClick={() => onSortOrderChange(sortOrder === 'desc' ? 'asc' : 'desc')}
        title={tooltip}
        aria-label={tooltip}
        className={cn(
          'group inline-flex items-center gap-1.5 rounded-sm px-1.5 py-1 -mx-1.5 font-medium text-foreground transition-colors hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
          align === 'right' && 'ml-auto flex-row-reverse',
        )}
      >
        <span>{children}</span>
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-info-container text-primary">
          <Icon className="h-3 w-3" aria-hidden="true" />
        </span>
      </button>
    </TableHead>
  );
}

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  sortOrder?: CreatedTimeSortOrder;
  onSortOrderChange?: (next: CreatedTimeSortOrder) => void;
  className?: string;
}

export function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize = TABLE_PAGE_SIZE,
  onPageChange,
  sortOrder,
  onSortOrderChange,
  className,
}: TablePaginationProps) {
  const { t } = useTranslation();

  if (totalItems === 0) return null;

  const from = (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, totalItems);
  const SortIcon = sortOrder === 'asc' ? ArrowUp : ArrowDown;

  const pageNumbers = (() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set<number>([1, totalPages, currentPage]);
    if (currentPage - 1 > 1) pages.add(currentPage - 1);
    if (currentPage + 1 < totalPages) pages.add(currentPage + 1);
    return Array.from(pages).sort((a, b) => a - b);
  })();

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-border/60 bg-surface-low/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground tabular-nums">
          {t('table.showingRange', { from, to, total: totalItems })}
        </p>

        {/* Compact mobile-only sort toggle (desktop uses clickable table column header) */}
        {sortOrder && onSortOrderChange && (
          <button
            type="button"
            onClick={() => onSortOrderChange(sortOrder === 'desc' ? 'asc' : 'desc')}
            title={t('table.sortHeaderTooltip')}
            aria-label={t('table.sortHeaderTooltip')}
            className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-surface px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-surface-container md:hidden cursor-pointer"
          >
            <SortIcon className="h-3 w-3 text-primary" aria-hidden="true" />
            <span>
              {sortOrder === 'desc'
                ? t('table.sortNewestCreated')
                : t('table.sortOldestCreated')}
            </span>
          </button>
        )}
      </div>

      {totalPages > 1 && (
        <nav
          aria-label={t('table.paginationAria')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="h-8 px-2.5 text-xs"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>{t('table.prevPage')}</span>
          </Button>

          <div className="flex items-center gap-1">
            {pageNumbers.map((page, index) => {
              const prevPageNum = pageNumbers[index - 1];
              const showEllipsis = prevPageNum !== undefined && page - prevPageNum > 1;
              const isCurrent = page === currentPage;

              return (
                <span key={page} className="inline-flex items-center gap-1">
                  {showEllipsis && (
                    <span className="px-1 text-xs text-muted-foreground" aria-hidden="true">
                      …
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onPageChange(page)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs font-medium tabular-nums transition-colors motion-interactive cursor-pointer',
                      isCurrent
                        ? 'border-primary-container bg-primary-container text-on-primary-container shadow-xs'
                        : 'border-border/80 bg-surface text-foreground hover:bg-surface-container',
                    )}
                  >
                    {page}
                  </button>
                </span>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="h-8 px-2.5 text-xs"
          >
            <span>{t('table.nextPage')}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </nav>
      )}
    </div>
  );
}
