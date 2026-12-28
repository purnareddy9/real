import { cn } from '@/lib/utils';

interface LoadingFallbackProps {
  label?: string;
  className?: string;
}

/**
 * Lightweight glassmorphic loading placeholder for lazy-loaded feature modules.
 */
export function LoadingFallback({
  label = 'Loading module…',
  className,
}: LoadingFallbackProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'glass-panel rounded-3xl p-6 sm:p-8 space-y-4 animate-pulse',
        className
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2 flex-1">
          <div className="h-3 w-32 rounded-full bg-[var(--surface-muted)]" />
          <div className="h-6 w-56 rounded-xl bg-[var(--surface-muted)]" />
        </div>
        <div className="h-9 w-28 rounded-full bg-[var(--surface-muted)]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-24 rounded-2xl bg-[var(--surface-muted)]" />
        <div className="h-24 rounded-2xl bg-[var(--surface-muted)]" />
        <div className="h-24 rounded-2xl bg-[var(--surface-muted)]" />
      </div>
      <span className="visually-hidden">{label}</span>
    </div>
  );
}
