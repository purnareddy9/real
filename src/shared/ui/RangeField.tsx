import * as React from 'react';
import { cn } from '@/lib/utils';
import { NumericTextInput } from '@/components/ui/primitives';

export function buildRangeStyle(value: number, min: number, max: number): React.CSSProperties {
  const pct = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return {
    background: `linear-gradient(90deg, var(--brand-charcoal) 0%, var(--brand-primary) ${pct}%, rgba(148,163,184,0.28) ${pct}%)`,
  };
}

interface RangeFieldProps {
  id: string;
  label: string;
  rightMeta?: React.ReactNode;
  value: number;
  sliderValue?: number;
  onValueChange: (value: number) => void;
  onSliderChange?: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  sliderAriaLabel: string;
  integer?: boolean;
  blankZero?: boolean;
  placeholder?: string;
  helperText?: React.ReactNode;
  className?: string;
}

/**
 * Paired NumericTextInput + visual range slider used across calculator controls.
 */
export function RangeField({
  id,
  label,
  rightMeta,
  value,
  sliderValue,
  onValueChange,
  onSliderChange,
  min,
  max,
  step = 1,
  sliderAriaLabel,
  integer = false,
  blankZero = false,
  placeholder,
  helperText,
  className,
}: RangeFieldProps) {
  const currentSlider = sliderValue ?? value;
  const clampedSlider = Math.min(max, Math.max(min, Number.isFinite(currentSlider) ? currentSlider : min));

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between text-xs gap-2">
        <label htmlFor={id} className="font-medium text-[var(--text-secondary)]">
          {label}
        </label>
        {rightMeta !== undefined && (
          <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)]">
            {rightMeta}
          </span>
        )}
      </div>

      <NumericTextInput
        id={id}
        integer={integer}
        blankZero={blankZero}
        placeholder={placeholder}
        value={value}
        onValueChange={onValueChange}
      />

      <input
        aria-label={sliderAriaLabel}
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedSlider}
        onChange={(e) => (onSliderChange ?? onValueChange)(Number(e.target.value))}
        style={buildRangeStyle(clampedSlider, min, max)}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
      />

      {helperText !== undefined && (
        <span className="block text-[11px] text-[var(--text-muted)]">{helperText}</span>
      )}
    </div>
  );
}
