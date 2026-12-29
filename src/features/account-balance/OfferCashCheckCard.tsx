import { CheckCircle2 } from 'lucide-react';
import { Label, NumericTextInput } from '@/shared/ui';
import type { OfferCashReadinessRow } from '@/features/account-balance/accountReadinessAdapter';

interface OfferCashCheckCardProps {
  row: OfferCashReadinessRow;
  isSingleOffer: boolean;
  usableCash: number;
  grossBalance: number;
  totalAlreadyPaid: number;
  fmt: (v: number) => string;
  onChangeLtv: (offerId: string, ltvPercent: number) => void;
}

export function OfferCashCheckCard({
  row,
  isSingleOffer,
  usableCash,
  grossBalance,
  totalAlreadyPaid,
  fmt,
  onChangeLtv,
}: OfferCashCheckCardProps) {
  const hasEntries = grossBalance > 0 || totalAlreadyPaid > 0;
  const safeReq = Math.max(1, row.totalUpfrontCash);
  const paidPct = Math.min(100, (row.readiness.alreadyPaid / safeReq) * 100);
  const usableApplied = Math.min(
    Math.max(0, row.readiness.remainingCashToPay),
    usableCash
  );
  const usablePct = Math.min(100 - paidPct, (usableApplied / safeReq) * 100);
  const gapPct = Math.max(0, 100 - paidPct - usablePct);
  const ltvInputId = `acct-ltv-${row.id}`;

  return (
    <div
      className={`glass-tile rounded-2xl p-5 transition-all ${
        isSingleOffer
          ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-center'
          : 'space-y-4'
      }`}
    >
      {/* Column A (or top in grid): Title + Per-Property LTV + Coverage Meter + Verdict */}
      <div className={isSingleOffer ? 'lg:col-span-6 space-y-4' : 'space-y-3'}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Total Cost: {fmt(row.totalCost)}
            </span>
            <h4 className="font-editorial text-lg sm:text-xl font-medium text-[var(--text-primary)] leading-snug mt-0.5">
              {row.name}
            </h4>
          </div>
          {grossBalance > 0 && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 border ${
                row.readiness.canManage
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {row.readiness.canManage && (
                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              {row.readiness.canManage ? 'Manageable' : 'Extra Needed'}
            </span>
          )}
        </div>

        {/* Per-Property Loan Eligibility Selector */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/75 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <Label
              htmlFor={ltvInputId}
              className="font-semibold text-[var(--text-secondary)]"
            >
              Property Loan Eligibility (LTV %)
            </Label>
            <span className="font-mono-num font-semibold text-[#4f5ce3]">
              {row.downPct}% Down
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <NumericTextInput
              id={ltvInputId}
              max={100}
              className="w-14 min-h-7 h-7 py-0 px-1.5 text-xs font-mono-num font-bold text-center rounded-lg bg-[var(--surface-elevated)]"
              value={row.ltvPercent}
              onValueChange={(val) => onChangeLtv(row.id, val)}
            />
            {[70, 75, 80, 85].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => onChangeLtv(row.id, pct)}
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                  row.ltvPercent === pct
                    ? 'bg-[#1f242b] text-white'
                    : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {/* Visual Upfront Cash Coverage Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
            <span>Cash Coverage vs {fmt(row.totalUpfrontCash)} needed</span>
            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
              {Math.min(100, Math.round(paidPct + usablePct))}% covered
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
            {paidPct > 0 && (
              <div
                style={{ width: `${paidPct}%` }}
                className="bg-[#4f5ce3] transition-all"
                title={`Already Paid: ${fmt(row.readiness.alreadyPaid)}`}
              />
            )}
            {usablePct > 0 && (
              <div
                style={{ width: `${usablePct}%` }}
                className="bg-[#1f3a5f] dark:bg-emerald-400 transition-all"
                title={`Usable Cash: ${fmt(usableApplied)}`}
              />
            )}
            {gapPct > 0 && hasEntries && (
              <div
                style={{ width: `${gapPct}%` }}
                className="bg-amber-400/70 transition-all"
                title={`Gap: ${fmt(row.readiness.extraNeeded)}`}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#4f5ce3]" />
              Token Paid
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#1f3a5f] dark:bg-emerald-400" />
              Usable Cash
            </span>
            {gapPct > 0 && hasEntries && (
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Extra Needed
              </span>
            )}
          </div>
        </div>

        {/* Verdict Banner */}
        {grossBalance > 0 && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold tabular-nums ${
              row.readiness.canManage
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
            }`}
          >
            <span>{row.readiness.canManage ? 'Surplus Remaining' : 'Extra Cash Needed'}</span>
            <span className="font-mono-num text-sm font-bold">
              {row.readiness.canManage
                ? `+${fmt(row.readiness.surplus)}`
                : fmt(row.readiness.extraNeeded)}
            </span>
          </div>
        )}
      </div>

      {/* Column B (or bottom in grid): Crisp Itemized Ledger */}
      <div
        className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 p-4 space-y-2 text-xs tabular-nums ${
          isSingleOffer ? 'lg:col-span-6' : ''
        }`}
      >
        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <span>Loan Base (Pkg A + GST + Corpus/Maint)</span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {fmt(row.loanBase)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <span>Bank Loan ({row.ltvPercent}% LTV)</span>
          <span className="font-mono-num font-semibold text-[#4f5ce3]">
            {fmt(row.bankLoan)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <span>{row.downPct}% Builder Down Payment</span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {fmt(row.builderDown)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[var(--text-secondary)]">
          <span>+ Reg, Stamp Duty &amp; Unfinanced</span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {fmt(row.unfinancedExtras)}
          </span>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-2 space-y-1.5">
          <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
            <span>Total Upfront Cash Needed</span>
            <span className="font-mono-num">{fmt(row.totalUpfrontCash)}</span>
          </div>
          {row.readiness.alreadyPaid > 0 && (
            <div className="flex items-center justify-between text-[#4f5ce3]">
              <span>Less Already Paid (Token/Adv.)</span>
              <span className="font-mono-num font-semibold">
                −{fmt(row.readiness.alreadyPaid)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between font-bold text-sm text-[var(--text-primary)] pt-0.5">
            <span>Balance Still To Pay</span>
            <span className="font-mono-num">{fmt(row.readiness.remainingCashToPay)}</span>
          </div>
          {row.tds194Ia.applicable && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#4f5ce3] pt-1 border-t border-dashed border-[var(--border-subtle)]">
              <span>Sec 194-IA 1% TDS (Form 26QB · withheld)</span>
              <span className="font-mono-num font-semibold shrink-0">{fmt(row.tds194Ia.tdsAmount)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
