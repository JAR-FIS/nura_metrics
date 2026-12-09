import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { IndicatorTone } from '@shared/types';
import { cn } from '@/lib/utils';

interface IndicatorStatusProps {
  tone: IndicatorTone;
  label: string;
  className?: string;
}

/**
 * Accessible semantic status indicator.
 * Always pairs semantic color with an explicit icon and text label (Section 2.5).
 */
export function IndicatorStatus({ tone, label, className }: IndicatorStatusProps) {
  const Icon =
    tone === 'positive' ? ArrowUpRight : tone === 'negative' ? ArrowDownRight : Minus;

  const toneClasses =
    tone === 'positive'
      ? 'text-positive'
      : tone === 'negative'
        ? 'text-negative'
        : tone === 'warning'
          ? 'text-warning'
          : 'text-neutral-semantic';

  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap', toneClasses, className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
