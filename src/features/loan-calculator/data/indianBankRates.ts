import type {
  BankSectorFilter,
  BorrowerProfileType,
  CibilScoreRangeId,
  CibilScoreTierId,
} from '@/types/loan';

export interface CibilRangeOption {
  id: CibilScoreRangeId;
  label: string;
  shortLabel: string;
  tierDescription: string;
}

export interface BankHomeLoanProfile {
  id: string;
  name: string;
  shortName: string;
  sector: Exclude<BankSectorFilter, 'all'>;
  country: 'India';
  isMajor: boolean;
  benchmarkType: string;
  startingRatePercent: number;
  endingRatePercent: number;
  ratesByCibil: Record<CibilScoreTierId, number>;
  processingFeePercentSalaried: number;
  processingFeePercentSelfEmployed: number;
  processingFeeMinInr: number;
  processingFeeMaxInr: number | null;
  processingFeeSummary: string;
  prepaymentPolicy: string;
  concessionNote: string;
  sourceName: string;
  officialUrl: string;
  lastVerifiedDate: string;
}

export interface BankChargeEstimate {
  bankName: string;
  loanAmountInr: number;
  processingFeeExGst: number;
  processingFeeGst: number;
  cersaiExGst: number;
  cersaiGst: number;
  legalAndTechnicalInr: number;
  modtStampDutyInr: number;
  totalEstimatedChargesInr: number;
  notes: string[];
}

export interface LoanEligibilityInput {
  monthlyNetIncome: number;
  coApplicantMonthlyIncome: number;
  existingMonthlyEmis: number;
  foirPercent: number;
  annualInterestRatePercent: number;
  tenureYears: number;
  propertyValue: number;
}

export interface LoanEligibilityResult {
  totalMonthlyIncome: number;
  grossAffordableEmi: number;
  netAvailableEmi: number;
  foirMaxLoanAmount: number;
  rbiLtvMaxPercent: number | null;
  ltvMaxLoanAmount: number | null;
  maxEligibleLoanAmount: number;
  limitingFactor: 'income_foir' | 'property_ltv' | 'none';
  requiredOwnContribution: number | null;
}

/**
 * Granular Indian bank home loan CIBIL pricing brackets aligned with standard
 * RBI Repo-linked pricing grids (800+, 780-799, 750-779 & NTC, 730-749, 700-729, <700)
 * plus a Custom CIBIL Score option (-1 for NTC or 300-900).
 */
export const CIBIL_SCORE_RANGES: CibilRangeOption[] = [
  {
    id: '800_plus',
    label: '800 & Above (Excellent · Best Prime Tier)',
    shortLabel: '800+',
    tierDescription: 'Lowest repo-linked floor & negotiated prime bracket',
  },
  {
    id: '780_799',
    label: '780 – 799 (Prime Plus Tier)',
    shortLabel: '780–799',
    tierDescription: 'Near-floor prime spread (+0.10% over 800+)',
  },
  {
    id: '750_779',
    label: '750 – 779 & NTC (-1) (Prime Standard)',
    shortLabel: '750–779 / NTC',
    tierDescription: 'Standard prime & New-to-Credit (CIBIL -1) pricing tier',
  },
  {
    id: '730_749',
    label: '730 – 749 (Good · Moderate Spread)',
    shortLabel: '730–749',
    tierDescription: 'Moderate spread (+0.30% to +0.55% over base floor)',
  },
  {
    id: '700_729',
    label: '700 – 729 (Fair · Standard Risk Spread)',
    shortLabel: '700–729',
    tierDescription: 'Higher bureau spread (+0.60% to +0.95% over floor)',
  },
  {
    id: 'below_700',
    label: 'Below 700 (Sub-700 · Higher Risk Tier)',
    shortLabel: '<700',
    tierDescription: 'Maximum commercial risk spread / tighter LTV',
  },
  {
    id: 'custom',
    label: 'Custom CIBIL Score (Enter 300–900 or -1 NTC)',
    shortLabel: 'Custom',
    tierDescription: 'Enter your exact bureau score (-1 for NTC, 300–900)',
  },
];

export function mapCustomCibilScoreToTier(score?: number): CibilScoreTierId {
  if (score === undefined || score === null || Number.isNaN(score)) {
    return '750_779';
  }
  if (score === -1) return '750_779'; // NTC (-1) maps into 750-779 & NTC bracket per pricing grid
  if (score >= 800) return '800_plus';
  if (score >= 780) return '780_799';
  if (score >= 750) return '750_779';
  if (score >= 730) return '730_749';
  if (score >= 700) return '700_729';
  return 'below_700';
}

/**
 * Normalizes both new granular CIBIL IDs and any legacy saved IDs from localStorage.
 */
