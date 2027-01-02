import * as React from 'react';
import {
  Award,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileDown,
  Filter,
  Info,
  Landmark,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { CibilScoreTierId } from '@/types/loan';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import { calculateHomeLoan } from '@/engine/homeLoanEngine';
import { createDefaultLoanScenario } from '@/services/loanStorageService';
import { exportBankComparisonToPdf } from '@/services/loanExportService';
import { formatDurationYearsMonths } from '@/features/loan-calculator/utils/loanFormatters';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NumericTextInput,
  Select,
  Tabs,
} from '@/shared/ui';
import {
  BANK_COMPARISON_PROFILES,
  DEFAULT_SCORECARD_WEIGHTS,
  calculateOverdraftInterestImpact,
  computeWeightedBankScores,
  deleteSavedBankComparison,
  loadSavedBankComparisons,
  saveBankComparisonSnapshot,
  type ComprehensiveBankProfile,
  type SavedBankComparison,
  type ScorecardWeights,
} from '@/features/loan-calculator/data/bankComparisonMatrix';

type PlatformSectionTab =
  | 'rates'
  | 'prepayment'
  | 'overdraft'
  | 'calculator'
  | 'charges_scorecard';

type ResearchCibilFilter = 'below_700' | '730_749' | '750_779' | '780_799' | '800_plus';

const CIBIL_FILTER_LABELS: Array<{ id: ResearchCibilFilter; label: string }> = [
  { id: '800_plus', label: '800 & Above' },
  { id: '780_799', label: '780–799' },
  { id: '750_779', label: '750–779' },
  { id: '730_749', label: '700–749' },
  { id: 'below_700', label: 'Below 700' },
];

interface BankComparisonPlatformSectionProps {
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  fmt: (val: number) => string;
  onApplyBankSelectionToMain: (bankId: string, ratePercent: number) => void;
}

