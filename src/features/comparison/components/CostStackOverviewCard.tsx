import { Send } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ComparisonAnalysis, PropertyOffer } from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { Badge, Button, Card } from '@/shared/ui';

export interface CostStackChartRow {
  name: string;
  'Unit & Extras (A)': number;
  'Taxes & Reg (B)': number;
  'Handover / Addl (C+D)': number;
}

interface CostStackOverviewCardProps {
  analysis: ComparisonAnalysis;
  comparedCount: number;
  chartRows: CostStackChartRow[];
  allOffers: PropertyOffer[];
  selectedStudioOffer: PropertyOffer | null;
  onSelectStudioOfferId: (id: string) => void;
  onShareOffer: (offerId: string) => void;
  fmt: (val: number) => string;
}

export function CostStackOverviewCard({
  analysis,
  comparedCount,
  chartRows,
  allOffers,
  selectedStudioOffer,
  onSelectStudioOfferId,
  onShareOffer,
  fmt,
}: CostStackOverviewCardProps) {
  return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Clean Metric Callouts + Rounded Pill Stacked Bar Chart */}
        <Card className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                Cost Stack Overview
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Unit &amp; Extras (A) vs Taxes (B) vs Handover Fees (C+D)
              </p>
            </div>
            <Badge variant="primary">
              {comparedCount} Compared
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-4 space-y-5">
              <div className="border-l-[3px] border-[#1f3a5f] pl-3.5 space-y-0.5">
                <div className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {analysis.cheapestOption
                    ? fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)
                    : '—'}
                </div>
                <div className="text-xs text-[var(--text-muted)]">Lowest Final Outlay</div>
              </div>
              <div className="border-l-[3px] border-[#f59e0b] pl-3.5 space-y-0.5">
                <div className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {analysis.cheapestBasePerSftOption
                    ? `${fmt(analysis.cheapestBasePerSftOption.basePerSft)}/SFT`
                    : '—'}
                </div>
                <div className="text-xs text-[var(--text-muted)]">Lowest Net Base Rate</div>
              </div>
            </div>

            <div className="md:col-span-8 h-52 w-full">
              {chartRows.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRows} barSize={22} margin={{ top: 6, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        v >= 10000000
                          ? `${(v / 10000000).toFixed(1)}Cr`
                          : v >= 100000
                          ? `${(v / 100000).toFixed(0)}L`
                          : `${v}`
                      }
                    />
                    <Tooltip
                      formatter={(val: unknown) => fmt(Number(val ?? 0))}
                      contentStyle={{
                        borderRadius: '14px',
                        borderColor: 'var(--border-subtle)',
                        boxShadow: '0 10px 25px -8px rgba(24,39,75,0.12)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Unit & Extras (A)" stackId="cost" fill="#1f3a5f" stroke="#ffffff" strokeWidth={1.5} radius={[0, 0, 4, 4]} />
                    <Bar dataKey="Taxes & Reg (B)" stackId="cost" fill="#4f5ce3" stroke="#ffffff" strokeWidth={1.5} radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Handover / Addl (C+D)" stackId="cost" fill="#7fd4e8" stroke="#ffffff" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                  Add offers to view visual cost distribution.
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Right: Slate Charcoal Feature Widget (Client Quote Studio matching Home Estimator) */}
        <div className="lg:col-span-4 slate-dark-summary rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
              <Send className="h-4.5 w-4.5 text-[#7fd4e8]" aria-hidden="true" />
            </span>
            <h3 className="font-editorial text-lg font-medium text-white">Client Quote Studio</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Capture buyer name &amp; mobile, apply custom /SFT discounts, and send an interactive WhatsApp quotation webpage.
            </p>
          </div>

          <div className="space-y-2.5">
            {allOffers.length > 0 && (
              <select
                aria-label="Select offer for client quote"
                value={selectedStudioOffer?.id ?? ''}
                onChange={(e) => onSelectStudioOfferId(e.target.value)}
                className="h-10 w-full rounded-xl bg-white/10 border border-white/20 px-3 text-xs font-medium text-white placeholder:text-slate-300 cursor-pointer"
              >
                {allOffers.map((o) => (
                  <option key={o.id} value={o.id} className="text-slate-900">
                    {getOfferDisplayName(o)}
                  </option>
                ))}
              </select>
            )}
            <Button
              type="button"
              disabled={!selectedStudioOffer}
              onClick={() => selectedStudioOffer && onShareOffer(selectedStudioOffer.id)}
              className="w-full rounded-full bg-white text-[#1f242b] hover:bg-slate-100 font-bold shadow-sm"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send Live Quote Link
            </Button>
          </div>
        </div>
      </div>
  );
}