export function resolveEffectiveCibilTier(
  rangeId?: string,
  customScore?: number
): CibilScoreTierId {
  if (rangeId === 'custom') {
    return mapCustomCibilScoreToTier(customScore);
  }
  switch (rangeId) {
    case '800_plus':
    case '780_799':
    case '750_779':
    case '730_749':
    case '700_729':
    case 'below_700':
      return rangeId;
    case '750_799':
      return '780_799';
    case '700_749':
      return '730_749';
    case '650_699':
    case 'below_650':
      return 'below_700';
    default:
      return '750_779';
  }
}

export const INDIAN_BANK_HOME_LOANS: BankHomeLoanProfile[] = [
  {
    id: 'hdfc',
    name: 'HDFC Bank',
    shortName: 'HDFC',
    sector: 'private',
    country: 'India',
    isMajor: true,
    benchmarkType: 'Repo-Linked ARHL',
    startingRatePercent: 8.6,
    endingRatePercent: 13.45,
    ratesByCibil: {
      '800_plus': 8.6,
      '780_799': 8.7,
      '750_779': 8.8,
      '730_749': 9.15,
      '700_729': 9.45,
      below_700: 10.25,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 1.5,
    processingFeeMinInr: 3300,
    processingFeeMaxInr: null,
    processingFeeSummary:
      'Salaried/SEP: up to 0.50% (min ₹3,000–₹3,300) + GST · SENP/NRI: up to 1.50% (min ₹4,500–₹5,000) + GST',
    prepaymentPolicy: 'Nil on floating-rate individual loans; ~2% + GST on fixed-rate plans.',
    concessionNote: 'Special Repo-linked brackets available for salaried & prime CIBIL 750+ profiles.',
    sourceName: 'HDFC Bank Home Loans / MITC',
    officialUrl: 'https://homeloans.hdfc.bank.in/ps/home-loans-in-india',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'sbi',
    name: 'State Bank of India (SBI)',
    shortName: 'SBI',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'EBLR (RBI Repo)',
    startingRatePercent: 8.0,
    endingRatePercent: 9.3,
    ratesByCibil: {
      '800_plus': 8.0,
      '780_799': 8.35,
      '750_779': 8.45,
      '730_749': 8.55,
      '700_729': 8.55,
      below_700: 9.0,
    },
    processingFeePercentSalaried: 0.35,
    processingFeePercentSelfEmployed: 0.35,
    processingFeeMinInr: 3000,
    processingFeeMaxInr: 12000,
    processingFeeSummary:
      '0.35% of loan amount + GST (Standard Min ₹3,000 · Max ₹12,000 + GST; sanction-letter waivers optional)',
    prepaymentPolicy: 'Zero prepayment / foreclosure penalty on floating-rate individual home loans.',
    concessionNote:
      'Standard Card Rate shown by default. Women (-0.05%), Takeover/Resale/RTM (-0.05%), Non-Salaried (+10 bps), Maxgain OD (+50 bps), CRE (+75/+100 bps) apply per eligibility.',
    sourceName: 'SBI Home Loan EBLR Card Rate Schedule',
    officialUrl: 'https://homeloans.sbi/',
    lastVerifiedDate: '2027-01-02',
  },
  {
    id: 'union',
    name: 'Union Bank of India',
    shortName: 'Union Bank',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'EBLR (RBI Repo)',
    startingRatePercent: 7.85,
    endingRatePercent: 10.0,
    ratesByCibil: {
      '800_plus': 7.85,
      '780_799': 7.95,
      '750_779': 8.05,
      '730_749': 8.35,
      '700_729': 8.65,
      below_700: 9.45,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 0.5,
    processingFeeMinInr: 3000,
    processingFeeMaxInr: 15000,
    processingFeeSummary: '0.50% of loan amount + GST (Max ₹15,000 + GST)',
    prepaymentPolicy: 'Nil prepayment charges on floating-rate individual home loans.',
    concessionNote: 'Zero legal/valuation concession offers appear periodically for prime 750+ scores.',
    sourceName: 'Union Bank Home Loan Rate Disclosure',
    officialUrl: 'https://www.unionbankofindia.co.in/',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'bob',
    name: 'Bank of Baroda (BoB)',
    shortName: 'BoB',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'BRLLR (RBI Repo)',
    startingRatePercent: 7.9,
    endingRatePercent: 9.95,
    ratesByCibil: {
      '800_plus': 7.9,
      '780_799': 8.0,
      '750_779': 8.1,
      '730_749': 8.4,
      '700_729': 8.75,
      below_700: 9.5,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 0.5,
    processingFeeMinInr: 8500,
    processingFeeMaxInr: 25000,
    processingFeeSummary: 'Up to 0.50% of loan amount + GST (Min ₹8,500 · Max ₹25,000 + GST)',
    prepaymentPolicy: 'Nil on floating-rate individual residential home loans.',
    concessionNote: 'Baroda Home Loan Advantage (overdraft-linked) pricing differs slightly from standard term loan.',
    sourceName: 'Bank of Baroda BRLLR Schedule',
    officialUrl: 'https://www.bankofbaroda.in/',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'pnb',
    name: 'Punjab National Bank (PNB)',
    shortName: 'PNB',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'RLLR (RBI Repo)',
    startingRatePercent: 7.95,
    endingRatePercent: 10.25,
    ratesByCibil: {
      '800_plus': 7.95,
      '780_799': 8.05,
      '750_779': 8.15,
      '730_749': 8.45,
      '700_729': 8.85,
      below_700: 9.6,
    },
    processingFeePercentSalaried: 0.35,
    processingFeePercentSelfEmployed: 0.35,
    processingFeeMinInr: 2500,
    processingFeeMaxInr: 15000,
    processingFeeSummary: '0.35% of loan amount + GST (Min ₹2,500 · Max ₹15,000 + GST)',
    prepaymentPolicy: 'Nil prepayment charges for floating-rate individual borrowers.',
    concessionNote: 'Gen-Next & PNB Pride segments can receive extra concession subject to eligibility.',
    sourceName: 'PNB Retail Lending RLLR Table',
    officialUrl: 'https://www.pnbindia.in/',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'canara',
    name: 'Canara Bank',
    shortName: 'Canara Bank',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'RLLR (RBI Repo)',
    startingRatePercent: 7.9,
    endingRatePercent: 10.1,
    ratesByCibil: {
      '800_plus': 7.9,
      '780_799': 8.0,
      '750_779': 8.1,
      '730_749': 8.4,
      '700_729': 8.8,
      below_700: 9.55,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 0.5,
    processingFeeMinInr: 1500,
    processingFeeMaxInr: 10000,
    processingFeeSummary: '0.50% of loan amount + GST (Max ₹10,000 + GST)',
    prepaymentPolicy: 'Nil prepayment penalty on floating-rate individual home loans.',
    concessionNote: 'Women applicants generally qualify for a 0.05% concession on card rates.',
    sourceName: 'Canara Bank Housing Loan Card',
    officialUrl: 'https://canarabank.com/',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'icici',
    name: 'ICICI Bank',
    shortName: 'ICICI',
    sector: 'private',
    country: 'India',
    isMajor: true,
    benchmarkType: 'EBLR (RBI Repo)',
    startingRatePercent: 8.45,
    endingRatePercent: 11.5,
    ratesByCibil: {
      '800_plus': 8.45,
      '780_799': 8.6,
      '750_779': 8.75,
      '730_749': 9.1,
      '700_729': 9.45,
      below_700: 10.2,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 1.0,
    processingFeeMinInr: 3000,
    processingFeeMaxInr: null,
    processingFeeSummary: 'Up to 0.50% of loan amount + GST (Salaried) · Up to 1.00% + GST (Self-Employed)',
    prepaymentPolicy: 'Nil on floating-rate individual home loans.',
    concessionNote: 'Pre-approved digital top-up and Insta Sanction available for salaried relationship accounts.',
    sourceName: 'ICICI Bank Home Loan Tariff',
    officialUrl: 'https://www.icicibank.com/personal-banking/loans/home-loan',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'axis',
    name: 'Axis Bank',
    shortName: 'Axis',
    sector: 'private',
    country: 'India',
    isMajor: true,
    benchmarkType: 'Repo Linked',
    startingRatePercent: 8.4,
    endingRatePercent: 11.0,
    ratesByCibil: {
      '800_plus': 8.4,
      '780_799': 8.55,
      '750_779': 8.7,
      '730_749': 9.0,
      '700_729': 9.35,
      below_700: 10.1,
    },
    processingFeePercentSalaried: 1.0,
    processingFeePercentSelfEmployed: 1.0,
    processingFeeMinInr: 10000,
    processingFeeMaxInr: null,
    processingFeeSummary: 'Up to 1.00% of loan amount + GST (Min ₹10,000 + GST)',
    prepaymentPolicy: 'Nil prepayment / part-payment charges on floating-rate individual loans.',
    concessionNote: 'Includes Fast Forward & Super Saver overdraft variants with distinct fee schedules.',
    sourceName: 'Axis Bank Home Loan Rate Schedule',
    officialUrl: 'https://www.axisbank.com/retail/loans/home-loan',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'kotak',
    name: 'Kotak Mahindra Bank',
    shortName: 'Kotak',
    sector: 'private',
    country: 'India',
    isMajor: true,
    benchmarkType: 'EBLR (RBI Repo)',
    startingRatePercent: 8.1,
    endingRatePercent: 10.5,
    ratesByCibil: {
      '800_plus': 8.1,
      '780_799': 8.25,
      '750_779': 8.4,
      '730_749': 8.75,
      '700_729': 9.15,
      below_700: 9.85,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 1.5,
    processingFeeMinInr: 3000,
    processingFeeMaxInr: null,
    processingFeeSummary: 'Up to 0.50%–2.00% + GST (digital promotional zero-fee windows may apply)',
    prepaymentPolicy: 'Nil on floating-rate individual residential home loans.',
    concessionNote: 'Strong digital salary relationship tiers unlock lowest 800+ starting spread.',
    sourceName: 'Kotak Home Loan Schedule',
    officialUrl: 'https://www.kotak.com/en/personal-banking/loans/home-loan.html',
    lastVerifiedDate: '2026-12-30',
  },
  {
    id: 'boi',
    name: 'Bank of India (BOI)',
    shortName: 'BOI',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'RBLR (~8.85%)',
    startingRatePercent: 7.85,
    endingRatePercent: 10.75,
    ratesByCibil: {
      '800_plus': 8.0,
      '780_799': 8.15,
      '750_779': 8.25,
      '730_749': 8.65,
      '700_729': 9.15,
      below_700: 10.75,
    },
    processingFeePercentSalaried: 0.35,
    processingFeePercentSelfEmployed: 0.35,
    processingFeeMinInr: 2500,
    processingFeeMaxInr: 30000,
    processingFeeSummary:
      '0.35% of loan amount + GST (caps up to ₹30,000–₹35,000; periodic waivers for CIBIL ≥725)',
    prepaymentPolicy: 'Nil prepayment / foreclosure charges on floating-rate individual loans.',
    concessionNote: '840+ CIBIL tier qualifies down to ~7.85% p.a. (RBLR + CRP 0% - BSD 1.00%).',
    sourceName: 'Bank of India Star Home Loan RBLR Schedule',
    officialUrl: 'https://www.bankofindia.co.in/',
    lastVerifiedDate: '2027-01-02',
  },
  {
    id: 'central',
    name: 'Central Bank of India',
    shortName: 'Central Bank',
    sector: 'psu',
    country: 'India',
    isMajor: true,
    benchmarkType: 'RBLR (~9.00%)',
    startingRatePercent: 7.95,
    endingRatePercent: 10.0,
    ratesByCibil: {
      '800_plus': 7.95,
      '780_799': 8.15,
      '750_779': 8.35,
      '730_749': 8.65,
      '700_729': 9.0,
      below_700: 9.5,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 0.5,
    processingFeeMinInr: 2000,
    processingFeeMaxInr: 20000,
    processingFeeSummary: 'Up to 0.50% of loan amount + GST (typically capped around ₹20,000 + GST)',
    prepaymentPolicy: 'Nil on floating-rate individual home loans per RBI guidelines.',
    concessionNote:
      'Cent Grih Lakshmi (Women Borrowers) offers lower tiers (from ~7.75%); 3rd+ units priced at 8.45%–10.00%.',
    sourceName: 'Central Bank of India Cent Home RBLR Disclosures',
    officialUrl: 'https://www.centralbankofindia.co.in/',
    lastVerifiedDate: '2027-01-02',
  },
  {
    id: 'federal',
    name: 'Federal Bank',
    shortName: 'Federal',
    sector: 'private',
    country: 'India',
    isMajor: false,
    benchmarkType: 'Repo Linked',
    startingRatePercent: 7.9,
    endingRatePercent: 10.5,
    ratesByCibil: {
      '800_plus': 7.9,
      '780_799': 8.05,
      '750_779': 8.2,
      '730_749': 8.6,
      '700_729': 9.0,
      below_700: 9.75,
    },
    processingFeePercentSalaried: 0.5,
    processingFeePercentSelfEmployed: 0.5,
    processingFeeMinInr: 3000,
    processingFeeMaxInr: null,
    processingFeeSummary: 'Up to 0.50% of loan amount + GST (Min ₹3,000 + GST)',
    prepaymentPolicy: 'Nil prepayment charges on floating-rate individual home loans.',
    concessionNote: 'Competitive private-bank entry floor for top CIBIL & NRI segments.',
    sourceName: 'Federal Bank Housing Loan Disclosures',
    officialUrl: 'https://www.federalbank.co.in/housing-loan',
    lastVerifiedDate: '2026-12-30',
  },
];

export interface BankUnderwritingNorms {
  salariedFoirPercent: number;
  selfEmployedFoirPercent: number;
  maxTenureYears: number;
  eligibilityNote: string;
}

export const BANK_UNDERWRITING_NORMS: Record<string, BankUnderwritingNorms> = {
  sbi: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: up to 60% FOIR (higher slabs up to 65%–70% for high-income salaried)',
  },
  union: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: ~60% FOIR on gross/net monthly qualifying income',
  },
  bob: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: ~60% FOIR; Baroda Home Loan Advantage tiers may differ',
  },
  pnb: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: ~60% standard FOIR cap for salaried borrowers',
  },
  canara: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: ~60% standard FOIR up to 30 yrs (age <= 70/75)',
  },
  hdfc: {
    salariedFoirPercent: 55,
    selfEmployedFoirPercent: 50,
    maxTenureYears: 30,
    eligibilityNote: 'Private prime norm: ~55% FOIR salaried / ~50% self-employed ITR computation',
  },
  icici: {
    salariedFoirPercent: 55,
    selfEmployedFoirPercent: 50,
    maxTenureYears: 30,
    eligibilityNote: 'Private prime norm: ~55% FOIR salaried / ~50% self-employed',
  },
  axis: {
    salariedFoirPercent: 55,
    selfEmployedFoirPercent: 50,
    maxTenureYears: 30,
    eligibilityNote: 'Private prime norm: ~55% FOIR; higher multiplier programs optional for prime CIBIL',
  },
  kotak: {
    salariedFoirPercent: 55,
    selfEmployedFoirPercent: 50,
    maxTenureYears: 25,
    eligibilityNote: 'Private norm: ~55% FOIR; typical up to 25 yrs standard salaried tenure',
  },
  federal: {
    salariedFoirPercent: 55,
    selfEmployedFoirPercent: 50,
    maxTenureYears: 30,
    eligibilityNote: 'Private norm: ~55% FOIR salaried / ~50% self-employed',
  },
  boi: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: ~60% FOIR; BOI Star Diamond caters to higher-value limits',
  },
  central: {
    salariedFoirPercent: 60,
    selfEmployedFoirPercent: 55,
    maxTenureYears: 30,
    eligibilityNote: 'PSU norm: ~60% FOIR under Cent Home & Cent Grih Lakshmi schemes',
  },
};

export function getBankUnderwritingFoir(bankId?: string): BankUnderwritingNorms {
  const norms = (bankId && BANK_UNDERWRITING_NORMS[bankId]) || {
    salariedFoirPercent: 55,
    selfEmployedFoirPercent: 50,
    maxTenureYears: 30,
    eligibilityNote: 'Standard indicative Indian banking FOIR benchmark',
  };
  return norms;
}

export interface BankEligibilityComparisonRow {
  bank: BankHomeLoanProfile;
  applicableRatePercent: number;
  foirUsedPercent: number;
  effectiveTenureYears: number;
  eligibility: LoanEligibilityResult;
}

export function calculateBankWiseEligibilities(params: {
  sector: BankSectorFilter;
  cibilRange: CibilScoreRangeId | string;
  customCibilScore?: number;
  employmentType: 'salaried' | 'self_employed';
  grossAnnualIncome: number;
  coApplicantGrossAnnualIncome: number;
  existingMonthlyEmis: number;
  tenureYears: number;
  propertyValue: number;
  foirOverridePercent?: number | null;
}): BankEligibilityComparisonRow[] {
  const tier = resolveEffectiveCibilTier(params.cibilRange, params.customCibilScore);
  const monthlyIncome = Math.max(0, (params.grossAnnualIncome || 0) / 12);
  const coAppMonthly = Math.max(0, (params.coApplicantGrossAnnualIncome || 0) / 12);
  const banks = filterBanksBySector(params.sector, false);

  return banks.map((bank) => {
    const norms = getBankUnderwritingFoir(bank.id);
    const defaultFoir =
      params.employmentType === 'salaried'
        ? norms.salariedFoirPercent
        : norms.selfEmployedFoirPercent;
    const foirUsedPercent =
      params.foirOverridePercent && params.foirOverridePercent > 0
        ? params.foirOverridePercent
        : defaultFoir;
    const effectiveTenureYears = Math.min(
      Math.max(1, params.tenureYears || 20),
      norms.maxTenureYears
    );
    const applicableRatePercent = bank.ratesByCibil[tier] ?? bank.startingRatePercent;
    const eligibility = calculateLoanEligibility({
      monthlyNetIncome: monthlyIncome,
      coApplicantMonthlyIncome: coAppMonthly,
      existingMonthlyEmis: params.existingMonthlyEmis,
      foirPercent: foirUsedPercent,
      annualInterestRatePercent: applicableRatePercent,
      tenureYears: effectiveTenureYears,
      propertyValue: params.propertyValue,
    });
    return {
      bank,
      applicableRatePercent,
      foirUsedPercent,
      effectiveTenureYears,
      eligibility,
    };
  });
}

export function filterBanksBySector(
  sector: BankSectorFilter,
  onlyMajor = false
): BankHomeLoanProfile[] {
  return INDIAN_BANK_HOME_LOANS.filter((bank) => {
    if (onlyMajor && !bank.isMajor) return false;
    if (sector !== 'all' && bank.sector !== sector) return false;
    return true;
  });
}

export function getBankById(bankId?: string): BankHomeLoanProfile | undefined {
  if (!bankId) return undefined;
  return INDIAN_BANK_HOME_LOANS.find((bank) => bank.id === bankId);
}

export interface SbiCibilSlab {
  id:
    | 'gte_825'
    | '780_824'
    | '750_779'
    | '700_749'
    | '650_699'
    | '550_649'
    | '151_200'
    | '101_150'
    | 'ntc_minus_1';
  cibilLabel: string;
  regularSalariedRate: number;
  festiveOfferRate: number | null;
}

export const SBI_KHUSHIYON_CAMPAIGN = {
  title: 'SBI Home Loan Interest Rates (Official EBLR Card Schedule)',
  period: 'Standard Effective Salaried Card Rates (Seasonal Oct–Dec 2026 festive campaign ended 31 Dec 2026)',
  policyNote: 'Policy Repo 6.00% benchmarked schedule',
  concessionEligibleText:
    '0.05% (5 bps) concession applicable — Takeover Home Loans (completed residential units only), Takeover of Top Up Loans along with HL Takeover, Ready-to-move Home Loans, Home Loans for Resale properties, Personal Loan Against Property.',
  womenConcessionPercent: 0.05,
  takeoverResaleConcessionPercent: 0.05,
  nonSalariedMarkupPercent: 0.1, // +10 bps
  maxgainOdMarkupPercent: 0.5, // +50 bps
  creSalariedMarkupPercent: 0.75, // +75 bps
  creNonSalariedMarkupPercent: 1.0, // +100 bps
  processingFeeNote:
    'Standard Processing Fee: 0.35% + GST (Min ₹3,000 · Standard cap ₹12,000 + GST). Optional sanction-letter waiver tiers are applied only if explicitly selected.',
  additionalNote:
    'Promotional campaign offers are disabled by default; actual card rates appear unless you explicitly apply an offer-letter discount.',
  slabs: [
    { id: 'gte_825', cibilLabel: '>= 825', regularSalariedRate: 8.0, festiveOfferRate: null },
    { id: '780_824', cibilLabel: '780 – 824', regularSalariedRate: 8.35, festiveOfferRate: 8.25 },
    { id: '750_779', cibilLabel: '750 – 779', regularSalariedRate: 8.45, festiveOfferRate: 8.35 },
    { id: '700_749', cibilLabel: '700 – 749', regularSalariedRate: 8.55, festiveOfferRate: null },
    { id: '650_699', cibilLabel: '650 – 699', regularSalariedRate: 9.0, festiveOfferRate: null },
    { id: '550_649', cibilLabel: '550 – 649', regularSalariedRate: 9.3, festiveOfferRate: null },
    { id: '151_200', cibilLabel: '151 – 200', regularSalariedRate: 9.0, festiveOfferRate: null },
    { id: '101_150', cibilLabel: '101 – 150', regularSalariedRate: 9.1, festiveOfferRate: null },
    {
      id: 'ntc_minus_1',
      cibilLabel: 'No Score / -1',
      regularSalariedRate: 8.65,
      festiveOfferRate: null,
    },
  ] satisfies SbiCibilSlab[],
} as const;

export function mapScoreToSbiSlab(score?: number): SbiCibilSlab {
  const s = score === undefined || score === null || Number.isNaN(score) ? 785 : score;
  if (s === -1 || s < 101) return SBI_KHUSHIYON_CAMPAIGN.slabs[8]; // No Score/-1 -> 8.65%
  if (s <= 150) return SBI_KHUSHIYON_CAMPAIGN.slabs[7]; // 101-150 -> 9.10%
  if (s <= 200) return SBI_KHUSHIYON_CAMPAIGN.slabs[6]; // 151-200 -> 9.00%
  if (s < 550) return SBI_KHUSHIYON_CAMPAIGN.slabs[5]; // <550 treated at 550-649 ceiling -> 9.30%
  if (s <= 649) return SBI_KHUSHIYON_CAMPAIGN.slabs[5]; // 550-649 -> 9.30%
  if (s <= 699) return SBI_KHUSHIYON_CAMPAIGN.slabs[4]; // 650-699 -> 9.00%
  if (s <= 749) return SBI_KHUSHIYON_CAMPAIGN.slabs[3]; // 700-749 -> 8.55%
  if (s <= 779) return SBI_KHUSHIYON_CAMPAIGN.slabs[2]; // 750-779 -> 8.45% / 8.35%
  if (s <= 824) return SBI_KHUSHIYON_CAMPAIGN.slabs[1]; // 780-824 -> 8.35% / 8.25%
  return SBI_KHUSHIYON_CAMPAIGN.slabs[0]; // >=825 -> 8.00%
}

export function computeSbiEffectiveRate(params: {
  slabId: SbiCibilSlab['id'];
  applyFestiveOffer?: boolean;
  offerLetterDiscountBps?: number;
  womenBorrower?: boolean;
  takeoverOrReadyToMoveOrResale?: boolean;
  nonSalaried?: boolean;
  maxgainOd?: boolean;
  isCreProperty?: boolean;
}): number {
  const slab =
    SBI_KHUSHIYON_CAMPAIGN.slabs.find((s) => s.id === params.slabId) ??
    SBI_KHUSHIYON_CAMPAIGN.slabs[1];
  let rate =
    params.applyFestiveOffer && slab.festiveOfferRate !== null
      ? slab.festiveOfferRate
      : slab.regularSalariedRate;

  if (params.offerLetterDiscountBps && params.offerLetterDiscountBps > 0) {
    rate -= params.offerLetterDiscountBps / 100;
  }
  if (params.womenBorrower) rate -= SBI_KHUSHIYON_CAMPAIGN.womenConcessionPercent;
  if (params.takeoverOrReadyToMoveOrResale) {
    rate -= SBI_KHUSHIYON_CAMPAIGN.takeoverResaleConcessionPercent;
  }
  if (params.nonSalaried) rate += SBI_KHUSHIYON_CAMPAIGN.nonSalariedMarkupPercent;
  if (params.maxgainOd) rate += SBI_KHUSHIYON_CAMPAIGN.maxgainOdMarkupPercent;
  if (params.isCreProperty) {
    rate += params.nonSalaried
      ? SBI_KHUSHIYON_CAMPAIGN.creNonSalariedMarkupPercent
      : SBI_KHUSHIYON_CAMPAIGN.creSalariedMarkupPercent;
  }
  return Number(Math.max(4.0, rate).toFixed(2));
}

export function resolveBankCibilRate(
  bankId?: string,
  cibilRange: CibilScoreRangeId | string = '750_779',
  customCibilScore?: number
): { bank: BankHomeLoanProfile; ratePercent: number; effectiveTier: CibilScoreTierId } | null {
  const bank = getBankById(bankId);
  if (!bank) return null;
  const effectiveTier = resolveEffectiveCibilTier(cibilRange, customCibilScore);
  if (bank.id === 'sbi' && cibilRange === 'custom' && customCibilScore !== undefined) {
    const slab = mapScoreToSbiSlab(customCibilScore);
    // Always default to actual card rate (do not auto-apply expired festive offers)
    const ratePercent = slab.regularSalariedRate;
    return { bank, ratePercent, effectiveTier };
  }
  const ratePercent = bank.ratesByCibil[effectiveTier] ?? bank.startingRatePercent;
  return { bank, ratePercent, effectiveTier };
}

export function computeMonthlyEmiForRate(
  loanAmount: number,
  annualRatePercent: number,
  tenureYears: number
): number {
  if (loanAmount <= 0 || tenureYears <= 0) return 0;
  const totalMonths = Math.max(1, Math.round(tenureYears * 12));
  const monthlyRate = annualRatePercent / 12 / 100;
  if (monthlyRate <= 0) return Math.round(loanAmount / totalMonths);
  const factor = Math.pow(1 + monthlyRate, totalMonths);
  return Math.round((loanAmount * monthlyRate * factor) / (factor - 1));
}

/**
 * Computes FOIR (Fixed Obligation-to-Income Ratio) + RBI LTV home loan eligibility.
 * RBI LTV guidelines: up to 90% (loan <= ₹30L), 80% (₹30L–₹75L), 75% (> ₹75L).
 */
export function calculateLoanEligibility(
  input: LoanEligibilityInput
): LoanEligibilityResult {
  const totalMonthlyIncome = Math.max(
    0,
    (input.monthlyNetIncome || 0) + (input.coApplicantMonthlyIncome || 0)
  );
  const foirRatio = Math.min(80, Math.max(20, input.foirPercent || 50)) / 100;
  const grossAffordableEmi = Math.round(totalMonthlyIncome * foirRatio);
  const netAvailableEmi = Math.max(0, grossAffordableEmi - Math.max(0, input.existingMonthlyEmis || 0));

  const months = Math.max(12, Math.round((input.tenureYears || 20) * 12));
  const monthlyRate = Math.max(0, input.annualInterestRatePercent || 0) / 12 / 100;

  let foirMaxLoanAmount = 0;
  if (netAvailableEmi > 0) {
    if (monthlyRate <= 0) {
      foirMaxLoanAmount = Math.round(netAvailableEmi * months);
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      foirMaxLoanAmount = Math.round(
        netAvailableEmi * ((factor - 1) / (monthlyRate * factor))
      );
    }
  }

  const propertyVal = Math.max(0, input.propertyValue || 0);
  let rbiLtvMaxPercent: number | null = null;
  let ltvMaxLoanAmount: number | null = null;
  if (propertyVal > 0) {
    if (propertyVal <= 3000000) rbiLtvMaxPercent = 90;
    else if (propertyVal <= 7500000) rbiLtvMaxPercent = 80;
    else rbiLtvMaxPercent = 75;
    ltvMaxLoanAmount = Math.round((propertyVal * rbiLtvMaxPercent) / 100);
  }

  let maxEligibleLoanAmount = foirMaxLoanAmount;
  let limitingFactor: LoanEligibilityResult['limitingFactor'] =
    foirMaxLoanAmount > 0 ? 'income_foir' : 'none';

  if (ltvMaxLoanAmount !== null && ltvMaxLoanAmount > 0) {
    if (foirMaxLoanAmount === 0 || ltvMaxLoanAmount < foirMaxLoanAmount) {
      maxEligibleLoanAmount = Math.min(foirMaxLoanAmount, ltvMaxLoanAmount);
      limitingFactor = foirMaxLoanAmount > 0 ? 'property_ltv' : 'none';
    }
  }

  const requiredOwnContribution =
    propertyVal > 0 ? Math.max(0, propertyVal - maxEligibleLoanAmount) : null;

  return {
    totalMonthlyIncome,
    grossAffordableEmi,
    netAvailableEmi,
    foirMaxLoanAmount,
    rbiLtvMaxPercent,
    ltvMaxLoanAmount,
    maxEligibleLoanAmount,
    limitingFactor,
    requiredOwnContribution,
  };
}

export function estimateBankLoanCharges(params: {
  bankId: string;
  loanAmountInr: number;
  borrowerProfile: BorrowerProfileType;
  legalAndTechnicalInr: number;
  modtStampPercent: number;
  applySbiOfferWaiver?: boolean;
}): BankChargeEstimate {
  const bank = getBankById(params.bankId) ?? INDIAN_BANK_HOME_LOANS[0];
  const amount = Math.max(0, params.loanAmountInr || 0);

  if (amount === 0) {
    return {
      bankName: bank.name,
      loanAmountInr: 0,
      processingFeeExGst: 0,
      processingFeeGst: 0,
      cersaiExGst: 0,
      cersaiGst: 0,
      legalAndTechnicalInr: Math.max(0, Math.round(params.legalAndTechnicalInr)),
      modtStampDutyInr: 0,
      totalEstimatedChargesInr: Math.max(0, Math.round(params.legalAndTechnicalInr)),
      notes: ['Enter a loan amount above ₹0 to compute loan-linked processing & MODT fees.'],
    };
  }

  const feePct =
    params.borrowerProfile === 'salaried_sep'
      ? bank.processingFeePercentSalaried
      : bank.processingFeePercentSelfEmployed;

  const maxCapInr =
    bank.id === 'sbi' && params.applySbiOfferWaiver
      ? params.borrowerProfile === 'salaried_sep'
        ? 7500
        : 9000
      : bank.processingFeeMaxInr;

  const minCapInr =
    bank.id === 'sbi' && params.applySbiOfferWaiver ? 5000 : bank.processingFeeMinInr;

  let rawFee = Math.round((amount * feePct) / 100);
  rawFee = Math.max(rawFee, minCapInr);
  if (maxCapInr !== null) {
    rawFee = Math.min(rawFee, maxCapInr);
  }

  const processingFeeGst = Math.round(rawFee * 0.18);
  const cersaiExGst = amount <= 500000 ? 50 : 100;
  const cersaiGst = Math.round(cersaiExGst * 0.18);
  const legalAndTechnicalInr = Math.max(0, Math.round(params.legalAndTechnicalInr || 0));
  const modtStampDutyInr = Math.round((amount * Math.max(0, params.modtStampPercent || 0)) / 100);

  return {
    bankName: bank.name,
    loanAmountInr: amount,
    processingFeeExGst: rawFee,
    processingFeeGst,
    cersaiExGst,
    cersaiGst,
    legalAndTechnicalInr,
    modtStampDutyInr,
    totalEstimatedChargesInr:
      rawFee + processingFeeGst + cersaiExGst + cersaiGst + legalAndTechnicalInr + modtStampDutyInr,
    notes: [
      `Processing fee estimated at up to ${feePct}%${maxCapInr ? ` (capped at ₹${maxCapInr.toLocaleString('en-IN')})` : ''} + 18% GST.`,
      `CERSAI statutory registration: ₹${cersaiExGst} + 18% GST (${amount <= 500000 ? 'loan ≤ ₹5L' : 'loan > ₹5L'}).`,
      'Legal title search & technical valuation are billed at actuals as per bank empanelled advocate/valuer.',
      'MODT / Equitable Mortgage stamp duty varies by Indian state (typically 0.1% – 0.5% on loan value).',
    ],
  };
}
