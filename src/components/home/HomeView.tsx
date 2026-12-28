import * as React from 'react';
import {
  ArrowRight,
  Banknote,
  Building2,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  ComparisonAnalysis,
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import { createEmptyExpense, createEmptyPropertyOffer } from '@/data/defaults';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { computeStandardEmi } from '@/engine/homeLoanEngine';
import { useFundingAccountsState } from '@/components/comparison/FundingAccountsSection';
import { CostSheetPrintModal } from '@/components/property/CostSheetPrintModal';
import {
  FX_RATE_LAST_UPDATED,
  convertToInr,
  formatCurrency,
  formatNumber,
  formatPercent,
  getCurrencyRateInr,
  getCurrencySymbol,
  roundCurrency,
  toEditableCurrencyValue,
} from '@/utils/formatters';
import type { SimpleTab } from '@/components/layout/AppShell';
import { Button, Input, NumericTextInput, Select } from '@/components/ui/primitives';

interface HomeViewProps {
  analysis: ComparisonAnalysis;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onNavigateTab: (tab: SimpleTab) => void;
  onAddOfferFromEstimate: (offer: PropertyOffer) => void;
  onOpenNewOffer: () => void;
  comparisonNode?: React.ReactNode;
}

type EstimatorTab = 'basics' | 'addons' | 'taxes' | 'loan';

interface QuickExtraExpense {
  id: string;
  name: string;
  amount: number;
  section: 'section_c' | 'section_d';
}

interface QuickEstimateInputs {
  flatSizeSft: number;
  baseRatePerSft: number;
  floorNumber: number;
  floorRiseStartsFromFloor: number;
  floorRisePerSftPerFloor: number;
  facingPerSft: number;
  amenitiesAndParking: number;
  corpusPerSft: number;
  maintenancePerSftPerMonth: number;
  maintenanceMonths: number;
  extraExpenses: QuickExtraExpense[];
  gstPercent: number;
  gstAppliesTo: 'base_only' | 'base_plus_amenities_rise';
  regPercent: number;
  ltvPercent: number;
  interestRatePercent: number;
  tenureYears: number;
}

const DEFAULT_ESTIMATE: QuickEstimateInputs = {
  flatSizeSft: 1350,
  baseRatePerSft: 6800,
  floorNumber: 6,
  floorRiseStartsFromFloor: 5,
  floorRisePerSftPerFloor: 25,
  facingPerSft: 100,
  amenitiesAndParking: 600000,
  corpusPerSft: 50,
  maintenancePerSftPerMonth: 3,
  maintenanceMonths: 24,
  extraExpenses: [],
  gstPercent: 5,
  gstAppliesTo: 'base_plus_amenities_rise',
  regPercent: 7.5,
  ltvPercent: 80,
  interestRatePercent: 8.5,
  tenureYears: 20,
};

const ZERO_ESTIMATE: QuickEstimateInputs = {
  flatSizeSft: 0,
  baseRatePerSft: 0,
  floorNumber: 0,
  floorRiseStartsFromFloor: 5,
  floorRisePerSftPerFloor: 0,
  facingPerSft: 0,
  amenitiesAndParking: 0,
  corpusPerSft: 0,
  maintenancePerSftPerMonth: 0,
  maintenanceMonths: 0,
  extraExpenses: [],
  gstPercent: 0,
  gstAppliesTo: 'base_plus_amenities_rise',
  regPercent: 0,
  ltvPercent: 80,
  interestRatePercent: 8.5,
  tenureYears: 20,
};

/**
 * Fixed ₹90L → ₹1.13 Cr benchmark derived from real statutory & handover math
 * (5% GST + 7.5% Reg on Package A, ₹6L amenities, ₹2.25L PLC/rise, ₹1.83L corpus/maint, ₹50k utilities).
 */
const BENCHMARK_HOOK_GAP = {
  basePrice: 9000000,
  floorRiseRate: 25,
  facingRate: 100,
  floorRiseAndFacing: 225000,
  amenities: 600000,
  gstPercent: 5,
  gstAmount: 491250,
  regPercent: 7.5,
  regAmount: 736875,
  corpusRate: 50,
  maintenanceMonths: 24,
  corpusAndMaintenance: 183000,
  docWaterMeter: 50000,
  hiddenDelta: 2286125,
  grandTotal: 11286125,
} as const;

function buildRangeStyle(value: number, min: number, max: number) {
  const pct = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return {
    background: `linear-gradient(90deg, #1f242b 0%, #4f5ce3 ${pct}%, rgba(148,163,184,0.28) ${pct}%)`,
  };
}

export function HomeView({
  analysis,
  currency,
  numberingSystem,
  onNavigateTab,
  onAddOfferFromEstimate,
  onOpenNewOffer,
  comparisonNode,
}: HomeViewProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const fmtHookCompact = (val: number, maxDec = 2) => {
    if (currency === 'INR' && numberingSystem === 'indian') {
      const abs = Math.abs(val);
      const sign = val < 0 ? '-' : '';
      if (abs >= 1e7) {
        return `${sign}₹${Number((abs / 1e7).toFixed(maxDec))} Cr`;
      }
      if (abs >= 1e5) {
        return `${sign}₹${Number((abs / 1e5).toFixed(maxDec))}L`;
      }
      if (abs >= 1e3) {
        return `${sign}₹${Number((abs / 1e3).toFixed(1))}k`;
      }
      return fmt(val);
    }
    return formatCurrency(val, currency, numberingSystem, { compact: true });
  };
  const currencySymbol = getCurrencySymbol(currency);
  const toInputDisplay = (inrVal: number) => toEditableCurrencyValue(inrVal, currency);
  const fromInputDisplay = (displayVal: number) =>
    roundCurrency(convertToInr(Math.max(0, displayVal), currency));
  const amenitiesStepLabel = currency === 'INR' ? '₹50k' : fmt(50000);
  const amenitiesStepFullLabel = currency === 'INR' ? '₹50,000' : fmt(50000);
  const amenitiesPresets = [
    { label: currency === 'INR' ? '₹4 Lakh' : fmt(400000), value: 400000 },
    { label: currency === 'INR' ? '₹6 Lakh' : fmt(600000), value: 600000 },
    { label: currency === 'INR' ? '₹8 Lakh' : fmt(800000), value: 800000 },
    { label: currency === 'INR' ? '₹10 Lakh' : fmt(1000000), value: 1000000 },
  ];
  const { summary: accountsSummary } = useFundingAccountsState();

  const [estTab, setEstTab] = React.useState<EstimatorTab>('basics');
  const [inputs, setInputs] = React.useState<QuickEstimateInputs>(ZERO_ESTIMATE);
  const [savedBanner, setSavedBanner] = React.useState(false);
  const [printOpen, setPrintOpen] = React.useState(false);

  const updateField = <K extends keyof QuickEstimateInputs>(
    key: K,
    value: QuickEstimateInputs[K]
  ) => {
    setSavedBanner(false);
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  const calc = React.useMemo(() => {
    const sft = Math.max(0, inputs.flatSizeSft || 0);
    const basicCost = roundCurrency(sft * Math.max(0, inputs.baseRatePerSft));
    const chargeableFloors =
      sft > 0 && inputs.floorNumber >= inputs.floorRiseStartsFromFloor
        ? Math.max(0, inputs.floorNumber - inputs.floorRiseStartsFromFloor + 1)
        : 0;
    const floorRiseCost = roundCurrency(
      sft * Math.max(0, inputs.floorRisePerSftPerFloor) * chargeableFloors
    );
    const facingCost = roundCurrency(sft * Math.max(0, inputs.facingPerSft));
    const amenities = roundCurrency(Math.max(0, inputs.amenitiesAndParking));
    const corpusAmount = roundCurrency(sft * Math.max(0, inputs.corpusPerSft));
    const maintenanceAmount = roundCurrency(
      sft * Math.max(0, inputs.maintenancePerSftPerMonth) * Math.max(0, inputs.maintenanceMonths)
    );
    const corpusAndMaintenanceTotal = roundCurrency(corpusAmount + maintenanceAmount);
    const extraSecC = inputs.extraExpenses
      .filter((e) => e.section === 'section_c')
      .reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0);
    const extraSecD = inputs.extraExpenses
      .filter((e) => e.section === 'section_d')
      .reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0);
    const totalSecC = roundCurrency(corpusAndMaintenanceTotal + extraSecC);
    const totalSecD = roundCurrency(extraSecD);
    const handover = roundCurrency(totalSecC + totalSecD);

    const basicPackageA = roundCurrency(basicCost + floorRiseCost + facingCost + amenities);
    const taxBase =
      inputs.gstAppliesTo === 'base_only' ? basicCost : basicPackageA;

    const gstAmount = roundCurrency((taxBase * Math.max(0, inputs.gstPercent)) / 100);
    const regAmount = roundCurrency((taxBase * Math.max(0, inputs.regPercent)) / 100);
    const totalTaxes = roundCurrency(gstAmount + regAmount);

    const grandTotal = roundCurrency(basicPackageA + totalTaxes + handover);
    const effectivePerSft = sft > 0 ? roundCurrency(grandTotal / sft) : 0;
    const hiddenDelta = roundCurrency(grandTotal - basicCost);
    const hiddenMarkupPct = basicCost > 0 ? (hiddenDelta / basicCost) * 100 : 0;

    // Loan eligibility on Basic (A) + GST + Corpus & Maint (excluding reg & doc/utilities fees)
    const eligibleLoanBase = roundCurrency(basicPackageA + gstAmount + totalSecC);
    const bankLoan = roundCurrency((eligibleLoanBase * Math.min(90, Math.max(0, inputs.ltvPercent))) / 100);
    const builderDownPayment = roundCurrency(eligibleLoanBase - bankLoan);
    const unfinancedCharges = roundCurrency(regAmount + totalSecD);
    const totalUpfrontCashNeeded = roundCurrency(builderDownPayment + unfinancedCharges);
    const balanceCashAfterPaid = Math.max(
      0,
      roundCurrency(totalUpfrontCashNeeded - accountsSummary.totalAlreadyPaid)
    );
    const extraCashNeeded = Math.max(
      0,
      roundCurrency(balanceCashAfterPaid - accountsSummary.usableCash)
    );
    const cashSurplus = Math.max(
      0,
      roundCurrency(accountsSummary.usableCash - balanceCashAfterPaid)
    );
    const monthlyEmi = roundCurrency(
      computeStandardEmi(bankLoan, inputs.interestRatePercent, Math.max(1, inputs.tenureYears) * 12)
    );

    const safeTotal = Math.max(1, grandTotal);
    const pctBase = (roundCurrency(basicCost + floorRiseCost + facingCost) / safeTotal) * 100;
    const pctTaxes = (totalTaxes / safeTotal) * 100;
    const pctAmenitiesHandover = ((amenities + handover) / safeTotal) * 100;

    return {
      sft,
      basicCost,
      chargeableFloors,
      floorRiseCost,
      facingCost,
      amenities,
      corpusAmount,
      maintenanceAmount,
      corpusAndMaintenanceTotal,
      extraSecD,
      handover,
      basicPackageA,
      gstAmount,
      regAmount,
      totalTaxes,
      grandTotal,
      effectivePerSft,
      hiddenDelta,
      hiddenMarkupPct,
      eligibleLoanBase,
      bankLoan,
      builderDownPayment,
      unfinancedCharges,
      totalUpfrontCashNeeded,
      balanceCashAfterPaid,
      extraCashNeeded,
      cashSurplus,
      monthlyEmi,
      pctBase,
      pctTaxes,
      pctAmenitiesHandover,
    };
  }, [inputs, accountsSummary.totalAlreadyPaid, accountsSummary.usableCash]);

  const handleAddExtraExpense = () => {
    setSavedBanner(false);
    setInputs((prev) => ({
      ...prev,
      extraExpenses: [
        ...prev.extraExpenses,
        {
          id: `qexp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: '',
          amount: 0,
          section: 'section_c',
        },
      ],
    }));
  };

  const handleUpdateExtraExpense = (
    id: string,
    patch: Partial<QuickExtraExpense>
  ) => {
    setSavedBanner(false);
    setInputs((prev) => ({
      ...prev,
      extraExpenses: prev.extraExpenses.map((e) =>
        e.id === id ? { ...e, ...patch } : e
      ),
    }));
  };

  const handleRemoveExtraExpense = (id: string) => {
    setSavedBanner(false);
    setInputs((prev) => ({
      ...prev,
      extraExpenses: prev.extraExpenses.filter((e) => e.id !== id),
    }));
  };

  const buildEstimateOffer = (): PropertyOffer => {
    const baseOffer = createEmptyPropertyOffer(
      `Quick Estimate (${calc.sft} SFT · Floor ${inputs.floorNumber})`
    );
    return {
      ...baseOffer,
      pricingMode: 'itemized',
      taxMode: 'detailed',
      loanLtvPercent: Math.min(100, Math.max(0, inputs.ltvPercent)),
      basicInfo: {
        ...baseOffer.basicInfo,
        builderOrSellerName: 'Quick Estimate',
        projectName: `${calc.sft} SFT · Floor ${inputs.floorNumber}`,
        propertyType: 'Apartment',
        configuration: '3 BHK',
        flatSizeSft: calc.sft,
        floorNumber: inputs.floorNumber,
        totalFloors: Math.max(inputs.floorNumber + 4, 15),
        facing: inputs.facingPerSft > 0 ? 'East' : 'North',
        possessionDate: 'Dec 2027',
        saleType: 'New Property',
        notes: 'Created from Home Quick Estimator',
      },
      basicPrice: {
        pricePerSft: inputs.baseRatePerSft,
        totalBasicPrice: calc.basicCost,
        lastEditedField: 'per_sft',
      },
      floorRise: {
        ...baseOffer.floorRise,
        applicable: inputs.floorRisePerSftPerFloor > 0 && calc.chargeableFloors > 0,
        includedInQuotedPrice: false,
        calculationType: 'per_sft',
        startingFloor: inputs.floorRiseStartsFromFloor,
        selectedFloor: inputs.floorNumber,
        rate: inputs.floorRisePerSftPerFloor,
      },
      facingCharges: {
        ...baseOffer.facingCharges,
        applicable: inputs.facingPerSft > 0,
        includedInQuotedPrice: false,
        calculationType: 'per_sft',
        rate: inputs.facingPerSft,
      },
      amenitiesAndParking: {
        ...baseOffer.amenitiesAndParking,
        amenities: {
          inclusion: inputs.amenitiesAndParking > 0 ? 'additional' : 'not_applicable',
          amount: inputs.amenitiesAndParking,
        },
      },
      gst: {
        ...baseOffer.gst,
        applicable: inputs.gstPercent > 0,
        includedInQuotedPrice: false,
        calculationMethod:
          inputs.gstAppliesTo === 'base_only'
            ? 'percentage_basic'
            : 'percentage_basic_amenities_floor_facing',
        percentage: inputs.gstPercent,
      },
      registration: {
        ...baseOffer.registration,
        applicable: inputs.regPercent > 0,
        includedInQuotedPrice: false,
        calculationMethod:
          inputs.gstAppliesTo === 'base_only'
            ? 'percentage_basic'
            : 'percentage_basic_amenities_floor_facing',
        registrationPercentage: inputs.regPercent,
      },
      additionalExpenses: [
        createEmptyExpense({
          name: 'Corpus Fund',
          calculationType: 'per_sft',
          ratePerSft: inputs.corpusPerSft,
          amount: calc.corpusAmount,
          category: 'Corpus & Maintenance',
          costSheetSection: 'section_c',
          requirement: 'mandatory',
          includedInQuotedPrice: false,
          applicable: calc.corpusAmount > 0,
          isConfirmed: true,
        }),
        createEmptyExpense({
          name: `Maintenance (${inputs.maintenanceMonths} Months)`,
          calculationType: 'per_sft_months',
          ratePerSft: inputs.maintenancePerSftPerMonth,
          months: inputs.maintenanceMonths,
          amount: calc.maintenanceAmount,
          category: 'Corpus & Maintenance',
          costSheetSection: 'section_c',
          requirement: 'mandatory',
          includedInQuotedPrice: false,
          applicable: calc.maintenanceAmount > 0,
          isConfirmed: true,
        }),
        ...inputs.extraExpenses
          .filter((e) => e.name.trim().length > 0 || e.amount > 0)
          .map((e) =>
            createEmptyExpense({
              name: e.name.trim() || 'Additional Charge',
              amount: Math.max(0, e.amount || 0),
              category:
                e.section === 'section_c'
                  ? 'Corpus & Maintenance'
                  : 'Utilities & Connections',
              costSheetSection: e.section,
              requirement: 'mandatory',
              includedInQuotedPrice: false,
              applicable: true,
              isConfirmed: true,
            })
          ),
      ],
    };
  };

  const printOffer = React.useMemo(
    () => (printOpen ? buildEstimateOffer() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [printOpen, inputs, calc.sft, calc.basicCost, calc.chargeableFloors, calc.corpusAmount, calc.maintenanceAmount]
  );

  const printBreakdown = React.useMemo(
    () => (printOffer ? calculatePropertyCost(printOffer, { includeOptionalExpensesInTotal: true }) : null),
    [printOffer]
  );

  const handleSaveEstimateToCompare = () => {
    const offer = buildEstimateOffer();
    onAddOfferFromEstimate(offer);
    setSavedBanner(true);
  };

  const scrollToEstimator = () => {
    const el = document.getElementById('home-estimator');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToCompare = () => {
    const el = document.getElementById('home-compare');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const bestTotalOffer = analysis.cheapestOption;
  const bestPerSftOffer = analysis.cheapestPerSftOption;

  const gapCards = [
    {
      delta: `+${fmtHookCompact(BENCHMARK_HOOK_GAP.floorRiseAndFacing)}`,
      title: 'Floor rise & facing PLC',
      detail: `Above ground floors add ${fmt(BENCHMARK_HOOK_GAP.floorRiseRate)}/sft per floor plus ${fmt(BENCHMARK_HOOK_GAP.facingRate)}/sft facing premium.`,
    },
    {
      delta: `+${fmtHookCompact(BENCHMARK_HOOK_GAP.gstAmount)}`,
      title: `${formatPercent(BENCHMARK_HOOK_GAP.gstPercent, 1)} GST on purchase`,
      detail: 'Under-construction residential properties attract GST on basic, floor rise, facing & amenities.',
    },
    {
      delta: `+${fmtHookCompact(BENCHMARK_HOOK_GAP.regAmount)}`,
      title: `${formatPercent(BENCHMARK_HOOK_GAP.regPercent, 1)} Stamp duty & registration`,
      detail: 'Non-loanable government charges paid out of pocket at registration time.',
    },
    {
      delta: `+${fmtHookCompact(BENCHMARK_HOOK_GAP.amenities)}`,
      title: 'Amenities, club & car parking',
      detail: 'Clubhouse membership and covered car parking slots excluded from advertised per-sft base rates.',
    },
    {
      delta: `+${fmtHookCompact(BENCHMARK_HOOK_GAP.corpusAndMaintenance)}`,
      title: `Corpus (${fmt(BENCHMARK_HOOK_GAP.corpusRate)}/sft) & ${BENCHMARK_HOOK_GAP.maintenanceMonths}m maint.`,
      detail: 'Calculated automatically on Super Built-up Area as Section C handover reserve.',
    },
    {
      delta: `+${fmtHookCompact(BENCHMARK_HOOK_GAP.docWaterMeter)}`,
      title: 'Documentation, water & meter',
      detail: 'Legal documentation, water connection & electricity meter deposits payable before handover.',
    },
  ];

  const uniqueFeatures = [
    {
      icon: Scale,
      title: 'Builder vs Investor Tax Audit',
      badge: 'Only on PropValue',
      desc: 'Spots when an investor quotes "All-Inclusive / Zero GST" while paying taxes on a lower circle agreement—showing your exact negotiation margin.',
      cta: 'Audit Offers',
      action: scrollToCompare,
    },
    {
      icon: Building2,
      title: '51/49 Work Order vs Full Reg',
      badge: 'Stops Tax Traps',
      desc: 'Models 51% registered value + 49% contractor work order with 18% contractor GST & 75% LTV caps vs standard 100% builder registration.',
      cta: 'Compare 51/49',
      action: scrollToCompare,
    },
    {
      icon: Wallet,
      title: 'My Account Balance & Token Sync',
      badge: 'Live Cash Check',
      desc: 'Track savings, FDs, investments, emergency reserve & paid token once—every flat shows exact Manageable vs Extra Cash Needed.',
      cta: 'Open Balances',
      tab: 'accounts' as SimpleTab,
    },
    {
      icon: Banknote,
      title: 'Home Loan & Prepayment Engine',
      badge: 'Old vs New Tax',
      desc: 'Simulate one-time, quarterly, half-yearly & yearly prepayments plus Section 24(b), 80C & HRA tax savings side by side.',
      cta: 'Plan Home Loan',
      tab: 'loan' as SimpleTab,
    },
    {
      icon: FileSpreadsheet,
      title: 'Section A/B/C/D Cost Sheet PDF',
      badge: 'Handover Clarity',
      desc: 'Exports clean print-ready cost sheets separating Basic Cost (A), Govt Taxes (B), Corpus/Maint (C) & Utility Deposits (D).',
      cta: 'View Cost Sheets',
      action: scrollToCompare,
    },
    {
      icon: Send,
      title: 'WhatsApp Client Quote Studio',
      badge: 'For Builders & Brokers',
      desc: 'Create branded mobile quotation links in seconds with negotiated discounts applied live—zero manual PDF re-editing.',
      cta: 'Build Quote',
      action: onOpenNewOffer,
    },
  ];

  // Donut gradient angles
  const stop1 = Math.max(1, Math.round(calc.pctBase));
  const stop2 = Math.min(99, stop1 + Math.round(calc.pctTaxes));

  return (
    <div className="space-y-8 pb-6">
      {/* 1. Architectural Hero Banner */}
      <section
        aria-label="Welcome to PropValue"
        className="slate-hero-surface relative overflow-hidden rounded-3xl px-5 py-10 sm:px-10 sm:py-14 shadow-bento"
      >
        {/* Subtle architectural SVG grid backdrop */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
          viewBox="0 0 800 400"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="propvalue-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="800" height="400" fill="url(#propvalue-grid)" />
        </svg>

        <div className="relative z-10 mx-auto max-w-4xl text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#bae6fd] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#7fd4e8]" aria-hidden="true" />
            True Cost Intelligence for Homebuyers
          </div>

          <h1 className="hero-display-title text-white font-normal">
            Your dream flat costs{' '}
            <em className="italic font-medium text-[#7fd4e8]">25% more</em>{' '}
            than the brochure says.
          </h1>

          <p className="text-pretty-copy mx-auto max-w-2xl text-sm sm:text-base text-slate-200/90 leading-relaxed">
            From floor rise and GST to registration, corpus deposits, and unfinanced handover
            cash — see every hidden rupee and compare multiple properties, builders, and investor
            quotes side by side.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={scrollToEstimator}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#1f242b] shadow-lg hover:bg-slate-100 transition-transform hover:-translate-y-0.5 cursor-pointer"
            >
              See Your Real Cost
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={scrollToCompare}
              className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 transition-all cursor-pointer"
            >
              <Scale className="h-4 w-4 text-[#7fd4e8]" aria-hidden="true" />
              Compare {analysis.items.length} Active Offers
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('accounts')}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-slate-100 hover:bg-white/15 transition-all cursor-pointer"
            >
              <Wallet className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              My Account Balance ({fmt(accountsSummary.usableCash)})
            </button>
          </div>
        </div>
      </section>

      {/* 2. Static Website Hook + Live Interactive Quick Estimator */}
      <section id="home-estimator" className="space-y-5 scroll-mt-20">
        <div className="mx-auto max-w-2xl text-center space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            What the Brochure Leaves Out
          </p>
          <h2 className="section-editorial-title text-[var(--text-primary)]">
            Why a <span className="font-mono-num font-semibold">{fmtHookCompact(BENCHMARK_HOOK_GAP.basePrice, 1)}</span> home typically requires{' '}
            <span className="font-mono-num font-semibold text-[var(--brand-primary)]">{fmtHookCompact(BENCHMARK_HOOK_GAP.grandTotal, 2)}</span> to own.
          </h2>
          <p className="text-pretty-copy text-xs sm:text-sm text-[var(--text-secondary)]">
            Move any slider or fill your flat details below to reveal GST, stamp duty, floor-rise premiums, and exact upfront bank readiness.
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Studio Column */}
          <div className="xl:col-span-7 glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="space-y-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                  — Indian Real Estate Estimator
                </p>
                <h3 className="font-editorial text-2xl sm:text-[1.85rem] text-[var(--text-primary)] mt-0.5 leading-tight">
                  Quick Property <em className="italic font-medium text-[var(--brand-primary)]">Cost Estimator</em>
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  All-in flat cost synced live with your account balance &amp; token
                </p>
                {currency !== 'INR' && (
                  <p className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#4f5ce3]/25 bg-[#4f5ce3]/8 px-2.5 py-0.5 text-[11px] font-medium text-[#4f5ce3]">
                    <span>
                      Inputs &amp; outputs synced in {currency} (1 {currency} = ₹{getCurrencyRateInr(currency)} · {FX_RATE_LAST_UPDATED} ref)
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('settings')}
                      className="underline font-semibold cursor-pointer"
                    >
                      Edit rate
                    </button>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInputs(ZERO_ESTIMATE);
                    setSavedBanner(false);
                  }}
                  className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                {calc.grandTotal === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputs(DEFAULT_ESTIMATE);
                      setSavedBanner(false);
                    }}
                    className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[#4f5ce3] hover:bg-[var(--surface-elevated)] whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load Example</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={calc.grandTotal <= 0}
                  onClick={() => setPrintOpen(true)}
                  className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#4f5ce3]" aria-hidden="true" />
                  <span>Print Cost Sheet</span>
                </button>
                <button
                  type="button"
                  disabled={calc.grandTotal <= 0}
                  onClick={handleSaveEstimateToCompare}
                  className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#1f242b] px-4 text-xs font-semibold text-white hover:bg-[#333c48] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#7fd4e8]" aria-hidden="true" />
                  <span>Save to Compare</span>
                </button>
              </div>
            </div>

            {savedBanner && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--status-success)]">
                <span className="font-semibold">
                  Added to Compare Offers ({calc.sft} SFT @ {fmt(inputs.baseRatePerSft)}/sft)!
                </span>
                <button
                  type="button"
                  onClick={scrollToCompare}
                  className="font-bold underline cursor-pointer"
                >
                  View in Offer Comparison ↓
                </button>
              </div>
            )}

            {/* Effective Cost Per Sq Ft Banner */}
            <div className="effective-cost-card space-y-2 rounded-2xl px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1f242b] text-[#7fd4e8] font-bold shadow-xs ${
                      currencySymbol.length > 2 ? 'text-[10px]' : 'text-base'
                    }`}
                  >
                    {currencySymbol}
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#4f5ce3]">
                      Effective Cost Per Sq Ft
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {calc.grandTotal > 0
                        ? `True all-in price (+${formatPercent(calc.hiddenMarkupPct, 1)} over basic rate)`
                        : 'Enter area & rate below to compute all-in price'}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-mono-num block text-2xl sm:text-[1.8rem] font-extrabold leading-none text-[#4f5ce3]">
                    {fmt(calc.effectivePerSft)}
                  </span>
                  <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)]">
                    {fmt(calc.grandTotal)} ÷ {formatNumber(calc.sft, numberingSystem)} sqft
                  </span>
                </div>
              </div>
              {calc.grandTotal > 0 && bestPerSftOffer && bestTotalOffer && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#4f5ce3]/15 pt-2 text-[11px]">
                  <span className="text-[var(--text-secondary)]">
                    vs Best /SFT ({getOfferDisplayName(bestPerSftOffer.offer)}):{' '}
                    <strong className="font-mono-num text-[var(--text-primary)]">
                      {fmt(bestPerSftOffer.breakdown.allInclusivePricePerSft)}/sft
                    </strong>{' '}
                    <span
                      className={`font-mono-num font-bold ${
                        calc.effectivePerSft <= bestPerSftOffer.breakdown.allInclusivePricePerSft
                          ? 'text-[var(--status-success)]'
                          : 'text-[var(--status-danger)]'
                      }`}
                    >
                      (
                      {calc.effectivePerSft <= bestPerSftOffer.breakdown.allInclusivePricePerSft
                        ? `Saves ${fmt(bestPerSftOffer.breakdown.allInclusivePricePerSft - calc.effectivePerSft)}/sft`
                        : `+${fmt(calc.effectivePerSft - bestPerSftOffer.breakdown.allInclusivePricePerSft)}/sft`}
                      )
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={scrollToCompare}
                    className="font-semibold text-[#4f5ce3] hover:underline cursor-pointer"
                  >
                    Compare All Offers ↓
                  </button>
                </div>
              )}
            </div>

            {/* 4 Step Tabs (Full Card Width, Equal 4-Column Grid on Desktop) */}
            <div
              role="tablist"
              aria-label="Estimator Steps"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full"
            >
              {(
                [
                  { id: 'basics', num: '1', label: 'Property Basics' },
                  { id: 'addons', num: '2', label: 'Add-on Charges' },
                  { id: 'taxes', num: '3', label: 'Taxes & Reg' },
                  { id: 'loan', num: '4', label: 'Loan & Cash' },
                ] as const
              ).map((tab) => {
                const active = estTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEstTab(tab.id)}
                    className={`btn-pill-animated flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#1f242b] text-white shadow-sm'
                        : 'bg-[var(--surface-card)]/90 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tab.num}
                    </span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Animated Active Tab Panel */}
            <div key={estTab} className="estimator-tab-panel">
            {/* Tab 1: Property Basics (Super Built-up Area, Base Price, Amenities) */}
            {estTab === 'basics' && (
              <div className="glass-tile grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="home-sft" className="font-medium text-[var(--text-secondary)]">
                      Super Built-up Area
                    </label>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">sq ft</span>
                  </div>
                  <NumericTextInput
                    id="home-sft"
                    integer
                    blankZero
                    placeholder="e.g. 1350"
                    value={inputs.flatSizeSft}
                    onValueChange={(v) => updateField('flatSizeSft', Math.max(0, v))}
                  />
                  <input
                    aria-label="Flat size slider"
                    type="range"
                    min={0}
                    max={4000}
                    step={25}
                    value={Math.min(4000, Math.max(0, inputs.flatSizeSft))}
                    onChange={(e) => updateField('flatSizeSft', Number(e.target.value))}
                    style={buildRangeStyle(inputs.flatSizeSft, 0, 4000)}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="home-rate" className="font-medium text-[var(--text-secondary)]">
                      Base Price ({currency}/sq.ft)
                    </label>
                    <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)]">
                      {fmt(calc.basicCost)}
                    </span>
                  </div>
                  <NumericTextInput
                    id="home-rate"
                    integer={currency === 'INR'}
                    blankZero
                    placeholder={currency === 'INR' ? 'e.g. 6800' : 'e.g. 73'}
                    value={toInputDisplay(inputs.baseRatePerSft)}
                    onValueChange={(v) => updateField('baseRatePerSft', fromInputDisplay(v))}
                  />
                  <input
                    aria-label="Base rate slider"
                    type="range"
                    min={0}
                    max={18000}
                    step={50}
                    value={Math.min(18000, Math.max(0, inputs.baseRatePerSft))}
                    onChange={(e) => updateField('baseRatePerSft', Number(e.target.value))}
                    style={buildRangeStyle(inputs.baseRatePerSft, 0, 18000)}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label htmlFor="home-amenities" className="font-medium text-[var(--text-secondary)]">
                      Amenities &amp; Car Parking ({currency})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateField('amenitiesAndParking', Math.max(0, inputs.amenitiesAndParking - 50000))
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
                          updateField('amenitiesAndParking', Math.min(3000000, inputs.amenitiesAndParking + 50000))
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
                    onValueChange={(v) => updateField('amenitiesAndParking', fromInputDisplay(v))}
                  />
                  <input
                    aria-label="Amenities and car parking slider"
                    type="range"
                    min={0}
                    max={2000000}
                    step={50000}
                    value={Math.min(2000000, Math.max(0, inputs.amenitiesAndParking))}
                    onChange={(e) => updateField('amenitiesAndParking', Number(e.target.value))}
                    style={buildRangeStyle(inputs.amenitiesAndParking, 0, 2000000)}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {amenitiesPresets.map((preset) => (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => updateField('amenitiesAndParking', preset.value)}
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
            {estTab === 'addons' && (
              <div className="glass-tile space-y-4 rounded-2xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="home-floor" className="font-semibold text-[var(--text-primary)]">
                        Floor Number
                      </label>
                      <span className="text-[11px] font-semibold text-[#4f5ce3]">Floor #{inputs.floorNumber}</span>
                    </div>
                    <NumericTextInput
                      id="home-floor"
                      integer
                      max={60}
                      value={inputs.floorNumber}
                      onValueChange={(v) => updateField('floorNumber', Math.max(0, v))}
                    />
                    <input
                      aria-label="Floor number slider"
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      value={Math.min(40, Math.max(0, inputs.floorNumber))}
                      onChange={(e) => updateField('floorNumber', Number(e.target.value))}
                      style={buildRangeStyle(inputs.floorNumber, 0, 40)}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="home-floor-start" className="font-semibold text-[var(--text-primary)]">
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
                      onValueChange={(v) => updateField('floorRiseStartsFromFloor', Math.max(1, v))}
                    />
                    <input
                      aria-label="Floor rise starts from slider"
                      type="range"
                      min={1}
                      max={20}
                      step={1}
                      value={Math.min(20, Math.max(1, inputs.floorRiseStartsFromFloor))}
                      onChange={(e) => updateField('floorRiseStartsFromFloor', Number(e.target.value))}
                      style={buildRangeStyle(inputs.floorRiseStartsFromFloor, 1, 20)}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[4, 5, 6].map((fl) => (
                        <button
                          key={fl}
                          type="button"
                          onClick={() => updateField('floorRiseStartsFromFloor', fl)}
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
                      onValueChange={(v) => updateField('floorRisePerSftPerFloor', fromInputDisplay(v))}
                    />
                    <input
                      aria-label="Floor rise slider"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.min(100, Math.max(0, inputs.floorRisePerSftPerFloor))}
                      onChange={(e) => updateField('floorRisePerSftPerFloor', Number(e.target.value))}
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
                      onValueChange={(v) => updateField('facingPerSft', fromInputDisplay(v))}
                    />
                    <input
                      aria-label="Floor facing slider"
                      type="range"
                      min={0}
                      max={500}
                      step={50}
                      value={Math.min(500, Math.max(0, inputs.facingPerSft))}
                      onChange={(e) => updateField('facingPerSft', Number(e.target.value))}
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
                      <label htmlFor="home-corpus-rate" className="font-semibold text-[var(--text-primary)]">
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
                      onValueChange={(v) => updateField('corpusPerSft', fromInputDisplay(v))}
                    />
                    <input
                      aria-label="Corpus rate per sq ft slider"
                      type="range"
                      min={0}
                      max={150}
                      step={10}
                      value={Math.min(150, Math.max(0, inputs.corpusPerSft))}
                      onChange={(e) => updateField('corpusPerSft', Number(e.target.value))}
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
                      <label htmlFor="home-maint-rate" className="font-semibold text-[var(--text-primary)]">
                        Maintenance ({currency}/sft/mo × Months)
                      </label>
                      <span className="font-mono-num text-[11px] font-bold text-[#4f5ce3]">
                        {fmt(calc.maintenanceAmount)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <NumericTextInput
                        id="home-maint-rate"
                        placeholder={`${currencySymbol}/sft/mo`}
                        value={toInputDisplay(inputs.maintenancePerSftPerMonth)}
                        onValueChange={(v) => updateField('maintenancePerSftPerMonth', fromInputDisplay(v))}
                      />
                      <NumericTextInput
                        aria-label="Maintenance months"
                        integer
                        placeholder="Months"
                        value={inputs.maintenanceMonths}
                        onValueChange={(v) => updateField('maintenanceMonths', Math.max(0, v))}
                      />
                    </div>
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      Auto: {calc.sft} SFT × {fmt(inputs.maintenancePerSftPerMonth)} × {inputs.maintenanceMonths}m (set 0 if not known)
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
                      onClick={handleAddExtraExpense}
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
                            handleUpdateExtraExpense(exp.id, { name: e.target.value })
                          }
                          className="min-h-9 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Select
                          aria-label={`Expense ${idx + 1} section`}
                          value={exp.section}
                          onChange={(e) =>
                            handleUpdateExtraExpense(exp.id, {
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
                            handleUpdateExtraExpense(exp.id, { amount: fromInputDisplay(v) })
                          }
                          className="min-h-9 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveExtraExpense(exp.id)}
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
            {estTab === 'taxes' && (
              <div className="glass-tile grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl p-4">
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
                    onValueChange={(v) => updateField('gstPercent', Math.max(0, v))}
                  />
                  <input
                    aria-label="GST rate slider"
                    type="range"
                    min={0}
                    max={18}
                    step={0.5}
                    value={Math.min(18, Math.max(0, inputs.gstPercent))}
                    onChange={(e) => updateField('gstPercent', Number(e.target.value))}
                    style={buildRangeStyle(inputs.gstPercent, 0, 18)}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 5, 12].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => updateField('gstPercent', r)}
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
                    onValueChange={(v) => updateField('regPercent', Math.max(0, v))}
                  />
                  <input
                    aria-label="Registration percentage slider"
                    type="range"
                    min={4}
                    max={12}
                    step={0.1}
                    value={Math.min(12, Math.max(4, inputs.regPercent))}
                    onChange={(e) => updateField('regPercent', Number(e.target.value))}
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
                        onClick={() => updateField('regPercent', preset.value)}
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
                        updateField(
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
                  <label htmlFor="home-tax-base" className="block text-xs font-semibold text-[var(--text-primary)]">
                    Tax Calculation Base
                  </label>
                  <Select
                    id="home-tax-base"
                    value={inputs.gstAppliesTo}
                    onChange={(e) =>
                      updateField(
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
              </div>
            )}

            {/* Tab 4: Loan & Cash Check */}
            {estTab === 'loan' && (
              <div className="glass-tile space-y-4 rounded-2xl p-4">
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
                      onValueChange={(v) => updateField('ltvPercent', Math.min(90, Math.max(0, v)))}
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
                      onValueChange={(v) => updateField('interestRatePercent', Math.max(1, v))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="home-tenure" className="block text-xs font-semibold text-[var(--text-primary)]">
                      Tenure (Years)
                    </label>
                    <NumericTextInput
                      id="home-tenure"
                      integer
                      max={35}
                      value={inputs.tenureYears}
                      onValueChange={(v) => updateField('tenureYears', Math.max(1, v))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-[#1f242b] p-3 text-white">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      Monthly EMI
                    </span>
                    <span className="font-mono-num text-lg font-bold">
                      {fmt(calc.monthlyEmi)}
                    </span>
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
                        Required upfront: <strong className="text-white">{fmt(calc.totalUpfrontCashNeeded)}</strong>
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
                          <> · <strong className="font-mono-num text-[#4f5ce3]">{fmt(accountsSummary.totalAlreadyPaid)}</strong> token paid</>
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
          </div>

          {/* Right Live Summary Column */}
          <div className="xl:col-span-5 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Live Summary
              </span>
              <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                {calc.sft} SFT · Floor {inputs.floorNumber}
              </span>
            </div>

            {/* Grand Total Charcoal Card */}
            <div className="slate-dark-summary rounded-2xl p-5 space-y-3">
              <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                Grand Total · All-In
              </span>
              <div>
                <p className="font-editorial text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-white">
                  {fmt(calc.grandTotal)}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Includes {fmt(calc.hiddenDelta)} (+{formatPercent(calc.hiddenMarkupPct, 1)}) over quoted basic cost
                </p>
              </div>
              <div className="space-y-1.5 border-t border-white/15 pt-3 text-xs">
                <div className="flex items-center justify-between text-slate-200">
                  <span>Basic Package (A)</span>
                  <span className="font-mono-num font-semibold">{fmt(calc.basicPackageA)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-200">
                  <span>GST + Stamp &amp; Reg</span>
                  <span className="font-mono-num font-semibold text-rose-400">+{fmt(calc.totalTaxes)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-200">
                  <span>Corpus, Maint. &amp; Doc Fee</span>
                  <span className="font-mono-num font-semibold">+{fmt(calc.handover)}</span>
                </div>
              </div>
            </div>

            {/* 2x2 Classic 3-Color Breakdown Grid (Charcoal, Neutral Slate, Steel Accent) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Basic Cost
                </span>
                <p className="font-mono-num text-base font-semibold text-[var(--text-primary)] mt-0.5">
                  {fmt(calc.basicCost)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {calc.sft} × {fmt(inputs.baseRatePerSft)}
                </span>
              </div>
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Rise + Facing
                </span>
                <p className="font-mono-num text-base font-semibold text-[var(--text-primary)] mt-0.5">
                  {fmt(calc.floorRiseCost + calc.facingCost)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Floor {inputs.floorNumber} + PLC
                </span>
              </div>
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Total Taxes
                </span>
                <p className="font-mono-num text-base font-semibold text-red-600/90 dark:text-rose-400 mt-0.5">
                  {fmt(calc.totalTaxes)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {inputs.gstPercent}% GST + {inputs.regPercent}% Reg
                </span>
              </div>
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Cash Needed ({100 - inputs.ltvPercent}%+Reg)
                </span>
                <p className="font-mono-num text-base font-semibold text-amber-600/95 dark:text-amber-400 mt-0.5">
                  {fmt(calc.balanceCashAfterPaid)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  EMI ~{fmt(calc.monthlyEmi)}/mo
                </span>
              </div>
            </div>

            {/* Clean Donut Visualization */}
            <div className="glass-tile flex items-center gap-4 rounded-2xl p-4">
              <div
                aria-hidden="true"
                className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#1f3a5f 0% ${stop1}%, #4f5ce3 ${stop1}% ${stop2}%, #7fd4e8 ${stop2}% 100%)`,
                }}
              >
                <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[var(--surface-card)] text-center shadow-xs">
                  <span className="text-[9px] font-bold uppercase text-[var(--text-muted)]">All-In</span>
                  <span className="font-mono-num text-[11px] font-bold text-[var(--text-primary)]">100%</span>
                </div>
              </div>
              <div className="flex-1 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1f3a5f]" />
                    Base, Rise &amp; PLC
                  </span>
                  <span className="font-mono-num font-semibold">{formatPercent(calc.pctBase, 1)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4f5ce3]" />
                    GST &amp; Registration
                  </span>
                  <span className="font-mono-num font-semibold">{formatPercent(calc.pctTaxes, 1)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7fd4e8]" />
                    Amenities &amp; Handover
                  </span>
                  <span className="font-mono-num font-semibold">
                    {formatPercent(calc.pctAmenitiesHandover, 1)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Snapshot of Compared Offers */}
      {(bestPerSftOffer || bestTotalOffer) && (
        <section aria-label="Live Offer Snapshot" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bestPerSftOffer && (
            <div className="glass-panel rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--status-success)]">
                  Cheaper by Valuation ({currencySymbol} / Sq.Ft)
                </span>
                <p className="font-editorial text-xl font-semibold text-[var(--text-primary)] mt-1">
                  {getOfferDisplayName(bestPerSftOffer.offer)} — {fmt(bestPerSftOffer.breakdown.allInclusivePricePerSft)}/sft
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {bestPerSftOffer.offer.basicInfo.flatSizeSft} SFT · Total {fmt(bestPerSftOffer.breakdown.totalEstimatedPurchaseCost)}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={scrollToCompare}>
                Compare ↓
              </Button>
            </div>
          )}
          {bestTotalOffer && (
            <div className="glass-panel rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
                  Cheaper by Total Amount
                </span>
                <p className="font-editorial text-xl font-semibold text-[var(--text-primary)] mt-1">
                  {getOfferDisplayName(bestTotalOffer.offer)} — {fmt(bestTotalOffer.breakdown.totalEstimatedPurchaseCost)}
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {bestTotalOffer.offer.basicInfo.flatSizeSft} SFT · {fmt(bestTotalOffer.breakdown.allInclusivePricePerSft)}/sft all-in
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={scrollToCompare}>
                Inspect ↓
              </Button>
            </div>
          )}
        </section>
      )}

      {/* Embedded Full Offers & Comparison Workspace */}
      {comparisonNode && (
        <section id="home-compare" aria-label="Compare Property Offers" className="scroll-mt-24 space-y-4">
          {comparisonNode}
        </section>
      )}

      {/* 3. Editorial Story Section ("₹90L flat -> ₹1.13 Cr real outlay") */}
      <section className="glass-panel rounded-3xl px-5 py-8 sm:px-8 sm:py-10 space-y-6">
        <div className="mx-auto max-w-3xl text-center space-y-3">
          <h2 className="section-editorial-title text-[var(--text-primary)]">
            A <span className="line-through text-[var(--text-muted)]">{fmtHookCompact(BENCHMARK_HOOK_GAP.basePrice, 1)}</span> quoted
            flat costs <em className="italic font-medium text-[var(--brand-primary)]">{fmtHookCompact(BENCHMARK_HOOK_GAP.grandTotal, 2)}</em> in real life.
          </h2>
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <span>Base Cost {fmtHookCompact(BENCHMARK_HOOK_GAP.basePrice, 1)}</span>
            <span aria-hidden="true">→</span>
            <strong className="font-mono-num text-[var(--text-primary)]">{fmtHookCompact(BENCHMARK_HOOK_GAP.grandTotal, 2)}</strong>
            <span className="rounded-full bg-[var(--status-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--status-danger)]">
              +{fmtHookCompact(BENCHMARK_HOOK_GAP.hiddenDelta, 2)} additional handover costs
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gapCards.map((card) => (
            <div
              key={card.title}
              className="glass-tile rounded-2xl p-5 space-y-1.5 transition-transform hover:-translate-y-1"
            >
              <span className="font-mono-num inline-block text-sm font-bold text-[var(--status-danger)]">
                {card.delta}
              </span>
              <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                {card.title}
              </h3>
              <p className="text-pretty-copy text-xs text-[var(--text-secondary)] leading-relaxed">
                {card.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Why PropValue? Feature Grid */}
      <section className="space-y-5">
        <div className="text-center space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Why People Use PropValue
          </p>
          <h2 className="section-editorial-title text-[var(--text-primary)]">
            Built for Indian property deals — not generic EMI math
          </h2>
          <p className="text-pretty-copy mx-auto max-w-2xl text-xs sm:text-sm text-[var(--text-secondary)]">
            Every trap Indian flat buyers face — investor circle-rate games, 51/49 contractor GST,
            non-loanable handover charges, and prepayment savings — solved in one place.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {uniqueFeatures.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-1"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1f242b] text-white shadow-xs">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                    {feat.title}
                  </h3>
                  <p className="text-pretty-copy text-xs text-[var(--text-secondary)] leading-relaxed">
                    {feat.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => (feat.action ? feat.action() : feat.tab && onNavigateTab(feat.tab))}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline cursor-pointer self-start"
                >
                  {feat.cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Stats Strip */}
      <section aria-label="Platform highlights" className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-center">
          {[
            { num: '10-Step', label: 'Transparent Cost Sheet Audit (Sec A–D)' },
            { num: '51 / 49', label: 'Work Order vs Full Reg + 75% LTV Rules' },
            { num: 'Live', label: 'Bank Accounts, Token Paid & Cash Gap Sync' },
            { num: '100%', label: 'Private & Browser-Saved · Export Excel / PDF' },
          ].map((stat) => (
            <div key={stat.num} className="space-y-1">
              <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
                {stat.num}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. High-Contrast Closing CTA Card */}
      <section className="slate-hero-surface rounded-3xl px-6 py-8 sm:px-10 sm:py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7fd4e8]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Before You Pay Token Advance
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-white">
            Compare multiple offers &amp; check your cash readiness now.
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Every saved offer updates alongside your Home Loan schedule, My Account Balance, and
            printable Section A–D cost sheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
          <button
            type="button"
            onClick={scrollToCompare}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#1f242b] hover:bg-slate-100 cursor-pointer"
          >
            Compare Offers
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('loan')}
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <Calculator className="h-4 w-4 text-[#7fd4e8]" aria-hidden="true" />
            Home Loan Calculator
          </button>
        </div>
      </section>

      <CostSheetPrintModal
        open={printOpen}
        offer={printOffer}
        breakdown={printBreakdown}
        currency={currency}
        numberingSystem={numberingSystem}
        includeOptionalExpenses={true}
        onClose={() => setPrintOpen(false)}
      />
    </div>
  );
}
