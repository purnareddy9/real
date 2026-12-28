import { roundCurrency } from '@/utils/formatters';

export type FundingAccountCategory =
  | 'Bank Savings'
  | 'FD / RD'
  | 'Mutual Funds / Stocks'
  | 'PF / Gold / Family'
  | 'Other';

export interface FundingAccountItem {
  id: string;
  name: string;
  category: FundingAccountCategory;
  balance: number;
  includeInAvailable: boolean;
}

export interface AlreadyPaidItem {
  id: string;
  name: string;
  amount: number;
  includeInPaid: boolean;
}

export interface FundingAccountsState {
  accounts: FundingAccountItem[];
  emergencyReserve: number;
  paidItems?: AlreadyPaidItem[];
}

export interface FundingAccountsSummary {
  grossBalance: number;
  includedCount: number;
  emergencyReserve: number;
  usableCash: number;
  totalAlreadyPaid: number;
  paidCount: number;
}

export interface CashReadinessResult {
  requiredCash: number;
  alreadyPaid: number;
  remainingCashToPay: number;
  usableCash: number;
  canManage: boolean;
  surplus: number;
  extraNeeded: number;
}

export const FUNDING_ACCOUNTS_STORAGE_KEY = 'propvalue.fundingAccounts.v1';

let cachedFundingState: FundingAccountsState | null = null;
const fundingListeners = new Set<() => void>();

export function saveFundingAccountsState(state: FundingAccountsState): void {
  cachedFundingState = state;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(FUNDING_ACCOUNTS_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }
}

export function getFundingAccountsSnapshot(): FundingAccountsState {
  if (!cachedFundingState) {
    cachedFundingState = loadFundingAccountsState();
  }
  return cachedFundingState;
}

export function subscribeFundingAccounts(listener: () => void): () => void {
  fundingListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      fundingListeners.delete(listener);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === FUNDING_ACCOUNTS_STORAGE_KEY) {
      cachedFundingState = loadFundingAccountsState();
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    fundingListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function updateFundingAccountsState(
  updater: (prev: FundingAccountsState) => FundingAccountsState
): void {
  const next = updater(getFundingAccountsSnapshot());
  saveFundingAccountsState(next);
  fundingListeners.forEach((listener) => listener());
}

export function createEmptyFundingAccount(
  partial?: Partial<FundingAccountItem>
): FundingAccountItem {
  return {
    id: `acc_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
    name: 'New Account',
    category: 'Bank Savings',
    balance: 0,
    includeInAvailable: true,
    ...partial,
  };
}

export function createEmptyAlreadyPaidItem(
  partial?: Partial<AlreadyPaidItem>
): AlreadyPaidItem {
  return {
    id: `paid_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
    name: 'Advance Payment',
    amount: 0,
    includeInPaid: true,
    ...partial,
  };
}

export function createDefaultAlreadyPaidItems(): AlreadyPaidItem[] {
  return [
    createEmptyAlreadyPaidItem({
      id: 'paid_token',
      name: 'Token / Booking Amount',
      amount: 0,
    }),
    createEmptyAlreadyPaidItem({
      id: 'paid_allotment',
      name: 'Allotment / Agreement Advance Paid',
      amount: 0,
    }),
  ];
}

export function createDefaultFundingAccountsState(): FundingAccountsState {
  return {
    accounts: [
      createEmptyFundingAccount({
        id: 'acc_primary_savings',
        name: 'Primary Bank Savings',
        category: 'Bank Savings',
        balance: 0,
      }),
      createEmptyFundingAccount({
        id: 'acc_salary_savings',
        name: 'Secondary / Salary Bank',
        category: 'Bank Savings',
        balance: 0,
      }),
      createEmptyFundingAccount({
        id: 'acc_fd',
        name: 'Fixed Deposits (FD / RD)',
        category: 'FD / RD',
        balance: 0,
      }),
      createEmptyFundingAccount({
        id: 'acc_mf_stocks',
        name: 'Mutual Funds / Stocks',
        category: 'Mutual Funds / Stocks',
        balance: 0,
      }),
      createEmptyFundingAccount({
        id: 'acc_family_other',
        name: 'PF / Gold / Family Support',
        category: 'PF / Gold / Family',
        balance: 0,
      }),
    ],
    emergencyReserve: 0,
    paidItems: createDefaultAlreadyPaidItems(),
  };
}

export function loadFundingAccountsState(): FundingAccountsState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultFundingAccountsState();
  }
  try {
    const raw = window.localStorage.getItem(FUNDING_ACCOUNTS_STORAGE_KEY);
    if (!raw) return createDefaultFundingAccountsState();
    const parsed = JSON.parse(raw) as Partial<FundingAccountsState>;
    if (!parsed || !Array.isArray(parsed.accounts)) {
      return createDefaultFundingAccountsState();
    }
    return {
      accounts: parsed.accounts.map((acc) => ({
        ...createEmptyFundingAccount(),
        ...acc,
        balance: Math.max(0, Number(acc.balance) || 0),
        includeInAvailable: acc.includeInAvailable !== false,
      })),
      emergencyReserve: Math.max(0, Number(parsed.emergencyReserve) || 0),
      paidItems: Array.isArray(parsed.paidItems)
        ? parsed.paidItems.map((p) => ({
            ...createEmptyAlreadyPaidItem(),
            ...p,
            amount: Math.max(0, Number(p.amount) || 0),
            includeInPaid: p.includeInPaid !== false,
          }))
        : createDefaultAlreadyPaidItems(),
    };
  } catch {
    return createDefaultFundingAccountsState();
  }
}

// saveFundingAccountsState defined above with reactive store cache

export function summarizeFundingAccounts(
  state: FundingAccountsState
): FundingAccountsSummary {
  let grossBalance = 0;
  let includedCount = 0;
  for (const acc of state.accounts) {
    if (acc.includeInAvailable) {
      grossBalance += Math.max(0, Number(acc.balance) || 0);
      includedCount += 1;
    }
  }
  let totalAlreadyPaid = 0;
  let paidCount = 0;
  for (const item of state.paidItems ?? []) {
    if (item.includeInPaid) {
      totalAlreadyPaid += Math.max(0, Number(item.amount) || 0);
      paidCount += 1;
    }
  }
  grossBalance = roundCurrency(grossBalance);
  totalAlreadyPaid = roundCurrency(totalAlreadyPaid);
  const emergencyReserve = Math.max(0, roundCurrency(state.emergencyReserve || 0));
  const usableCash = roundCurrency(Math.max(0, grossBalance - emergencyReserve));
  return {
    grossBalance,
    includedCount,
    emergencyReserve,
    usableCash,
    totalAlreadyPaid,
    paidCount,
  };
}

export function computeCashReadiness(
  requiredCash: number,
  usableCash: number,
  alreadyPaid = 0
): CashReadinessResult {
  const req = Math.max(0, roundCurrency(requiredCash || 0));
  const paid = Math.max(0, roundCurrency(alreadyPaid || 0));
  const remainingCashToPay = Math.max(0, roundCurrency(req - paid));
  const avail = Math.max(0, roundCurrency(usableCash || 0));
  const canManage = avail >= remainingCashToPay;
  return {
    requiredCash: req,
    alreadyPaid: paid,
    remainingCashToPay,
    usableCash: avail,
    canManage,
    surplus: canManage ? roundCurrency(avail - remainingCashToPay) : 0,
    extraNeeded: canManage ? 0 : roundCurrency(remainingCashToPay - avail),
  };
}
