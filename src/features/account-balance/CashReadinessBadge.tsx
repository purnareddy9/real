import {
  computeCashReadiness,
} from '@/services/fundingAccountsService';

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
