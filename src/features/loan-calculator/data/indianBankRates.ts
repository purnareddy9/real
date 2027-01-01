import type { BankSectorFilter, BorrowerProfileType, CibilScoreRangeId } from '@/types/loan';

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
  ratesByCibil: Record<CibilScoreRangeId, number>;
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

export const CIBIL_SCORE_RANGES: CibilRangeOption[] = [
  {
    id: '800_plus',
    label: '800+ (Excellent · Best Floor Rate)',
    shortLabel: '800+',
    tierDescription: 'Lowest lender floor rates & fastest sanction',
  },
  {
    id: '750_799',
    label: '750 – 799 (Very Good · Prime Tier)',
    shortLabel: '750–799',
    tierDescription: 'Prime card rate with minimal or zero spread',
  },
  {
    id: '700_749',
    label: '700 – 749 (Good · Standard Tier)',
    shortLabel: '700–749',
    tierDescription: 'Typical +0.15% to +0.35% risk spread above floor',
  },
  {
    id: '650_699',
    label: '650 – 699 (Fair · Higher Spread)',
    shortLabel: '650–699',
    tierDescription: 'Significant risk spread (+1.00% to +1.75%) or higher margin',
  },
  {
    id: 'below_650',
    label: 'Below 650 (Low Credit · Upper / HFC Slab)',
    shortLabel: '<650',
    tierDescription: 'Strict underwriting / upper bank or HFC range',
  },
];

/**
 * Indicative India bank home loan ranges & processing fee structures.
 * Sources: Bank MITC schedules & aggregator benchmark disclosures verified 2026-12-30
 * including HDFC Bank (homeloans.hdfc.bank.in), SBI, BoB, PNB, Union Bank, Canara,
 * ICICI Bank, Axis Bank, Kotak Mahindra Bank, and Federal Bank.
 * Users should confirm final live repo-linked sanction spread directly with the lender.
 */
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
      '750_799': 8.75,
      '700_749': 9.0,
      '650_699': 9.95,
      below_650: 11.5,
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
    endingRatePercent: 9.85,
    ratesByCibil: {
      '800_plus': 8.0,
      '750_799': 8.15,
      '700_749': 8.45,
      '650_699': 9.15,
      below_650: 9.85,
    },
    processingFeePercentSalaried: 0.35,
    processingFeePercentSelfEmployed: 0.35,
    processingFeeMinInr: 3000,
    processingFeeMaxInr: 12000,
    processingFeeSummary: '0.35% of loan amount + GST (Min ₹3,000 · Max ₹12,000 + GST; campaign waivers apply)',
    prepaymentPolicy: 'Zero prepayment / foreclosure penalty on floating-rate individual home loans.',
    concessionNote: 'Women borrowers & Privilege/Shaurya/Green home schemes may carry 0.05%–0.10% concession.',
    sourceName: 'SBI Home Loan EBLR Card / Market Benchmark',
    officialUrl: 'https://homeloans.sbi/',
    lastVerifiedDate: '2026-12-30',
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
      '750_799': 8.0,
      '700_749': 8.35,
      '650_699': 9.1,
      below_650: 10.0,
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
      '750_799': 8.05,
      '700_749': 8.4,
      '650_699': 9.2,
      below_650: 9.95,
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
      '750_799': 8.1,
      '700_749': 8.45,
      '650_699': 9.3,
      below_650: 10.25,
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
      '750_799': 8.05,
      '700_749': 8.4,
      '650_699': 9.25,
      below_650: 10.1,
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
      '750_799': 8.75,
      '700_749': 9.1,
      '650_699': 9.95,
      below_650: 11.5,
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
      '750_799': 8.65,
      '700_749': 9.0,
      '650_699': 9.85,
      below_650: 11.0,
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
      '750_799': 8.35,
      '700_749': 8.7,
      '650_699': 9.55,
      below_650: 10.5,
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
      '750_799': 8.15,
      '700_749': 8.55,
      '650_699': 9.4,
      below_650: 10.5,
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

export function resolveBankCibilRate(
  bankId?: string,
  cibilRange: CibilScoreRangeId = '750_799'
): { bank: BankHomeLoanProfile; ratePercent: number } | null {
  const bank = getBankById(bankId);
  if (!bank) return null;
  const ratePercent = bank.ratesByCibil[cibilRange] ?? bank.startingRatePercent;
  return { bank, ratePercent };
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

export function estimateBankLoanCharges(params: {
  bankId: string;
  loanAmountInr: number;
  borrowerProfile: BorrowerProfileType;
  legalAndTechnicalInr: number;
  modtStampPercent: number;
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

  let rawFee = Math.round((amount * feePct) / 100);
  rawFee = Math.max(rawFee, bank.processingFeeMinInr);
  if (bank.processingFeeMaxInr !== null) {
    rawFee = Math.min(rawFee, bank.processingFeeMaxInr);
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
      `Processing fee estimated at up to ${feePct}%${bank.processingFeeMaxInr ? ` (capped at ₹${bank.processingFeeMaxInr.toLocaleString('en-IN')})` : ''} + 18% GST.`,
      `CERSAI statutory registration: ₹${cersaiExGst} + 18% GST (${amount <= 500000 ? 'loan ≤ ₹5L' : 'loan > ₹5L'}).`,
      'Legal title search & technical valuation are billed at actuals as per bank empanelled advocate/valuer.',
      'MODT / Equitable Mortgage stamp duty varies by Indian state (typically 0.1% – 0.5% on loan value).',
    ],
  };
}
