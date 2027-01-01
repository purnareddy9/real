import * as React from 'react';
import { ArrowRight, Calculator, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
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
import {
  calculateLoanEligibility,
  computeMonthlyEmiForRate,
} from '@/features/loan-calculator/data/indianBankRates';

interface LoanEligibilitySectionProps {
  defaultInterestRatePercent: number;
  defaultTenureYears: number;
  defaultPropertyValue?: number;
  currentLoanAmount: number;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onApplyEligibleLoan: (eligibleLoanAmount: number, ratePercent: number, tenureYears: number) => void;
}

export function LoanEligibilitySection({
  defaultInterestRatePercent,
  defaultTenureYears,
  defaultPropertyValue = 0,
  currentLoanAmount,
  currency,
  fmt,
  onApplyEligibleLoan,
}: LoanEligibilitySectionProps) {
  const [employmentType, setEmploymentType] = React.useState<'salaried' | 'self_employed'>(
    'salaried'
  );
  const [monthlyIncome, setMonthlyIncome] = React.useState<number>(180000);
  const [coApplicantIncome, setCoApplicantIncome] = React.useState<number>(0);
  const [existingEmis, setExistingEmis] = React.useState<number>(0);
  const [foirPercent, setFoirPercent] = React.useState<number>(55);
  const [ratePercent, setRatePercent] = React.useState<number>(defaultInterestRatePercent || 8.5);
  const [tenureYears, setTenureYears] = React.useState<number>(defaultTenureYears || 20);
  const [propertyValue, setPropertyValue] = React.useState<number>(defaultPropertyValue || 0);

  React.useEffect(() => {
    if (defaultInterestRatePercent > 0) {
      setRatePercent(defaultInterestRatePercent);
    }
  }, [defaultInterestRatePercent]);

  const eligibility = React.useMemo(
    () =>
      calculateLoanEligibility({
        monthlyNetIncome: monthlyIncome,
        coApplicantMonthlyIncome: coApplicantIncome,
        existingMonthlyEmis: existingEmis,
        foirPercent,
        annualInterestRatePercent: ratePercent,
        tenureYears,
        propertyValue,
      }),
    [
      monthlyIncome,
      coApplicantIncome,
      existingEmis,
      foirPercent,
      ratePercent,
      tenureYears,
      propertyValue,
    ]
  );

  const estimatedEmiAtMax = React.useMemo(
    () => computeMonthlyEmiForRate(eligibility.maxEligibleLoanAmount, ratePercent, tenureYears),
    [eligibility.maxEligibleLoanAmount, ratePercent, tenureYears]
  );

  const handleEmploymentChange = (type: 'salaried' | 'self_employed') => {
    setEmploymentType(type);
    setFoirPercent(type === 'salaried' ? 55 : 50);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Calculator className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  Home Loan Eligibility Calculator (FOIR + RBI LTV)
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Estimate maximum bank sanction eligibility based on monthly income, co-applicant support, ongoing EMIs, FOIR ratio &amp; RBI LTV slabs.
                </CardDescription>
              </div>
              <Badge variant="neutral">India Bank Underwriting</Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <Label htmlFor="elig-employment" className="text-xs">
                  Borrower Employment Profile
                </Label>
                <Select
                  id="elig-employment"
                  value={employmentType}
                  onChange={(e) =>
                    handleEmploymentChange(e.target.value as 'salaried' | 'self_employed')
                  }
                  className="min-h-9 py-1 text-xs"
                >
                  <option value="salaried">Salaried (Standard 50%–60% FOIR)</option>
                  <option value="self_employed">Self-Employed / Business (Standard 45%–55% FOIR)</option>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-foir" className="text-xs">
                  Eligible FOIR Cap (% of Monthly Income)
                </Label>
                <NumericTextInput
                  id="elig-foir"
                  min={20}
                  max={80}
                  value={foirPercent}
                  onValueChange={setFoirPercent}
                  placeholder="e.g. 55"
                  className="min-h-9 py-1 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-income" className="text-xs">
                  Primary Monthly Net Income ({currency})
                </Label>
                <NumericTextInput
                  id="elig-income"
                  blankZero
                  value={monthlyIncome}
                  onValueChange={setMonthlyIncome}
                  placeholder="e.g. 180000"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-coapp" className="text-xs">
                  Co-Applicant Monthly Income ({currency}, Optional)
                </Label>
                <NumericTextInput
                  id="elig-coapp"
                  value={coApplicantIncome}
                  onValueChange={setCoApplicantIncome}
                  placeholder="e.g. 75000"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-existing-emi" className="text-xs">
                  Existing Monthly EMIs ({currency})
                </Label>
                <NumericTextInput
                  id="elig-existing-emi"
                  value={existingEmis}
                  onValueChange={setExistingEmis}
                  placeholder="Car / Personal / Credit EMIs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-property-val" className="text-xs">
                  Property Agreement Value ({currency}, Optional for LTV Cap)
                </Label>
                <NumericTextInput
                  id="elig-property-val"
                  value={propertyValue}
                  onValueChange={setPropertyValue}
                  placeholder="Leave 0 for Income-only limit"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-rate" className="text-xs">
                  Assumed Interest Rate (% p.a.)
                </Label>
                <NumericTextInput
                  id="elig-rate"
                  max={25}
                  value={ratePercent}
                  onValueChange={setRatePercent}
                  placeholder="e.g. 8.5"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-tenure" className="text-xs">
                  Loan Tenure (Years)
                </Label>
                <NumericTextInput
                  id="elig-tenure"
                  integer
                  min={1}
                  max={30}
                  value={tenureYears}
                  onValueChange={(val) => setTenureYears(Math.max(1, val))}
                  placeholder="e.g. 20"
                />
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
              <Info className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>RBI LTV Tiers:</strong> Banks fund up to <strong>90%</strong> for properties up to ₹30L, <strong>80%</strong> from ₹30L–₹75L, and <strong>75%</strong> above ₹75L. Final sanction equals the lower of Income (FOIR) capacity and Property LTV cap.
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Live Eligibility Result Card */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Estimated Sanction Capacity</CardTitle>
            <CardDescription className="text-xs">
              Compare with current loan plan ({currentLoanAmount > 0 ? fmt(currentLoanAmount) : '₹0'}).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="slate-dark-summary rounded-2xl p-4 space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                Maximum Eligible Home Loan
              </span>
              <p className="font-editorial text-2xl sm:text-3xl font-semibold tabular-nums text-white">
                {fmt(eligibility.maxEligibleLoanAmount)}
              </p>
              <p className="text-xs text-slate-300">
                Est. EMI at limit: <span className="font-mono-num font-semibold text-white">{fmt(estimatedEmiAtMax)}/mo</span> · {tenureYears} yrs @ {ratePercent}%
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] divide-y divide-[var(--border-subtle)] text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">Combined Monthly Income</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(eligibility.totalMonthlyIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  Max EMI Capacity ({foirPercent}% FOIR less Existing EMIs)
                </span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(eligibility.netAvailableEmi)}/mo
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">Income-Based Loan Ceiling</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(eligibility.foirMaxLoanAmount)}
                </span>
              </div>
              {eligibility.ltvMaxLoanAmount !== null && eligibility.rbiLtvMaxPercent !== null && (
                <>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[var(--text-secondary)]">
                      RBI LTV Cap ({eligibility.rbiLtvMaxPercent}% of Property)
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {fmt(eligibility.ltvMaxLoanAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[var(--text-secondary)]">
                      Minimum Down Payment Needed
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--brand-primary)]">
                      {fmt(eligibility.requiredOwnContribution ?? 0)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {eligibility.limitingFactor !== 'none' && (
              <div className="flex items-center gap-2 rounded-lg bg-[var(--surface-elevated)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>
                  Limited by:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {eligibility.limitingFactor === 'property_ltv'
                      ? 'Property RBI LTV ceiling'
                      : 'Monthly Income FOIR capacity'}
                  </strong>
                  .
                </span>
              </div>
            )}

            <Button
              type="button"
              className="w-full"
              disabled={eligibility.maxEligibleLoanAmount <= 0}
              onClick={() =>
                onApplyEligibleLoan(
                  eligibility.maxEligibleLoanAmount,
                  ratePercent,
                  tenureYears
                )
              }
            >
              {currentLoanAmount === eligibility.maxEligibleLoanAmount ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Applied to EMI Calculator
                </>
              ) : (
                <>
                  Apply Eligible Loan to EMI Calculator
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
