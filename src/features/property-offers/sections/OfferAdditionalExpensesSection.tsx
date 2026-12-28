import * as React from 'react';
import { Controller, type FieldArrayWithId, type UseFieldArrayAppend, type UseFieldArrayRemove } from 'react-hook-form';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import type { ExpenseCategory } from '@/types/property';
import { EXPENSE_TEMPLATES, createEmptyExpense } from '@/data/defaults';
import { resolveExpenseCostSheetSection } from '@/services/costSheetBuilder';
import { roundCurrency } from '@/utils/formatters';
import type { PropertyOfferFormValues } from '@/validation/propertySchema';
import { Badge, Button, Input, Label, NumericTextInput, Select } from '@/shared/ui';
import { CollapsibleSection } from '@/features/property-offers/components/CollapsibleSection';
import type { OfferFormSectionBaseProps } from '@/features/property-offers/sections/offerFormTypes';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Corpus & Maintenance',
  'Utilities & Connections',
  'Legal & Documentation',
  'Handover & Association',
  'Other',
];

interface OfferAdditionalExpensesSectionProps extends OfferFormSectionBaseProps {
  visible: boolean;
  expenseFields: FieldArrayWithId<PropertyOfferFormValues, 'additionalExpenses', 'id'>[];
  appendExpense: UseFieldArrayAppend<PropertyOfferFormValues, 'additionalExpenses'>;
  removeExpense: UseFieldArrayRemove;
}

