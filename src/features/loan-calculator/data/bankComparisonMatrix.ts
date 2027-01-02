import { INDIAN_BANK_HOME_LOANS, type BankHomeLoanProfile } from '@/features/loan-calculator/data/indianBankRates';

export interface BankInterestResearch {
  bankId: string;
  floatingVsFixed: string;
  salariedRangeDisplay: string;
  selfEmployedRangeDisplay: string;
  benchmarkName: string;
  benchmarkRateNote: string;
  bankSpreadNote: string;
  specialNegotiatedRatesNote: string;
  directVsDsaNote: string;
}

export interface BankPrepaymentProfile {
  bankId: string;
  partPrepayment: 'Available' | 'Not available';
  fullForeclosure: 'Available' | 'Not available';
  prepaymentCharges: string;
  minimumPrepayment: string;
  frequencyRestrictions: string;
  onlinePrepayment: 'Yes' | 'Branch / Partial Digital';
  tenureReduction: 'Yes' | 'No';
  emiReduction: 'Yes (on request)' | 'Yes' | 'No';
  underConstructionPrepayment: string;
  additionalPrincipalRepayment: 'Yes' | 'No';
  flexibilityTier: 'High Flexibility' | 'Standard Flexibility';
}

export interface BankOverdraftProfile {
  bankId: string;
  productName: string;
  offered: boolean;
  rateSpreadOverTerm: string;
  surplusWithdrawable: string;
  dailyInterestMethod: string;
  minimumBalanceRequirement: string;
  facilityCharges: string;
  eligibilityConditions: string;
}

export interface BankChargesBreakdownProfile {
  bankId: string;
  processingFee: string;
  legalVerification: string;
  technicalValuation: string;
  modStatutoryNote: string;
  documentationCharges: string;
  administrativeCharges: string;
  insuranceRequirement: string;
  conversionFee: string;
  foreclosureCharges: string;
}

export interface BankScorecardRawMetrics {
  bankId: string;
  lowestInterestRate: number; // 1-10
  prepaymentFlexibility: number; // 1-10
  chargeTransparency: number; // 1-10
  digitalServicing: number; // 1-10
  overdraftFacility: number; // 1-10
  loanProcessingExperience: number; // 1-10
  customerSupport: number; // 1-10
  rationale: string;
}

export interface ScorecardWeights {
  lowestInterestRate: number; // 30
  prepaymentFlexibility: number; // 20
  chargeTransparency: number; // 15
  digitalServicing: number; // 10
  overdraftFacility: number; // 10
  loanProcessingExperience: number; // 10
  customerSupport: number; // 5
}

export interface ComprehensiveBankProfile {
  core: BankHomeLoanProfile;
  rankOrder: number;
  interest: BankInterestResearch;
  prepayment: BankPrepaymentProfile;
  overdraft: BankOverdraftProfile;
  charges: BankChargesBreakdownProfile;
  scorecard: BankScorecardRawMetrics;
}

export interface SavedBankComparison {
  id: string;
  title: string;
  savedAt: string;
  cibilTier: string;
  bankIds: string[];
  loanAmount: number;
  tenureYears: number;
}

const COMPARISON_STORAGE_KEY = 'propvalue.bankComparisons.v1';

export const DEFAULT_SCORECARD_WEIGHTS: ScorecardWeights = {
  lowestInterestRate: 30,
  prepaymentFlexibility: 20,
  chargeTransparency: 15,
  digitalServicing: 10,
  overdraftFacility: 10,
  loanProcessingExperience: 10,
  customerSupport: 5,
};

export const COMPARISON_CORE_BANK_IDS = [
  'sbi',
  'hdfc',
  'icici',
  'axis',
  'bob',
  'union',
  'canara',
  'pnb',
  'boi',
  'central',
] as const;

