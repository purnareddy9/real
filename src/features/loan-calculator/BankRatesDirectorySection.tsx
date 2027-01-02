import * as React from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Landmark,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { BankSectorFilter, CibilScoreRangeId } from '@/types/loan';
import type { CurrencyCode } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NumericTextInput,
  Select,
  Tabs,
} from '@/shared/ui';
import {
  CIBIL_SCORE_RANGES,
  INDIAN_BANK_HOME_LOANS,
  computeMonthlyEmiForRate,
  filterBanksBySector,
  resolveEffectiveCibilTier,
  type BankHomeLoanProfile,
} from '@/features/loan-calculator/data/indianBankRates';
import { SbiCampaignRateCard } from '@/features/loan-calculator/SbiCampaignRateCard';

interface BankRatesDirectorySectionProps {
  loanAmount: number;
  tenureYears: number;
  selectedBankId?: string;
  selectedCibilRange?: CibilScoreRangeId;
  customCibilScore?: number;
  activeRatePercent: number;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onApplyBankRate: (
    bank: BankHomeLoanProfile,
    cibilRange: CibilScoreRangeId,
    ratePercent: number,
    customScore?: number
  ) => void;
}

export function BankRatesDirectorySection({
  loanAmount,
  tenureYears,
  selectedBankId,
  selectedCibilRange = '750_779',
  customCibilScore = 760,
  activeRatePercent,
  currency,
  fmt,
  onApplyBankRate,
}: BankRatesDirectorySectionProps) {
  const [sector, setSector] = React.useState<BankSectorFilter>('all');
  const [cibilRange, setCibilRange] = React.useState<CibilScoreRangeId>(selectedCibilRange);
  const [localCustomScore, setLocalCustomScore] = React.useState<number>(customCibilScore);
  const [searchQuery, setSearchQuery] = React.useState('');

  React.useEffect(() => {
    if (selectedCibilRange) {
      setCibilRange(selectedCibilRange);
    }
  }, [selectedCibilRange]);

  const effectiveTier = React.useMemo(
    () => resolveEffectiveCibilTier(cibilRange, localCustomScore),
    [cibilRange, localCustomScore]
  );

  const filteredBanks = React.useMemo(() => {
    const bySector = filterBanksBySector(sector, false);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return bySector;
    return bySector.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.benchmarkType.toLowerCase().includes(q)
    );
  }, [sector, searchQuery]);

  const lowestStartRate = React.useMemo(
    () => Math.min(...INDIAN_BANK_HOME_LOANS.map((b) => b.startingRatePercent)),
    []
  );

  const psuCount = INDIAN_BANK_HOME_LOANS.filter((b) => b.sector === 'psu').length;
  const privateCount = INDIAN_BANK_HOME_LOANS.filter((b) => b.sector === 'private').length;

  const selectedCibilMeta =
    CIBIL_SCORE_RANGES.find((c) => c.id === effectiveTier) ?? CIBIL_SCORE_RANGES[2];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Landmark className="h-4.5 w-4.5 text-[var(--brand-primary)]" aria-hidden="true" />
                Bank-Wise Home Loan Interest Rates (India)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Compare Public Sector (PSU) &amp; Private Sector banks by starting-to-ending rate range, CIBIL slab, and live EMI impact for {loanAmount > 0 ? fmt(loanAmount) : 'your loan'}.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="neutral">Country: India (Repo / EBLR)</Badge>
              <Badge variant="success">Floor from {lowestStartRate.toFixed(2)}% p.a.</Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Controls bar: Sector tabs + CIBIL selector + Search */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Bank Category Filter
              </Label>
              <Tabs
                variant="pills"
                ariaLabel="Bank Category Filter"
                activeTab={sector}
                onChange={(val) => setSector(val as BankSectorFilter)}
                tabs={[
                  { id: 'all', label: `All Major Banks (${INDIAN_BANK_HOME_LOANS.length})` },
                  { id: 'psu', label: `Public Sector PSU (${psuCount})` },
                  { id: 'private', label: `Private Sector (${privateCount})` },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 lg:max-w-lg">
              <div className="space-y-1">
                <Label htmlFor="bank-dir-cibil" className="text-xs">
                  Simulate CIBIL Score Tier
                </Label>
                <Select
                  id="bank-dir-cibil"
                  value={cibilRange}
                  onChange={(e) => setCibilRange(e.target.value as CibilScoreRangeId)}
                  className="min-h-9 py-1 text-xs"
                >
                  {CIBIL_SCORE_RANGES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
                {cibilRange === 'custom' && (
                  <NumericTextInput
                    id="bank-dir-custom-cibil"
                    integer
                    min={-1}
                    max={900}
                    value={localCustomScore}
                    onValueChange={setLocalCustomScore}
                    placeholder="Score (300–900 or -1 NTC)"
                    className="min-h-8 py-1 text-xs mt-1.5"
                  />
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="bank-dir-search" className="text-xs">
                  Search Bank
                </Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <Input
                    id="bank-dir-search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. HDFC, SBI, ICICI..."
                    className="min-h-9 py-1 pl-8 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
              CIBIL Tier: <strong className="text-[var(--text-primary)]">{selectedCibilMeta.shortLabel}</strong> — {selectedCibilMeta.tierDescription}.
            </span>
            <span>
              Active Calculator Rate: <strong className="font-mono-num text-[var(--brand-primary)]">{activeRatePercent.toFixed(2)}% p.a.</strong>
            </span>
          </div>

          {/* Bank Comparison Table (Desktop) + Card stack (Mobile) */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Bank &amp; Benchmark</th>
                  <th className="py-2.5 px-3">Sector</th>
                  <th className="py-2.5 px-3">Starting – Ending Range</th>
                  <th className="py-2.5 px-3">Rate ({selectedCibilMeta.shortLabel} CIBIL)</th>
                  <th className="py-2.5 px-3">Est. EMI ({tenureYears}y)</th>
                  <th className="py-2.5 px-3">Processing Fee &amp; Notes</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                {filteredBanks.map((bank) => {
                  const applicableRate = bank.ratesByCibil[effectiveTier];
                  const estEmi = computeMonthlyEmiForRate(loanAmount, applicableRate, tenureYears);
                  const isActive =
                    selectedBankId === bank.id &&
                    Math.abs(activeRatePercent - applicableRate) < 0.01;
                  return (
                    <tr
                      key={bank.id}
                      className={
                        isActive
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/20'
                          : 'hover:bg-[var(--surface-elevated)]/60 transition-colors'
                      }
                    >
                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                          <span>{bank.name}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5">
                          <span>{bank.benchmarkType}</span>
                          <span>·</span>
                          <a
                            href={bank.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[var(--brand-primary)] hover:underline"
                          >
                            Source <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <Badge variant={bank.sector === 'psu' ? 'primary' : 'neutral'}>
                          {bank.sector === 'psu' ? 'Public (PSU)' : 'Private'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 align-top font-mono-num">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {bank.startingRatePercent.toFixed(2)}%
                        </span>
                        <span className="text-[var(--text-muted)]"> – </span>
                        <span className="text-[var(--text-secondary)]">
                          {bank.endingRatePercent.toFixed(2)}%
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <span className="font-mono-num text-sm font-bold text-[var(--brand-primary)]">
                          {applicableRate.toFixed(2)}%
                        </span>
                        <span className="block text-[10px] text-[var(--text-muted)]">
                          Indicative p.a.
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top font-mono-num">
                        {loanAmount > 0 ? (
                          <span className="font-semibold text-[var(--text-primary)]">
                            {fmt(estEmi)}/mo
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">Set loan amt</span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top max-w-[260px]">
                        <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                          {bank.processingFeeSummary}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                          Verified {bank.lastVerifiedDate} · {currency === 'INR' ? 'INR terms' : 'Rate applies globally'}
                        </p>
                      </td>
                      <td className="py-3 px-3 align-top text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={isActive ? 'secondary' : 'outline'}
                          onClick={() =>
                            onApplyBankRate(
                              bank,
                              cibilRange,
                              applicableRate,
                              cibilRange === 'custom' ? localCustomScore : undefined
                            )
                          }
                          className="h-8 text-xs whitespace-nowrap"
                        >
                          {isActive ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                              Applied
                            </>
                          ) : (
                            'Use Rate'
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {filteredBanks.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-xs text-[var(--text-muted)]">
                      No banks matched your filter. Try switching to All Major Banks.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2.5">
            {filteredBanks.map((bank) => {
              const applicableRate = bank.ratesByCibil[effectiveTier];
              const estEmi = computeMonthlyEmiForRate(loanAmount, applicableRate, tenureYears);
              const isActive =
                selectedBankId === bank.id &&
                Math.abs(activeRatePercent - applicableRate) < 0.01;
              return (
                <div
                  key={bank.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{bank.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{bank.benchmarkType}</p>
                    </div>
                    <Badge variant={bank.sector === 'psu' ? 'primary' : 'neutral'}>
                      {bank.sector === 'psu' ? 'PSU' : 'Private'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[var(--surface-elevated)] p-2.5 text-xs">
                    <div>
                      <span className="block text-[10px] text-[var(--text-muted)]">Range</span>
                      <span className="font-mono-num font-semibold">
                        {bank.startingRatePercent.toFixed(2)}–{bank.endingRatePercent.toFixed(2)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--text-muted)]">
                        {selectedCibilMeta.shortLabel}
                      </span>
                      <span className="font-mono-num font-bold text-[var(--brand-primary)]">
                        {applicableRate.toFixed(2)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--text-muted)]">Est. EMI</span>
                      <span className="font-mono-num font-semibold">
                        {loanAmount > 0 ? fmt(estEmi) : '—'}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {bank.processingFeeSummary}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <a
                      href={bank.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--brand-primary)] hover:underline"
                    >
                      Verify Live Rate <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <Button
                      type="button"
                      size="sm"
                      variant={isActive ? 'secondary' : 'default'}
                      onClick={() =>
                        onApplyBankRate(
                          bank,
                          cibilRange,
                          applicableRate,
                          cibilRange === 'custom' ? localCustomScore : undefined
                        )
                      }
                      className="h-8 text-xs"
                    >
                      {isActive ? 'Applied to EMI' : `Apply ${applicableRate.toFixed(2)}%`}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Indicative Rate Disclaimer:</strong> Published India floating home loan rate ranges are benchmarked to RBI Policy Repo / EBLR schedules &amp; official bank campaigns verified through 2027-01-02. Final interest rates vary by exact CIBIL bureau score, loan slab, salaried vs self-employed income, and women borrower concessions.
            </span>
          </div>
        </CardContent>
      </Card>

      {sector !== 'private' && (
        <SbiCampaignRateCard
          loanAmount={loanAmount}
          tenureYears={tenureYears}
          fmt={fmt}
          onApplyBankRate={(bank, nextCibilRange, ratePercent) =>
            onApplyBankRate(bank, nextCibilRange, ratePercent)
          }
        />
      )}
    </div>
  );
}
