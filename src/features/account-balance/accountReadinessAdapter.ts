import { getOfferDisplayName } from '@/engine/comparisonEngine';
import {
  computeOfferLoanEligibleBreakdown,
  computeSection194IaTds,
  type Section194IaTdsInfo,
} from '@/engine/loanCalculator';
import {
  computeCashReadiness,
  type CashReadinessResult,
} from '@/services/fundingAccountsService';
import type { ComparisonAnalysis } from '@/types/property';
import { roundCurrency } from '@/utils/formatters';

export interface OfferCashReadinessRow {
  id: string;
  name: string;
  ltvPercent: number;
  downPct: number;
  totalCost: number;
  loanBase: number;
  bankLoan: number;
  builderDown: number;
  unfinancedExtras: number;
  totalUpfrontCash: number;
  tds194Ia: Section194IaTdsInfo;
  readiness: CashReadinessResult;
}

export function resolveOfferLtvPercent(
  offerId: string,
  savedLtv: number | undefined,
  isResale: boolean,
  overrides: Record<string, number>
): number {
  if (offerId in overrides) {
    return Math.min(100, Math.max(0, overrides[offerId]));
  }
  if (typeof savedLtv === 'number' && Number.isFinite(savedLtv)) {
    return Math.min(100, Math.max(0, savedLtv));
  }
  return isResale ? 75 : 80;
}

/**
 * Computes per-property bank loan, builder down payment, unfinanced fees,
 * and remaining cash needed/surplus against user's usable bank cash & paid token.
 */
export function buildOfferCashReadinessRows(
  analysis: ComparisonAnalysis,
  usableCash: number,
  totalAlreadyPaid: number,
  ltvOverrides: Record<string, number>
): OfferCashReadinessRow[] {
  return analysis.items.map((item) => {
    const ltvPercent = resolveOfferLtvPercent(
      item.offer.id,
      item.offer.loanLtvPercent,
      item.offer.basicInfo.saleType === 'Resale',
      ltvOverrides
    );
    const downPct = roundCurrency(100 - ltvPercent);
    const elig = computeOfferLoanEligibleBreakdown(item.offer, item.breakdown);
    const tdsConsideration =
      elig.basicCostA > 0 ? elig.basicCostA : item.breakdown.quotedPackagePrice;
    const tds194Ia = computeSection194IaTds(tdsConsideration);
    const bankLoan = roundCurrency(elig.eligibleLoanBase * (ltvPercent / 100));
    const builderDown = roundCurrency(elig.eligibleLoanBase - bankLoan);
    const totalUpfrontCash = roundCurrency(builderDown + elig.nonFinancedExtras);
    const readiness = computeCashReadiness(
      totalUpfrontCash,
      usableCash,
      totalAlreadyPaid
    );
    return {
      id: item.offer.id,
      name: getOfferDisplayName(item.offer),
      ltvPercent,
      downPct,
      totalCost: item.breakdown.totalEstimatedPurchaseCost,
      loanBase: elig.eligibleLoanBase,
      bankLoan,
      builderDown,
      unfinancedExtras: elig.nonFinancedExtras,
      totalUpfrontCash,
      tds194Ia,
      readiness,
    };
  });
}
