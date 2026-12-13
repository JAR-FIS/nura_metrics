import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'flex h-10 w-full flex-row items-center justify-between gap-2 rounded-md border border-input bg-surface-low px-3 py-2 text-sm text-foreground transition-colors motion-interactive hover:border-primary/50 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer [&[data-state=open]_.app-select-chevron]:rotate-180',
      className,
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown
        className="app-select-chevron ml-1 h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-150"
        aria-hidden="true"
      />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        'relative z-50 max-h-64 min-w-[8rem] overflow-hidden rounded-md border border-border bg-surface text-popover-foreground shadow-lg',
        position === 'popper' && 'translate-y-1',
        className,
      )}
      position={position}
      {...props}
    >
      <SelectPrimitive.Viewport
        className={cn(
          'max-h-64 overflow-y-auto p-1.5',
          position === 'popper' && 'w-full min-w-[var(--radix-select-trigger-width)]',
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm text-foreground outline-none transition-colors duration-100 focus:bg-surface-container focus:text-foreground data-[state=checked]:bg-info-container data-[state=checked]:font-medium data-[state=checked]:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className,
    )}
    {...props}
  >
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    <SelectPrimitive.ItemIndicator className="ml-2 flex h-4 w-4 shrink-0 items-center justify-center">
      <Check className="h-4 w-4 text-primary" aria-hidden="true" />
    </SelectPrimitive.ItemIndicator>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

export interface AppSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  badge?: string;
}

export interface AppSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AppSelectOption[];
  placeholder?: string;
  leftIcon?: React.ReactNode;
  disabled?: boolean;
  error?: boolean;
  id?: string;
  'aria-label'?: string;
  className?: string;
}

const EMPTY_VALUE_SENTINEL = '__APP_SELECT_EMPTY__';

/**
 * Reusable Blue Executive custom select built on Radix Select.
 * Handles empty-string values safely, supports left icons & option badges,
 * portal positioning (zero modal/card clipping), and full keyboard navigation.
 */
function AppSelect({
  value,
  onChange,
  options,
  placeholder,
  leftIcon,
  disabled,
  error,
  id,
  'aria-label': ariaLabel,
  className,
}: AppSelectProps) {
  const hasEmptyOption = options.some((opt) => opt.value === '');
  const radixValue =
    value === '' ? (hasEmptyOption ? EMPTY_VALUE_SENTINEL : undefined) : value;

  const handleValueChange = (next: string) => {
    onChange(next === EMPTY_VALUE_SENTINEL ? '' : next);
  };

  return (
    <Select value={radixValue} onValueChange={handleValueChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={error || undefined}
        className={cn(
          error && 'border-error focus-visible:ring-error/30 focus-visible:border-error',
          className,
        )}
      >
        <span className="flex min-w-0 flex-1 flex-row items-center gap-2.5 text-left">
          {leftIcon && (
            <span
              className="inline-flex shrink-0 items-center text-muted-foreground"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          <span className="min-w-0 truncate text-left">
            <SelectValue placeholder={placeholder} />
          </span>
        </span>
      </SelectTrigger>

      <SelectContent>
        {options.map((opt) => {
          const itemVal = opt.value === '' ? EMPTY_VALUE_SENTINEL : opt.value;
          return (
            <SelectPrimitive.Item
              key={itemVal}
              value={itemVal}
              disabled={opt.disabled}
              className="relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm text-foreground outline-none transition-colors duration-100 focus:bg-surface-container focus:text-foreground data-[state=checked]:bg-info-container data-[state=checked]:font-medium data-[state=checked]:text-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
            >
              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                {opt.badge && (
                  <span className="shrink-0 rounded-full border border-border/70 bg-surface-container px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {opt.badge}
                  </span>
                )}
              </span>
              <SelectPrimitive.ItemIndicator className="ml-1.5 flex h-4 w-4 shrink-0 items-center justify-center">
                <Check className="h-4 w-4 text-primary" aria-hidden="true" />
              </SelectPrimitive.ItemIndicator>
            </SelectPrimitive.Item>
          );
        })}
      </SelectContent>
    </Select>
  );
}

export {
  AppSelect,
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
};