export const BANK_COMPARISON_PROFILES: ComprehensiveBankProfile[] = COMPARISON_CORE_BANK_IDS.map(
  (bankId, index) => {
    const core = INDIAN_BANK_HOME_LOANS.find((b) => b.id === bankId)!;

    const map: Record<string, Omit<ComprehensiveBankProfile, 'core' | 'rankOrder'>> = {
      sbi: {
        interest: {
          bankId: 'sbi',
          floatingVsFixed: 'Floating (EBLR Repo-Linked); Overdraft Maxgain variant',
          salariedRangeDisplay: '8.00% (≥825) – 9.30% (550–649)',
          selfEmployedRangeDisplay: '+0.10% (+10 bps) over salaried slabs (8.10% – 9.40%)',
          benchmarkName: 'EBLR (RBI Policy Repo Linked)',
          benchmarkRateNote: 'Policy Repo 6.00% + EBLR reset grid (Not publicly confirmed exact card spread)',
          bankSpreadNote: '+2.00% to +3.30% effective spread over RBI 6.00% Repo per CIBIL slab',
          specialNegotiatedRatesNote:
            'Standard card rates shown by default. Women (-0.05%), Takeover/Resale/RTM (-0.05%), and any active sanction-letter concessions apply if eligible (Oct–Dec 2026 festive campaign ended 31 Dec 2026).',
          directVsDsaNote:
            'Direct YONO/branch & RLMS channels avoid third-party markups; DSA pricing varies (Not publicly confirmed)',
        },
        prepayment: {
          bankId: 'sbi',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil (0%) on floating-rate individual loans per RBI rules',
          minimumPrepayment: 'No strict mandatory cap publicly notified (confirm in RLMS/KFS)',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes (reduces disbursed principal / pre-EMI)',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'sbi',
          productName: 'SBI MaxGain Home Loan',
          offered: true,
          rateSpreadOverTerm: '+50 bps (+0.50%) per current Khushiyon circular (typically +0.05% to +0.50%)',
          surplusWithdrawable: 'Yes — surplus above drawing power is 100% liquid via ATM/NetBanking/UPI',
          dailyInterestMethod: 'Daily reducing balance = Drawing Power minus positive cash parked in OD account',
          minimumBalanceRequirement: '₹0 penalty (no minimum savings balance; min loan threshold typically ₹20L)',
          facilityCharges: 'Standard SBI processing fee; 0% OD closing charge on floating individual plans',
          eligibilityConditions: 'Min loan ≥ ₹20 Lakh; salaried & eligible self-employed property buyers',
        },
        charges: {
          bankId: 'sbi',
          processingFee: '0.35% + GST (Standard Min ₹3,000 · Max ₹12,000 + GST; optional waiver per sanction letter)',
          legalVerification: 'At actuals / ₹1,500 – ₹5,000 typical panel advocate fee',
          technicalValuation: 'At actuals via bank empanelled engineer/valuer',
          modStatutoryNote: 'Statutory: State MOD / Equitable Mortgage stamp duty at actuals (0.1%–0.5%)',
          documentationCharges: 'Included / Not separately itemized publicly',
          administrativeCharges: 'Nil / Waived under campaign (confirm in KFS)',
          insuranceRequirement: 'Property fire/peril cover standard; credit-life insurance optional per RBI/IRDAI',
          conversionFee: 'Nominal administrative switch fee (Not publicly confirmed uniform %)',
          foreclosureCharges: 'Nil (0%) for individual floating-rate home loans',
        },
        scorecard: {
          bankId: 'sbi',
          lowestInterestRate: 9.2,
          prepaymentFlexibility: 9.4,
          chargeTransparency: 9.2,
          digitalServicing: 8.2,
          overdraftFacility: 9.6,
          loanProcessingExperience: 7.6,
          customerSupport: 7.2,
          rationale: 'Benchmark transparency (published 9-slab KFS), low capped fee, and market-leading MaxGain OD.',
        },
      },
      hdfc: {
        interest: {
          bankId: 'hdfc',
          floatingVsFixed: 'Floating ARHL (Repo-Linked) & TruFixed (initial fixed, then floating)',
          salariedRangeDisplay: '8.60% – 9.95% (standard CIBIL 700–800+)',
          selfEmployedRangeDisplay: '8.75% – 13.45% (SEP vs SENP risk tiers)',
          benchmarkName: 'Repo-Linked ARHL',
          benchmarkRateNote: 'Linked to RBI Policy Repo Rate (6.00%)',
          bankSpreadNote: '+2.60% onwards above Policy Repo Rate',
          specialNegotiatedRatesNote:
            'Level 1/Level 2 discretionary grids for prime corporate/high-CIBIL salaried profiles (case-specific)',
          directVsDsaNote:
            'Direct HDFC portal vs DSA quotes depend on developer tie-ups; exact DSA spread Not publicly confirmed',
        },
        prepayment: {
          bankId: 'hdfc',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil on floating individual loans; ~2% + GST on TruFixed unless own funds',
          minimumPrepayment: 'Typically at least 1 EMI / portal minimum (confirm in MITC)',
          frequencyRestrictions: 'Unlimited on floating individual plans',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Conditional (adjusts disbursed principal / future tranches)',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'hdfc',
          productName: 'No dedicated retail OD variant publicly offered',
          offered: false,
          rateSpreadOverTerm: 'Not applicable',
          surplusWithdrawable: 'No (standard term prepayments permanently reduce principal)',
          dailyInterestMethod: 'Daily/monthly reducing balance on net outstanding principal',
          minimumBalanceRequirement: 'Not applicable',
          facilityCharges: 'Not applicable',
          eligibilityConditions: 'Standard ARHL / TruFixed home loan product only',
        },
        charges: {
          bankId: 'hdfc',
          processingFee: 'Salaried/SEP: up to 0.50% (min ₹3,000–₹3,300) + GST · SENP/NRI: up to 1.50% + GST',
          legalVerification: 'At actuals per MITC (external panel advocate)',
          technicalValuation: 'At actuals (site inspection by empanelled engineer)',
          modStatutoryNote: 'Statutory: MOD / MOE stamp duty payable per State Stamp Act',
          documentationCharges: 'Incidental charges at actuals per MITC',
          administrativeCharges: 'Included in processing / CERSAI ₹50–₹100 + 18% GST (statutory)',
          insuranceRequirement: 'Property insurance advised; borrower life cover optional',
          conversionFee: '0.25% – 0.50% of outstanding principal (policy grid / GST applies)',
          foreclosureCharges: 'Nil on floating individual; ~2% + GST on fixed-rate variants',
        },
        scorecard: {
          bankId: 'hdfc',
          lowestInterestRate: 7.9,
          prepaymentFlexibility: 8.6,
          chargeTransparency: 8.4,
          digitalServicing: 9.2,
          overdraftFacility: 2.0,
          loanProcessingExperience: 9.0,
          customerSupport: 8.4,
          rationale: 'Strongest turnaround, project approvals & digital servicing, balanced against higher starting rate & no OD.',
        },
      },
      icici: {
        interest: {
          bankId: 'icici',
          floatingVsFixed: 'Floating EBLR (Repo-Linked) & Money Saver OD',
          salariedRangeDisplay: '8.45% – 9.95%',
          selfEmployedRangeDisplay: '8.75% – 11.50%',
          benchmarkName: 'ICICI EBLR (RBI Repo Linked)',
          benchmarkRateNote: 'External Benchmark linked to RBI Repo (6.00%)',
          bankSpreadNote: '+2.45% to +5.50% spread by CIBIL & borrower risk category',
          specialNegotiatedRatesNote:
            'Pre-approved Wealth/Private Salary relationship pricing often lower than card grid',
          directVsDsaNote: 'Insta Sanction digital offers directly via iMobile; DSA variance Not publicly confirmed',
        },
        prepayment: {
          bankId: 'icici',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil on floating-rate individual loans per RBI mandate',
          minimumPrepayment: 'Minimum 1 EMI equivalent / ₹10,000+ via iMobile/NetBanking',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes (subject to disbursement tranche status)',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'icici',
          productName: 'ICICI Home Loan Overdraft (Money Saver)',
          offered: true,
          rateSpreadOverTerm: '+0.25% to +0.50% over standard floating card (varies by tier)',
          surplusWithdrawable: 'Yes — linked current/savings account lets you withdraw parked surplus anytime',
          dailyInterestMethod: 'Interest computed daily on Utilized Limit minus surplus cash balance',
          minimumBalanceRequirement: 'No penalty on loan-linked offset balance; standard savings terms apply',
          facilityCharges: 'Up to 0.50%–1.00% + GST processing tariff',
          eligibilityConditions: 'Available for salaried & self-employed above ₹15L–₹20L sanctioned limit',
        },
        charges: {
          bankId: 'icici',
          processingFee: 'Up to 0.50% + GST (Salaried) · Up to 1.00% + GST (Self-Employed)',
          legalVerification: 'Admin/Legal/Technical fee ~₹3,000 – ₹10,000+ (non-refundable)',
          technicalValuation: 'Included in admin/valuation charge or billed at actuals',
          modStatutoryNote: 'Statutory: State MODT stamp duty & CERSAI at actuals',
          documentationCharges: 'Administrative & document charges disclosed in KFS',
          administrativeCharges: 'Login/Admin charges collected upfront per tariff schedule',
          insuranceRequirement: 'Property hazard insurance required; loan cover optional',
          conversionFee: '0.25% – 0.50% of principal outstanding + GST',
          foreclosureCharges: 'Nil on floating individual loans; 2% + GST on fixed plans',
        },
        scorecard: {
          bankId: 'icici',
          lowestInterestRate: 8.1,
          prepaymentFlexibility: 8.9,
          chargeTransparency: 8.2,
          digitalServicing: 9.4,
          overdraftFacility: 8.3,
          loanProcessingExperience: 8.9,
          customerSupport: 8.3,
          rationale: 'Top-tier iMobile digital pre-payment workflow & Money Saver OD, with steeper conversion/admin charges.',
        },
      },
      axis: {
        interest: {
          bankId: 'axis',
          floatingVsFixed: 'Floating Repo-Linked, Super Saver OD & Fast Forward EMI waivers',
          salariedRangeDisplay: '8.40% – 9.85%',
          selfEmployedRangeDisplay: '8.65% – 11.00%',
          benchmarkName: 'Repo-Linked Benchmark',
          benchmarkRateNote: 'Linked to RBI Policy Repo Rate (6.00%)',
          bankSpreadNote: '+2.40% to +5.00% spread based on bureau score & segment',
          specialNegotiatedRatesNote: 'Fast Forward variant waives 12 EMIs selectively on clean repayment track record',
          directVsDsaNote: 'DSA vs direct branch pricing depends on Burgundy/Priority tier (Not publicly confirmed)',
        },
        prepayment: {
          bankId: 'axis',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil on floating individual loans',
          minimumPrepayment: 'Minimum 1 EMI / standard portal threshold (confirm in KFS)',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes (after full/partial disbursement conditions)',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'axis',
          productName: 'Axis Bank Super Saver Home Loan',
          offered: true,
          rateSpreadOverTerm: '+0.25% to +0.50% markup over regular floating rate',
          surplusWithdrawable: 'Yes — surplus parked in linked Super Saver account remains withdrawable',
          dailyInterestMethod: 'Daily outstanding principal less Super Saver credit balance',
          minimumBalanceRequirement: 'Standard current-linked framework; zero OD balance merely stops interest saving',
          facilityCharges: 'Up to 1.00% of loan amount or min ₹10,000 + GST (higher upfront login fee)',
          eligibilityConditions: 'Prime salaried/self-employed borrowers meeting higher ticket criteria',
        },
        charges: {
          bankId: 'axis',
          processingFee: 'Up to 1.00% of loan amount + GST (Min ₹10,000 + GST)',
          legalVerification: 'Legal & Technical ~₹5,000 – ₹10,000+ or actuals',
          technicalValuation: 'Included in upfront login/valuation schedule',
          modStatutoryNote: 'Statutory: MOD / Equitable Mortgage stamp duty by state',
          documentationCharges: 'Standard upfront login & documentation component',
          administrativeCharges: 'Non-refundable login fee deducted from processing fee',
          insuranceRequirement: 'Property insurance required; term credit insurance optional',
          conversionFee: '0.25% – 0.50% of outstanding loan (switch fee applies)',
          foreclosureCharges: 'Nil on floating individual loans; 2% on fixed variants',
        },
        scorecard: {
          bankId: 'axis',
          lowestInterestRate: 8.2,
          prepaymentFlexibility: 8.7,
          chargeTransparency: 7.8,
          digitalServicing: 8.8,
          overdraftFacility: 8.1,
          loanProcessingExperience: 8.4,
          customerSupport: 8.0,
          rationale: 'Versatile variants (Super Saver OD, Fast Forward), though processing/upfront fee is higher than PSU peers.',
        },
      },
      bob: {
        interest: {
          bankId: 'bob',
          floatingVsFixed: 'Floating BRLLR (Repo-Linked) & Home Loan Advantage OD',
          salariedRangeDisplay: '7.90% – 9.50%',
          selfEmployedRangeDisplay: '8.05% – 9.95%',
          benchmarkName: 'BRLLR (Baroda Repo-Linked Lending Rate)',
          benchmarkRateNote: 'Linked to RBI Policy Repo Rate',
          bankSpreadNote: '+1.90% onwards depending on credit score & limit',
          specialNegotiatedRatesNote: 'Festive/takeover concessions periodically lower entry floor',
          directVsDsaNote: 'Branch/digital direct pricing standardized on BRLLR grid; DSA variance Not publicly confirmed',
        },
        prepayment: {
          bankId: 'bob',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil (0%) on floating-rate individual loans',
          minimumPrepayment: 'No rigid publicly fixed online cap (confirm in KFS)',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'bob',
          productName: 'Baroda Home Loan Advantage (OD)',
          offered: true,
          rateSpreadOverTerm: 'Marginal OD spread over standard BRLLR retail slab (confirm live KFS)',
          surplusWithdrawable: 'Yes — linked savings account with debit/netbanking liquidity',
          dailyInterestMethod: 'Daily reducing balance minus credit balance parked in linked account',
          minimumBalanceRequirement: 'Zero penalty on linked savings; commercial limits require utilization tracking',
          facilityCharges: 'Up to 0.50% processing fee (Min ₹8,500 · Max ₹25,000) + GST',
          eligibilityConditions: 'Salaried & self-employed applicants satisfying BRLLR minimum loan norms',
        },
        charges: {
          bankId: 'bob',
          processingFee: 'Up to 0.50% + GST (Min ₹8,500 · Max ₹25,000 + GST)',
          legalVerification: 'At actuals / ₹2,500 – ₹6,000 typical panel fee',
          technicalValuation: 'At actuals per empanelled technical valuer',
          modStatutoryNote: 'Statutory: State MODT & CERSAI fees apply',
          documentationCharges: 'Not separately itemized in public tariff summary',
          administrativeCharges: 'Nominal / Not publicly confirmed outside KFS',
          insuranceRequirement: 'Property insurance required; credit life cover optional',
          conversionFee: 'Nominal administrative switch fee (verify current branch circular)',
          foreclosureCharges: 'Nil (0%) on floating individual home loans',
        },
        scorecard: {
          bankId: 'bob',
          lowestInterestRate: 9.1,
          prepaymentFlexibility: 9.0,
          chargeTransparency: 8.6,
          digitalServicing: 7.9,
          overdraftFacility: 9.0,
          loanProcessingExperience: 7.8,
          customerSupport: 7.5,
          rationale: 'Competitive sub-8% top-CIBIL entry rate paired with Baroda Home Loan Advantage OD.',
        },
      },
      union: {
        interest: {
          bankId: 'union',
          floatingVsFixed: 'Floating EBLR & Smart Save Overdraft',
          salariedRangeDisplay: '7.85% – 9.45%',
          selfEmployedRangeDisplay: '8.00% – 10.00%',
          benchmarkName: 'Union EBLR (RBI Repo Linked)',
          benchmarkRateNote: 'Linked to RBI Policy Repo Rate',
          bankSpreadNote: '+1.85% onwards for 800+ prime borrowers',
          specialNegotiatedRatesNote: 'Periodic legal/valuation fee waivers on 750+ CIBIL applications',
          directVsDsaNote: 'Standardized published EBLR table across branches; DSA spreads Not publicly confirmed',
        },
        prepayment: {
          bankId: 'union',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil (0%) on floating-rate individual loans',
          minimumPrepayment: 'No rigid high minimum publicly fixed',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'union',
          productName: 'Union Home Smart Save',
          offered: true,
          rateSpreadOverTerm: '+0.25% (+25 bps) above standard Union Home Loan rate',
          surplusWithdrawable: 'Yes — surplus above scheduled EMIs remains withdrawable when needed',
          dailyInterestMethod: 'Excess deposits above EMIs enter overflow pool offsetting daily interest base',
          minimumBalanceRequirement: 'Key rule: parking cannot pull balance below 10% of scheduled outstanding',
          facilityCharges: 'Mode conversion fee ~0.25% of outstanding capped at ₹5,000 + GST',
          eligibilityConditions: 'Available to retail borrowers eligible under Union Home norms',
        },
        charges: {
          bankId: 'union',
          processingFee: '0.50% of loan amount + GST (Max ₹15,000 + GST)',
          legalVerification: 'At actuals (~₹2,000 – ₹5,000; occasional waivers on 750+ score)',
          technicalValuation: 'At actuals via panel engineer',
          modStatutoryNote: 'Statutory: State stamp duty on MODT + CERSAI',
          documentationCharges: 'Not separately itemized in public summary',
          administrativeCharges: 'Mode switch fee (~₹5,000 cap) if converting to/from Smart Save',
          insuranceRequirement: 'Property insurance standard; life cover optional',
          conversionFee: 'Nominal administrative charge (Not publicly confirmed uniform rate)',
          foreclosureCharges: 'Nil (0%) on floating individual home loans',
        },
        scorecard: {
          bankId: 'union',
          lowestInterestRate: 9.5,
          prepaymentFlexibility: 8.9,
          chargeTransparency: 8.8,
          digitalServicing: 7.7,
          overdraftFacility: 8.6,
          loanProcessingExperience: 7.5,
          customerSupport: 7.3,
          rationale: 'Lowest advertised floor rate (7.85%) & Smart Save OD (+25 bps), though Smart Save carries a 10% floor rule.',
        },
      },
      canara: {
        interest: {
          bankId: 'canara',
          floatingVsFixed: 'Floating RLLR (Repo Linked)',
          salariedRangeDisplay: '7.90% – 9.55%',
          selfEmployedRangeDisplay: '8.05% – 10.10%',
          benchmarkName: 'Canara RLLR (RBI Repo Linked)',
          benchmarkRateNote: 'Linked to RBI Policy Repo Rate',
          bankSpreadNote: '+1.90% onwards for 800+ borrowers',
          specialNegotiatedRatesNote: '0.05% concession generally available for women borrowers',
          directVsDsaNote: 'Uniform RLLR card pricing at branches; DSA variance Not publicly confirmed',
        },
        prepayment: {
          bankId: 'canara',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil (0%) on floating-rate individual loans',
          minimumPrepayment: 'Standard banking increments (~1 EMI or ₹10,000 typical; confirm in KFS)',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Branch / Partial Digital',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Conditional on disbursement milestones',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'Standard Flexibility',
        },
        overdraft: {
          bankId: 'canara',
          productName: 'Overdraft home-loan variant Not publicly confirmed',
          offered: false,
          rateSpreadOverTerm: 'Not publicly confirmed',
          surplusWithdrawable: 'No (standard term loan prepayments are permanent)',
          dailyInterestMethod: 'Standard daily reducing balance on term principal',
          minimumBalanceRequirement: 'Not applicable',
          facilityCharges: 'Not applicable',
          eligibilityConditions: 'Canara Bank Housing Loan standard term rules',
        },
        charges: {
          bankId: 'canara',
          processingFee: '0.50% of loan amount + GST (capped at ₹10,000 + GST)',
          legalVerification: 'At actuals (~₹1,500 – ₹4,500 panel fee)',
          technicalValuation: 'At actuals per panel engineer',
          modStatutoryNote: 'Statutory: MOD stamp duty per state law + CERSAI',
          documentationCharges: 'Not publicly confirmed as separate line item',
          administrativeCharges: 'Minimal PSU admin fee (verify in KFS)',
          insuranceRequirement: 'Property insurance required; credit life optional',
          conversionFee: 'Nominal branch admin fee (Not publicly confirmed)',
          foreclosureCharges: 'Nil (0%) on floating individual home loans',
        },
        scorecard: {
          bankId: 'canara',
          lowestInterestRate: 9.0,
          prepaymentFlexibility: 8.1,
          chargeTransparency: 8.7,
          digitalServicing: 7.4,
          overdraftFacility: 2.0,
          loanProcessingExperience: 7.4,
          customerSupport: 7.4,
          rationale: 'Low ₹10,000 processing cap and sharp rates, offset by branch-assisted prepayment & no confirmed retail OD.',
        },
      },
      pnb: {
        interest: {
          bankId: 'pnb',
          floatingVsFixed: 'Floating RLLR & PNB Max Saver OD',
          salariedRangeDisplay: '7.95% – 9.60%',
          selfEmployedRangeDisplay: '8.10% – 10.25%',
          benchmarkName: 'PNB RLLR (RBI Repo Linked)',
          benchmarkRateNote: 'Linked to RBI Policy Repo Rate',
          bankSpreadNote: '+1.95% onwards by score tier',
          specialNegotiatedRatesNote: 'Gen-Next & PNB Pride concessions; periodic zero-processing campaigns (PNB Nirmaan)',
          directVsDsaNote: 'Direct branch/portal rates uniform; DSA incentives Not publicly confirmed',
        },
        prepayment: {
          bankId: 'pnb',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil (0%) on floating-rate individual loans',
          minimumPrepayment: 'No rigid high minimum publicly enforced',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'High Flexibility',
        },
        overdraft: {
          bankId: 'pnb',
          productName: 'PNB Max-Saver Home Loan',
          offered: true,
          rateSpreadOverTerm: 'Marginal RLLR OD spread above regular housing rate (verify live branch card)',
          surplusWithdrawable: 'Yes — linked OD account preserves surplus liquidity',
          dailyInterestMethod: 'Daily outstanding principal less parked cash balance in linked OD',
          minimumBalanceRequirement: 'No standard penalty on zero excess balance',
          facilityCharges: 'Upfront/3-year block OD facility review fee applies per PNB tariff',
          eligibilityConditions: 'Salaried & self-employed applicants under PNB Housing guidelines',
        },
        charges: {
          bankId: 'pnb',
          processingFee: '0.35% of loan amount + GST (Min ₹2,500 · Max ₹15,000 + GST)',
          legalVerification: 'At actuals (~₹2,000 – ₹5,000)',
          technicalValuation: 'At actuals per panel valuer',
          modStatutoryNote: 'Statutory: MODT state stamp duty & CERSAI registration',
          documentationCharges: 'Structural review / doc handling charges disclosed in KFS',
          administrativeCharges: '3-year OD review fee applies specifically to PNB Max-Saver',
          insuranceRequirement: 'Property insurance required; borrower life cover optional',
          conversionFee: 'Nominal administrative switch charge (Not publicly confirmed exact slab)',
          foreclosureCharges: 'Nil (0%) on floating individual home loans',
        },
        scorecard: {
          bankId: 'pnb',
          lowestInterestRate: 8.9,
          prepaymentFlexibility: 8.8,
          chargeTransparency: 8.5,
          digitalServicing: 7.8,
          overdraftFacility: 8.4,
          loanProcessingExperience: 7.6,
          customerSupport: 7.4,
          rationale: 'Competitive 0.35% fee (₹15k cap) and PNB Max-Saver OD, though OD review fees need KFS confirmation.',
        },
      },
      boi: {
        interest: {
          bankId: 'boi',
          floatingVsFixed: 'Floating RBLR (8.85%) & Star Smart Home Loan OD',
          salariedRangeDisplay: '7.85% (840+) – 9.20% (700–724)',
          selfEmployedRangeDisplay: '8.00% – 10.75% (<700 restricted)',
          benchmarkName: 'BOI RBLR (~8.85%)',
          benchmarkRateNote: 'BOI Repo-Based Lending Rate (~8.85%) minus Business Strategy Discount (BSD)',
          bankSpreadNote: 'RBLR + CRP (0.00%+) – BSD (up to 1.00% for CIBIL 840+)',
          specialNegotiatedRatesNote: 'Star Diamond tiers for high-ticket loans & CIBIL ≥725 fee waiver windows',
          directVsDsaNote: 'Direct branch pricing driven by published CRP/BSD grid; DSA variance Not publicly confirmed',
        },
        prepayment: {
          bankId: 'boi',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil on floating-rate individual loans',
          minimumPrepayment: 'Typically ≥ 1 EMI or structured lump sum (confirm in branch/KFS)',
          frequencyRestrictions: 'Unlimited',
          onlinePrepayment: 'Branch / Partial Digital',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Yes',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'Standard Flexibility',
        },
        overdraft: {
          bankId: 'boi',
          productName: 'BOI Star Smart Home Loan',
          offered: true,
          rateSpreadOverTerm: 'Marginal Star Smart spread above regular RBLR card (confirm live KFS)',
          surplusWithdrawable: 'Yes — auto sweep-in/out from linked Savings/Current account',
          dailyInterestMethod: 'Daily reducing balance minus sweep-in surplus in linked account',
          minimumBalanceRequirement: 'Standard linked SB/CA norms apply',
          facilityCharges: '0.35% standard processing fee (or ₹60,000 flat for Star Diamond); OD tweaks at branch',
          eligibilityConditions: 'Eligible under BOI Star Smart retail housing criteria',
        },
        charges: {
          bankId: 'boi',
          processingFee: '0.35% + GST (up to ₹30k–₹35k cap; ₹60k flat Star Diamond; CIBIL ≥725 waivers)',
          legalVerification: 'At actuals via panel advocates',
          technicalValuation: 'At actuals via panel valuers',
          modStatutoryNote: 'Statutory: MOD state stamp duty & CERSAI at actuals',
          documentationCharges: 'Not separately confirmed publicly',
          administrativeCharges: 'Included in standard tariff / KFS',
          insuranceRequirement: 'Property fire insurance standard; life cover optional',
          conversionFee: 'Nominal admin conversion fee (Not publicly confirmed)',
          foreclosureCharges: 'Nil on individual floating loans (fixed-rate carries 1%–3% penalty)',
        },
        scorecard: {
          bankId: 'boi',
          lowestInterestRate: 9.0,
          prepaymentFlexibility: 8.0,
          chargeTransparency: 8.2,
          digitalServicing: 7.2,
          overdraftFacility: 8.2,
          loanProcessingExperience: 7.3,
          customerSupport: 7.2,
          rationale: 'Very aggressive RBLR–BSD pricing for 800–840+ scores and Star Smart OD, slightly higher processing cap.',
        },
      },
      central: {
        interest: {
          bankId: 'central',
          floatingVsFixed: 'Floating RBLR (9.00%) — Cent Home & Cent Grih Lakshmi',
          salariedRangeDisplay: '7.95% – 9.50% (7.75%+ Cent Grih Lakshmi)',
          selfEmployedRangeDisplay: '8.15% – 10.00% (incl. 3rd–5th unit slabs)',
          benchmarkName: 'Central Bank RBLR (~9.00%)',
          benchmarkRateNote: 'RBLR (~9.00%) with CIBIL & scheme spreads (-1.05% to +0.50%)',
          bankSpreadNote: 'RBLR -1.05% (prime) up to RBLR +1.00% (3rd–5th unit)',
          specialNegotiatedRatesNote: 'Cent Grih Lakshmi Women Borrower program offers ~7.75% onwards',
          directVsDsaNote: 'Standardized published RBLR grid; DSA variance Not publicly confirmed',
        },
        prepayment: {
          bankId: 'central',
          partPrepayment: 'Available',
          fullForeclosure: 'Available',
          prepaymentCharges: 'Nil (0%) on floating individual loans per RBI rules',
          minimumPrepayment: 'No rigid high minimum floor publicly notified',
          frequencyRestrictions: 'Unlimited once initial EMI cycle clears',
          onlinePrepayment: 'Yes',
          tenureReduction: 'Yes',
          emiReduction: 'Yes (on request)',
          underConstructionPrepayment: 'Conditional on tranche stage',
          additionalPrincipalRepayment: 'Yes',
          flexibilityTier: 'Standard Flexibility',
        },
        overdraft: {
          bankId: 'central',
          productName: 'Dedicated retail OD variant Not publicly confirmed',
          offered: false,
          rateSpreadOverTerm: 'Not publicly confirmed',
          surplusWithdrawable: 'No (term prepayments permanently lower principal)',
          dailyInterestMethod: 'Daily reducing balance on term loan balance',
          minimumBalanceRequirement: 'Not applicable',
          facilityCharges: 'Not applicable',
          eligibilityConditions: 'Standard Cent Home / Cent Grih Lakshmi terms',
        },
        charges: {
          bankId: 'central',
          processingFee: 'Up to 0.50% + GST (typically capped around ₹20,000 + GST)',
          legalVerification: 'At actuals (~₹1,500 – ₹5,000)',
          technicalValuation: 'At actuals via panel engineer',
          modStatutoryNote: 'Statutory: MODT state stamp duty & CERSAI fees apply',
          documentationCharges: 'Not separately confirmed publicly',
          administrativeCharges: 'Minimal branch admin charges in KFS',
          insuranceRequirement: 'Property hazard insurance required; life cover optional',
          conversionFee: 'Nominal admin conversion fee (Not publicly confirmed)',
          foreclosureCharges: 'Nil (0%) on floating individual home loans',
        },
        scorecard: {
          bankId: 'central',
          lowestInterestRate: 8.8,
          prepaymentFlexibility: 8.1,
          chargeTransparency: 8.3,
          digitalServicing: 7.0,
          overdraftFacility: 2.0,
          loanProcessingExperience: 7.2,
          customerSupport: 7.1,
          rationale: 'Strong women borrower discounts (Cent Grih Lakshmi) & competitive prime rates; digital/OD options trail leaders.',
        },
      },
    };

    return {
      core,
      rankOrder: index + 1,
      ...map[bankId],
    };
  }
);

