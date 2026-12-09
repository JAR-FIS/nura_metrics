import { cn } from '@/lib/utils';

interface NuraLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Minimal temporary Nura Metrics wordmark with an N-inspired analytics bar-and-trend mark.
 */
export function NuraLogo({ compact = false, className }: NuraLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none', className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="6"
          className="fill-primary/10 stroke-primary/30"
          strokeWidth="1.25"
        />
        <rect x="6.5" y="13" width="3" height="8.5" rx="1" className="fill-primary/65" />
        <rect x="18.5" y="6.5" width="3" height="15" rx="1" className="fill-primary" />
        <path
          d="M8 14.5L13.5 18.5L20 8.5"
          className="stroke-primary"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span className="text-base font-bold tracking-tight text-foreground">
          Nura Metrics
        </span>
      )}
    </span>
  );
}
