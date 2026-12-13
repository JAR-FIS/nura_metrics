import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { IndicatorTone } from '@shared/types';
import { cn } from '@/lib/utils';

interface IndicatorStatusProps {
  tone: IndicatorTone;
  label: string;
  variant?: 'pill' | 'inline';
  className?: string;
}

/**
 * Accessible semantic status indicator.
 * Always pairs semantic color with an explicit icon and text label.
 * Neutral status strictly renders neutral grey (never red or green).
 */
export function IndicatorStatus({
  tone,
  label,
  variant = 'pill',
  className,
}: IndicatorStatusProps) {
  const Icon =
    tone === 'positive' ? ArrowUpRight : tone === 'negative' ? ArrowDownRight : Minus;

  const toneClasses =
    variant === 'pill'
      ? tone === 'positive'
        ? 'bg-success-container text-on-success-container border border-success/25'
        : tone === 'negative'
          ? 'bg-error-container text-on-error-container border border-error/25'
          : tone === 'warning'
            ? 'bg-warning-container text-on-warning-container border border-warning/25'
            : 'bg-surface-container text-muted-foreground border border-border'
      : tone === 'positive'
        ? 'text-success'
        : tone === 'negative'
          ? 'text-error'
          : tone === 'warning'
            ? 'text-warning'
            : 'text-muted-foreground';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap',
        variant === 'pill' && 'rounded-full px-2.5 py-0.5',
        toneClasses,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
