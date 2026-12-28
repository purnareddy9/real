import * as React from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'glass-tile rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center space-y-2',
        className
      )}
    >
      {icon && <div className="flex justify-center text-[var(--text-muted)]">{icon}</div>}
      {title && <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>}
      <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">{description}</p>
      {action && <div className="pt-1 flex justify-center">{action}</div>}
    </div>
  );
}
