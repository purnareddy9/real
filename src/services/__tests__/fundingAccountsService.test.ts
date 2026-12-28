import { describe, expect, it } from 'vitest';
import {
  computeCashReadiness,
  createDefaultFundingAccountsState,
  createEmptyFundingAccount,
  summarizeFundingAccounts,
} from '@/services/fundingAccountsService';

describe('fundingAccountsService', () => {
  it('sums included account balances, subtracts emergency reserve, and computes cash surplus vs extra needed', () => {
    const state = createDefaultFundingAccountsState();
    state.accounts[0].balance = 1200000; // Primary Bank Savings ₹12L
    state.accounts[1].balance = 600000; // Secondary Bank ₹6L
    state.accounts[2].balance = 500000; // FD ₹5L
    state.accounts[3].balance = 400000; // Mutual Funds ₹4L
    state.accounts[4].balance = 300000;
    state.accounts[4].includeInAvailable = false; // Excluded from usable
    state.accounts.push(
      createEmptyFundingAccount({
        id: 'extra_acc',
        name: 'Gold / Bonus',
        category: 'PF / Gold / Family',
        balance: 200000,
      })
    );
    state.emergencyReserve = 300000; // ₹3L emergency buffer

    const summary = summarizeFundingAccounts(state);
    expect(summary.grossBalance).toBe(2900000); // 12+6+5+4+2 = ₹29L (excl ₹3L unchecked)
    expect(summary.includedCount).toBe(5);
    expect(summary.usableCash).toBe(2600000); // ₹29L - ₹3L = ₹26L

    // When upfront cash needed is ₹26,00,000 -> Manageable (₹0 extra needed)
    const exactMatch = computeCashReadiness(2600000, summary.usableCash);
    expect(exactMatch.canManage).toBe(true);
    expect(exactMatch.surplus).toBe(0);
    expect(exactMatch.extraNeeded).toBe(0);

    // When Option A upfront cash needed is ₹28,62,563 -> Extra needed ₹2,62,563
    const optionAGap = computeCashReadiness(2862563, summary.usableCash);
    expect(optionAGap.canManage).toBe(false);
    expect(optionAGap.extraNeeded).toBe(262563);

    // When upfront cash needed is ₹22,00,000 -> Manageable with ₹4,00,000 surplus
    const surplusCase = computeCashReadiness(2200000, summary.usableCash);
    expect(surplusCase.canManage).toBe(true);
    expect(surplusCase.surplus).toBe(400000);

    // Token / booking advance ₹3,00,000 already paid reduces remaining cash on ₹28,62,563 to ₹25,62,563
    if (state.paidItems) {
      state.paidItems[0].amount = 200000; // Token paid ₹2L
      state.paidItems[1].amount = 100000; // Allotment advance ₹1L
    }
    const summaryWithPaid = summarizeFundingAccounts(state);
    expect(summaryWithPaid.totalAlreadyPaid).toBe(300000);

    const afterTokenReadiness = computeCashReadiness(
      2862563,
      summaryWithPaid.usableCash,
      summaryWithPaid.totalAlreadyPaid
    );
    expect(afterTokenReadiness.remainingCashToPay).toBe(2562563);
    expect(afterTokenReadiness.canManage).toBe(true);
    expect(afterTokenReadiness.surplus).toBe(37437); // ₹26,00,000 - ₹25,62,563
  });
});
