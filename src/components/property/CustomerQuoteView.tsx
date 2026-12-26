import * as React from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Phone,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { buildCostSheetData, resolveExpenseCostSheetSection } from '@/services/costSheetBuilder';
import { exportOfferCostSheetToPdf } from '@/services/exportService';
import type { SharedQuotePayload } from '@/services/quoteShareService';
import { formatCurrency, formatNumber, roundCurrency } from '@/utils/formatters';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, NumericTextInput, Select } from '@/components/ui/primitives';

interface CustomerQuoteViewProps {
  payload: SharedQuotePayload;
  onSaveToMyComparison?: () => void;
  onExitPreview?: () => void;
  savedAlready?: boolean;
}

export function CustomerQuoteView({
  payload,
  onSaveToMyComparison,
  onExitPreview,
  savedAlready = false,
}: CustomerQuoteViewProps) {
  const { offer, currency, numberingSystem } = payload;
  const [downPaymentPct, setDownPaymentPct] = React.useState<number>(20);
  const [loanBasis, setLoanBasis] = React.useState<'basic_a_gst' | 'basic_a' | 'grand_total'>('basic_a_gst');
  const [savedConfirmed, setSavedConfirmed] = React.useState(savedAlready);

  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const breakdown = React.useMemo(() => calculatePropertyCost(offer), [offer]);
  const sheet = React.useMemo(
    () =>
      buildCostSheetData(offer, breakdown, currency, numberingSystem, {
        includeRegistrationInSheet: offer.registration.applicable || breakdown.registration.includedInPackage,
        originalRackRatePerSft: payload.originalRackRatePerSft,
        validUntil: payload.validUntil,
        downPaymentPercent: downPaymentPct,
        downPaymentBasis: loanBasis,
      }),
    [offer, breakdown, currency, numberingSystem, payload, downPaymentPct, loanBasis]
  );

  const countedGst = breakdown.gst.includedInPackage ? 0 : breakdown.gst.amount;
  const secC = breakdown.otherExpenses.items
    .filter((e) => e.countedInTotal && !e.includedInQuotedPrice && resolveExpenseCostSheetSection(e) === 'section_c')
    .reduce((s, e) => s + e.amount, 0);
  const secD = breakdown.otherExpenses.items
    .filter((e) => e.countedInTotal && !e.includedInQuotedPrice && resolveExpenseCostSheetSection(e) === 'section_d')
    .reduce((s, e) => s + e.amount, 0);

  const chartData = [
    { name: 'Property Consideration (A)', value: sheet.subtotalA, color: '#5564e8' },
    { name: 'Taxes & Reg (B)', value: sheet.subtotalB, color: '#38bdf8' },
    { name: 'Corpus, Maint & Doc (C)', value: secC, color: '#f59e0b' },
    { name: 'Water & Utilities (D)', value: secD, color: '#10b981' },
  ].filter((d) => d.value > 0);

  const safeDp = Math.min(100, Math.max(0, downPaymentPct));
  const eligibleBase =
    loanBasis === 'basic_a'
      ? sheet.subtotalA
      : loanBasis === 'basic_a_gst'
      ? roundCurrency(sheet.subtotalA + countedGst)
      : sheet.grandTotal;
  const downPaymentAmt = roundCurrency(eligibleBase * (safeDp / 100));
  const estLoanAmt = roundCurrency(eligibleBase - downPaymentAmt);
  const unfinancedAmt = roundCurrency(Math.max(0, sheet.grandTotal - eligibleBase));
  const totalCashNeeded = roundCurrency(downPaymentAmt + unfinancedAmt);

  return (
    <div className="min-h-screen bg-[#e6ecf6] text-slate-900 pb-12">
      {/* Executive Header Banner */}
      <div className="no-print bg-gradient-to-br from-[#5564e8] via-[#5d6be9] to-[#4351cf] text-white shadow-bento">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Workspace
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {onSaveToMyComparison && (
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white border-0"
                  disabled={savedConfirmed}
                  onClick={() => {
                    onSaveToMyComparison();
                    setSavedConfirmed(true);
                  }}
                >
                  {savedConfirmed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Saved to My Comparison
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Save to My Comparison
                    </>
                  )}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="bg-white text-slate-900 border-white hover:bg-slate-100"
                onClick={() => exportOfferCostSheetToPdf(sheet, `${sheet.projectHeader}-quote`)}
              >
                <Download className="h-4 w-4" />
                PDF
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="bg-white/10 text-white border-white/30 hover:bg-white/20"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-1">
            <div className="md:col-span-8 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-blue-100">
                  <Building2 className="h-3.5 w-3.5" />
                  {offer.basicInfo.builderOrSellerName || 'Official Property Quotation'}
                </span>
                {payload.validUntil && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-medium text-amber-100">
                    <Clock className="h-3.5 w-3.5" />
                    Valid Until: {payload.validUntil}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {sheet.projectHeader}
              </h1>

              <p className="text-sm text-blue-100">
                {sheet.unitDetails.join(' • ')}{' '}
                {offer.basicInfo.flatSizeSft > 0
                  ? `• ${formatNumber(offer.basicInfo.flatSizeSft, numberingSystem)} SFT`
                  : ''}
              </p>

              {(payload.customerName || payload.customerMobile) && (
                <div className="inline-flex flex-wrap items-center gap-3 rounded-lg bg-white/10 px-3.5 py-2 text-xs text-blue-50">
                  {payload.customerName && (
                    <span>
                      Prepared for: <strong className="text-white">{payload.customerName}</strong>
                    </span>
                  )}
                  {payload.customerMobile && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {payload.customerMobile}
                    </span>
                  )}
                  {payload.builderTagline && (
                    <span className="text-blue-200">• {payload.builderTagline}</span>
                  )}
                </div>
              )}
            </div>

            <div className="md:col-span-4 rounded-2xl bg-white text-slate-900 p-4 shadow-lg space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  All-Inclusive Estimate
                </span>
                {payload.discountApplied > 0 && (
                  <Badge variant="success">
                    <Sparkles className="h-3 w-3 mr-1" />
                    Saved {fmt(payload.discountApplied)}
                  </Badge>
                )}
              </div>
              <p className="text-2xl sm:text-3xl font-bold tabular-nums text-[#5564e8]">
                {fmt(sheet.grandTotal)}
              </p>
              {sheet.grandTotalRow.strikeValueText && (
                <p className="text-xs text-slate-400 line-through tabular-nums">
                  Original Price: {sheet.grandTotalRow.strikeValueText}
                </p>
              )}
              <p className="text-xs font-medium text-slate-600 tabular-nums pt-1 border-t border-slate-100">
                {sheet.allInclusivePerSftText}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Graphical Body */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 -mt-2 pt-6 space-y-6">
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Graphical Cost Ring */}
          <Card className="lg:col-span-5 bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Visual Cost Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {chartData.length === 0 ? (
                <div className="flex h-52 items-center justify-center rounded-xl bg-slate-50 border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  Enter flat size &amp; price details on this quote to display the visual cost composition breakdown.
                </div>
              ) : (
                <>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {chartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => fmt(Number(v ?? 0))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {chartData.map((d) => (
                      <div key={d.name} className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: d.color }}
                          />
                          {d.name}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900">{fmt(d.value)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Interactive Buyer Cash & Bank Loan Simulator */}
          <Card className="lg:col-span-7 bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#1d4ed8]" />
                Your Down Payment, Bank Loan &amp; Upfront Cash Needed
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="cq-dp-pct" className="font-medium text-slate-600 block">
                    Down Payment (%)
                  </label>
                  <NumericTextInput
                    id="cq-dp-pct"
                    max={100}
                    className="min-h-9"
                    value={downPaymentPct}
                    onValueChange={setDownPaymentPct}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cq-loan-basis" className="font-medium text-slate-600 block">
                    Bank Loan Eligibility Basis
                  </label>
                  <Select
                    id="cq-loan-basis"
                    className="min-h-9 text-xs"
                    value={loanBasis}
                    onChange={(e) =>
                      setLoanBasis(e.target.value as 'basic_a_gst' | 'basic_a' | 'grand_total')
                    }
                  >
                    <option value="basic_a_gst">Eligible Cost (A + GST)</option>
                    <option value="basic_a">Basic Cost (A) only</option>
                    <option value="grand_total">Grand Total (A + B + C + D)</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="text-slate-500 block">{safeDp}% Down Payment</span>
                  <span className="text-base font-bold tabular-nums text-slate-900">
                    {fmt(downPaymentAmt)}
                  </span>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <span className="text-amber-800 block">Unfinanced Reg &amp; C+D</span>
                  <span className="text-base font-bold tabular-nums text-amber-950">
                    +{fmt(unfinancedAmt)}
                  </span>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 col-span-2 sm:col-span-1">
                  <span className="text-blue-800 font-semibold block">Total Cash Needed</span>
                  <span className="text-base font-bold tabular-nums text-blue-950">
                    {fmt(totalCashNeeded)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-emerald-900">
                  Estimated Bank Home Loan ({roundCurrency(100 - safeDp)}% of eligible cost):
                </span>
                <span className="text-lg font-bold tabular-nums text-emerald-800">
                  {fmt(estLoanAmt)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Full Official Formal Cost Sheet */}
        <Card className="bg-white overflow-hidden">
          <CardContent className="p-5 sm:p-8">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Official Itemized Cost Sheet ({sheet.grandTotalRow.label})
            </h2>
            <table className="w-full border-collapse border border-slate-800 text-xs sm:text-sm">
              <tbody>
                {[
                  ...sheet.sectionARows,
                  sheet.subtotalARow,
                  ...sheet.sectionBRows,
                  ...(sheet.subtotalBRow ? [sheet.subtotalBRow] : []),
                  ...(sheet.totalBeforeHandoverRow ? [sheet.totalBeforeHandoverRow] : []),
                  ...sheet.sectionCRows,
                  ...(sheet.subtotalCRow ? [sheet.subtotalCRow] : []),
                  ...(sheet.totalAfterCRow ? [sheet.totalAfterCRow] : []),
                  ...sheet.sectionDRows,
                  ...(sheet.subtotalDRow ? [sheet.subtotalDRow] : []),
                  sheet.grandTotalRow,
                ].map((row) =>
                  row.isSectionBanner ? (
                    <tr key={row.key} className="bg-slate-100 font-semibold text-slate-900">
                      <td colSpan={2} className="border border-slate-800 px-3 py-1.5 text-xs uppercase tracking-wide">
                        {row.label}
                      </td>
                    </tr>
                  ) : (
                    <tr
                      key={row.key}
                      className={
                        row.isGrandTotal
                          ? 'bg-slate-100 font-bold text-slate-950 text-base'
                          : row.isHighlightTotal
                          ? 'bg-blue-50/75 font-bold text-slate-950'
                          : row.isSubtotal
                          ? 'bg-slate-50 font-bold text-slate-900'
                          : 'text-slate-900'
                      }
                    >
                      <td className="border border-slate-800 px-3 py-1.5">{row.label}</td>
                      <td className="border border-slate-800 px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                        <div>{row.valueText}</div>
                        {row.strikeValueText && (
                          <div className="text-[11px] font-normal text-slate-400 line-through">
                            {row.strikeValueText}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>

            {sheet.termsLines.length > 0 && (
              <div className="mt-5 space-y-1 text-xs text-slate-700">
                <p className="font-bold text-slate-900">Notes &amp; Terms:</p>
                {sheet.pleaseNoteLines.map((l, i) => (
                  <p key={`pn-${i}`}>{l}</p>
                ))}
                {sheet.termsLines.map((l, i) => (
                  <p key={`tm-${i}`}>{l}</p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
