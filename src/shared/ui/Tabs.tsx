import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
  stepNumber?: string | number;
  icon?: React.ReactNode;
}

interface TabsProps<T extends string> {
  tabs: readonly TabOption<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
  ariaLabel: string;
  variant?: 'steps' | 'pills';
  className?: string;
}

/**
 * Accessible segmented / numbered-step tablist preserving PropValue's active charcoal pill style.
 */
export function Tabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
  variant = 'pills',
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        variant === 'steps'
          ? 'grid grid-cols-2 sm:grid-cols-4 gap-2 w-full'
          : 'flex flex-wrap items-center gap-1.5',
        className
      )}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'btn-pill-animated flex items-center justify-center gap-1.5 rounded-xl font-semibold whitespace-nowrap cursor-pointer transition-all',
              variant === 'steps'
                ? 'px-2 py-2.5 text-[11px] sm:text-xs'
                : 'px-3 py-1.5 text-xs',
              active
                ? 'bg-[var(--brand-charcoal)] text-white shadow-sm'
                : 'bg-[var(--surface-card)]/90 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            {tab.stepNumber !== undefined && (
              <span
                className={cn(
                  'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                )}
              >
                {tab.stepNumber}
              </span>
            )}
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center justify-center rounded-full px-1.5 py-0.2 text-[10px] font-mono-num',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
