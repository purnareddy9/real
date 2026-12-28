import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 cursor-pointer min-h-10 px-4 py-2',
  {
    variants: {
      variant: {
        default:
          'bg-[#1f242b] text-white hover:bg-[#333c48] dark:bg-[var(--brand-primary)] dark:hover:bg-[var(--brand-primary-hover)] shadow-xs',
        secondary:
          'bg-[var(--surface-muted)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)] border border-[var(--border-subtle)]',
        outline:
          'border border-[var(--border-strong)] bg-transparent text-[var(--text-primary)] hover:bg-[var(--surface-muted)]',
        ghost:
          'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]',
        destructive:
          'bg-[var(--status-danger)] text-white hover:opacity-90 shadow-xs',
        success:
          'bg-[var(--status-success)] text-white hover:opacity-90 shadow-xs',
      },
      size: {
        default: 'min-h-10 px-4 py-2',
        sm: 'min-h-9 px-3 py-1.5 text-xs',
        lg: 'min-h-11 px-6 py-2.5 text-base',
        icon: 'min-h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'glass-tile rounded-2xl text-[var(--text-primary)]',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col gap-1.5 p-5 pb-3', className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('text-base font-semibold tracking-tight text-[var(--text-primary)]', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-sm text-[var(--text-secondary)]', className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 pt-2', className)} {...props} />;
}

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border',
  {
    variants: {
      variant: {
        neutral:
          'bg-[var(--surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
        primary:
          'bg-[#4f5ce3]/10 text-[#4f5ce3] border-[#4f5ce3]/25 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
        success:
          'bg-[var(--status-success-bg)] text-[var(--status-success)] border-emerald-500/30',
        warning:
          'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-amber-500/30',
        danger:
          'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-red-500/30',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-white/55 dark:bg-slate-900/50 backdrop-blur-xs px-3.5 py-2 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:bg-white/85 dark:focus:bg-slate-900/80 focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[var(--status-danger)]',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export interface NumericTextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value: number | undefined;
  onValueChange: (value: number) => void;
  integer?: boolean;
  allowNegative?: boolean;
  blankZero?: boolean;
  min?: number;
  max?: number;
}

export const NumericTextInput = React.forwardRef<HTMLInputElement, NumericTextInputProps>(
  (
    {
      value,
      onValueChange,
      integer = false,
      allowNegative = false,
      blankZero = false,
      min = allowNegative ? -Infinity : 0,
      max,
      onBlur,
      onFocus,
      ...props
    },
    ref
  ) => {
    const formatIdle = React.useCallback(
      (v: number | undefined) => {
        if (v === undefined || !Number.isFinite(v)) return blankZero ? '' : '0';
        if (blankZero && v === 0) return '';
        return String(v);
      },
      [blankZero]
    );
    const [focused, setFocused] = React.useState(false);
    const [draft, setDraft] = React.useState(() => formatIdle(value));

    React.useEffect(() => {
      if (!focused) {
        setDraft(formatIdle(value));
      }
    }, [value, focused, formatIdle]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const cleaned = e.target.value.replace(/[,\s]/g, '');
      const pattern = integer
        ? allowNegative
          ? /^-?\d*$/
          : /^\d*$/
        : allowNegative
        ? /^-?\d*\.?\d*$/
        : /^\d*\.?\d*$/;
      if (!pattern.test(cleaned)) return;

      setDraft(cleaned);
      if (cleaned === '' || cleaned === '.' || cleaned === '-' || cleaned === '-.') {
        onValueChange(Number.isFinite(min) ? Math.max(0, min) : 0);
        return;
      }
      let num = Number(cleaned);
      if (!Number.isFinite(num)) return;
      if (num < min) num = min;
      if (max !== undefined && num > max) num = max;
      onValueChange(num);
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setFocused(true);
      setDraft(value !== undefined && Number.isFinite(value) && value !== 0 ? String(value) : '');
      onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setFocused(false);
      let num = Number(draft.replace(/[,\s]/g, ''));
      if (!Number.isFinite(num) || draft === '' || draft === '.' || draft === '-' || draft === '-.') {
        num = Number.isFinite(min) ? Math.max(0, min) : 0;
      }
      if (num < min) num = min;
      if (max !== undefined && num > max) num = max;
      setDraft(blankZero && num === 0 ? '' : String(num));
      onValueChange(num);
      onBlur?.(e);
    };

    return (
      <Input
        ref={ref}
        type="text"
        inputMode={integer ? 'numeric' : 'decimal'}
        autoComplete="off"
        value={focused ? draft : formatIdle(value)}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        {...props}
      />
    );
  }
);
NumericTextInput.displayName = 'NumericTextInput';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-white/55 dark:bg-slate-900/50 backdrop-blur-xs px-3.5 py-2 text-base sm:text-sm text-[var(--text-primary)] transition-colors focus:bg-white/85 dark:focus:bg-slate-900/80 focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-20 w-full rounded-lg border border-[var(--border-strong)] bg-white/55 dark:bg-slate-900/50 backdrop-blur-xs px-3 py-2 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:bg-white/85 dark:focus:bg-slate-900/80 focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        'text-sm font-medium text-[var(--text-secondary)] leading-snug',
        className
      )}
      {...props}
    />
  );
}
