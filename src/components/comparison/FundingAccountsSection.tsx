import * as React from 'react';
import { CheckCircle2, Plus, Trash2, Wallet } from 'lucide-react';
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
import { formatCurrency } from '@/utils/formatters';
import {
  Badge,
  Button,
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
        <span className="block text-[#5564e8] font-medium">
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
  title = 'My Account Balances, Token Paid & Cash Readiness',
}: FundingAccountsSectionProps) {
  const fmt = (v: number) => formatCurrency(v, currency, numberingSystem);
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
    <div className="rounded-2xl border border-[#5564e8]/25 bg-[var(--surface-card)] p-4 space-y-3.5 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2">
          <Wallet className="h-4 w-4 text-[#5564e8] mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">{title}</h4>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Enter balances across your bank accounts, FDs, and investments—saved automatically to check how much upfront cash you can manage vs. extra needed.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={summary.usableCash > 0 ? 'primary' : 'neutral'}>
            Usable Ready: {fmt(summary.usableCash)}
          </Badge>
          <Button type="button" size="sm" variant="outline" onClick={handleAddAccount}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Account
          </Button>
        </div>
      </div>

      {/* Accounts List */}
      <div className="space-y-2">
        {state.accounts.map((acc) => {
          const nameId = `${baseId}-name-${acc.id}`;
          const catId = `${baseId}-cat-${acc.id}`;
          const balId = `${baseId}-bal-${acc.id}`;
          return (
            <div
              key={acc.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/55 p-2.5 text-xs"
            >
              <div className="sm:col-span-5 flex items-center gap-2 min-w-0">
                <input
                  type="checkbox"
                  checked={acc.includeInAvailable}
                  onChange={(e) =>
                    handleAccountPatch(acc.id, { includeInAvailable: e.target.checked })
                  }
                  aria-label={`Include ${acc.name}`}
                  className="h-4 w-4 shrink-0 rounded border-[var(--border-strong)]"
                />
                <Label htmlFor={nameId} className="sr-only">
                  Account Name
                </Label>
                <Input
                  id={nameId}
                  value={acc.name}
                  onChange={(e) => handleAccountPatch(acc.id, { name: e.target.value })}
                  className="min-h-8 h-8 text-xs bg-[var(--surface-card)]"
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
                  className="min-h-8 h-8 py-0 text-xs bg-[var(--surface-card)]"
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
                  blankZero
                  value={acc.balance}
                  onValueChange={(val) => handleAccountPatch(acc.id, { balance: val })}
                  className="min-h-8 h-8 text-xs bg-[var(--surface-card)]"
                  placeholder={`Balance (${currency})`}
                />
              </div>

              <div className="sm:col-span-1 flex justify-end">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                  onClick={() => handleDeleteAccount(acc.id)}
                  aria-label={`Remove ${acc.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Already Paid Amounts (Token, Booking & Advances) */}
      <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/30 dark:bg-indigo-950/15 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-[var(--text-primary)] block">
              Already Paid (Token Amount &amp; Advances)
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              Deducted from Upfront Cash Needed so only the remaining cash still to pay is checked against your accounts.
            </span>
          </div>
          <div className="flex items-center gap-2">
            {summary.totalAlreadyPaid > 0 && (
              <Badge variant="primary">Paid: {fmt(summary.totalAlreadyPaid)}</Badge>
            )}
            <Button type="button" size="sm" variant="outline" onClick={handleAddPaidItem}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Paid Amount
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {paidItems.map((paid) => {
            const pNameId = `${baseId}-pname-${paid.id}`;
            const pAmtId = `${baseId}-pamt-${paid.id}`;
            return (
              <div
                key={paid.id}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 text-xs"
              >
                <input
                  type="checkbox"
                  checked={paid.includeInPaid}
                  onChange={(e) =>
                    handlePaidPatch(paid.id, { includeInPaid: e.target.checked })
                  }
                  aria-label={`Include ${paid.name}`}
                  className="h-4 w-4 shrink-0 rounded border-[var(--border-strong)]"
                />
                <Label htmlFor={pNameId} className="sr-only">
                  Paid Item Name
                </Label>
                <Input
                  id={pNameId}
                  value={paid.name}
                  onChange={(e) => handlePaidPatch(paid.id, { name: e.target.value })}
                  className="min-h-8 h-8 text-xs flex-1 min-w-0"
                  placeholder="e.g. Token Amount"
                />
                <Label htmlFor={pAmtId} className="sr-only">
                  Paid Amount ({currency})
                </Label>
                <NumericTextInput
                  id={pAmtId}
                  blankZero
                  value={paid.amount}
                  onValueChange={(val) => handlePaidPatch(paid.id, { amount: val })}
                  className="min-h-8 h-8 w-28 sm:w-32 text-xs shrink-0"
                  placeholder={`Paid (${currency})`}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0 text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                  onClick={() => handleDeletePaidItem(paid.id)}
                  aria-label={`Remove ${paid.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Emergency Buffer + Totals Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs">
        <div className="space-y-1">
          <Label htmlFor={`${baseId}-reserve`} className="text-[11px] font-semibold block">
            Emergency Buffer to Keep ({currency})
          </Label>
          <NumericTextInput
            id={`${baseId}-reserve`}
            blankZero
            value={state.emergencyReserve}
            onValueChange={(val) => updateState((prev) => ({ ...prev, emergencyReserve: val }))}
            className="min-h-8 h-8 text-xs bg-[var(--surface-card)]"
            placeholder="e.g. 300000"
          />
        </div>

        <div className="space-y-0.5">
          <span className="text-[11px] text-[var(--text-muted)] block">
            Balance ({summary.includedCount} Accounts)
          </span>
          <strong className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
            {fmt(summary.grossBalance)}
          </strong>
          {summary.emergencyReserve > 0 && (
            <span className="block text-[10px] text-[var(--text-secondary)]">
              − {fmt(summary.emergencyReserve)} emergency buffer
            </span>
          )}
        </div>

        <div className="space-y-0.5">
          <span className="text-[11px] text-[var(--text-muted)] block">
            Already Paid (Token / Adv.)
          </span>
          <strong className="text-sm font-bold tabular-nums text-emerald-700">
            {fmt(summary.totalAlreadyPaid)}
          </strong>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              Usable Cash Ready
            </span>
            <strong className="text-base font-extrabold tabular-nums text-[#5564e8]">
              {fmt(summary.usableCash)}
            </strong>
          </div>
          {(summary.grossBalance > 0 || summary.totalAlreadyPaid > 0) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-[11px] h-7 px-2"
              onClick={handleReset}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Per-Target Gap Comparison Cards */}
      {targets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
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
                className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                  !hasUserEntries
                    ? 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/40'
                    : gap.canManage
                    ? 'border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-950/20'
                    : 'border-amber-500/35 bg-amber-50/60 dark:bg-amber-950/20'
                }`}
              >
                <div className="space-y-0.5">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] block">
                    {target.label} (Total {fmt(gap.requiredCash)}
                    {gap.alreadyPaid > 0
                      ? ` − Paid ${fmt(gap.alreadyPaid)} = To Pay ${fmt(gap.remainingCashToPay)}`
                      : ''}
                    )
                  </span>
                  <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                    {summary.grossBalance <= 0
                      ? gap.alreadyPaid > 0
                        ? `Balance Still To Pay: ${fmt(gap.remainingCashToPay)} (enter accounts above)`
                        : 'Enter account balances or paid token above'
                      : gap.canManage
                      ? `Manageable! Surplus +${fmt(gap.surplus)}`
                      : `Extra Cash Needed: ${fmt(gap.extraNeeded)}`}
                  </span>
                </div>
                {summary.grossBalance > 0 && gap.canManage && (
                  <Badge variant="success">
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