export function BankComparisonPlatformSection({
  currency,
  numberingSystem,
  fmt,
  onApplyBankSelectionToMain,
}: BankComparisonPlatformSectionProps) {
  // Search, Filters & Compare Selection
  const [activeResearchTab, setActiveResearchTab] = React.useState<PlatformSectionTab>('rates');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [cibilFilter, setCibilFilter] = React.useState<ResearchCibilFilter>('780_799');
  const [maxRateFilter, setMaxRateFilter] = React.useState<number>(10);
  const [prepaymentFilter, setPrepaymentFilter] = React.useState<
    'all' | 'High Flexibility' | 'Standard Flexibility'
  >('all');
  const [selectedCompareIds, setSelectedCompareIds] = React.useState<string[]>([
    'sbi',
    'hdfc',
    'union',
  ]);
  const [expandedBankId, setExpandedBankId] = React.useState<string | null>('sbi');
  const [savedComparisons, setSavedComparisons] = React.useState<SavedBankComparison[]>(() =>
    loadSavedBankComparisons()
  );
  const [saveToast, setSaveToast] = React.useState<string | null>(null);

  // Overdraft Interactive Simulator (Default: ₹90 Lakh @ 8.30%, ₹5 Lakh surplus)
  const [odLoanOutstanding, setOdLoanOutstanding] = React.useState<number>(9000000);
  const [odRatePercent, setOdRatePercent] = React.useState<number>(8.3);
  const [odSurplusDeposited, setOdSurplusDeposited] = React.useState<number>(500000);

  // Interactive Dual-Bank EMI & Prepayment Calculator (Default: ₹90,00,000, 30 yrs, 8.30%)
  const [propertyValue, setPropertyValue] = React.useState<number>(11250000);
  const [downPayment, setDownPayment] = React.useState<number>(2250000);
  const [calcLoanAmount, setCalcLoanAmount] = React.useState<number>(9000000);
  const [calcRatePercent, setCalcRatePercent] = React.useState<number>(8.3);
  const [calcTenureYears, setCalcTenureYears] = React.useState<number>(30);
  const [manualEmiOverride, setManualEmiOverride] = React.useState<number>(0);
  const [extraMonthlyPrepay, setExtraMonthlyPrepay] = React.useState<number>(5000);
  const [annualLumpPrepay, setAnnualLumpPrepay] = React.useState<number>(100000);
  const [prepayMode, setPrepayMode] = React.useState<'reduce_tenure' | 'reduce_emi'>(
    'reduce_tenure'
  );
  const [compareBankAId, setCompareBankAId] = React.useState<string>('sbi');
  const [compareBankBId, setCompareBankBId] = React.useState<string>('hdfc');

  // Scorecard Custom Weights (Default: 30 / 20 / 15 / 10 / 10 / 10 / 5)
  const [weights, setWeights] = React.useState<ScorecardWeights>(DEFAULT_SCORECARD_WEIGHTS);

  const cibilLabel =
    CIBIL_FILTER_LABELS.find((c) => c.id === cibilFilter)?.label ?? '780–799';

  const rankedScores = React.useMemo(() => computeWeightedBankScores(weights), [weights]);
  const scoreByBankId = React.useMemo(
    () => new Map(rankedScores.map((r) => [r.profile.core.id, r])),
    [rankedScores]
  );

  const filteredProfiles = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BANK_COMPARISON_PROFILES.filter((p) => {
      const tierRate = p.core.ratesByCibil[cibilFilter as CibilScoreTierId];
      if (tierRate > maxRateFilter) return false;
      if (prepaymentFilter !== 'all' && p.prepayment.flexibilityTier !== prepaymentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.core.name.toLowerCase().includes(q) ||
        p.core.shortName.toLowerCase().includes(q) ||
        p.overdraft.productName.toLowerCase().includes(q) ||
        p.interest.benchmarkName.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, cibilFilter, maxRateFilter, prepaymentFilter]);

  const compareProfiles = React.useMemo(
    () =>
      selectedCompareIds
        .map((id) => BANK_COMPARISON_PROFILES.find((p) => p.core.id === id))
        .filter((p): p is ComprehensiveBankProfile => Boolean(p)),
    [selectedCompareIds]
  );

  const toggleCompareBank = (bankId: string) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(bankId)) {
        return prev.length > 1 ? prev.filter((id) => id !== bankId) : prev;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), bankId];
      }
      return [...prev, bankId];
    });
  };

  // OD Simulator result
  const odImpact = React.useMemo(
    () =>
      calculateOverdraftInterestImpact({
        loanOutstanding: odLoanOutstanding,
        annualRatePercent: odRatePercent,
        surplusDeposited: odSurplusDeposited,
      }),
    [odLoanOutstanding, odRatePercent, odSurplusDeposited]
  );

  // Interactive Calculator Reusing homeLoanEngine (Single + Dual-Bank)
  const primaryCalcResult = React.useMemo(() => {
    const base = createDefaultLoanScenario('Comparison Plan');
    base.loanAmount = calcLoanAmount;
    base.annualInterestRatePercent = calcRatePercent;
    base.tenureYears = calcTenureYears;
    base.prepaymentImpactMode = prepayMode;
    base.manualEmiEnabled = manualEmiOverride > 0;
    base.manualEmiAmount = manualEmiOverride;
    base.asOfMonth = 12;
    base.extraPayments = [
      ...(extraMonthlyPrepay > 0
        ? [
            {
              id: 'cmp_m',
              amount: extraMonthlyPrepay,
              type: 'recurring_monthly' as const,
              inputMode: 'month' as const,
              startMonth: 1,
              paymentDate: base.startDate,
              description: 'Additional Monthly Prepayment',
              enabled: true,
            },
          ]
        : []),
      ...(annualLumpPrepay > 0
        ? [
            {
              id: 'cmp_y',
              amount: annualLumpPrepay,
              type: 'recurring_yearly' as const,
              inputMode: 'month' as const,
              startMonth: 12,
              paymentDate: base.startDate,
              description: 'Annual Lump-Sum Prepayment',
              enabled: true,
            },
          ]
        : []),
    ];
    return calculateHomeLoan(base);
  }, [
    calcLoanAmount,
    calcRatePercent,
    calcTenureYears,
    prepayMode,
    manualEmiOverride,
    extraMonthlyPrepay,
    annualLumpPrepay,
  ]);

  const dualBankResults = React.useMemo(() => {
    const evalForBank = (bankId: string) => {
      const profile = BANK_COMPARISON_PROFILES.find((p) => p.core.id === bankId)!;
      const rate = profile.core.ratesByCibil[cibilFilter as CibilScoreTierId];
      const sc = createDefaultLoanScenario(profile.core.name);
      sc.loanAmount = calcLoanAmount;
      sc.annualInterestRatePercent = rate;
      sc.tenureYears = calcTenureYears;
      sc.prepaymentImpactMode = prepayMode;
      sc.extraPayments =
        extraMonthlyPrepay > 0 || annualLumpPrepay > 0
          ? [
              ...(extraMonthlyPrepay > 0
                ? [
                    {
                      id: `m_${bankId}`,
                      amount: extraMonthlyPrepay,
                      type: 'recurring_monthly' as const,
                      inputMode: 'month' as const,
                      startMonth: 1,
                      paymentDate: sc.startDate,
                      description: 'Monthly Prepay',
                      enabled: true,
                    },
                  ]
                : []),
              ...(annualLumpPrepay > 0
                ? [
                    {
                      id: `y_${bankId}`,
                      amount: annualLumpPrepay,
                      type: 'recurring_yearly' as const,
                      inputMode: 'month' as const,
                      startMonth: 12,
                      paymentDate: sc.startDate,
                      description: 'Annual Prepay',
                      enabled: true,
                    },
                  ]
                : []),
            ]
          : [];
      return { profile, rate, calc: calculateHomeLoan(sc) };
    };
    return {
      a: evalForBank(compareBankAId),
      b: evalForBank(compareBankBId),
    };
  }, [
    compareBankAId,
    compareBankBId,
    cibilFilter,
    calcLoanAmount,
    calcTenureYears,
    prepayMode,
    extraMonthlyPrepay,
    annualLumpPrepay,
  ]);

  const handlePropertyOrDownChange = (nextProp: number, nextDown: number) => {
    setPropertyValue(nextProp);
    setDownPayment(nextDown);
    setCalcLoanAmount(Math.max(0, nextProp - nextDown));
  };

  const handleResetAll = () => {
    setSearchQuery('');
    setCibilFilter('780_799');
    setMaxRateFilter(10);
    setPrepaymentFilter('all');
    setSelectedCompareIds(['sbi', 'hdfc', 'union']);
    setOdLoanOutstanding(9000000);
    setOdRatePercent(8.3);
    setOdSurplusDeposited(500000);
    setPropertyValue(11250000);
    setDownPayment(2250000);
    setCalcLoanAmount(9000000);
    setCalcRatePercent(8.3);
    setCalcTenureYears(30);
    setManualEmiOverride(0);
    setExtraMonthlyPrepay(5000);
    setAnnualLumpPrepay(100000);
    setPrepayMode('reduce_tenure');
    setWeights(DEFAULT_SCORECARD_WEIGHTS);
  };

  const handleSaveComparison = () => {
    const names = compareProfiles.map((p) => p.core.shortName).join(' vs ');
    const updated = saveBankComparisonSnapshot({
      title: `${names} · ${fmt(calcLoanAmount)}`,
      cibilTier: cibilLabel,
      bankIds: selectedCompareIds,
      loanAmount: calcLoanAmount,
      tenureYears: calcTenureYears,
    });
    setSavedComparisons(updated);
    setSaveToast(`Saved comparison "${names}" to local browser storage.`);
    setTimeout(() => setSaveToast(null), 4000);
  };

  const weightsTotal =
    weights.lowestInterestRate +
    weights.prepaymentFlexibility +
    weights.chargeTransparency +
    weights.digitalServicing +
    weights.overdraftFacility +
    weights.loanProcessingExperience +
    weights.customerSupport;

  return (
    <div className="space-y-5">
      {/* Header & Global Controls */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Scale className="h-4.5 w-4.5 text-[var(--brand-primary)]" aria-hidden="true" />
                Home Loan Comparison &amp; Bank Research Platform (10 Indian Banks)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Compare advertised vs eligible CIBIL rates, RBI-compliant prepayment rules, Overdraft offset savings, all-in fees &amp; custom weighted suitability scores.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="button" size="sm" variant="outline" onClick={handleSaveComparison}>
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                Save Comparison
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  exportBankComparisonToPdf({
                    profiles: compareProfiles.length > 0 ? compareProfiles : filteredProfiles,
                    rankedScores,
                    cibilLabel,
                    cibilTierId: cibilFilter,
                    loanAmount: calcLoanAmount,
                    tenureYears: calcTenureYears,
                    currency,
                    numberingSystem,
                  })
                }
              >
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={handleResetAll}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {saveToast && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50/75 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {saveToast}
            </div>
          )}

          {/* Filter Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <div className="space-y-1">
              <Label htmlFor="cmp-search" className="text-xs">
                Search Bank / OD Product
              </Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <Input
                  id="cmp-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="SBI, HDFC, MaxGain, RBLR..."
                  className="min-h-9 py-1 pl-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cmp-cibil-filter" className="text-xs">
                Filter CIBIL Score Bracket
              </Label>
              <Select
                id="cmp-cibil-filter"
                value={cibilFilter}
                onChange={(e) => setCibilFilter(e.target.value as ResearchCibilFilter)}
                className="min-h-9 py-1 text-xs"
              >
                <option value="800_plus">800 and above</option>
                <option value="780_799">780–799</option>
                <option value="750_779">750–779</option>
                <option value="730_749">700–749</option>
                <option value="below_700">Below 700</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cmp-max-rate" className="text-xs">
                Max Applicable Rate ({cibilLabel})
              </Label>
              <Select
                id="cmp-max-rate"
                value={String(maxRateFilter)}
                onChange={(e) => setMaxRateFilter(Number(e.target.value))}
                className="min-h-9 py-1 text-xs"
              >
                <option value="12">All Rates (up to 12%+)</option>
                <option value="8.25">Up to 8.25% p.a.</option>
                <option value="8.5">Up to 8.50% p.a.</option>
                <option value="9">Up to 9.00% p.a.</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cmp-prepay-filter" className="text-xs">
                Prepayment Flexibility Filter
              </Label>
              <Select
                id="cmp-prepay-filter"
                value={prepaymentFilter}
                onChange={(e) =>
                  setPrepaymentFilter(
                    e.target.value as 'all' | 'High Flexibility' | 'Standard Flexibility'
                  )
                }
                className="min-h-9 py-1 text-xs"
              >
                <option value="all">All Flexibility Tiers</option>
                <option value="High Flexibility">High Flexibility (Online + Unlimited)</option>
                <option value="Standard Flexibility">Standard Flexibility</option>
              </Select>
            </div>
          </div>

          {/* Select Banks to Compare Side-by-Side (2-4) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Filter className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                Select Banks to Compare Side by Side ({selectedCompareIds.length}/4 active):
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Sources verified 2027-01-02 · Advertised starting floors differ from CIBIL-sanctioned rates
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BANK_COMPARISON_PROFILES.map((p) => {
                const isSelected = selectedCompareIds.includes(p.core.id);
                return (
                  <button
                    key={p.core.id}
                    type="button"
                    onClick={() => toggleCompareBank(p.core.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#1f242b] text-white shadow-xs'
                        : 'bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isSelected ? '✓ ' : '+ '}
                    {p.core.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Side-by-Side Selected Banks Snapshot Grid */}
          {compareProfiles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {compareProfiles.map((p) => {
                const rankRow = scoreByBankId.get(p.core.id);
                const cibilRate = p.core.ratesByCibil[cibilFilter as CibilScoreTierId];
                return (
                  <div
                    key={p.core.id}
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] p-3.5 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {p.core.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {p.interest.benchmarkName}
                        </p>
                      </div>
                      <Badge variant="primary">
                        {rankRow ? `${rankRow.weightedScoreOutOf100}/100` : '—'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-[var(--surface-elevated)] p-2 text-xs">
                      <div>
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          Adv. Floor
                        </span>
                        <span className="font-mono-num font-semibold">
                          {p.core.startingRatePercent.toFixed(2)}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          For {cibilLabel}
                        </span>
                        <span className="font-mono-num font-bold text-[var(--brand-primary)]">
                          {cibilRate.toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      <li>
                        <strong>Online Prepay:</strong> {p.prepayment.onlinePrepayment}
                      </li>
                      <li>
                        <strong>Overdraft:</strong>{' '}
                        {p.overdraft.offered ? p.overdraft.productName : 'Not offered'}
                      </li>
                      <li>
                        <strong>Fee:</strong> {p.core.processingFeeSummary}
                      </li>
                    </ul>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onApplyBankSelectionToMain(p.core.id, cibilRate)}
                      className="w-full h-7 text-[11px]"
                    >
                      Use {cibilRate.toFixed(2)}% in EMI Planner
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Research Module Tabs */}
          <div className="pt-1 border-t border-[var(--border-subtle)]">
            <Tabs
              variant="pills"
              ariaLabel="Home Loan Research Modules"
              activeTab={activeResearchTab}
              onChange={(val) => setActiveResearchTab(val as PlatformSectionTab)}
              tabs={[
                { id: 'rates', label: '1. Interest Rates (10 Banks)' },
                { id: 'prepayment', label: '2. Prepayment & Flexibility' },
                { id: 'overdraft', label: '3. Overdraft Home Loans' },
                { id: 'calculator', label: '4. EMI & Dual-Bank Calculator' },
                { id: 'charges_scorecard', label: '5. Additional Charges & Scorecard' },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {/* Module 1: Dynamic 10-Bank Interest Rate Comparison */}
      {activeResearchTab === 'rates' && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  10-Bank Interest Rate Comparison ({cibilLabel} CIBIL Filter)
                </CardTitle>
                <CardDescription className="text-xs">
                  Clearly distinguishes advertised floor rates from CIBIL-tiered rates, salaried vs self-employed ranges, benchmarks &amp; negotiated offers. Click any row to expand KFS/MITC notes.
                </CardDescription>
              </div>
              <Badge variant="neutral">Showing {filteredProfiles.length} of 10 Banks</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 px-3">Bank</th>
                    <th className="py-2.5 px-3">Min Adv. – Max</th>
                    <th className="py-2.5 px-3">Rate ({cibilLabel})</th>
                    <th className="py-2.5 px-3">Salaried Range</th>
                    <th className="py-2.5 px-3">Self-Employed Range</th>
                    <th className="py-2.5 px-3">Benchmark &amp; Spread</th>
                    <th className="py-2.5 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                  {filteredProfiles.map((p) => {
                    const isExpanded = expandedBankId === p.core.id;
                    const tierRate = p.core.ratesByCibil[cibilFilter as CibilScoreTierId];
                    return (
                      <React.Fragment key={p.core.id}>
                        <tr
                          onClick={() =>
                            setExpandedBankId(isExpanded ? null : p.core.id)
                          }
                          className="hover:bg-[var(--surface-elevated)]/60 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                            {p.core.name}
                            <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                              Verified {p.core.lastVerifiedDate}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono-num">
                            {p.core.startingRatePercent.toFixed(2)}% –{' '}
                            {p.core.endingRatePercent.toFixed(2)}%
                          </td>
                          <td className="py-2.5 px-3 font-mono-num font-bold text-[var(--brand-primary)]">
                            {tierRate.toFixed(2)}%
                          </td>
                          <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                            {p.interest.salariedRangeDisplay}
                          </td>
                          <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                            {p.interest.selfEmployedRangeDisplay}
                          </td>
                          <td className="py-2.5 px-3 text-[var(--text-secondary)] max-w-[230px]">
                            <span className="font-medium text-[var(--text-primary)] block">
                              {p.interest.benchmarkName}
                            </span>
                            <span className="text-[11px]">{p.interest.bankSpreadNote}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              aria-label={`Toggle details for ${p.core.name}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[var(--surface-elevated)]/80">
                            <td colSpan={7} className="p-3.5">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                                <div>
                                  <p className="font-semibold text-[var(--text-primary)]">
                                    Floating vs Fixed &amp; Benchmark
                                  </p>
                                  <p className="text-[var(--text-secondary)] mt-0.5">
                                    {p.interest.floatingVsFixed}. {p.interest.benchmarkRateNote}
                                  </p>
                                </div>
                                <div>
                                  <p className="font-semibold text-[var(--text-primary)]">
                                    Special Negotiated / Campaign Rates
                                  </p>
                                  <p className="text-[var(--text-secondary)] mt-0.5">
                                    {p.interest.specialNegotiatedRatesNote}
                                  </p>
                                </div>
                                <div>
                                  <p className="font-semibold text-[var(--text-primary)]">
                                    Direct vs DSA / Official Source
                                  </p>
                                  <p className="text-[var(--text-secondary)] mt-0.5">
                                    {p.interest.directVsDsaNote}
                                  </p>
                                  <a
                                    href={p.core.officialUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
                                  >
                                    {p.core.sourceName}{' '}
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-[var(--text-muted)]">
              Note: Actual sanctioned interest rates depend on your exact bureau score, income stability, loan slab, property type/LTV, and final bank underwriting approval.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Module 2: Prepayment & Repayment Flexibility Matrix */}
      {activeResearchTab === 'prepayment' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Prepayment &amp; Repayment Flexibility Matrix (10 Banks)
              </CardTitle>
              <CardDescription className="text-xs">
                RBI mandates ₹0 prepayment/foreclosure penalty on individual floating-rate home loans, but online convenience, minimum amounts, and tranche rules vary by bank.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 px-3">Feature</th>
                      {compareProfiles.map((p) => (
                        <th key={p.core.id} className="py-2.5 px-3">
                          <span className="block">{p.core.shortName}</span>
                          <Badge
                            variant={
                              p.prepayment.flexibilityTier === 'High Flexibility'
                                ? 'success'
                                : 'neutral'
                            }
                          >
                            {p.prepayment.flexibilityTier}
                          </Badge>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                    {[
                      ['Part-Prepayment', (p: ComprehensiveBankProfile) => p.prepayment.partPrepayment],
                      ['Full Foreclosure', (p: ComprehensiveBankProfile) => p.prepayment.fullForeclosure],
                      ['Prepayment Charges', (p: ComprehensiveBankProfile) => p.prepayment.prepaymentCharges],
                      ['Minimum Prepayment', (p: ComprehensiveBankProfile) => p.prepayment.minimumPrepayment],
                      ['Frequency Restrictions', (p: ComprehensiveBankProfile) => p.prepayment.frequencyRestrictions],
                      ['Online Prepayment', (p: ComprehensiveBankProfile) => p.prepayment.onlinePrepayment],
                      ['Tenure Reduction', (p: ComprehensiveBankProfile) => p.prepayment.tenureReduction],
                      ['EMI Reduction', (p: ComprehensiveBankProfile) => p.prepayment.emiReduction],
                      [
                        'Under-Construction Prepayment',
                        (p: ComprehensiveBankProfile) => p.prepayment.underConstructionPrepayment,
                      ],
                      [
                        'Additional Principal Repayment',
                        (p: ComprehensiveBankProfile) => p.prepayment.additionalPrincipalRepayment,
                      ],
                    ].map(([label, getter]) => (
                      <tr key={String(label)} className="hover:bg-[var(--surface-elevated)]/50">
                        <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {label as string}
                        </td>
                        {compareProfiles.map((p) => (
                          <td
                            key={`${label}-${p.core.id}`}
                            className="py-2.5 px-3 text-[var(--text-secondary)]"
                          >
                            {(getter as (x: ComprehensiveBankProfile) => string)(p)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Reducing EMI vs Reducing Tenure Explanation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-950/20 p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    Option 1: Reduce Loan Tenure (Default &amp; Maximum Savings)
                  </p>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Keeps your monthly EMI unchanged while slicing months or years off the end of your loan. Because principal shrinks faster against a fixed EMI, <strong>reducing tenure saves roughly 2× to 3× more cumulative interest</strong> than reducing EMI.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-[var(--text-primary)]">
                    Option 2: Reduce Monthly EMI (Cash-Flow Relief)
                  </p>
                  <p className="text-[var(--text-secondary)] leading-relaxed">
                    Keeps your original loan end date unchanged and lowers each monthly installment. Useful when managing temporary household cash-flow pressure, though total lifetime interest saved is lower than tenure reduction.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Module 3: Overdraft Home Loan Facilities & Interactive Simulator */}
      {activeResearchTab === 'overdraft' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wallet className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  Overdraft Daily Interest Simulator
                </CardTitle>
                <CardDescription className="text-xs">
                  See how parking withdrawable surplus in OD accounts like SBI MaxGain or Union Smart Save lowers interest without locking away cash.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <div className="space-y-1">
                  <Label htmlFor="od-loan-bal" className="text-xs">
                    Loan Outstanding ({currency})
                  </Label>
                  <NumericTextInput
                    id="od-loan-bal"
                    value={odLoanOutstanding}
                    onValueChange={setOdLoanOutstanding}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="od-rate" className="text-xs">
                      Interest Rate (% p.a.)
                    </Label>
                    <NumericTextInput
                      id="od-rate"
                      max={20}
                      value={odRatePercent}
                      onValueChange={setOdRatePercent}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="od-surplus" className="text-xs">
                      Surplus Deposited ({currency})
                    </Label>
                    <NumericTextInput
                      id="od-surplus"
                      value={odSurplusDeposited}
                      onValueChange={setOdSurplusDeposited}
                    />
                  </div>
                </div>

                <div className="slate-dark-summary rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Effective Interest-Bearing Balance</span>
                    <span className="font-mono-num font-bold text-white text-base">
                      {fmt(odImpact.effectiveInterestBearingBalance)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15 text-xs">
                    <div>
                      <span className="block text-[10px] text-slate-300">
                        Monthly Interest Saved
                      </span>
                      <span className="font-mono-num font-bold text-emerald-300">
                        {fmt(odImpact.monthlyInterestSaved)}/mo
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-300">
                        Annual Interest Saved
                      </span>
                      <span className="font-mono-num font-bold text-emerald-300">
                        {fmt(odImpact.annualizedInterestSaved)}/yr
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300 pt-1">
                    Daily interest drops from {fmt(odImpact.standardDailyInterest)}/day to{' '}
                    {fmt(odImpact.odDailyInterest)}/day.
                  </p>
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                  <Info className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Actual savings depend on each bank&apos;s daily rest calculation method, OD interest rate premium (+0.25% to +0.50%), and constraints (e.g. Union Smart Save 10% scheduled-balance cap).
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Overdraft-Linked Home Loan Schemes (10-Bank Research)
                </CardTitle>
                <CardDescription className="text-xs">
                  Covers SBI MaxGain, Union Bank Smart Save, Baroda Advantage, PNB Max-Saver, ICICI Money Saver, Axis Super Saver, and BOI Star Smart.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <th className="py-2 px-3">Bank &amp; OD Product</th>
                        <th className="py-2 px-3">Rate Spread / Rules</th>
                        <th className="py-2 px-3">Withdrawable / Min Balance</th>
                        <th className="py-2 px-3">Facility &amp; Eligibility</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                      {BANK_COMPARISON_PROFILES.map((p) => (
                        <tr key={p.core.id} className="hover:bg-[var(--surface-elevated)]/50">
                          <td className="py-2.5 px-3 align-top">
                            <span className="font-semibold text-[var(--text-primary)] block">
                              {p.core.shortName}
                            </span>
                            <Badge variant={p.overdraft.offered ? 'success' : 'neutral'}>
                              {p.overdraft.offered ? p.overdraft.productName : 'Not Offered / N.C.'}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 align-top text-[var(--text-secondary)]">
                            <strong className="block text-[var(--text-primary)]">
                              {p.overdraft.rateSpreadOverTerm}
                            </strong>
                            <span className="text-[11px]">{p.overdraft.dailyInterestMethod}</span>
                          </td>
                          <td className="py-2.5 px-3 align-top text-[var(--text-secondary)]">
                            <span className="block">{p.overdraft.surplusWithdrawable}</span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {p.overdraft.minimumBalanceRequirement}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 align-top text-[var(--text-secondary)]">
                            <span className="block">{p.overdraft.facilityCharges}</span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {p.overdraft.eligibilityConditions}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Module 4: Interactive EMI, Prepayment & Two-Bank Comparator */}
      {activeResearchTab === 'calculator' && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Interactive Home Loan EMI &amp; Prepayment Simulator (Default: ₹90L · 30 Yrs · 8.30%)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Reuses PropValue&apos;s reducing-balance amortization engine to compute interest saved, time saved &amp; two-bank outcomes side-by-side.
                  </CardDescription>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={handleResetAll}>
                  Reset Defaults
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="space-y-1">
                  <Label htmlFor="cmp-prop-val" className="text-xs">
                    Property Value ({currency})
                  </Label>
                  <NumericTextInput
                    id="cmp-prop-val"
                    value={propertyValue}
                    onValueChange={(v) => handlePropertyOrDownChange(v, downPayment)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-down-pay" className="text-xs">
                    Down Payment ({currency})
                  </Label>
                  <NumericTextInput
                    id="cmp-down-pay"
                    value={downPayment}
                    onValueChange={(v) => handlePropertyOrDownChange(propertyValue, v)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-loan-amt" className="text-xs">
                    Loan Amount ({currency})
                  </Label>
                  <NumericTextInput
                    id="cmp-loan-amt"
                    value={calcLoanAmount}
                    onValueChange={setCalcLoanAmount}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-rate" className="text-xs">
                    Interest Rate (% p.a.)
                  </Label>
                  <NumericTextInput
                    id="cmp-rate"
                    max={25}
                    value={calcRatePercent}
                    onValueChange={setCalcRatePercent}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-tenure" className="text-xs">
                    Loan Tenure (Years)
                  </Label>
                  <NumericTextInput
                    id="cmp-tenure"
                    integer
                    min={1}
                    max={35}
                    value={calcTenureYears}
                    onValueChange={(v) => setCalcTenureYears(Math.max(1, v))}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-emi-override" className="text-xs">
                    Monthly EMI Override (0 = Auto)
                  </Label>
                  <NumericTextInput
                    id="cmp-emi-override"
                    value={manualEmiOverride}
                    onValueChange={setManualEmiOverride}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-extra-monthly" className="text-xs">
                    Extra Monthly Prepay ({currency})
                  </Label>
                  <NumericTextInput
                    id="cmp-extra-monthly"
                    value={extraMonthlyPrepay}
                    onValueChange={setExtraMonthlyPrepay}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cmp-annual-lump" className="text-xs">
                    Annual Lump-Sum Prepay ({currency})
                  </Label>
                  <NumericTextInput
                    id="cmp-annual-lump"
                    value={annualLumpPrepay}
                    onValueChange={setAnnualLumpPrepay}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {[
                  ['Monthly EMI', fmt(primaryCalcResult.activeInitialEmi)],
                  ['Total Interest', fmt(primaryCalcResult.totalInterestPayable)],
                  ['Total Repayment', fmt(primaryCalcResult.totalRepayment)],
                  ['Outstanding @ Yr 1', fmt(primaryCalcResult.outstandingPrincipalAsOf)],
                  ['Closure Date', primaryCalcResult.expectedClosureDate],
                  ['Interest Saved', fmt(primaryCalcResult.interestSaved)],
                  ['Time Saved', formatDurationYearsMonths(primaryCalcResult.monthsSaved)],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3"
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {label}
                    </span>
                    <p className="font-mono-num text-sm font-bold text-[var(--text-primary)] mt-1">
                      {val}
                    </p>
                  </div>
                ))}
              </div>

              {/* Dual-Bank Side-by-Side Comparison on Identical Loan & Tenure */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    Compare Two Banks on Identical {fmt(calcLoanAmount)} · {calcTenureYears} Yrs ({cibilLabel} CIBIL)
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Select
                      aria-label="Select Bank A"
                      value={compareBankAId}
                      onChange={(e) => setCompareBankAId(e.target.value)}
                      className="min-h-8 py-1 text-xs"
                    >
                      {BANK_COMPARISON_PROFILES.map((p) => (
                        <option key={p.core.id} value={p.core.id}>
                          Bank A: {p.core.name}
                        </option>
                      ))}
                    </Select>
                    <span className="font-bold text-[var(--text-muted)]">vs</span>
                    <Select
                      aria-label="Select Bank B"
                      value={compareBankBId}
                      onChange={(e) => setCompareBankBId(e.target.value)}
                      className="min-h-8 py-1 text-xs"
                    >
                      {BANK_COMPARISON_PROFILES.map((p) => (
                        <option key={p.core.id} value={p.core.id}>
                          Bank B: {p.core.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[dualBankResults.a, dualBankResults.b].map((side, idx) => (
                    <div
                      key={`${side.profile.core.id}-${idx}`}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[var(--text-primary)]">
                          {side.profile.core.name}
                        </span>
                        <Badge variant="primary">{side.rate.toFixed(2)}% p.a.</Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] text-[var(--text-muted)] block">
                            Monthly EMI
                          </span>
                          <span className="font-mono-num font-semibold">
                            {fmt(side.calc.activeInitialEmi)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-muted)] block">
                            Total Interest
                          </span>
                          <span className="font-mono-num font-semibold">
                            {fmt(side.calc.totalInterestPayable)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-muted)] block">
                            Interest Saved
                          </span>
                          <span className="font-mono-num font-semibold text-emerald-600">
                            {fmt(side.calc.interestSaved)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-muted)] block">
                            Closure Date
                          </span>
                          <span className="font-mono-num font-semibold">
                            {side.calc.expectedClosureDate}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Interest Difference ({dualBankResults.a.profile.core.shortName} vs{' '}
                  {dualBankResults.b.profile.core.shortName}):{' '}
                  <strong className="font-mono-num text-[var(--brand-primary)]">
                    {fmt(
                      Math.abs(
                        dualBankResults.a.calc.totalInterestPayable -
                          dualBankResults.b.calc.totalInterestPayable
                      )
                    )}
                  </strong>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Module 5: Additional Bank Charges (Bank vs Statutory) & Custom Weighted Scorecard */}
      {activeResearchTab === 'charges_scorecard' && (
        <div className="space-y-5">
          {/* Charges Comparison */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Landmark className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                    Additional Bank Charges vs Statutory Levies (Selected Banks)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Clearly separates lender-levied fees (Processing, Admin, Conversion) from Government/Statutory levies (MODT State Stamp Duty, CERSAI).
                  </CardDescription>
                </div>
                <Badge variant="neutral">MITC / KFS Disclosures</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 px-3">Fee / Charge Component</th>
                      <th className="py-2.5 px-3">Classification</th>
                      {compareProfiles.map((p) => (
                        <th key={p.core.id} className="py-2.5 px-3">
                          {p.core.shortName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                    {[
                      [
                        'Processing Fee',
                        'Bank Fee',
                        (p: ComprehensiveBankProfile) => p.charges.processingFee,
                      ],
                      [
                        'Legal Verification Charges',
                        'Third-Party / Bank',
                        (p: ComprehensiveBankProfile) => p.charges.legalVerification,
                      ],
                      [
                        'Technical Valuation Charges',
                        'Third-Party / Bank',
                        (p: ComprehensiveBankProfile) => p.charges.technicalValuation,
                      ],
                      [
                        'MOD / MODT Charges',
                        'Statutory (State Govt)',
                        (p: ComprehensiveBankProfile) => p.charges.modStatutoryNote,
                      ],
                      [
                        'Documentation Charges',
                        'Bank Fee',
                        (p: ComprehensiveBankProfile) => p.charges.documentationCharges,
                      ],
                      [
                        'Administrative / CERSAI',
                        'Bank + Statutory',
                        (p: ComprehensiveBankProfile) => p.charges.administrativeCharges,
                      ],
                      [
                        'Insurance Requirements',
                        'IRDAI / Optional',
                        (p: ComprehensiveBankProfile) => p.charges.insuranceRequirement,
                      ],
                      [
                        'Rate Conversion Fee',
                        'Bank Fee',
                        (p: ComprehensiveBankProfile) => p.charges.conversionFee,
                      ],
                      [
                        'Foreclosure Charges',
                        'RBI Regulated',
                        (p: ComprehensiveBankProfile) => p.charges.foreclosureCharges,
                      ],
                    ].map(([label, cls, getter]) => (
                      <tr key={String(label)} className="hover:bg-[var(--surface-elevated)]/50">
                        <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {label as string}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <Badge
                            variant={
                              String(cls).includes('Statutory') || String(cls).includes('RBI')
                                ? 'success'
                                : 'neutral'
                            }
                          >
                            {cls as string}
                          </Badge>
                        </td>
                        {compareProfiles.map((p) => (
                          <td
                            key={`${label}-${p.core.id}`}
                            className="py-2.5 px-3 text-[var(--text-secondary)]"
                          >
                            {(getter as (x: ComprehensiveBankProfile) => string)(p)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Interactive Weighted Scorecard */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Award className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                    Interactive Bank Suitability Scorecard (Custom Weights)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    A bank with the lowest advertised rate isn&apos;t always optimal if overdraft flexibility, digital prepayments, or charge transparency matter to you. Adjust weights freely (auto-normalized).
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setWeights(DEFAULT_SCORECARD_WEIGHTS)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Default Weights (Sum: {weightsTotal}%)
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                {[
                  ['lowestInterestRate', 'Lowest Rate (30%)'],
                  ['prepaymentFlexibility', 'Prepayment (20%)'],
                  ['chargeTransparency', 'Transparency (15%)'],
                  ['digitalServicing', 'Digital (10%)'],
                  ['overdraftFacility', 'Overdraft (10%)'],
                  ['loanProcessingExperience', 'Processing (10%)'],
                  ['customerSupport', 'Support (5%)'],
                ].map(([key, title]) => {
                  const k = key as keyof ScorecardWeights;
                  return (
                    <div key={key} className="space-y-1">
                      <Label htmlFor={`wt-${key}`} className="text-[11px]">
                        {title}
                      </Label>
                      <NumericTextInput
                        id={`wt-${key}`}
                        integer
                        min={0}
                        max={100}
                        value={weights[k]}
                        onValueChange={(val) =>
                          setWeights((prev) => ({ ...prev, [k]: Math.max(0, Math.min(100, val)) }))
                        }
                        className="min-h-8 py-1 text-xs"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2 px-3">Rank</th>
                      <th className="py-2 px-3">Bank</th>
                      <th className="py-2 px-3">Weighted Score</th>
                      <th className="py-2 px-3">Key Tradeoff / Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                    {rankedScores.map((row, idx) => (
                      <tr key={row.profile.core.id}>
                        <td className="py-2.5 px-3 font-mono-num font-bold">#{idx + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                          {row.profile.core.name}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono-num font-bold text-[var(--brand-primary)]">
                            {row.weightedScoreOutOf100.toFixed(1)} / 100
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                          {row.profile.scorecard.rationale}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Saved Comparisons Archive */}
      {savedComparisons.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Saved Bank Comparisons ({savedComparisons.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {savedComparisons.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{item.title}</span>
                  <span className="ml-2 text-[var(--text-muted)]">
                    CIBIL {item.cibilTier} · {item.tenureYears} yrs
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px]"
                    onClick={() => {
                      setSelectedCompareIds(item.bankIds);
                      setCalcLoanAmount(item.loanAmount);
                      setCalcTenureYears(item.tenureYears);
                    }}
                  >
                    Load
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-[11px] text-[var(--status-danger)]"
                    onClick={() => setSavedComparisons(deleteSavedBankComparison(item.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
        <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Research Accuracy Guarantee:</strong> Benchmarks, KFS/MITC charges, and prepayment terms reflect official disclosures verified as of 2027-01-02. Unverified bank parameters are marked <em>&quot;Not publicly confirmed&quot;</em> rather than estimated.
        </span>
      </div>
    </div>
  );
}
