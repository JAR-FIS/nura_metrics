import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  /** Render as plain container without default card background/border when wrapping an existing Card */
  unstyled?: boolean;
}

/**
 * Clean executive card container with subtle border and elevation transitions.
 */
export function SpotlightCard({
  className,
  unstyled = false,
  children,
  ...props
}: SpotlightCardProps) {
  return (
    <div
      className={cn(
        'transition-all duration-150 ease-out',
        !unstyled &&
          'rounded-lg border border-border/80 bg-surface text-card-foreground shadow-sm hover:border-border',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