export function OfferAdditionalExpensesSection({
  visible,
  form,
  watchedValues,
  liveBreakdown,
  currency,
  fmt,
  expenseFields,
  appendExpense,
  removeExpense,
}: OfferAdditionalExpensesSectionProps) {
  const { register, control, setValue } = form;
  const [selectedTemplate, setSelectedTemplate] = React.useState(EXPENSE_TEMPLATES[0].name);

  const handleAddTemplateExpense = () => {
    const tpl = EXPENSE_TEMPLATES.find((t) => t.name === selectedTemplate);
    if (!tpl) return;
    appendExpense(
      createEmptyExpense({
        name: tpl.name,
        category: tpl.category,
        requirement: tpl.requirement,
        calculationType: tpl.calculationType ?? 'fixed',
        costSheetSection: tpl.costSheetSection ?? 'section_c',
        ratePerSft: 0,
        months: tpl.calculationType === 'per_sft_months' ? 24 : 0,
        notes: tpl.notes,
        amount: 0,
        includedInQuotedPrice: false,
      })
    );
  };

  return (
    <div className={visible ? 'space-y-4' : 'hidden'}>
      {/* F. Additional Charges & Handover Expenses */}
      <CollapsibleSection
        title="F. Additional Charges & Handover Expenses"
        subtitle="Corpus fund (per SFT), maintenance (per SFT × months), documentation, water & handover charges"
        icon={Sparkles}
        defaultOpen={true}
        badge={fmt(liveBreakdown.otherExpenses.totalAdded)}
      >
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <Select
              aria-label="Common Expense Template"
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="flex-1"
            >
              {EXPENSE_TEMPLATES.map((tpl) => (
                <option key={tpl.name} value={tpl.name}>
                  {tpl.name} ({tpl.category})
                </option>
              ))}
            </Select>
            <Button type="button" variant="secondary" onClick={handleAddTemplateExpense}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add From Template
            </Button>
            <Button type="button" onClick={() => appendExpense(createEmptyExpense())}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Expense
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-1">
              <strong>Section C</strong> (Corpus, Maint, Doc):{' '}
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                {fmt(
                  liveBreakdown.otherExpenses.items
                    .filter(
                      (e) =>
                        e.countedInTotal &&
                        !e.includedInQuotedPrice &&
                        resolveExpenseCostSheetSection(e) === 'section_c'
                    )
                    .reduce((s, e) => s + e.amount, 0)
                )}
              </span>
            </span>
            <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-1">
              <strong>Section D</strong> (Water Meter, Manjeera &amp; Utilities):{' '}
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                {fmt(
                  liveBreakdown.otherExpenses.items
                    .filter(
                      (e) =>
                        e.countedInTotal &&
                        !e.includedInQuotedPrice &&
                        resolveExpenseCostSheetSection(e) === 'section_d'
                    )
                    .reduce((s, e) => s + e.amount, 0)
                )}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Quick Add:
            </span>
            {[
              { label: '+ Corpus (₹50/SFT)', tplName: 'Corpus Fund' },
              { label: '+ Maintenance (24m)', tplName: 'Maintenance Advance' },
              { label: '+ Documentation', tplName: 'Documentation Charges' },
              { label: '+ Water Meter', tplName: 'Water Meter Charges' },
              { label: '+ Manjeera Water', tplName: 'Manjeera Water Charges' },
            ].map((q) => {
              const tpl = EXPENSE_TEMPLATES.find((t) =>
                t.name.toLowerCase().includes(q.tplName.toLowerCase().split(' ')[0])
              );
              if (!tpl) return null;
              return (
                <button
                  key={q.label}
                  type="button"
                  onClick={() =>
                    appendExpense(
                      createEmptyExpense({
                        name: tpl.name,
                        category: tpl.category,
                        calculationType: tpl.calculationType ?? 'fixed',
                        costSheetSection: tpl.costSheetSection ?? 'section_c',
                        ratePerSft:
                          tpl.name === 'Corpus Fund'
                            ? 50
                            : tpl.calculationType === 'per_sft_months'
                            ? 3
                            : 0,
                        months: tpl.calculationType === 'per_sft_months' ? 24 : 0,
                        notes: tpl.notes,
                        amount:
                          tpl.name.includes('Documentation')
                            ? 20000
                            : tpl.name.includes('Water Meter')
                            ? 20000
                            : tpl.name.includes('Manjeera')
                            ? 50000
                            : 0,
                        includedInQuotedPrice: false,
                      })
                    )
                  }
                  className="rounded-lg border border-dashed border-[#4f5ce3]/35 bg-[#4f5ce3]/8 hover:bg-[#4f5ce3]/10 px-2.5 py-1 text-[11px] font-semibold text-[#4f5ce3] transition-colors cursor-pointer"
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          {expenseFields.map((field, index) => {
            const rowExp = watchedValues?.additionalExpenses?.[index];
            const calcType = rowExp?.calculationType ?? 'fixed';
            const flatSft = Math.max(0, Number(watchedValues?.basicInfo?.flatSizeSft ?? 0));
            const rateVal = Math.max(0, Number(rowExp?.ratePerSft ?? 0));
            const monthsVal = Math.max(0, Number(rowExp?.months ?? 0));
            const computedRowAmount =
              calcType === 'per_sft'
                ? roundCurrency(rateVal * flatSft)
                : calcType === 'per_sft_months'
                ? roundCurrency(rateVal * monthsVal * flatSft)
                : Math.max(0, Number(rowExp?.amount ?? 0));

            return (
              <div
                key={field.id}
                className="rounded-lg border border-[var(--border-subtle)] p-3 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-4 space-y-1">
                    <Label className="text-[11px] text-[var(--text-secondary)]">Charge Name</Label>
                    <Input
                      placeholder="e.g. Corpus Fund, Maintenance"
                      aria-label="Expense Name"
                      {...register(`additionalExpenses.${index}.name`)}
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <Label className="text-[11px] text-[var(--text-secondary)]">
                      Calculation Basis
                    </Label>
                    <Select
                      aria-label="Calculation Basis"
                      {...register(`additionalExpenses.${index}.calculationType`)}
                    >
                      <option value="fixed">Fixed Amount</option>
                      <option value="per_sft">Rate / SFT (× {flatSft || 'SFT'})</option>
                      <option value="per_sft_months">Rate / SFT × Months</option>
                    </Select>
                  </div>
                  {calcType === 'fixed' ? (
                    <div className="sm:col-span-3 space-y-1">
                      <Label className="text-[11px] text-[var(--text-secondary)]">
                        Amount ({currency})
                      </Label>
                      <Controller
                        control={control}
                        name={`additionalExpenses.${index}.amount`}
                        render={({ field: f }) => (
                          <NumericTextInput
                            placeholder="Amount"
                            aria-label="Expense Amount"
                            value={f.value}
                            onValueChange={f.onChange}
                          />
                        )}
                      />
                    </div>
                  ) : calcType === 'per_sft' ? (
                    <div className="sm:col-span-3 space-y-1">
                      <Label className="text-[11px] text-[var(--text-secondary)]">
                        Rate / SFT ({currency})
                      </Label>
                      <Controller
                        control={control}
                        name={`additionalExpenses.${index}.ratePerSft`}
                        render={({ field: f }) => (
                          <NumericTextInput
                            placeholder="e.g. 50"
                            aria-label="Rate per SFT"
                            value={f.value ?? 0}
                            onValueChange={f.onChange}
                          />
                        )}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-[11px] text-[var(--text-secondary)]">Rate / SFT</Label>
                        <Controller
                          control={control}
                          name={`additionalExpenses.${index}.ratePerSft`}
                          render={({ field: f }) => (
                            <NumericTextInput
                              placeholder="e.g. 3"
                              aria-label="Rate per SFT"
                              value={f.value ?? 0}
                              onValueChange={f.onChange}
                            />
                          )}
                        />
                      </div>
                      <div className="sm:col-span-1 space-y-1">
                        <Label className="text-[11px] text-[var(--text-secondary)]">Months</Label>
                        <Controller
                          control={control}
                          name={`additionalExpenses.${index}.months`}
                          render={({ field: f }) => (
                            <NumericTextInput
                              integer
                              placeholder="24"
                              aria-label="Number of Months"
                              value={f.value ?? 0}
                              onValueChange={f.onChange}
                            />
                          )}
                        />
                      </div>
                    </>
                  )}
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-[11px] text-[var(--text-secondary)]">Requirement</Label>
                    <Select
                      aria-label="Mandatory or Optional"
                      {...register(`additionalExpenses.${index}.requirement`)}
                    >
                      <option value="mandatory">Mandatory</option>
                      <option value="optional">Optional</option>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs">
                  <div className="sm:col-span-3">
                    <Select
                      aria-label="Category"
                      className="min-h-8 py-1 text-xs"
                      {...register(`additionalExpenses.${index}.category`)}
                    >
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-3">
                    <Select
                      aria-label="Cost Sheet Section"
                      className="min-h-8 py-1 text-xs"
                      value={
                        rowExp?.costSheetSection ??
                        resolveExpenseCostSheetSection({
                          name: rowExp?.name,
                          category: rowExp?.category,
                        })
                      }
                      onChange={(e) =>
                        setValue(
                          `additionalExpenses.${index}.costSheetSection`,
                          e.target.value as 'section_c' | 'section_d',
                          { shouldDirty: true }
                        )
                      }
                    >
                      <option value="section_c">Section C (Corpus/Maint/Doc)</option>
                      <option value="section_d">Section D (Water/Utilities)</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-6 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3.5">
                      <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                        <input
                          type="checkbox"
                          {...register(`additionalExpenses.${index}.applicable`)}
                        />
                        <span>Applicable</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          {...register(`additionalExpenses.${index}.includedInQuotedPrice`)}
                        />
                        <span>Included in quote</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          {...register(`additionalExpenses.${index}.isConfirmed`)}
                        />
                        <span>Confirmed</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      {calcType !== 'fixed' && (
                        <Badge variant={rowExp?.includedInQuotedPrice ? 'success' : 'primary'}>
                          {calcType === 'per_sft'
                            ? `${rateVal} × ${flatSft} SFT = ${fmt(computedRowAmount)}`
                            : `${rateVal} × ${monthsVal} mo × ${flatSft} SFT = ${fmt(
                                computedRowAmount
                              )}`}
                        </Badge>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeExpense(index)}
                        className="text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleSection>
    </div>
  );
}
