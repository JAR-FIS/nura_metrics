import { Fragment, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface StickyBreadcrumbBarProps {
  backTo: string;
  backLabel?: string;
  items: BreadcrumbItem[];
  rightSlot?: ReactNode;
}

/**
 * Sticky sub-header navigation bar pinned directly below the h-16 AppLayout topbar.
 * Allows instant back navigation and breadcrumb orientation even when scrolled deep into long pages.
 */
export function StickyBreadcrumbBar({
  backTo,
  backLabel,
  items,
  rightSlot,
}: StickyBreadcrumbBarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="sticky top-16 z-20 -mx-4 -mt-5 mb-6 border-b border-border/80 bg-surface/95 px-4 py-2.5 backdrop-blur-sm sm:-mx-6 sm:-mt-6 sm:px-6 lg:-mx-8 lg:-mt-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(backTo)}
            className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backLabel ?? t('common.back')}</span>
          </Button>

          <span className="h-4 w-px shrink-0 bg-border/80" aria-hidden="true" />

          <nav
            aria-label={t('common.breadcrumbAria')}
            className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground overflow-hidden"
          >
            {items.map((item, idx) => {
              const isLast = idx === items.length - 1;
              return (
                <Fragment key={`${item.label}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60"
                      aria-hidden="true"
                    />
                  )}
                  {item.to && !isLast ? (
                    <Link
                      to={item.to}
                      className="shrink-0 whitespace-nowrap rounded px-1 py-0.5 font-medium text-muted-foreground transition-colors hover:text-primary"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      className="truncate font-semibold text-foreground"
                      title={item.label}
                    >
                      {item.label}
                    </span>
                  )}
                </Fragment>
              );
            })}
          </nav>
        </div>

        {rightSlot && <div className="flex shrink-0 items-center gap-2">{rightSlot}</div>}
      </div>
    </div>
  );
}
