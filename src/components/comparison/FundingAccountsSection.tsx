import * as React from 'react';
import { CheckCircle2, Plus, RotateCcw, Shield, Trash2, Wallet } from 'lucide-react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import {
  computeCashReadiness,
  createDefaultAlreadyPaidItems,
  createDefaultFundingAccountsState,
  createEmptyAlreadyPaidItem,
  createEmptyFundingAccount,
  getFundingAccountsSnapshot,
  subscribeFundingAccounts,
  summarizeFundingAccounts,
  updateFundingAccountsState,
  type AlreadyPaidItem,
  type FundingAccountCategory,
  type FundingAccountItem,
  type FundingAccountsState,
  type FundingAccountsSummary,
} from '@/services/fundingAccountsService';
import {
  convertToInr,
  formatCurrency,
  roundCurrency,
  toEditableCurrencyValue,
} from '@/utils/formatters';
import {
  Badge,
  Input,
  Label,
  NumericTextInput,
  Select,
} from '@/components/ui/primitives';

const SERVER_FUNDING_SNAPSHOT: FundingAccountsState = createDefaultFundingAccountsState();
const getServerFundingSnapshot = () => SERVER_FUNDING_SNAPSHOT;

export function useFundingAccountsState(): {
  state: FundingAccountsState;
  summary: FundingAccountsSummary;
  updateState: (updater: (prev: FundingAccountsState) => FundingAccountsState) => void;
} {
  const state = React.useSyncExternalStore(
    subscribeFundingAccounts,
    getFundingAccountsSnapshot,
    getServerFundingSnapshot
  );

  const summary = React.useMemo(() => summarizeFundingAccounts(state), [state]);
  return { state, summary, updateState: updateFundingAccountsState };
}

export function CashReadinessBadge({
  requiredCash,
  usableCash,
  grossBalance,
  alreadyPaid = 0,
  fmt,
}: {
  requiredCash: number;
  usableCash: number;
  grossBalance: number;
  alreadyPaid?: number;
  fmt: (v: number) => string;
}) {
  const readiness = computeCashReadiness(requiredCash, usableCash, alreadyPaid);

  if (grossBalance <= 0 && readiness.alreadyPaid <= 0) {
    return (
      <span className="block text-[10px] text-[var(--text-muted)] mt-0.5">
        Add accounts / paid token below to check cash readiness
      </span>
    );
  }
  return (
    <div className="mt-0.5 space-y-0.5 text-[10px] tabular-nums">
      {readiness.alreadyPaid > 0 && (
        <span className="block text-[#4f5ce3] font-medium">
          Paid {fmt(readiness.alreadyPaid)} · To pay: {fmt(readiness.remainingCashToPay)}
        </span>
      )}
      {grossBalance > 0 && (
        <span
          className={`block font-semibold ${
            readiness.canManage ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'
          }`}
        >
          Have {fmt(readiness.usableCash)} ·{' '}
          {readiness.canManage
            ? `Can manage (+${fmt(readiness.surplus)} left)`
            : `Extra needed: ${fmt(readiness.extraNeeded)}`}
        </span>
      )}
    </div>
  );
}

interface FundingTarget {
  label: string;
  requiredCash: number;
}

interface FundingAccountsSectionProps {
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  targets?: FundingTarget[];
  title?: string;
}

const CATEGORIES: FundingAccountCategory[] = [
  'Bank Savings',
  'FD / RD',
  'Mutual Funds / Stocks',
  'PF / Gold / Family',
  'Other',
];

