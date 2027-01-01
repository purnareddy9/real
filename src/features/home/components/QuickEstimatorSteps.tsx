import * as React from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Wallet } from 'lucide-react';
import { computeSection194IaTds } from '@/engine/loanCalculator';
import type { FundingAccountsSummary } from '@/services/fundingAccountsService';
import type { SimpleTab } from '@/components/layout/AppShell';
import type { CurrencyFormatterHelpers } from '@/shared/hooks/useCurrencyFormatter';
import {
  Button,
  Input,
  NumericTextInput,
  RangeField,
  Select,
  buildRangeStyle,
} from '@/shared/ui';
import type {
  EstimatorTab,
  QuickEstimateCalculated,
  QuickEstimateInputs,
  QuickExtraExpense,
} from '@/features/home/quickEstimatorAdapter';

interface QuickEstimatorStepsProps {
  activeTab: EstimatorTab;
  inputs: QuickEstimateInputs;
  calc: QuickEstimateCalculated;
  formatter: CurrencyFormatterHelpers;
  accountsSummary: FundingAccountsSummary;
  onUpdateField: <K extends keyof QuickEstimateInputs>(
    key: K,
    value: QuickEstimateInputs[K]
  ) => void;
  onAddExtraExpense: () => void;
  onUpdateExtraExpense: (id: string, patch: Partial<QuickExtraExpense>) => void;
  onRemoveExtraExpense: (id: string) => void;
  onNavigateTab: (tab: SimpleTab) => void;
  onSelectStep: (tab: EstimatorTab) => void;
}

const STEP_SEQUENCE: readonly { id: EstimatorTab; shortLabel: string }[] = [
  { id: 'basics', shortLabel: 'Property Basics' },
  { id: 'addons', shortLabel: 'Add-on Charges' },
  { id: 'taxes', shortLabel: 'Taxes & Reg' },
  { id: 'loan', shortLabel: 'Loan & Cash' },
];

