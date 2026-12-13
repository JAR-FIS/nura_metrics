import { cn } from '@/lib/utils';

interface NuraLogoProps {
  compact?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Nura Metrics — Brand Logo component.
 * Renders /assets/logo/logo.png directly without an outer rounded card/box container.
 */
export function NuraLogo({ compact = false, size = 'md', className }: NuraLogoProps) {
  const imgSizeClass = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8 sm:h-9 sm:w-9';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none',
        className,
      )}
    >
      <img
        src="/assets/logo/logo.png"
        alt={compact ? 'Nura Metrics' : ''}
        aria-hidden={compact ? undefined : true}
        className={cn(imgSizeClass, 'shrink-0 object-contain')}
      />
      {!compact && (
        <span
          className={cn(
            'font-display font-bold tracking-tight text-foreground',
            size === 'sm' ? 'text-base' : 'text-lg',
          )}
        >
          Nura Metrics
        </span>
      )}
    </span>
  );
}