export function FundingAccountsSection({
  currency,
  numberingSystem,
  targets = [],
  title = 'Bank Accounts, Investments & Token',
}: FundingAccountsSectionProps) {
  const fmt = (v: number) => formatCurrency(v, currency, numberingSystem);
  const toInputDisplay = (inrVal: number) => toEditableCurrencyValue(inrVal, currency);
  const fromInputDisplay = (displayVal: number) =>
    roundCurrency(convertToInr(Math.max(0, displayVal), currency));
  const { state, summary, updateState } = useFundingAccountsState();
  const baseId = React.useId();
  const paidItems = state.paidItems ?? createDefaultAlreadyPaidItems();

  const handleAccountPatch = (id: string, patch: Partial<FundingAccountItem>) => {
    updateState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const handleAddAccount = () => {
    updateState((prev) => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        createEmptyFundingAccount({
          name: `Account ${prev.accounts.length + 1}`,
          category: 'Bank Savings',
          balance: 0,
        }),
      ],
    }));
  };

  const handleDeleteAccount = (id: string) => {
    updateState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
  };

  const handlePaidPatch = (id: string, patch: Partial<AlreadyPaidItem>) => {
    updateState((prev) => ({
      ...prev,
      paidItems: (prev.paidItems ?? createDefaultAlreadyPaidItems()).map((p) =>
        p.id === id ? { ...p, ...patch } : p
      ),
    }));
  };

  const handleAddPaidItem = () => {
    updateState((prev) => {
      const current = prev.paidItems ?? createDefaultAlreadyPaidItems();
      return {
        ...prev,
        paidItems: [
          ...current,
          createEmptyAlreadyPaidItem({
            name: `Paid Advance ${current.length + 1}`,
            amount: 0,
          }),
        ],
      };
    });
  };

  const handleDeletePaidItem = (id: string) => {
    updateState((prev) => ({
      ...prev,
      paidItems: (prev.paidItems ?? createDefaultAlreadyPaidItems()).filter(
        (p) => p.id !== id
      ),
    }));
  };

  const handleReset = () => {
    updateState(() => createDefaultFundingAccountsState());
  };

  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            — Cash &amp; Liquidity Sources
          </p>
          <h4 className="font-editorial text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5 leading-tight">
            {title}
          </h4>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Track balances across bank accounts, FDs, mutual funds &amp; paid tokens — synced live across your flat readiness checks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(summary.grossBalance > 0 || summary.totalAlreadyPaid > 0 || state.emergencyReserve > 0) && (
            <button
              type="button"
              onClick={handleReset}
              className="btn-pill-animated inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={handleAddAccount}
            className="btn-pill-animated inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1f242b] px-4 text-xs font-semibold text-white hover:bg-[#333c48] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#7fd4e8]" aria-hidden="true" />
            Add Account
          </button>
        </div>
      </div>

      {/* 2-Column Studio Grid: Accounts Left (7 cols), Token Paid + Emergency Reserve Right (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Accounts List */}
        <div className="xl:col-span-7 glass-tile rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--border-subtle)]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Wallet className="h-3.5 w-3.5 text-[#4f5ce3]" aria-hidden="true" />
              Available Balances ({summary.includedCount} active)
            </span>
            <span className="font-mono-num text-xs font-semibold text-[var(--text-secondary)]">
              Gross: {fmt(summary.grossBalance)}
            </span>
          </div>

          <div className="space-y-2">
            {state.accounts.map((acc) => {
              const nameId = `${baseId}-name-${acc.id}`;
              const catId = `${baseId}-cat-${acc.id}`;
              const balId = `${baseId}-bal-${acc.id}`;
              return (
                <div
                  key={acc.id}
                  className={`grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border p-2.5 text-xs transition-colors ${
                    acc.includeInAvailable
                      ? 'border-[var(--border-subtle)] bg-[var(--surface-card)]/90'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 opacity-65'
                  }`}
                >
                  <div className="sm:col-span-5 flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={acc.includeInAvailable}
                      onChange={(e) =>
                        handleAccountPatch(acc.id, { includeInAvailable: e.target.checked })
                      }
                      aria-label={`Include ${acc.name}`}
                      className="h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[#1f242b] cursor-pointer"
                    />
                    <Label htmlFor={nameId} className="sr-only">
                      Account Name
                    </Label>
                    <Input
                      id={nameId}
                      value={acc.name}
                      onChange={(e) => handleAccountPatch(acc.id, { name: e.target.value })}
                      className="min-h-9 h-9 text-xs bg-[var(--surface-elevated)]"
                      placeholder="Account / Source Name"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <Label htmlFor={catId} className="sr-only">
                      Account Category
                    </Label>
                    <Select
                      id={catId}
                      value={acc.category}
                      onChange={(e) =>
                        handleAccountPatch(acc.id, {
                          category: e.target.value as FundingAccountCategory,
                        })
                      }
                      className="min-h-9 h-9 py-0 text-xs bg-[var(--surface-elevated)]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="sm:col-span-3">
                    <Label htmlFor={balId} className="sr-only">
                      Balance ({currency})
                    </Label>
                    <NumericTextInput
                      id={balId}
                      integer={currency === 'INR'}
                      blankZero
                      value={toInputDisplay(acc.balance)}
                      onValueChange={(val) =>
                        handleAccountPatch(acc.id, { balance: fromInputDisplay(val) })
                      }
                      className="min-h-9 h-9 text-xs font-mono-num bg-[var(--surface-elevated)]"
                      placeholder={`Balance (${currency})`}
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteAccount(acc.id)}
                      aria-label={`Remove ${acc.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Paid Token & Emergency Buffer Controls */}
        <div className="xl:col-span-5 space-y-4">
          {/* Already Paid Amounts Card */}
          <div className="glass-tile rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--border-subtle)]">
              <div>
                <span className="text-xs font-semibold text-[var(--text-primary)] block">
                  Already Paid (Token &amp; Advances)
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Auto-deducted from total upfront cash required
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddPaidItem}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-2.5 text-[11px] font-semibold text-[#4f5ce3] hover:bg-[var(--surface-elevated)] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add Paid
              </button>
            </div>

            <div className="space-y-2">
              {paidItems.map((paid) => {
                const pNameId = `${baseId}-pname-${paid.id}`;
                const pAmtId = `${baseId}-pamt-${paid.id}`;
                return (
                  <div
                    key={paid.id}
                    className={`flex items-center gap-2 rounded-xl border p-2 text-xs transition-colors ${
                      paid.includeInPaid
                        ? 'border-[var(--border-subtle)] bg-[var(--surface-card)]/90'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 opacity-65'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={paid.includeInPaid}
                      onChange={(e) =>
                        handlePaidPatch(paid.id, { includeInPaid: e.target.checked })
                      }
                      aria-label={`Include ${paid.name}`}
                      className="h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[#4f5ce3] cursor-pointer"
                    />
                    <Label htmlFor={pNameId} className="sr-only">
                      Paid Item Name
                    </Label>
                    <Input
                      id={pNameId}
                      value={paid.name}
                      onChange={(e) => handlePaidPatch(paid.id, { name: e.target.value })}
                      className="min-h-8 h-8 text-xs flex-1 min-w-0 bg-[var(--surface-elevated)]"
                      placeholder="e.g. Token Amount"
                    />
                    <Label htmlFor={pAmtId} className="sr-only">
                      Paid Amount ({currency})
                    </Label>
                    <NumericTextInput
                      id={pAmtId}
                      integer={currency === 'INR'}
                      blankZero
                      value={toInputDisplay(paid.amount)}
                      onValueChange={(val) =>
                        handlePaidPatch(paid.id, { amount: fromInputDisplay(val) })
                      }
                      className="min-h-8 h-8 w-28 text-xs font-mono-num shrink-0 bg-[var(--surface-elevated)]"
                      placeholder={`Paid (${currency})`}
                    />
                    <button
                      type="button"
                      onClick={() => handleDeletePaidItem(paid.id)}
                      aria-label={`Remove ${paid.name}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            {summary.totalAlreadyPaid > 0 && (
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-[var(--text-secondary)]">Total Token Credited</span>
                <span className="font-mono-num font-bold text-[#4f5ce3]">
                  {fmt(summary.totalAlreadyPaid)}
                </span>
              </div>
            )}
          </div>

          {/* Emergency Buffer Shield Card */}
          <div className="glass-tile rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor={`${baseId}-reserve`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Shield className="h-3.5 w-3.5 text-[#1f3a5f] dark:text-[#7fd4e8]" aria-hidden="true" />
                Emergency Buffer to Keep ({currency})
              </Label>
              <span className="font-mono-num text-xs font-semibold text-[#4f5ce3]">
                Usable: {fmt(summary.usableCash)}
              </span>
            </div>
            <NumericTextInput
              id={`${baseId}-reserve`}
              integer={currency === 'INR'}
              blankZero
              value={toInputDisplay(state.emergencyReserve)}
              onValueChange={(val) =>
                updateState((prev) => ({
                  ...prev,
                  emergencyReserve: fromInputDisplay(val),
                }))
              }
              className="min-h-9 h-9 text-xs font-mono-num bg-[var(--surface-card)]"
              placeholder={currency === 'INR' ? 'e.g. 300000' : 'e.g. 3200'}
            />
            <span className="block text-[11px] text-[var(--text-muted)]">
              Protected cash reserve excluded from flat down-payment capacity.
            </span>
          </div>
        </div>
      </div>

      {/* Optional Embedded Per-Target Badges */}
      {targets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
          {targets.map((target) => {
            const gap = computeCashReadiness(
              target.requiredCash,
              summary.usableCash,
              summary.totalAlreadyPaid
            );
            const hasUserEntries = summary.grossBalance > 0 || summary.totalAlreadyPaid > 0;
            return (
              <div
                key={target.label}
                className={`glass-tile rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 ${
                  !hasUserEntries
                    ? ''
                    : gap.canManage
                    ? 'border-emerald-500/35'
                    : 'border-amber-500/35'
                }`}
              >
                <div className="space-y-0.5">
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    {target.label} (Total {fmt(gap.requiredCash)}
                    {gap.alreadyPaid > 0
                      ? ` − Paid ${fmt(gap.alreadyPaid)} = To Pay ${fmt(gap.remainingCashToPay)}`
                      : ''}
                    )
                  </span>
                  <span className="text-xs font-bold font-mono-num text-[var(--text-primary)]">
                    {summary.grossBalance <= 0
                      ? gap.alreadyPaid > 0
                        ? `Balance Still To Pay: ${fmt(gap.remainingCashToPay)} (enter accounts above)`
                        : 'Enter account balances or paid token above'
                      : gap.canManage
                      ? `Manageable · Surplus +${fmt(gap.surplus)}`
                      : `Extra Cash Needed: ${fmt(gap.extraNeeded)}`}
                  </span>
                </div>
                {summary.grossBalance > 0 && gap.canManage && (
                  <Badge variant="success" className="whitespace-nowrap shrink-0">
                    <CheckCircle2 className="h-3 w-3 mr-1" aria-hidden="true" />
                    Covered
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