export interface OverdraftImpactSummary {
  loanOutstanding: number;
  annualRatePercent: number;
  surplusDeposited: number;
  effectiveInterestBearingBalance: number;
  standardDailyInterest: number;
  odDailyInterest: number;
  standardMonthlyInterest: number;
  odMonthlyInterest: number;
  monthlyInterestSaved: number;
  annualizedInterestSaved: number;
  effectiveYieldReductionPercent: number;
}

/**
 * Computes transparent daily reducing-balance impact of an OD-linked Home Loan.
 * Actual savings depend on each bank's OD rate spread & minimum balance rules (e.g. SBI +50 bps MaxGain, Union 10% floor).
 */
export function calculateOverdraftInterestImpact(params: {
  loanOutstanding: number;
  annualRatePercent: number;
  surplusDeposited: number;
}): OverdraftImpactSummary {
  const loanOutstanding = Math.max(0, params.loanOutstanding || 0);
  const annualRatePercent = Math.max(0, params.annualRatePercent || 0);
  const surplusDeposited = Math.min(loanOutstanding, Math.max(0, params.surplusDeposited || 0));
  const effectiveInterestBearingBalance = Math.max(0, loanOutstanding - surplusDeposited);

  const dailyRate = annualRatePercent / 100 / 365;
  const standardDailyInterest = loanOutstanding * dailyRate;
  const odDailyInterest = effectiveInterestBearingBalance * dailyRate;
  const standardMonthlyInterest = (loanOutstanding * (annualRatePercent / 100)) / 12;
  const odMonthlyInterest = (effectiveInterestBearingBalance * (annualRatePercent / 100)) / 12;
  const monthlyInterestSaved = Math.max(0, standardMonthlyInterest - odMonthlyInterest);
  const annualizedInterestSaved = monthlyInterestSaved * 12;
  const effectiveYieldReductionPercent =
    loanOutstanding > 0
      ? Number(((surplusDeposited / loanOutstanding) * annualRatePercent).toFixed(2))
      : 0;

  return {
    loanOutstanding,
    annualRatePercent,
    surplusDeposited,
    effectiveInterestBearingBalance,
    standardDailyInterest: Math.round(standardDailyInterest),
    odDailyInterest: Math.round(odDailyInterest),
    standardMonthlyInterest: Math.round(standardMonthlyInterest),
    odMonthlyInterest: Math.round(odMonthlyInterest),
    monthlyInterestSaved: Math.round(monthlyInterestSaved),
    annualizedInterestSaved: Math.round(annualizedInterestSaved),
    effectiveYieldReductionPercent,
  };
}

