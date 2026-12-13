import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export type MetricTooltipKey =
  | 'revenue'
  | 'totalBiaya'
  | 'biayaAds'
  | 'sdk'
  | 'lh'
  | 'roas'
  | 'roasGabungan'
  | 'beRoas'
  | 'beRoasGabungan'
  | 'mer'
  | 'roi'
  | 'cpa'
  | 'aov'
  | 'orders'
  | 'totalBiayaBulanan'
  | 'biayaAdsBulanan';

interface MetricInfoTooltipProps {
  metricKey: MetricTooltipKey;
  className?: string;
}

interface TooltipCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

/**
 * Refined circular "!" info button that renders a portal-based plain-language metric tooltip.
 * Stops click/mouse/keyboard event propagation so placing it inside clickable KPI cards never opens modals.
 */
export function MetricInfoTooltip({ metricKey, className }: MetricInfoTooltipProps) {
  const { t } = useTranslation();
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  const title = t(`metricTooltips.${metricKey}.title`);
  const description = t(`metricTooltips.${metricKey}.desc`);
  const formula = t(`metricTooltips.${metricKey}.formula`);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 280;
    const estimatedHeight = 128;
    const margin = 10;

    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' =
      spaceAbove >= estimatedHeight + margin ? 'top' : 'bottom';

    const top =
      placement === 'top' ? rect.top - margin : rect.bottom + margin;

    const preferredLeft = rect.right - tooltipWidth;
    const maxLeft = window.innerWidth - tooltipWidth - 12;
    const left = Math.max(12, Math.min(preferredLeft, maxLeft));

    setCoords({ top, left, placement });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleScrollOrResize = () => updatePosition();
    const handleOutsideClick = (event: globalThis.MouseEvent) => {
      const target = event.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setPinned(false);
    };
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, updatePosition]);

  const stopAll = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setPinned((prev) => {
      const next = !prev;
      setOpen(next);
      return next;
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      setOpen(false);
      setPinned(false);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setPinned((prev) => {
        const next = !prev;
        setOpen(next);
        return next;
      });
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('metricTooltips.infoAria', { metric: title })}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={handleClick}
        onMouseDown={stopAll}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => {
          if (!pinned) setOpen(true);
        }}
        onMouseLeave={() => {
          if (!pinned) setOpen(false);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        className={cn(
          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/20 bg-surface/80 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-surface hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
          className,
        )}
      >
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 280,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
            }}
            className="z-[90] rounded-lg border border-border bg-popover p-3.5 text-popover-foreground shadow-xl"
          >
            <p className="text-xs font-semibold text-foreground">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
            {formula && (
              <div className="mt-2 rounded-md border border-border/70 bg-surface-low px-2.5 py-1.5 text-[11px] font-medium text-foreground tabular-nums">
                {formula}
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
