import * as React from 'react';
import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import type {
  ComparisonItem,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import {
  compareTwoOffersHeadToHead,
  getOfferDisplayName,
} from '@/engine/comparisonEngine';
import { formatCurrency } from '@/utils/formatters';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Select,
} from '@/components/ui/primitives';

interface HeadToHeadCardProps {
  items: ComparisonItem[];
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

export function HeadToHeadCard({
  items,
  currency,
  numberingSystem,
}: HeadToHeadCardProps) {
  const [offerAId, setOfferAId] = React.useState<string>(() => items[0]?.offer.id ?? '');
  const [offerBId, setOfferBId] = React.useState<string>(() => items[1]?.offer.id ?? '');

  React.useEffect(() => {
    if (items.length < 2) return;
    if (!items.some((i) => i.offer.id === offerAId)) {
      setOfferAId(items[0].offer.id);
    }
    if (!items.some((i) => i.offer.id === offerBId) || offerBId === offerAId) {
      const alt = items.find((i) => i.offer.id !== offerAId) ?? items[1];
      setOfferBId(alt.offer.id);
    }
  }, [items, offerAId, offerBId]);

  if (items.length < 2) return null;

  const itemA = items.find((i) => i.offer.id === offerAId) ?? items[0];
  const itemB = items.find((i) => i.offer.id === offerBId) ?? items[1];
  if (!itemA || !itemB) return null;

  const h2h = compareTwoOffersHeadToHead(itemA, itemB, currency, numberingSystem);
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowLeftRight className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              Head-to-Head Breakdown &amp; Savings (Builder vs Investor)
            </CardTitle>
            <CardDescription>
              Compare implied base price, facing charges, floor rise, taxes &amp; net savings between any two offers.
            </CardDescription>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="h2h-offer-a">Offer A</Label>
            <Select
              id="h2h-offer-a"
              value={itemA.offer.id}
              onChange={(e) => setOfferAId(e.target.value)}
            >
              {items.map((item) => (
                <option key={item.offer.id} value={item.offer.id}>
                  {getOfferDisplayName(item.offer)} ({fmt(item.breakdown.totalEstimatedPurchaseCost)})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="h2h-offer-b">Offer B</Label>
            <Select
              id="h2h-offer-b"
              value={itemB.offer.id}
              onChange={(e) => setOfferBId(e.target.value)}
            >
              {items.map((item) => (
                <option key={item.offer.id} value={item.offer.id}>
                  {getOfferDisplayName(item.offer)} ({fmt(item.breakdown.totalEstimatedPurchaseCost)})
                </option>
              ))}
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Highlights */}
        <div className="rounded-lg border border-emerald-500/30 bg-[var(--status-success-bg)]/60 p-3.5 space-y-1.5">
          {h2h.summaryHighlights.map((text, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-primary)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[var(--status-success)]" aria-hidden="true" />
              <span>{text}</span>
            </div>
          ))}
        </div>

        {/* Delta Table */}
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[540px] text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                <th className="py-2 pr-3 text-left font-semibold">Component</th>
                <th className="py-2 px-3 text-right font-semibold">
                  {getOfferDisplayName(itemA.offer)}
                </th>
                <th className="py-2 px-3 text-right font-semibold">
                  {getOfferDisplayName(itemB.offer)}
                </th>
                <th className="py-2 pl-3 text-right font-semibold">Offer B − Offer A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {h2h.rows.map((row) => (
                <tr
                  key={row.label}
                  className={row.isSummary ? 'bg-[var(--surface-muted)] font-bold' : ''}
                >
                  <td className="py-2.5 pr-3 text-[var(--text-primary)]">{row.label}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    <div>{row.displayA ?? fmt(row.offerAValue)}</div>
                    {row.noteA && (
                      <div className="text-[11px] font-normal text-[var(--text-muted)]">
                        {row.noteA}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    <div>{row.displayB ?? fmt(row.offerBValue)}</div>
                    {row.noteB && (
                      <div className="text-[11px] font-normal text-[var(--text-muted)]">
                        {row.noteB}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right tabular-nums whitespace-nowrap">
                    {row.displayDelta ? (
                      <span
                        className={
                          row.deltaBMinusA > 0
                            ? 'font-semibold text-[var(--status-success)]'
                            : row.deltaBMinusA < 0
                            ? 'font-semibold text-[var(--status-danger)]'
                            : 'text-[var(--text-muted)]'
                        }
                      >
                        {row.displayDelta}
                      </span>
                    ) : row.deltaBMinusA === 0 ? (
                      <span className="text-[var(--text-muted)]">—</span>
                    ) : row.deltaBMinusA < 0 ? (
                      <span className="font-semibold text-[var(--status-success)]">
                        −{fmt(Math.abs(row.deltaBMinusA))} (B cheaper)
                      </span>
                    ) : (
                      <span className="font-semibold text-[var(--status-danger)]">
                        +{fmt(row.deltaBMinusA)} (A cheaper)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
