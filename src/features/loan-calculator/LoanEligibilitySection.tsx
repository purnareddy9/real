import * as React from 'react';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Info,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import type { BankSectorFilter, CibilScoreRangeId } from '@/types/loan';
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
  Tabs,
} from '@/shared/ui';
import {
  CIBIL_SCORE_RANGES,
  INDIAN_BANK_HOME_LOANS,
  calculateBankWiseEligibilities,
  calculateLoanEligibility,
  computeMonthlyEmiForRate,
  filterBanksBySector,
  getBankById,
  getBankUnderwritingFoir,
  mapCustomCibilScoreToTier,
  resolveBankCibilRate,
} from '@/features/loan-calculator/data/indianBankRates';

interface LoanEligibilitySectionProps {
  defaultInterestRatePercent: number;
  defaultTenureYears: number;
  defaultPropertyValue?: number;
  currentLoanAmount: number;
  selectedBankId?: string;
  selectedCibilRange?: CibilScoreRangeId;
  customCibilScore?: number;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onApplyEligibleLoan: (
    eligibleLoanAmount: number,
    ratePercent: number,
    tenureYears: number,
    appliedBankId?: string,
    appliedCibilRange?: CibilScoreRangeId,
    appliedCustomScore?: number
  ) => void;
}

export function LoanEligibilitySection({
  defaultInterestRatePercent,
  defaultTenureYears,
  defaultPropertyValue = 0,
  currentLoanAmount,
  selectedBankId,
  selectedCibilRange = '750_779',
  customCibilScore = 760,
  currency,
  fmt,
  onApplyEligibleLoan,
}: LoanEligibilitySectionProps) {
  const [sectorFilter, setSectorFilter] = React.useState<BankSectorFilter>('all');
  const [eligBankId, setEligBankId] = React.useState<string>(selectedBankId || 'sbi');
  const [eligCibilRange, setEligCibilRange] =
    React.useState<CibilScoreRangeId>(selectedCibilRange);
  const [eligCustomScore, setEligCustomScore] = React.useState<number>(customCibilScore);

  const [employmentType, setEmploymentType] = React.useState<'salaried' | 'self_employed'>(
    'salaried'
  );
  // Gross Annual Income primary inputs (₹ / year)
  const [grossAnnualIncome, setGrossAnnualIncome] = React.useState<number>(2400000);
  const [coApplicantAnnualIncome, setCoApplicantAnnualIncome] = React.useState<number>(0);
  const [existingEmis, setExistingEmis] = React.useState<number>(0);
  const [foirPercent, setFoirPercent] = React.useState<number>(60);
  const [useBankStandardFoir, setUseBankStandardFoir] = React.useState<boolean>(true);
  const [ratePercent, setRatePercent] = React.useState<number>(
    resolveBankCibilRate(selectedBankId || 'sbi', selectedCibilRange, customCibilScore)
      ?.ratePercent ??
      defaultInterestRatePercent ??
      8.2
  );
  const [tenureYears, setTenureYears] = React.useState<number>(defaultTenureYears || 20);
  const [propertyValue, setPropertyValue] = React.useState<number>(defaultPropertyValue || 0);

  const activeBank = React.useMemo(() => getBankById(eligBankId), [eligBankId]);
  const banksForDropdown = React.useMemo(
    () => filterBanksBySector(sectorFilter, false),
    [sectorFilter]
  );

  const activeBankNorms = React.useMemo(() => getBankUnderwritingFoir(eligBankId), [eligBankId]);

  const resolvedBankRate = React.useMemo(
    () => resolveBankCibilRate(eligBankId, eligCibilRange, eligCustomScore),
    [eligBankId, eligCibilRange, eligCustomScore]
  );

  const handleSectorChange = (nextSector: BankSectorFilter) => {
    setSectorFilter(nextSector);
    if (activeBank && nextSector !== 'all' && activeBank.sector !== nextSector) {
      const firstInSector = filterBanksBySector(nextSector, false)[0];
      if (firstInSector) {
        handleBankChange(firstInSector.id);
      } else {
        setEligBankId('');
      }
    }
  };

  const handleBankChange = (nextBankId: string) => {
    setEligBankId(nextBankId);
    if (!nextBankId) return;
    const resolved = resolveBankCibilRate(nextBankId, eligCibilRange, eligCustomScore);
    if (resolved) {
      setRatePercent(resolved.ratePercent);
    }
    const norms = getBankUnderwritingFoir(nextBankId);
    if (useBankStandardFoir) {
      setFoirPercent(
        employmentType === 'salaried' ? norms.salariedFoirPercent : norms.selfEmployedFoirPercent
      );
    }
  };

  const handleCibilChange = (nextCibil: CibilScoreRangeId) => {
    setEligCibilRange(nextCibil);
    if (!eligBankId) return;
    const resolved = resolveBankCibilRate(
      eligBankId,
      nextCibil,
      nextCibil === 'custom' ? eligCustomScore : undefined
    );
    if (resolved) {
      setRatePercent(resolved.ratePercent);
    }
  };

  const handleCustomCibilChange = (score: number) => {
    const clamped = score === -1 ? -1 : Math.min(900, Math.max(-1, score));
    setEligCustomScore(clamped);
    if (!eligBankId) return;
    const resolved = resolveBankCibilRate(eligBankId, 'custom', clamped);
    if (resolved) {
      setRatePercent(resolved.ratePercent);
    }
  };

  const handleEmploymentChange = (type: 'salaried' | 'self_employed') => {
    setEmploymentType(type);
    if (useBankStandardFoir) {
      const norms = getBankUnderwritingFoir(eligBankId);
      setFoirPercent(
        type === 'salaried' ? norms.salariedFoirPercent : norms.selfEmployedFoirPercent
      );
    }
  };

  const monthlyEquivalentIncome = Math.round(
    (Math.max(0, grossAnnualIncome) + Math.max(0, coApplicantAnnualIncome)) / 12
  );

  const eligibility = React.useMemo(
    () =>
      calculateLoanEligibility({
        monthlyNetIncome: Math.max(0, grossAnnualIncome) / 12,
        coApplicantMonthlyIncome: Math.max(0, coApplicantAnnualIncome) / 12,
        existingMonthlyEmis: existingEmis,
        foirPercent,
        annualInterestRatePercent: ratePercent,
        tenureYears,
        propertyValue,
      }),
    [
      grossAnnualIncome,
      coApplicantAnnualIncome,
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

  const bankWiseRows = React.useMemo(
    () =>
      calculateBankWiseEligibilities({
        sector: sectorFilter,
        cibilRange: eligCibilRange,
        customCibilScore: eligCustomScore,
        employmentType,
        grossAnnualIncome,
        coApplicantGrossAnnualIncome: coApplicantAnnualIncome,
        existingMonthlyEmis: existingEmis,
        tenureYears,
        propertyValue,
        foirOverridePercent: useBankStandardFoir ? null : foirPercent,
      }),
    [
      sectorFilter,
      eligCibilRange,
      eligCustomScore,
      employmentType,
      grossAnnualIncome,
      coApplicantAnnualIncome,
      existingEmis,
      tenureYears,
      propertyValue,
      useBankStandardFoir,
      foirPercent,
    ]
  );

  const psuCount = INDIAN_BANK_HOME_LOANS.filter((b) => b.sector === 'psu').length;
  const privateCount = INDIAN_BANK_HOME_LOANS.filter((b) => b.sector === 'private').length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Calculator className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  Home Loan Eligibility Calculator (Bank &amp; Gross Annual Income)
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Choose a Bank Type, Lender &amp; CIBIL Score above to apply bank-specific FOIR &amp; interest rates on your Gross Annual Income.
                </CardDescription>
              </div>
              <Badge variant="neutral">India Bank Underwriting</Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Top Selector matching 1. Loan Details pattern */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Landmark className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Bank Type, Lender &amp; CIBIL Eligibility Norms
                </span>
                <Badge variant="neutral">
                  {activeBank ? `${activeBank.shortName} · ${foirPercent}% FOIR` : 'Custom FOIR'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="elig-bank-sector" className="text-xs">
                    Bank Type
                  </Label>
                  <Select
                    id="elig-bank-sector"
                    value={sectorFilter}
                    onChange={(e) => handleSectorChange(e.target.value as BankSectorFilter)}
                    className="min-h-9 py-1 text-xs"
                  >
                    <option value="all">All Major Banks (PSU + Private)</option>
                    <option value="psu">Public Sector Banks (PSU)</option>
                    <option value="private">Private Sector Banks</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="elig-bank-select" className="text-xs">
                    Select Bank
                  </Label>
                  <Select
                    id="elig-bank-select"
                    value={eligBankId}
                    onChange={(e) => handleBankChange(e.target.value)}
                    className="min-h-9 py-1 text-xs"
                  >
                    <option value="">Custom Lender Parameters</option>
                    {banksForDropdown.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.startingRatePercent.toFixed(2)}%–{b.endingRatePercent.toFixed(2)}%)
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="elig-cibil-range" className="text-xs">
                    CIBIL Score Range
                  </Label>
                  <Select
                    id="elig-cibil-range"
                    value={eligCibilRange}
                    onChange={(e) => handleCibilChange(e.target.value as CibilScoreRangeId)}
                    className="min-h-9 py-1 text-xs"
                  >
                    {CIBIL_SCORE_RANGES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {eligCibilRange === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="elig-custom-cibil" className="text-xs">
                      Custom CIBIL Score (300–900 or -1 NTC)
                    </Label>
                    <NumericTextInput
                      id="elig-custom-cibil"
                      integer
                      min={-1}
                      max={900}
                      value={eligCustomScore}
                      onValueChange={handleCustomCibilChange}
                      placeholder="e.g. 765 or -1"
                      className="min-h-9 py-1 text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <p className="text-[11px] text-[var(--text-secondary)] pb-1.5">
                      Pricing grid tier:{' '}
                      <strong className="text-[var(--text-primary)]">
                        {
                          CIBIL_SCORE_RANGES.find(
                            (c) => c.id === mapCustomCibilScoreToTier(eligCustomScore)
                          )?.shortLabel
                        }
                      </strong>
                    </p>
                  </div>
                </div>
              )}

              {activeBank && (
                <p className="text-[11px] text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">{activeBank.name}:</strong>{' '}
                  {activeBankNorms.eligibilityNote} (Max Tenure {activeBankNorms.maxTenureYears} yrs · Rate{' '}
                  <strong className="font-mono-num text-[var(--brand-primary)]">
                    {(resolvedBankRate?.ratePercent ?? ratePercent).toFixed(2)}% p.a.
                  </strong>
                  ).
                </p>
              )}
            </div>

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
                  <option value="salaried">Salaried Individual</option>
                  <option value="self_employed">Self-Employed / Business</option>
                </Select>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="elig-foir" className="text-xs">
                    Bank FOIR Ratio (%)
                  </Label>
                  <label className="inline-flex items-center gap-1 text-[10px] text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBankStandardFoir}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUseBankStandardFoir(checked);
                        if (checked) {
                          setFoirPercent(
                            employmentType === 'salaried'
                              ? activeBankNorms.salariedFoirPercent
                              : activeBankNorms.selfEmployedFoirPercent
                          );
                        }
                      }}
                    />
                    Auto Bank FOIR
                  </label>
                </div>
                <NumericTextInput
                  id="elig-foir"
                  min={20}
                  max={80}
                  value={foirPercent}
                  onValueChange={(val) => {
                    setUseBankStandardFoir(false);
                    setFoirPercent(val);
                  }}
                  placeholder="e.g. 60"
                  className="min-h-9 py-1 text-xs"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="elig-annual-income" className="text-xs">
                    Primary Gross Annual Income ({currency}/yr)
                  </Label>
                  <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                    {fmt(Math.round(grossAnnualIncome / 12))}/mo
                  </span>
                </div>
                <NumericTextInput
                  id="elig-annual-income"
                  blankZero
                  value={grossAnnualIncome}
                  onValueChange={setGrossAnnualIncome}
                  placeholder="e.g. 2400000"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="elig-coapp-annual" className="text-xs">
                    Co-Applicant Gross Annual Income ({currency}/yr)
                  </Label>
                  <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                    {fmt(Math.round(coApplicantAnnualIncome / 12))}/mo
                  </span>
                </div>
                <NumericTextInput
                  id="elig-coapp-annual"
                  value={coApplicantAnnualIncome}
                  onValueChange={setCoApplicantAnnualIncome}
                  placeholder="Optional e.g. 900000"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="elig-existing-emi" className="text-xs">
                  Existing Monthly EMIs ({currency}/mo)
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
                  Property Agreement Value ({currency}, Optional LTV Cap)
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
                  Interest Rate (% p.a.)
                </Label>
                <NumericTextInput
                  id="elig-rate"
                  max={25}
                  value={ratePercent}
                  onValueChange={setRatePercent}
                  placeholder="e.g. 8.2"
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
                <strong>RBI LTV Tiers:</strong> Banks fund up to <strong>90%</strong> for properties up to ₹30L, <strong>80%</strong> from ₹30L–₹75L, and <strong>75%</strong> above ₹75L. Eligibility equals the lower of Gross Annual Income FOIR capacity ({fmt(monthlyEquivalentIncome)}/mo eq.) and RBI LTV cap.
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Live Selected Bank Sanction Capacity */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {activeBank ? `${activeBank.shortName} Eligibility Result` : 'Estimated Sanction Capacity'}
            </CardTitle>
            <CardDescription className="text-xs">
              Based on {fmt(grossAnnualIncome + coApplicantAnnualIncome)}/yr gross income · Compare with plan ({currentLoanAmount > 0 ? fmt(currentLoanAmount) : '₹0'}).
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
                Est. EMI at limit:{' '}
                <span className="font-mono-num font-semibold text-white">
                  {fmt(estimatedEmiAtMax)}/mo
                </span>{' '}
                · {tenureYears} yrs @ {ratePercent}%
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] divide-y divide-[var(--border-subtle)] text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">Combined Gross Annual Income</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(grossAnnualIncome + coApplicantAnnualIncome)}/yr
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">Monthly Equivalent (Annual ÷ 12)</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {fmt(eligibility.totalMonthlyIncome)}/mo
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[var(--text-secondary)]">
                  Max EMI Capacity ({foirPercent}% FOIR less EMIs)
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
                      : 'Gross Annual Income FOIR capacity'}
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
                  tenureYears,
                  eligBankId || undefined,
                  eligCibilRange,
                  eligCibilRange === 'custom' ? eligCustomScore : undefined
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

      {/* Bank-by-Bank Eligibility Comparison on the User's Gross Annual Income */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Bank-Wise Loan Eligibility Comparison (Each Lender)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Compare maximum eligible loan across Public Sector (PSU) &amp; Private banks for {fmt(grossAnnualIncome + coApplicantAnnualIncome)}/yr gross income.
              </CardDescription>
            </div>
            <Tabs
              variant="pills"
              ariaLabel="Eligibility Bank Sector Filter"
              activeTab={sectorFilter}
              onChange={(val) => handleSectorChange(val as BankSectorFilter)}
              tabs={[
                { id: 'all', label: `All Banks (${INDIAN_BANK_HOME_LOANS.length})` },
                { id: 'psu', label: `PSU (${psuCount})` },
                { id: 'private', label: `Private (${privateCount})` },
              ]}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Bank</th>
                  <th className="py-2.5 px-3">Sector</th>
                  <th className="py-2.5 px-3">Rate (Selected CIBIL)</th>
                  <th className="py-2.5 px-3">FOIR / Tenure</th>
                  <th className="py-2.5 px-3">Max EMI Capacity</th>
                  <th className="py-2.5 px-3">Max Eligible Loan</th>
                  <th className="py-2.5 px-3 text-right">Select</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                {bankWiseRows.map((row) => {
                  const selected = row.bank.id === eligBankId;
                  return (
                    <tr
                      key={row.bank.id}
                      className={
                        selected
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/20'
                          : 'hover:bg-[var(--surface-elevated)]/60 transition-colors'
                      }
                    >
                      <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                        {row.bank.name}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant={row.bank.sector === 'psu' ? 'primary' : 'neutral'}>
                          {row.bank.sector === 'psu' ? 'PSU' : 'Private'}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 font-mono-num font-semibold text-[var(--brand-primary)]">
                        {row.applicableRatePercent.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[var(--text-secondary)]">
                        {row.foirUsedPercent}% · {row.effectiveTenureYears}y
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[var(--text-primary)]">
                        {fmt(row.eligibility.netAvailableEmi)}/mo
                      </td>
                      <td className="py-2.5 px-3 font-mono-num font-bold text-[var(--text-primary)]">
                        {fmt(row.eligibility.maxEligibleLoanAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? 'secondary' : 'outline'}
                          onClick={() => handleBankChange(row.bank.id)}
                          className="h-8 text-xs"
                        >
                          {selected ? 'Selected' : 'Check Bank'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-2.5">
            {bankWiseRows.map((row) => {
              const selected = row.bank.id === eligBankId;
              return (
                <div
                  key={row.bank.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {row.bank.name}
                    </span>
                    <Badge variant={row.bank.sector === 'psu' ? 'primary' : 'neutral'}>
                      {row.bank.sector === 'psu' ? 'PSU' : 'Private'}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[var(--surface-elevated)] p-2 text-xs">
                    <div>
                      <span className="block text-[10px] text-[var(--text-muted)]">Max Loan</span>
                      <span className="font-mono-num font-bold text-[var(--text-primary)]">
                        {fmt(row.eligibility.maxEligibleLoanAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--text-muted)]">Rate</span>
                      <span className="font-mono-num font-semibold text-[var(--brand-primary)]">
                        {row.applicableRatePercent.toFixed(2)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--text-muted)]">FOIR</span>
                      <span className="font-mono-num">
                        {row.foirUsedPercent}% · {row.effectiveTenureYears}y
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={selected ? 'secondary' : 'outline'}
                    onClick={() => handleBankChange(row.bank.id)}
                    className="w-full h-8 text-xs"
                  >
                    {selected ? 'Selected Bank' : `Inspect ${row.bank.shortName} Eligibility`}
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
