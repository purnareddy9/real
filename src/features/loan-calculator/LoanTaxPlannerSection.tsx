import * as React from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Landmark,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
import type { LoanTaxBenefitConfig, LoanTaxBenefitSummary } from '@/types/loan';
import { calculateAnnualHraExemption } from '@/engine/homeLoanEngine';
import { TAX_RULE_PRESETS } from '@/engine/indianTaxEngine';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
  Select,
} from '@/shared/ui';

interface LoanTaxPlannerSectionProps {
  activeTaxCfg: LoanTaxBenefitConfig;
  taxSummary: LoanTaxBenefitSummary;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onUpdateTaxCfg: (patch: Partial<LoanTaxBenefitConfig>) => void;
}

export function LoanTaxPlannerSection({
  activeTaxCfg,
  taxSummary,
  currency,
  fmt,
  onUpdateTaxCfg,
}: LoanTaxPlannerSectionProps) {
  const [showTaxYearlyTable, setShowTaxYearlyTable] = React.useState(false);
  const [showSlabReference, setShowSlabReference] = React.useState(false);
  const [showAdvancedTaxRules, setShowAdvancedTaxRules] = React.useState(false);

  return (
    <Card id="loan-tax-planner" className="scroll-mt-24">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Landmark className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Yearly Income Tax Calculator (Based on Your Salary &amp; Home Loan)
              </CardTitle>
              <CardDescription className="text-xs">
                Enter your annual or monthly salary to see exactly how much tax you pay each year before and after this home loan.
              </CardDescription>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateTaxCfg({ taxMethod: 'official_slabs' })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  (activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs'
                    ? 'bg-[#1f242b] text-white shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                By Salary (India Slabs)
              </button>
              <button
                type="button"
                onClick={() => onUpdateTaxCfg({ taxMethod: 'flat_rate' })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  activeTaxCfg.taxMethod === 'flat_rate'
                    ? 'bg-[#1f242b] text-white shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Flat Slab %
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Step 1: Salary & Loan Profile Card */}
          <fieldset className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Step 1 · Your Salary &amp; Loan Profile
              </legend>
              <span className="text-[11px] text-[var(--text-muted)]">
                Determines your exact tax slab, Standard Deduction, and co-borrower cap multiplier.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-start">
              {(activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs' ? (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="tax-salary" className="text-xs font-semibold block">
                      Annual Gross Salary ({currency})
                    </Label>
                    <p id="hint-tax-salary" className="text-[11px] leading-snug text-[var(--text-muted)]">
                      Fixed cash + bonus from offer card (exclude Employer PF &amp; Gratuity).
                    </p>
                    <NumericTextInput
                      id="tax-salary"
                      aria-describedby="hint-tax-salary"
                      blankZero
                      value={activeTaxCfg.annualGrossSalary ?? 0}
                      onValueChange={(val) => onUpdateTaxCfg({ annualGrossSalary: val })}
                      placeholder="e.g. 1800000"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tax-monthly-salary" className="text-xs font-semibold block">
                      Or Monthly Gross Pay ({currency} × 12)
                    </Label>
                    <p id="hint-tax-monthly-salary" className="text-[11px] leading-snug text-[var(--text-muted)]">
                      Shortcut: enter monthly gross pay to auto-calculate annual salary.
                    </p>
                    <NumericTextInput
                      id="tax-monthly-salary"
                      aria-describedby="hint-tax-monthly-salary"
                      blankZero
                      value={
                        (activeTaxCfg.annualGrossSalary ?? 0) > 0
                          ? Math.round((activeTaxCfg.annualGrossSalary ?? 0) / 12)
                          : 0
                      }
                      onValueChange={(monthly) =>
                        onUpdateTaxCfg({ annualGrossSalary: Math.round(monthly * 12) })
                      }
                      placeholder="e.g. 150000"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tax-fy" className="text-xs font-semibold block">
                      Financial Year
                    </Label>
                    <p id="hint-tax-fy" className="text-[11px] leading-snug text-[var(--text-muted)]">
                      Select assessment period; FY 25–27 offers ₹12L New Regime tax-free rebate.
                    </p>
                    <Select
                      id="tax-fy"
                      aria-describedby="hint-tax-fy"
                      value={activeTaxCfg.financialYear ?? 'FY_2025_26'}
                      onChange={(e) =>
                        onUpdateTaxCfg({
                          financialYear: e.target.value as LoanTaxBenefitConfig['financialYear'],
                        })
                      }
                    >
                      <option value="FY_2024_25">{TAX_RULE_PRESETS.FY_2024_25.label}</option>
                      <option value="FY_2025_26">{TAX_RULE_PRESETS.FY_2025_26.label}</option>
                      <option value="FY_2026_27">{TAX_RULE_PRESETS.FY_2026_27.label}</option>
                    </Select>
                  </div>
                </>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="tax-slab-pct" className="text-xs font-semibold block">
                    Your Tax Slab % (incl. 4% Cess)
                  </Label>
                  <p id="hint-tax-slab" className="text-[11px] leading-snug text-[var(--text-muted)]">
                    Effective marginal tax rate applied to deductions (e.g. 31.2% = 30% + 4% cess).
                  </p>
                  <NumericTextInput
                    id="tax-slab-pct"
                    aria-describedby="hint-tax-slab"
                    max={60}
                    value={activeTaxCfg.marginalTaxSlabPercent}
                    onValueChange={(val) => onUpdateTaxCfg({ marginalTaxSlabPercent: val })}
                    placeholder="e.g. 31.2"
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs font-semibold block">Loan Ownership (Sec 26)</Label>
                <p id="hint-tax-applicants" className="text-[11px] leading-snug text-[var(--text-muted)]">
                  Joint co-owners paying EMI double Old-Regime 80C &amp; 24(b) caps (2×).
                </p>
                <div
                  role="group"
                  aria-describedby="hint-tax-applicants"
                  aria-label="Loan Ownership"
                  className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 min-h-11"
                >
                  {(
                    [
                      [1, 'Single (1×)'],
                      [2, 'Joint (2×)'],
                    ] as const
                  ).map(([cnt, label]) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onUpdateTaxCfg({ coBorrowersCount: cnt })}
                      aria-pressed={activeTaxCfg.coBorrowersCount === cnt}
                      className={`rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer ${
                        activeTaxCfg.coBorrowersCount === cnt
                          ? 'bg-[#1f242b] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </fieldset>

          {/* Step 2: Side-by-Side Regime Comparison & Deduction Segments Cards */}
          {(activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs' && (() => {
            const yr1RowPreview =
              taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ??
              taxSummary.yearlyRows[0];
            const activeRuleSet =
              TAX_RULE_PRESETS[activeTaxCfg.financialYear ?? 'FY_2025_26'];
            const annualRent = Math.max(0, activeTaxCfg.annualRentPaid ?? 0);
            const annualBasic = Math.max(0, activeTaxCfg.annualBasicSalary ?? 0);
            const annualHra = Math.max(0, activeTaxCfg.annualHraReceived ?? 0);
            const isMetro = activeTaxCfg.hraMetroCity !== false;
            const metroCap = Math.round(annualBasic * (isMetro ? 0.5 : 0.4));
            const rentExcess = Math.round(Math.max(0, annualRent - annualBasic * 0.1));
            const annualHraExempt = calculateAnnualHraExemption(activeTaxCfg);
            const gross = Math.max(0, Number(activeTaxCfg.annualGrossSalary ?? 0));
            const empNpsBasicBase = annualBasic > 0 ? annualBasic : Math.round(gross * 0.5);
            const oldTotalSeg =
              activeRuleSet.oldRegime.standardDeductionSalaried +
              (yr1RowPreview?.eligible24bDeduction ?? 0) +
              (yr1RowPreview?.eligible80cDeduction ?? 0) +
              Math.max(0, activeTaxCfg.other80CDeductionsClaimed ?? 0) +
              annualHraExempt +
              Math.max(0, activeTaxCfg.extraOldRegimeDeductions ?? 0) +
              Math.max(0, activeTaxCfg.employerNps80ccd2 ?? 0);
            const newTotalSeg =
              activeRuleSet.newRegime.standardDeductionSalaried +
              Math.max(0, activeTaxCfg.employerNps80ccd2 ?? 0) +
              (activeTaxCfg.occupancyType === 'let_out'
                ? yr1RowPreview?.eligible24bDeduction ?? 0
                : 0);

            return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      Step 2 · What Applies in Old vs. New Regime? (Add Your Segments)
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Each card shows why a segment exists and whether it lowers tax under that regime.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
                  {/* LEFT CARD: OLD TAX REGIME SEGMENTS */}
                  <div className="rounded-2xl border border-emerald-500/30 bg-[var(--surface-card)] p-4 flex flex-col justify-between space-y-3.5 shadow-2xs">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                            Old Tax Regime · Claimable Segments
                          </span>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Higher base slab rates, but rewards you with multiple tax-saving deductions:
                          </p>
                        </div>
                        <Badge variant="success">Std. Ded {fmt(activeRuleSet.oldRegime.standardDeductionSalaried)}</Badge>
                      </div>

                      {/* Segment 1: Auto-Linked Home Loan */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            1. Home Loan Interest (24b) &amp; Principal (80C)
                          </span>
                          <span className="text-xs font-bold tabular-nums text-[#4f5ce3]">
                            {fmt((yr1RowPreview?.eligible24bDeduction ?? 0) + (yr1RowPreview?.eligible80cDeduction ?? 0))} / yr
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Auto-calculated from your loan: Interest cuts tax up to ₹2L/yr (₹4L Joint; full if Let-Out). Principal + stamp duty share the ₹1.5L/yr (₹3L Joint) 80C pool.
                        </p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)] tabular-nums">
                          <span>Sec 24(b) Yr 1: <strong>{fmt(yr1RowPreview?.eligible24bDeduction ?? 0)}</strong></span>
                          <span>Sec 80C Loan Room Yr 1: <strong>{fmt(yr1RowPreview?.eligible80cDeduction ?? 0)}</strong></span>
                        </div>
                      </div>

                      {/* Segment 2: Other 80C (PF/PPF/LIC/ELSS) */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="tax-other-80c" className="text-xs font-semibold">
                            2. Other Sec 80C Investments (Employee PF, PPF, LIC, ELSS)
                          </Label>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Cap: {fmt(activeTaxCfg.section80CLimitPerBorrower * activeTaxCfg.coBorrowersCount)} total
                          </span>
                        </div>
                        <p id="hint-tax-other-80c" className="text-[11px] text-[var(--text-muted)]">
                          Why we ask: Your monthly PF (e.g. from payslip) shares the same 80C cap as Home Loan Principal—entering it prevents double-counting.
                        </p>
                        <NumericTextInput
                          id="tax-other-80c"
                          aria-describedby="hint-tax-other-80c"
                          blankZero
                          value={activeTaxCfg.other80CDeductionsClaimed}
                          onValueChange={(val) => onUpdateTaxCfg({ other80CDeductionsClaimed: val })}
                          placeholder="e.g. Annual Employee PF (74044)"
                        />
                      </div>

                      {/* Segment 3: HRA Exemption */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-[var(--text-primary)] block">
                              3. House Rent Allowance (HRA · Sec 10(13A))
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] block">
                              Staying on rent while paying EMI or awaiting handover? Claim both HRA &amp; Loan.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = !activeTaxCfg.claimingHra;
                              if (next) {
                                const hasBasic = (activeTaxCfg.annualBasicSalary ?? 0) > 0;
                                const hasHra = (activeTaxCfg.annualHraReceived ?? 0) > 0;
                                onUpdateTaxCfg({
                                  claimingHra: true,
                                  annualBasicSalary: hasBasic
                                    ? activeTaxCfg.annualBasicSalary
                                    : Math.round(gross * 0.5),
                                  annualHraReceived: hasHra
                                    ? activeTaxCfg.annualHraReceived
                                    : Math.round(gross * 0.5 * (isMetro ? 0.5 : 0.4)),
                                });
                              } else {
                                onUpdateTaxCfg({ claimingHra: false });
                              }
                            }}
                            aria-pressed={Boolean(activeTaxCfg.claimingHra)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                              activeTaxCfg.claimingHra
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {activeTaxCfg.claimingHra ? `HRA: ${fmt(annualHraExempt)}/yr` : 'Include Rent / HRA'}
                          </button>
                        </div>

                        {activeTaxCfg.claimingHra && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
                              <div className="space-y-1">
                                <Label htmlFor="tax-monthly-rent" className="text-[11px] font-semibold block">
                                  Monthly Rent Paid ({currency})
                                </Label>
                                <span id="hint-hra-rent" className="block text-[10px] text-[var(--text-muted)]">
                                  Actual rent paid monthly ({fmt(annualRent)}/yr).
                                </span>
                                <NumericTextInput
                                  id="tax-monthly-rent"
                                  aria-describedby="hint-hra-rent"
                                  blankZero
                                  value={annualRent > 0 ? Math.round(annualRent / 12) : 0}
                                  onValueChange={(m) => onUpdateTaxCfg({ annualRentPaid: Math.round(m * 12) })}
                                  placeholder="e.g. 25000"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label htmlFor="tax-monthly-basic" className="text-[11px] font-semibold block">
                                  Monthly Basic ({currency})
                                </Label>
                                <span id="hint-hra-basic" className="block text-[10px] text-[var(--text-muted)]">
                                  From offer/payslip; caps HRA at 40%/50% ({fmt(annualBasic)}/yr).
                                </span>
                                <NumericTextInput
                                  id="tax-monthly-basic"
                                  aria-describedby="hint-hra-basic"
                                  blankZero
                                  value={annualBasic > 0 ? Math.round(annualBasic / 12) : 0}
                                  onValueChange={(m) =>
                                    onUpdateTaxCfg({ annualBasicSalary: Math.round(m * 12) })
                                  }
                                  placeholder="e.g. 51419"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label htmlFor="tax-monthly-hra" className="text-[11px] font-semibold block">
                                  Monthly HRA Received ({currency})
                                </Label>
                                <span id="hint-hra-recd" className="block text-[10px] text-[var(--text-muted)]">
                                  HRA allowance on payslip ({fmt(annualHra)}/yr).
                                </span>
                                <NumericTextInput
                                  id="tax-monthly-hra"
                                  aria-describedby="hint-hra-recd"
                                  blankZero
                                  value={annualHra > 0 ? Math.round(annualHra / 12) : 0}
                                  onValueChange={(m) =>
                                    onUpdateTaxCfg({ annualHraReceived: Math.round(m * 12) })
                                  }
                                  placeholder="e.g. 45925"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold block">Rental City (Rule 2A)</Label>
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                  50%: Mum/Del/Kol/Che · 40%: Hyd/Blr/Pune &amp; others.
                                </span>
                                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1 min-h-11">
                                  {[
                                    [true, 'Metro 50%'],
                                    [false, 'Other 40%'],
                                  ].map(([metroFlag, label]) => (
                                    <button
                                      key={String(metroFlag)}
                                      type="button"
                                      onClick={() => onUpdateTaxCfg({ hraMetroCity: Boolean(metroFlag) })}
                                      aria-pressed={isMetro === Boolean(metroFlag)}
                                      className={`rounded-lg px-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                                        isMetro === Boolean(metroFlag)
                                          ? 'bg-[#1f242b] text-white shadow-xs'
                                          : 'text-[var(--text-secondary)]'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label htmlFor="tax-hra-years" className="text-[11px] font-semibold block">
                                  Claim HRA For (Duration)
                                </Label>
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                  Pick &ldquo;N Yrs&rdquo; if only renting before handover.
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <Select
                                    id="tax-hra-years"
                                    className="flex-1 min-w-0 h-11 min-h-11 py-0 text-xs whitespace-nowrap"
                                    value={(activeTaxCfg.hraApplicableYears ?? 0) > 0 ? 'limited' : 'all'}
                                    onChange={(e) =>
                                      onUpdateTaxCfg({
                                        hraApplicableYears: e.target.value === 'limited' ? 5 : 0,
                                      })
                                    }
                                  >
                                    <option value="all">All Yrs</option>
                                    <option value="limited">N Yrs</option>
                                  </Select>
                                  {(activeTaxCfg.hraApplicableYears ?? 0) > 0 && (
                                    <NumericTextInput
                                      id="tax-hra-years-count"
                                      integer
                                      min={1}
                                      max={40}
                                      className="w-14 shrink-0 min-h-11 px-1.5 text-xs text-center"
                                      value={activeTaxCfg.hraApplicableYears ?? 5}
                                      onValueChange={(v) =>
                                        onUpdateTaxCfg({ hraApplicableYears: Math.max(1, v) })
                                      }
                                    />
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                              <span className="tabular-nums">
                                Rule 2A Exempt = Min(HRA {fmt(annualHra)} · Rent−10% Basic {fmt(rentExcess)} ·{' '}
                                {isMetro ? '50%' : '40%'} Basic {fmt(metroCap)}) ={' '}
                                <strong className="text-emerald-700">{fmt(annualHraExempt)}/yr</strong>
                              </span>
                              {gross > 0 && (annualBasic === 0 || annualHra === 0) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateTaxCfg({
                                      annualBasicSalary: Math.round(gross * 0.5),
                                      annualHraReceived: Math.round(gross * 0.5 * (isMetro ? 0.5 : 0.4)),
                                    })
                                  }
                                  className="text-[11px] font-semibold text-[#4f5ce3] hover:underline cursor-pointer"
                                >
                                  Auto-fill 50% Basic &amp; HRA
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Segment 4: Health Insurance (80D) + Personal NPS + LTA/80E */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="tax-extra-old-ded" className="text-xs font-semibold">
                            4. Health Insurance (80D), NPS (80CCD(1B)) &amp; Other Old Segments
                          </Label>
                          <span className="text-xs font-bold tabular-nums text-emerald-700">
                            {fmt(activeTaxCfg.extraOldRegimeDeductions ?? 0)} / yr
                          </span>
                        </div>
                        <p id="hint-tax-extra-old" className="text-[11px] text-[var(--text-muted)]">
                          Why it helps: Gives EXTRA deductions on top of Home Loan 80C &amp; 24(b). Includes Medical Insurance (80D), Extra NPS (₹50k), Education Loan Interest (80E), LTA &amp; Donations (80G).
                        </p>
                        <NumericTextInput
                          id="tax-extra-old-ded"
                          aria-describedby="hint-tax-extra-old"
                          blankZero
                          value={activeTaxCfg.extraOldRegimeDeductions ?? 0}
                          onValueChange={(val) =>
                            onUpdateTaxCfg({ extraOldRegimeDeductions: Math.max(0, val) })
                          }
                          placeholder="e.g. 75000 (80D) or 125000 (80D + NPS)"
                        />
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTaxCfg({
                                extraOldRegimeDeductions:
                                  (activeTaxCfg.extraOldRegimeDeductions ?? 0) + 25000,
                              })
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#4f5ce3] hover:border-[#4f5ce3] cursor-pointer"
                          >
                            +₹25k Self 80D
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTaxCfg({
                                extraOldRegimeDeductions:
                                  (activeTaxCfg.extraOldRegimeDeductions ?? 0) + 50000,
                              })
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#4f5ce3] hover:border-[#4f5ce3] cursor-pointer"
                          >
                            +₹50k Sr. Parents 80D
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTaxCfg({
                                extraOldRegimeDeductions:
                                  (activeTaxCfg.extraOldRegimeDeductions ?? 0) + 50000,
                              })
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#4f5ce3] hover:border-[#4f5ce3] cursor-pointer"
                          >
                            +₹50k NPS 80CCD(1B)
                          </button>
                          {(activeTaxCfg.extraOldRegimeDeductions ?? 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => onUpdateTaxCfg({ extraOldRegimeDeductions: 0 })}
                              className="text-[var(--text-muted)] hover:text-[var(--status-danger)] font-medium ml-1 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-emerald-50/75 border border-emerald-200 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-900">
                        Total Old Regime Tax Cuts (Yr 1):
                      </span>
                      <span className="font-extrabold tabular-nums text-emerald-800">
                        {fmt(oldTotalSeg)} / yr
                      </span>
                    </div>
                  </div>

                  {/* RIGHT CARD: NEW TAX REGIME FACTORS & EXCLUSIONS */}
                  <div className="rounded-2xl border border-[#4f5ce3]/30 bg-[var(--surface-card)] p-4 flex flex-col justify-between space-y-3.5 shadow-2xs">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4f5ce3]">
                            <Landmark className="h-4 w-4" aria-hidden="true" />
                            New Tax Regime (Default) · Eligible Factors
                          </span>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Lower tax slabs &amp; 87A tax-free up to ₹12L (FY 25–27), but restricts deductions to:
                          </p>
                        </div>
                        <Badge variant="primary">
                          Std. Ded {fmt(activeRuleSet.newRegime.standardDeductionSalaried)}
                        </Badge>
                      </div>

                      {/* Factor 1: Higher Standard Deduction */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            1. Salaried Standard Deduction (Automatic)
                          </span>
                          <span className="text-xs font-bold tabular-nums text-[#4f5ce3]">
                            {fmt(activeRuleSet.newRegime.standardDeductionSalaried)} / yr
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Applied automatically by your employer—₹25,000 higher than Old Regime&apos;s ₹50,000 (FY 2024–27).
                        </p>
                      </div>

                      {/* Factor 2: Corporate Employer NPS (80CCD(2)) */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="tax-employer-nps" className="text-xs font-semibold">
                            2. Employer Corporate NPS (Sec 80CCD(2))
                          </Label>
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Allowed in BOTH Regimes
                          </span>
                        </div>
                        <p id="hint-tax-emp-nps" className="text-[11px] text-[var(--text-muted)]">
                          Why we ask: Only salary restructuring perk allowed in New Regime (up to 14% of Basic in New vs 10% in Old). Cuts taxable pay directly via HR payroll.
                        </p>
                        <NumericTextInput
                          id="tax-employer-nps"
                          aria-describedby="hint-tax-emp-nps"
                          blankZero
                          value={activeTaxCfg.employerNps80ccd2 ?? 0}
                          onValueChange={(val) =>
                            onUpdateTaxCfg({ employerNps80ccd2: Math.max(0, val) })
                          }
                          placeholder="e.g. 61703 (10% Basic) or 86384 (14% Basic)"
                        />
                        {empNpsBasicBase > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTaxCfg({ employerNps80ccd2: Math.round(empNpsBasicBase * 0.1) })
                              }
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#4f5ce3] hover:border-[#4f5ce3] cursor-pointer"
                            >
                              10% Basic ({fmt(empNpsBasicBase * 0.1)})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTaxCfg({ employerNps80ccd2: Math.round(empNpsBasicBase * 0.14) })
                              }
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#4f5ce3] hover:border-[#4f5ce3] cursor-pointer"
                            >
                              14% New Cap ({fmt(empNpsBasicBase * 0.14)})
                            </button>
                            {(activeTaxCfg.employerNps80ccd2 ?? 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => onUpdateTaxCfg({ employerNps80ccd2: 0 })}
                                className="text-[var(--text-muted)] hover:text-[var(--status-danger)] font-medium ml-1 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Factor 3: Let-Out Interest Only */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            3. Rented-Out Property Interest (Sec 24b Let-Out)
                          </span>
                          <Badge variant={activeTaxCfg.occupancyType === 'let_out' ? 'success' : 'neutral'}>
                            {activeTaxCfg.occupancyType === 'let_out' ? 'Active (Let-Out)' : 'Not Applicable (Self-Occupied)'}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Home loan interest is ONLY allowed in New Regime if the property is rented out (switchable under Customize Caps below).
                        </p>
                      </div>

                      {/* Factor 4: Blocked Deductions Differentiator List */}
                      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)]/35 p-3 space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block">
                          Not Allowed in New Regime (₹0 Benefit):
                        </span>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-[var(--text-muted)]">
                          {[
                            'HRA Rent Exemption (Sec 10(13A))',
                            'Home Loan Principal & Stamp Duty (80C)',
                            'Self-Occupied Home Interest (24b)',
                            'Employee PF / PPF / LIC / ELSS (80C)',
                            'Medical Insurance (Sec 80D)',
                            'Personal NPS (80CCD(1B)) & LTA / 80E',
                          ].map((item) => (
                            <li key={item} className="flex items-center gap-1.5">
                              <X className="h-3 w-3 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#4f5ce3]/10 border border-[#4f5ce3]/25 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#4f5ce3]">
                        Total New Regime Tax Cuts (Yr 1):
                      </span>
                      <span className="font-extrabold tabular-nums text-[#4f5ce3]">
                        {fmt(newTotalSeg)} / yr
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Step 2: Plain-English "How Much Tax Will I Pay This Year?" 3-Card Answer */}
          {(activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs' ? (
            (activeTaxCfg.annualGrossSalary ?? 0) <= 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs sm:text-sm text-[var(--text-muted)]">
                Enter your <strong>Annual Gross Salary</strong> or <strong>Monthly Pay</strong> above to calculate your exact yearly &amp; monthly tax payable with and without this home loan.
              </div>
            ) : (
              (() => {
                const yr1Row =
                  taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ??
                  taxSummary.yearlyRows[0];
                const yr1SavedOld = yr1Row?.estimatedTaxSaved ?? 0;
                const oldWins = taxSummary.recommendedRegimeForYear1 === 'old_with_loan';
                const bestYearlyTax = oldWins
                  ? taxSummary.year1OldRegimeTaxWithLoan
                  : taxSummary.year1NewRegimeTax;

                return (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                    {/* Card 1: Yearly Tax Without Home Loan */}
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        1. Tax Without Home Loan (1 Yr)
                      </span>
                      <div>
                        <div className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                          {fmt(taxSummary.year1NewRegimeTax)} / yr
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                          New Regime ({fmt(taxSummary.year1NewRegimeTax / 12)}/mo TDS)
                        </span>
                      </div>
                      <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] tabular-nums">
                        Old Regime (No Loan{taxSummary.year1HraExemption > 0 ? ', incl. HRA' : ''}):{' '}
                        <strong>{fmt(taxSummary.year1OldRegimeTaxWithoutLoan)}/yr</strong>
                      </div>
                    </div>

                    {/* Card 2: Yearly Tax With Home Loan (Old Regime) */}
                    <div className="rounded-2xl border border-[#4f5ce3]/30 bg-[#4f5ce3]/8 p-4 space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4f5ce3]">
                        2. Tax With Home Loan (Old Regime)
                      </span>
                      <div>
                        <div className="text-lg font-extrabold tabular-nums text-[#4f5ce3]">
                          {fmt(taxSummary.year1OldRegimeTaxWithLoan)} / yr
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                          {fmt(taxSummary.year1OldRegimeTaxWithLoan / 12)}/mo TDS · Loan cuts Old tax by{' '}
                          <strong className="text-emerald-700">{fmt(yr1SavedOld)}/yr</strong>
                        </span>
                      </div>
                      {yr1Row && (
                        <div className="pt-1.5 border-t border-[#4f5ce3]/25 text-[11px] text-[var(--text-secondary)] tabular-nums">
                          Claimed Year 1: 80C <strong>{fmt(yr1Row.eligible80cDeduction)}</strong> + 24(b){' '}
                          <strong>{fmt(yr1Row.eligible24bDeduction)}</strong>
                          {taxSummary.year1HraExemption > 0 && (
                            <>
                              {' '}+ HRA <strong>{fmt(taxSummary.year1HraExemption)}</strong>
                            </>
                          )}
                          {(activeTaxCfg.extraOldRegimeDeductions ?? 0) > 0 && (
                            <>
                              {' '}+ 80D/NPS <strong>{fmt(activeTaxCfg.extraOldRegimeDeductions ?? 0)}</strong>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card 3: Verdict — Which Regime Suits You Best */}
                    <div
                      className={`rounded-2xl border p-4 space-y-2 ${
                        oldWins
                          ? 'border-emerald-300 bg-emerald-50/75'
                          : 'border-amber-300 bg-amber-50/70'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          oldWins ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        3. Best Choice for Your Income &amp; Loan
                      </span>
                      <div>
                        <div
                          className={`text-base font-extrabold ${
                            oldWins ? 'text-emerald-800' : 'text-amber-900'
                          }`}
                        >
                          {oldWins ? 'Old Regime Suits You Better' : 'New Regime Suits You Better'}
                        </div>
                        <div className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                          You Pay: {fmt(bestYearlyTax)} / yr ({fmt(bestYearlyTax / 12)}/mo)
                        </div>
                      </div>
                      <div
                        className={`pt-1.5 border-t text-[11px] font-semibold tabular-nums ${
                          oldWins
                            ? 'border-emerald-200 text-emerald-700'
                            : 'border-amber-200 text-amber-800'
                        }`}
                      >
                        {oldWins
                          ? `Saves ${fmt(taxSummary.year1NetSavingsVsNewRegime)}/yr vs New Regime`
                          : `New Regime saves ${fmt(
                              Math.abs(taxSummary.year1NetSavingsVsNewRegime)
                            )}/yr vs Old + Loan`}
                      </div>
                    </div>

                    {/* Multi-Year Regime Switch Insight */}
                    {taxSummary.yearlyRows.length > 1 && (
                      <div className="md:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>Across All {taxSummary.yearlyRows.length} Loan Years:</strong>{' '}
                          {taxSummary.yearsWhereOldWins > 0 && taxSummary.yearsWhereNewWins > 0 ? (
                            <>
                              <strong>Old Regime + Home Loan</strong> is cheaper in{' '}
                              <strong className="text-[#4f5ce3]">{taxSummary.yearsWhereOldWins} yrs</strong> (early high-interest years), and{' '}
                              <strong>New Regime</strong> is cheaper in{' '}
                              <strong className="text-emerald-700">{taxSummary.yearsWhereNewWins} yrs</strong> as interest tapers.
                            </>
                          ) : taxSummary.yearsWhereOldWins > 0 ? (
                            <>
                              <strong>Old Regime + Home Loan</strong> stays lower in all{' '}
                              <strong>{taxSummary.yearsWhereOldWins} years</strong>.
                            </>
                          ) : (
                            <>
                              <strong>New Regime</strong> stays lower in all{' '}
                              <strong>{taxSummary.yearsWhereNewWins} years</strong> for this salary &amp; loan.
                            </>
                          )}
                        </span>
                        <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                          Full Tenure Total Tax: Old {fmt(taxSummary.fullLoanOldTotalTax)} vs New{' '}
                          {fmt(taxSummary.fullLoanNewTotalTax)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-3.5">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  Year 1 Deduction Eligible
                </span>
                <span className="mt-0.5 block text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {fmt(
                    (taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ?? taxSummary.yearlyRows[0])
                      ?.totalDeductionClaimed ?? 0
                  )}
                </span>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                <span className="block text-[11px] font-medium text-emerald-700">
                  Est. Tax Saved (Year 1 / Full Loan)
                </span>
                <span className="mt-0.5 block text-base font-extrabold tabular-nums text-emerald-700">
                  {fmt(
                    (taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ?? taxSummary.yearlyRows[0])
                      ?.estimatedTaxSaved ?? 0
                  )}
                  <span className="text-[11px] font-semibold"> / yr</span>
                </span>
                <span className="block text-[10px] text-emerald-700">
                  Full Tenure: {fmt(taxSummary.totalEstimatedTaxSaved)} saved
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-3.5">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  Net Interest After Tax
                </span>
                <span className="mt-0.5 block text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {fmt(taxSummary.netInterestAfterTaxSaved)}
                </span>
              </div>
            </div>
          )}

          {/* Action / Toggle Strip for Advanced Rules, Year-by-Year Schedule & Official Slabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTaxYearlyTable((v) => !v)}
                aria-expanded={showTaxYearlyTable}
              >
                {showTaxYearlyTable ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {showTaxYearlyTable ? 'Hide' : 'View'} Year-by-Year Tax Schedule ({taxSummary.yearlyRows.length} yrs)
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowAdvancedTaxRules((v) => !v)}
                aria-expanded={showAdvancedTaxRules}
              >
                {showAdvancedTaxRules ? 'Hide' : 'Customize'} Caps &amp; Construction Rules
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowSlabReference((v) => !v)}
                aria-expanded={showSlabReference}
              >
                {showSlabReference ? 'Hide' : 'View'} Official Tax Slabs
              </Button>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              Full-tenure Old Regime tax benefit: <strong>{fmt(taxSummary.totalEstimatedTaxSaved)}</strong> · Net Interest: <strong>{fmt(taxSummary.netInterestAfterTaxSaved)}</strong>
            </span>
          </div>

          {showAdvancedTaxRules && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="tax-occupancy" className="text-xs">Property Occupancy</Label>
                  <Select
                    id="tax-occupancy"
                    value={activeTaxCfg.occupancyType}
                    onChange={(e) =>
                      onUpdateTaxCfg({
                        occupancyType: e.target.value as LoanTaxBenefitConfig['occupancyType'],
                      })
                    }
                  >
                    <option value="self_occupied">Self-Occupied</option>
                    <option value="let_out">Let-Out (Rented Out)</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tax-age" className="text-xs">
                    Age Category
                  </Label>
                  <Select
                    id="tax-age"
                    value={activeTaxCfg.ageBracket ?? 'below_60'}
                    onChange={(e) =>
                      onUpdateTaxCfg({
                        ageBracket: e.target.value as LoanTaxBenefitConfig['ageBracket'],
                      })
                    }
                  >
                    <option value="below_60">Below 60 Years</option>
                    <option value="60_80">Senior (60–80 yrs)</option>
                    <option value="above_80">Super Senior (80+)</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tax-80c-cap" className="text-xs">
                    Sec 80C Limit / Borrower
                  </Label>
                  <NumericTextInput
                    id="tax-80c-cap"
                    value={activeTaxCfg.section80CLimitPerBorrower}
                    onValueChange={(val) => onUpdateTaxCfg({ section80CLimitPerBorrower: val })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tax-24b-cap" className="text-xs">
                    Sec 24(b) Limit / Borrower
                  </Label>
                  <NumericTextInput
                    id="tax-24b-cap"
                    value={activeTaxCfg.section24bLimitPerBorrower}
                    onValueChange={(val) => onUpdateTaxCfg({ section24bLimitPerBorrower: val })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTaxCfg({
                      includeStampDutyInCompletionYear: !activeTaxCfg.includeStampDutyInCompletionYear,
                    })
                  }
                  aria-pressed={activeTaxCfg.includeStampDutyInCompletionYear}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    activeTaxCfg.includeStampDutyInCompletionYear
                      ? 'border-[#4f5ce3] bg-[#4f5ce3]/10 text-[#4f5ce3]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Claim Stamp Duty &amp; Reg u/s 80C (Completion Yr)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateTaxCfg({
                      underConstructionMode: !activeTaxCfg.underConstructionMode,
                      constructionCompletedYear:
                        !activeTaxCfg.underConstructionMode && activeTaxCfg.constructionCompletedYear < 2
                          ? 2
                          : activeTaxCfg.constructionCompletedYear,
                    })
                  }
                  aria-pressed={activeTaxCfg.underConstructionMode}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    activeTaxCfg.underConstructionMode
                      ? 'border-[#4f5ce3] bg-[#4f5ce3]/10 text-[#4f5ce3]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Under-Construction (1/5th Pre-Construction Interest Rule)
                </button>

                {activeTaxCfg.underConstructionMode && (
                  <div className="flex items-center gap-2">
                    <Label htmlFor="tax-comp-yr" className="text-xs whitespace-nowrap">
                      Possession Year #:
                    </Label>
                    <NumericTextInput
                      id="tax-comp-yr"
                      integer
                      min={1}
                      max={10}
                      className="w-16 min-h-8 py-1 px-2 text-xs"
                      value={activeTaxCfg.constructionCompletedYear}
                      onValueChange={(val) =>
                        onUpdateTaxCfg({ constructionCompletedYear: Math.max(1, val) })
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {showSlabReference && (() => {
            const refSet =
              TAX_RULE_PRESETS[activeTaxCfg.financialYear ?? 'FY_2025_26'];
            const renderSlabRows = (
              slabs: Array<{ upTo: number | null; ratePercent: number }>
            ) => {
              let prev = 0;
              return slabs.map((s, idx) => {
                const label =
                  s.upTo === null
                    ? `Above ${fmt(prev)}`
                    : `${fmt(prev)} – ${fmt(s.upTo)}`;
                prev = s.upTo ?? prev;
                return (
                  <tr key={idx}>
                    <td className="py-1.5 px-2.5">{label}</td>
                    <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                      {s.ratePercent === 0 ? 'Nil' : `${s.ratePercent}%`}
                    </td>
                  </tr>
                );
              });
            };
            return (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <strong className="text-[var(--text-primary)]">
                    {refSet.label} — Official Individual Income Tax Slabs (+4% Cess)
                  </strong>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    New Std Ded: {fmt(refSet.newRegime.standardDeductionSalaried)} (87A up to{' '}
                    {fmt(refSet.newRegime.rebate87ALimit)}) · Old Std Ded:{' '}
                    {fmt(refSet.oldRegime.standardDeductionSalaried)}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                    <div className="px-2.5 py-1.5 font-semibold bg-[#4f5ce3]/10 text-[#4f5ce3] border-b border-[var(--border-subtle)]">
                      New Tax Regime (u/s 115BAC Default)
                    </div>
                    <table className="w-full">
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {renderSlabRows(refSet.newRegime.slabs)}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                    <div className="px-2.5 py-1.5 font-semibold bg-emerald-50/70 text-emerald-700 border-b border-[var(--border-subtle)]">
                      Old Tax Regime (Home Loan Sec 80C + 24(b) Eligible)
                    </div>
                    <table className="w-full">
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {renderSlabRows(refSet.oldRegime.slabs)}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {showTaxYearlyTable && taxSummary.yearlyRows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] max-h-80">
              <table className="w-full min-w-[760px] text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 px-3 text-left">Year</th>
                    <th className="py-2 px-3 text-right">Principal + Stamp Duty</th>
                    <th className="py-2 px-3 text-right">Eligible Sec 80C</th>
                    <th className="py-2 px-3 text-right">Interest (+1/5th Pre-Con)</th>
                    <th className="py-2 px-3 text-right">Eligible Sec 24(b)</th>
                    {taxSummary.totalHraExemptionClaimed > 0 && (
                      <th className="py-2 px-3 text-right">HRA Exempt (10(13A))</th>
                    )}
                    <th className="py-2 px-3 text-right">Total Claimed</th>
                    <th className="py-2 px-3 text-right">Est. Tax Saved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {taxSummary.yearlyRows.map((row) => (
                    <tr
                      key={row.year}
                      className={row.isPreConstructionYear ? 'bg-amber-50/40 text-[var(--text-muted)]' : ''}
                    >
                      <td className="py-2 px-3 font-medium whitespace-nowrap">
                        {row.label}
                        {row.isPreConstructionYear && (
                          <span className="ml-1.5 text-[10px] text-amber-700 font-semibold">
                            (Under Const.)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(row.principalPaidTotal + row.stampDutyIncluded)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">
                        {fmt(row.eligible80cDeduction)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(row.interestPaidThisYear)}
                        {row.preConstructionOneFifthAdded > 0 && (
                          <span className="block text-[10px] text-[#4f5ce3]">
                            +{fmt(row.preConstructionOneFifthAdded)} (1/5th)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">
                        {fmt(row.eligible24bDeduction)}
                      </td>
                      {taxSummary.totalHraExemptionClaimed > 0 && (
                        <td className="py-2 px-3 text-right tabular-nums font-medium text-emerald-700">
                          {fmt(row.hraExemptionApplied ?? 0)}
                        </td>
                      )}
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">
                        {fmt(row.totalDeductionClaimed + (row.hraExemptionApplied ?? 0))}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-bold text-[var(--status-success)]">
                        {fmt(row.estimatedTaxSaved)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
  );
}