export const QuickEstimatorSteps = React.memo(function QuickEstimatorSteps({
  activeTab,
  inputs,
  calc,
  formatter,
  accountsSummary,
  onUpdateField,
  onAddExtraExpense,
  onUpdateExtraExpense,
  onRemoveExtraExpense,
  onNavigateTab,
  onSelectStep,
}: QuickEstimatorStepsProps) {
  const { currency, symbol, fmt, toInputDisplay, fromInputDisplay } = formatter;
  const amenitiesStepLabel = currency === 'INR' ? '₹50k' : fmt(50000);
  const activeStepIdx = STEP_SEQUENCE.findIndex((s) => s.id === activeTab);
  const prevStep = activeStepIdx > 0 ? STEP_SEQUENCE[activeStepIdx - 1] : null;
  const nextStep =
    activeStepIdx >= 0 && activeStepIdx < STEP_SEQUENCE.length - 1
      ? STEP_SEQUENCE[activeStepIdx + 1]
      : null;

  const stepScrollRef = React.useRef<HTMLDivElement | null>(null);
  const touchStartRef = React.useRef<{ x: number; y: number; ignore: boolean } | null>(null);
  const [dragOffsetX, setDragOffsetX] = React.useState(0);

  React.useEffect(() => {
    if (stepScrollRef.current) {
      stepScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    const isInteractive =
      tag === 'input' ||
      tag === 'select' ||
      tag === 'textarea' ||
      Boolean(target?.closest('button, input, select, a'));
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, ignore: isInteractive };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    if (!start || start.ignore) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      const canDragDir = (dx < 0 && Boolean(nextStep)) || (dx > 0 && Boolean(prevStep));
      const limit = canDragDir ? 64 : 20;
      setDragOffsetX(Math.max(-limit, Math.min(limit, dx * 0.45)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setDragOffsetX(0);
    if (!start || start.ignore) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    if (dx < 0 && nextStep) {
      onSelectStep(nextStep.id);
    } else if (dx > 0 && prevStep) {
      onSelectStep(prevStep.id);
    }
  };
  const amenitiesStepFullLabel = currency === 'INR' ? '₹50,000' : fmt(50000);
  const amenitiesPresets = [
    { label: currency === 'INR' ? '₹4 Lakh' : fmt(400000), value: 400000 },
    { label: currency === 'INR' ? '₹6 Lakh' : fmt(600000), value: 600000 },
    { label: currency === 'INR' ? '₹8 Lakh' : fmt(800000), value: 800000 },
    { label: currency === 'INR' ? '₹10 Lakh' : fmt(1000000), value: 1000000 },
  ];

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartRef.current = null;
        setDragOffsetX(0);
      }}
      style={dragOffsetX !== 0 ? { transform: `translate3d(${dragOffsetX}px, 0, 0)` } : undefined}
      className="touch-pan-y space-y-3 transition-transform duration-150 ease-out"
    >
      <div
        key={activeTab}
        ref={stepScrollRef}
        data-testid="estimator-step-scroll"
        className="estimator-tab-panel h-[min(350px,48dvh)] sm:h-[min(395px,54dvh)] overflow-y-auto overscroll-auto rounded-2xl"
      >
        {/* Tab 1: Property Basics (Super Built-up Area, Base Price, Amenities) */}
        {activeTab === 'basics' && (
          <div className="glass-tile min-h-full grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl p-4">
          <RangeField
            id="home-sft"
            label="Super Built-up Area"
            rightMeta={<span className="text-[var(--text-muted)]">sq ft</span>}
            integer
            blankZero
            placeholder="e.g. 1350"
            value={inputs.flatSizeSft}
            onValueChange={(v) => onUpdateField('flatSizeSft', Math.max(0, v))}
            min={0}
            max={4000}
            step={25}
            sliderAriaLabel="Flat size slider"
          />

          <RangeField
            id="home-rate"
            label={`Base Price (${currency}/sq.ft)`}
            rightMeta={fmt(calc.basicCost)}
            integer={currency === 'INR'}
            blankZero
            placeholder={currency === 'INR' ? 'e.g. 6800' : 'e.g. 73'}
            value={toInputDisplay(inputs.baseRatePerSft)}
            sliderValue={inputs.baseRatePerSft}
            onValueChange={(v) => onUpdateField('baseRatePerSft', fromInputDisplay(v))}
            onSliderChange={(v) => onUpdateField('baseRatePerSft', v)}
            min={0}
            max={18000}
            step={50}
            sliderAriaLabel="Base rate slider"
          />

          <div className="sm:col-span-2 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label htmlFor="home-amenities" className="font-medium text-[var(--text-secondary)]">
                Amenities &amp; Car Parking ({currency})
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateField(
                      'amenitiesAndParking',
                      Math.max(0, inputs.amenitiesAndParking - 50000)
                    )
                  }
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                >
                  −{amenitiesStepLabel}
                </button>
                <span className="font-mono-num text-xs font-bold text-[#4f5ce3]">
                  {fmt(calc.amenities)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateField(
                      'amenitiesAndParking',
                      Math.min(3000000, inputs.amenitiesAndParking + 50000)
                    )
                  }
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] cursor-pointer"
                >
                  +{amenitiesStepLabel}
                </button>
              </div>
            </div>
            <NumericTextInput
              id="home-amenities"
              integer={currency === 'INR'}
              blankZero
              placeholder={currency === 'INR' ? 'e.g. 600000' : 'e.g. 6438'}
              value={toInputDisplay(inputs.amenitiesAndParking)}
              onValueChange={(v) => onUpdateField('amenitiesAndParking', fromInputDisplay(v))}
            />
            <input
              aria-label="Amenities and car parking slider"
              type="range"
              min={0}
              max={2000000}
              step={50000}
              value={Math.min(2000000, Math.max(0, inputs.amenitiesAndParking))}
              onChange={(e) => onUpdateField('amenitiesAndParking', Number(e.target.value))}
              style={buildRangeStyle(inputs.amenitiesAndParking, 0, 2000000)}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {amenitiesPresets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onUpdateField('amenitiesAndParking', preset.value)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      inputs.amenitiesAndParking === preset.value
                        ? 'bg-[#1f242b] text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                ±{amenitiesStepFullLabel} slider step · Counted in Package (A)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Add-on Charges (Floor #, Floor Rise Start, Floor Rising, Facing, Area-Based Corpus/Maint & + Add Expense) */}
      {activeTab === 'addons' && (
        <div className="glass-tile min-h-full space-y-4 rounded-2xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="home-floor" className="font-semibold text-[var(--text-primary)]">
                  Floor Number
                </label>
                <span className="text-[11px] font-semibold text-[#4f5ce3]">
                  Floor #{inputs.floorNumber}
                </span>
              </div>
              <NumericTextInput
                id="home-floor"
                integer
                max={60}
                value={inputs.floorNumber}
                onValueChange={(v) => onUpdateField('floorNumber', Math.max(0, v))}
              />
              <input
                aria-label="Floor number slider"
                type="range"
                min={0}
                max={40}
                step={1}
                value={Math.min(40, Math.max(0, inputs.floorNumber))}
                onChange={(e) => onUpdateField('floorNumber', Number(e.target.value))}
                style={buildRangeStyle(inputs.floorNumber, 0, 40)}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="home-floor-start"
                  className="font-semibold text-[var(--text-primary)]"
                >
                  Floor Rise Starts From Floor
                </label>
                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  {calc.chargeableFloors} chg. fl.
                </span>
              </div>
              <NumericTextInput
                id="home-floor-start"
                integer
                max={40}
                value={inputs.floorRiseStartsFromFloor}
                onValueChange={(v) =>
                  onUpdateField('floorRiseStartsFromFloor', Math.max(1, v))
                }
              />
              <input
                aria-label="Floor rise starts from slider"
                type="range"
                min={1}
                max={20}
                step={1}
                value={Math.min(20, Math.max(1, inputs.floorRiseStartsFromFloor))}
                onChange={(e) =>
                  onUpdateField('floorRiseStartsFromFloor', Number(e.target.value))
                }
                style={buildRangeStyle(inputs.floorRiseStartsFromFloor, 1, 20)}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[4, 5, 6].map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => onUpdateField('floorRiseStartsFromFloor', fl)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      inputs.floorRiseStartsFromFloor === fl
                        ? 'bg-[#1f242b] text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Starts Fl. {fl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="home-rise" className="font-semibold text-[var(--text-primary)]">
                  Floor Rising Charges ({currency}/sft/floor)
                </label>
                <span className="font-mono-num text-[11px] font-bold text-[#4f5ce3]">
                  {fmt(calc.floorRiseCost)}
                </span>
              </div>
              <NumericTextInput
                id="home-rise"
                integer={currency === 'INR'}
                value={toInputDisplay(inputs.floorRisePerSftPerFloor)}
                onValueChange={(v) =>
                  onUpdateField('floorRisePerSftPerFloor', fromInputDisplay(v))
                }
              />
              <input
                aria-label="Floor rise slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.min(100, Math.max(0, inputs.floorRisePerSftPerFloor))}
                onChange={(e) =>
                  onUpdateField('floorRisePerSftPerFloor', Number(e.target.value))
                }
                style={buildRangeStyle(inputs.floorRisePerSftPerFloor, 0, 100)}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="home-facing" className="font-semibold text-[var(--text-primary)]">
                  Floor East / Facing ({currency}/sft)
                </label>
                <span className="font-mono-num text-[11px] font-bold text-[#4f5ce3]">
                  {fmt(calc.facingCost)}
                </span>
              </div>
              <NumericTextInput
                id="home-facing"
                integer={currency === 'INR'}
                value={toInputDisplay(inputs.facingPerSft)}
                onValueChange={(v) => onUpdateField('facingPerSft', fromInputDisplay(v))}
              />
              <input
                aria-label="Floor facing slider"
                type="range"
                min={0}
                max={500}
                step={50}
                value={Math.min(500, Math.max(0, inputs.facingPerSft))}
                onChange={(e) => onUpdateField('facingPerSft', Number(e.target.value))}
                style={buildRangeStyle(inputs.facingPerSft, 0, 500)}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
              />
              <span className="block text-[11px] text-[var(--text-muted)]">
                ±{fmt(50)}/sft drag step ({calc.sft} SFT × {fmt(inputs.facingPerSft)})
              </span>
            </div>

            {/* Area-based Corpus Fund */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="home-corpus-rate"
                  className="font-semibold text-[var(--text-primary)]"
                >
                  Corpus Fund ({currency}/sq.ft)
                </label>
                <span className="font-mono-num text-[11px] font-bold text-[#4f5ce3]">
                  {fmt(calc.corpusAmount)}
                </span>
              </div>
              <NumericTextInput
                id="home-corpus-rate"
                integer={currency === 'INR'}
                value={toInputDisplay(inputs.corpusPerSft)}
                onValueChange={(v) => onUpdateField('corpusPerSft', fromInputDisplay(v))}
              />
              <input
                aria-label="Corpus rate per sq ft slider"
                type="range"
                min={0}
                max={150}
                step={10}
                value={Math.min(150, Math.max(0, inputs.corpusPerSft))}
                onChange={(e) => onUpdateField('corpusPerSft', Number(e.target.value))}
                style={buildRangeStyle(inputs.corpusPerSft, 0, 150)}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
              />
              <span className="block text-[11px] text-[var(--text-muted)]">
                Auto-calculated: {calc.sft} SFT × {fmt(inputs.corpusPerSft)}/sft
              </span>
            </div>

            {/* Area-based Maintenance (per sft per month × months) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="home-maint-rate"
                  className="font-semibold text-[var(--text-primary)]"
                >
                  Maintenance ({currency}/sft/mo × Months)
                </label>
                <span className="font-mono-num text-[11px] font-bold text-[#4f5ce3]">
                  {fmt(calc.maintenanceAmount)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <NumericTextInput
                  id="home-maint-rate"
                  placeholder={`${symbol}/sft/mo`}
                  value={toInputDisplay(inputs.maintenancePerSftPerMonth)}
                  onValueChange={(v) =>
                    onUpdateField('maintenancePerSftPerMonth', fromInputDisplay(v))
                  }
                />
                <NumericTextInput
                  aria-label="Maintenance months"
                  integer
                  placeholder="Months"
                  value={inputs.maintenanceMonths}
                  onValueChange={(v) =>
                    onUpdateField('maintenanceMonths', Math.max(0, v))
                  }
                />
              </div>
              <span className="block text-[11px] text-[var(--text-muted)]">
                Auto: {calc.sft} SFT × {fmt(inputs.maintenancePerSftPerMonth)} ×{' '}
                {inputs.maintenanceMonths}m (set 0 if not known)
              </span>
            </div>
          </div>

          {/* Add Extra Expense Builder */}
          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Additional Handover / Custom Expenses
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAddExtraExpense}
                className="rounded-full"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Expense
              </Button>
            </div>

            {inputs.extraExpenses.map((exp, idx) => (
              <div
                key={exp.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/70 p-2.5"
              >
                <div className="sm:col-span-5">
                  <Input
                    aria-label={`Expense ${idx + 1} name`}
                    placeholder="Expense name (e.g. Piped Gas)"
                    value={exp.name}
                    onChange={(e) =>
                      onUpdateExtraExpense(exp.id, { name: e.target.value })
                    }
                    className="min-h-9 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Select
                    aria-label={`Expense ${idx + 1} section`}
                    value={exp.section}
                    onChange={(e) =>
                      onUpdateExtraExpense(exp.id, {
                        section: e.target.value as 'section_c' | 'section_d',
                      })
                    }
                    className="min-h-9 text-xs"
                  >
                    <option value="section_c">Sec C (Corpus/Maint)</option>
                    <option value="section_d">Sec D (Doc/Utility)</option>
                  </Select>
                </div>
                <div className="sm:col-span-3">
                  <NumericTextInput
                    aria-label={`Expense ${idx + 1} amount`}
                    integer={currency === 'INR'}
                    placeholder={`Amount (${currency})`}
                    value={toInputDisplay(exp.amount)}
                    onValueChange={(v) =>
                      onUpdateExtraExpense(exp.id, { amount: fromInputDisplay(v) })
                    }
                    className="min-h-9 text-xs"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onRemoveExtraExpense(exp.id)}
                    aria-label={`Remove expense ${idx + 1}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Taxes & Registration */}
      {activeTab === 'taxes' && (
        <div className="glass-tile min-h-full grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="home-gst" className="font-semibold text-[var(--text-primary)]">
                GST Rate (%)
              </label>
              <span className="font-mono-num text-[11px] font-bold text-[#4f5ce3]">
                {fmt(calc.gstAmount)}
              </span>
            </div>
            <NumericTextInput
              id="home-gst"
              max={28}
              value={inputs.gstPercent}
              onValueChange={(v) => onUpdateField('gstPercent', Math.max(0, v))}
            />
            <input
              aria-label="GST rate slider"
              type="range"
              min={0}
              max={18}
              step={0.5}
              value={Math.min(18, Math.max(0, inputs.gstPercent))}
              onChange={(e) => onUpdateField('gstPercent', Number(e.target.value))}
              style={buildRangeStyle(inputs.gstPercent, 0, 18)}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
            />
            <div className="flex flex-wrap gap-1.5">
              {[0, 5, 12].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onUpdateField('gstPercent', r)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    inputs.gstPercent === r
                      ? 'bg-[#1f242b] text-white'
                      : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  {r}% {r === 0 ? 'OC Ready' : r === 5 ? 'Standard' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="home-reg" className="font-semibold text-[var(--text-primary)]">
                Stamp Duty &amp; Registration (%)
              </label>
              <span className="font-mono-num text-[11px] font-bold text-[#1f3a5f] dark:text-[#7fd4e8]">
                {fmt(calc.regAmount)}
              </span>
            </div>
            <NumericTextInput
              id="home-reg"
              max={20}
              value={inputs.regPercent}
              onValueChange={(v) => onUpdateField('regPercent', Math.max(0, v))}
            />
            <input
              aria-label="Registration percentage slider"
              type="range"
              min={4}
              max={12}
              step={0.1}
              value={Math.min(12, Math.max(4, inputs.regPercent))}
              onChange={(e) => onUpdateField('regPercent', Number(e.target.value))}
              style={buildRangeStyle(inputs.regPercent, 4, 12)}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '7.5% Std', value: 7.5 },
                { label: '7.6% (+0.1%)', value: 7.6 },
                { label: '8.0% (+0.5%)', value: 8 },
              ].map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onUpdateField('regPercent', preset.value)}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    Math.abs(inputs.regPercent - preset.value) < 0.01
                      ? 'bg-[#1f242b] text-white'
                      : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  onUpdateField(
                    'regPercent',
                    Math.min(20, Number((inputs.regPercent + 0.5).toFixed(1)))
                  )
                }
                className="rounded-full border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-semibold text-[#4f5ce3] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                +0.5%
              </button>
            </div>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="home-tax-base"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Tax Calculation Base
            </label>
            <Select
              id="home-tax-base"
              value={inputs.gstAppliesTo}
              onChange={(e) =>
                onUpdateField(
                  'gstAppliesTo',
                  e.target.value as 'base_only' | 'base_plus_amenities_rise'
                )
              }
            >
              <option value="base_plus_amenities_rise">
                Basic + Floor Rise + Facing + Amenities (Standard Cost Sheet)
              </option>
              <option value="base_only">Basic Cost Only</option>
            </Select>
          </div>

          {calc.basicPackageA > 0 && (() => {
            const tdsInfo = computeSection194IaTds(calc.basicPackageA);
            return (
              <div className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/85 px-3.5 py-2.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Sec 194-IA Property TDS (1% · Form 26QB)
                  </span>
                  {tdsInfo.applicable ? (
                    <span className="font-mono-num font-bold text-[#4f5ce3]">
                      {fmt(tdsInfo.tdsAmount)} (Net to Seller: {fmt(tdsInfo.netToSellerAfterTds)})
                    </span>
                  ) : (
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">
                      Not applicable (&lt; ₹50L property value)
                    </span>
                  )}
                </div>
                {tdsInfo.applicable && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Applies when property consideration is ≥ ₹50L (even if bank loan is ≤ ₹50L). Deduct 1% from builder/seller payment (not an extra cost) &amp; deposit via Form 26QB within 30 days — banks don&apos;t auto-deduct TDS.
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Tab 4: Loan & Cash Check */}
      {activeTab === 'loan' && (
        <div className="glass-tile min-h-full space-y-4 rounded-2xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="home-ltv" className="block text-xs font-semibold text-[var(--text-primary)]">
                Bank Loan LTV (%)
              </label>
              <NumericTextInput
                id="home-ltv"
                integer
                max={90}
                value={inputs.ltvPercent}
                onValueChange={(v) => onUpdateField('ltvPercent', Math.min(90, Math.max(0, v)))}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="home-roi" className="block text-xs font-semibold text-[var(--text-primary)]">
                Interest (% p.a.)
              </label>
              <NumericTextInput
                id="home-roi"
                max={20}
                value={inputs.interestRatePercent}
                onValueChange={(v) => onUpdateField('interestRatePercent', Math.max(1, v))}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="home-tenure"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Tenure (Years)
              </label>
              <NumericTextInput
                id="home-tenure"
                integer
                max={35}
                value={inputs.tenureYears}
                onValueChange={(v) => onUpdateField('tenureYears', Math.max(1, v))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#1f242b] p-3 text-white">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-300">
                Monthly EMI
              </span>
              <span className="font-mono-num text-lg font-bold">{fmt(calc.monthlyEmi)}</span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Bank Loan ({inputs.ltvPercent}%)
              </span>
              <span className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                {fmt(calc.bankLoan)}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Upfront Cash Needed
              </span>
              <span className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                {fmt(calc.totalUpfrontCashNeeded)}
              </span>
            </div>
          </div>

          {(calc.basicPackageA >= 5000000 || calc.bankLoan >= 5000000) && (() => {
            const tdsInfo = computeSection194IaTds(calc.basicPackageA || calc.bankLoan);
            return (
              <div className="rounded-xl border border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2 text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-[var(--text-primary)]">Sec 194-IA TDS (Form 26QB):</strong>{' '}
                  Withhold <strong>{fmt(tdsInfo.tdsAmount)} (1%)</strong> from seller/builder payments (applies when property ≥ ₹50L; not an extra price).
                </span>
                <span className="font-mono-num font-semibold text-[#4f5ce3]">
                  Seller 99%: {fmt(tdsInfo.netToSellerAfterTds)}
                </span>
              </div>
            );
          })()}

          {accountsSummary.grossBalance === 0 && accountsSummary.totalAlreadyPaid === 0 ? (
            <div className="slate-dark-summary rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7fd4e8]">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                    New User? Unlock Cash Gap Analysis
                  </span>
                  <p className="font-editorial text-base font-medium text-white">
                    See how much cash you need vs your bank balance
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Add your savings accounts, FDs, mutual funds &amp; already-paid token once—PropValue
                    automatically subtracts paid tokens and calculates if this flat is manageable or needs extra cash.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/15">
                <span className="font-mono-num text-[11px] text-slate-200">
                  Required upfront:{' '}
                  <strong className="text-white">{fmt(calc.totalUpfrontCashNeeded)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('accounts')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#1f242b] hover:bg-slate-100 cursor-pointer"
                >
                  + Add My Bank Balance &amp; Token →
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl border px-3.5 py-3 text-xs space-y-1.5 ${
                calc.extraCashNeeded > 0
                  ? 'border-rose-300/80 bg-rose-50/75 dark:bg-rose-950/30'
                  : 'border-emerald-300/80 bg-emerald-50/75 dark:bg-emerald-950/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Synced from <strong>My Account Balance</strong>:{' '}
                  <strong className="font-mono-num">{fmt(accountsSummary.usableCash)}</strong> ready
                  {accountsSummary.totalAlreadyPaid > 0 && (
                    <>
                      {' '}
                      ·{' '}
                      <strong className="font-mono-num text-[#4f5ce3]">
                        {fmt(accountsSummary.totalAlreadyPaid)}
                      </strong>{' '}
                      token paid
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('accounts')}
                  className="font-semibold text-[#4f5ce3] hover:underline cursor-pointer"
                >
                  Update Balances →
                </button>
              </div>
              <div className="font-mono-num font-bold">
                {calc.extraCashNeeded > 0 ? (
                  <span className="text-[var(--status-danger)]">
                    Extra Cash Needed after Token &amp; Savings: {fmt(calc.extraCashNeeded)}
                  </span>
                ) : (
                  <span className="text-[var(--status-success)]">
                    Fully Manageable (+{fmt(calc.cashSurplus)} surplus remaining)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Bottom Step Navigation Footer: sticky & anchored cleanly; overscroll-auto lets inner scroll chain to page */}
      <div className="sticky bottom-20 sm:bottom-2 z-20 space-y-1">
        <div
          data-testid="estimator-step-footer"
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/92 backdrop-blur-md shadow-xs px-3 py-2 text-xs"
        >
          <button
            type="button"
            disabled={!prevStep}
            onClick={() => prevStep && onSelectStep(prevStep.id)}
            aria-label={prevStep ? `Previous step: ${prevStep.shortLabel}` : 'Start of steps'}
            className="justify-self-start inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 sm:px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{prevStep ? prevStep.shortLabel : 'Start'}</span>
            <span className="sm:hidden">{prevStep ? 'Prev' : 'Start'}</span>
          </button>

          <div
            className="justify-self-center flex items-center gap-1.5"
            aria-label="Estimator Step Progress"
          >
            {STEP_SEQUENCE.map((step, idx) => {
              const active = idx === activeStepIdx;
              return (
                <button
                  key={`est-dot-${step.id}`}
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  aria-label={`Jump to ${step.shortLabel}`}
                  aria-current={active ? 'step' : undefined}
                  title={step.shortLabel}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    active ? 'w-5 bg-[#4f5ce3]' : 'w-2 bg-slate-300 dark:bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              );
            })}
            <span className="ml-1 text-[11px] font-mono-num text-[var(--text-muted)]">
              {activeStepIdx + 1}/{STEP_SEQUENCE.length}
            </span>
          </div>

          {nextStep ? (
            <button
              type="button"
              onClick={() => onSelectStep(nextStep.id)}
              aria-label={`Next step: ${nextStep.shortLabel}`}
              className="justify-self-end inline-flex items-center gap-1 rounded-full bg-[#1f242b] px-3 sm:px-3.5 py-1.5 font-semibold text-white hover:bg-[#333c48] cursor-pointer transition-colors whitespace-nowrap"
            >
              <span className="hidden sm:inline">Next: {nextStep.shortLabel}</span>
              <span className="sm:hidden">Next</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectStep('basics')}
              aria-label="Back to Property Basics"
              className="justify-self-end inline-flex items-center gap-1 rounded-full border border-[#4f5ce3]/35 bg-[#4f5ce3]/10 px-2.5 sm:px-3 py-1.5 font-semibold text-[#4f5ce3] hover:bg-[#4f5ce3]/15 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span className="hidden sm:inline">Back to Basics</span>
              <span className="sm:hidden">Basics</span>
            </button>
          )}
        </div>
        <p className="sm:hidden text-center text-[10px] text-[var(--text-muted)]">
          Swipe left or right to switch steps · Next: {nextStep ? nextStep.shortLabel : 'Back to Basics'}
        </p>
      </div>
    </div>
  );
});