export interface RankedBankScorecardRow {
  profile: ComprehensiveBankProfile;
  weightedScoreOutOf10: number;
  weightedScoreOutOf100: number;
  normalizedWeights: ScorecardWeights;
}

export function computeWeightedBankScores(
  weights: ScorecardWeights
): RankedBankScorecardRow[] {
  const totalWeight =
    Math.max(0, weights.lowestInterestRate) +
    Math.max(0, weights.prepaymentFlexibility) +
    Math.max(0, weights.chargeTransparency) +
    Math.max(0, weights.digitalServicing) +
    Math.max(0, weights.overdraftFacility) +
    Math.max(0, weights.loanProcessingExperience) +
    Math.max(0, weights.customerSupport);

  const denom = totalWeight > 0 ? totalWeight : 100;
  const norm: ScorecardWeights = {
    lowestInterestRate: Math.max(0, weights.lowestInterestRate) / denom,
    prepaymentFlexibility: Math.max(0, weights.prepaymentFlexibility) / denom,
    chargeTransparency: Math.max(0, weights.chargeTransparency) / denom,
    digitalServicing: Math.max(0, weights.digitalServicing) / denom,
    overdraftFacility: Math.max(0, weights.overdraftFacility) / denom,
    loanProcessingExperience: Math.max(0, weights.loanProcessingExperience) / denom,
    customerSupport: Math.max(0, weights.customerSupport) / denom,
  };

  return BANK_COMPARISON_PROFILES.map((profile) => {
    const s = profile.scorecard;
    const score10 =
      s.lowestInterestRate * norm.lowestInterestRate +
      s.prepaymentFlexibility * norm.prepaymentFlexibility +
      s.chargeTransparency * norm.chargeTransparency +
      s.digitalServicing * norm.digitalServicing +
      s.overdraftFacility * norm.overdraftFacility +
      s.loanProcessingExperience * norm.loanProcessingExperience +
      s.customerSupport * norm.customerSupport;
    return {
      profile,
      weightedScoreOutOf10: Number(score10.toFixed(2)),
      weightedScoreOutOf100: Number((score10 * 10).toFixed(1)),
      normalizedWeights: norm,
    };
  }).sort((a, b) => b.weightedScoreOutOf10 - a.weightedScoreOutOf10);
}

export function loadSavedBankComparisons(): SavedBankComparison[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(COMPARISON_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedBankComparison[]) : [];
  } catch {
    return [];
  }
}

export function saveBankComparisonSnapshot(
  entry: Omit<SavedBankComparison, 'id' | 'savedAt'>
): SavedBankComparison[] {
  const next: SavedBankComparison = {
    ...entry,
    id: `bcmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const existing = loadSavedBankComparisons();
  const updated = [next, ...existing].slice(0, 12);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(COMPARISON_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota issues in constrained environments
    }
  }
  return updated;
}

export function deleteSavedBankComparison(id: string): SavedBankComparison[] {
  const updated = loadSavedBankComparisons().filter((item) => item.id !== id);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(COMPARISON_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  }
  return updated;
}
