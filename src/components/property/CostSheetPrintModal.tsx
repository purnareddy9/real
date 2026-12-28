import * as React from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import type {
  CurrencyCode,
  NumberingSystem,
  PropertyCostBreakdown,
  PropertyOffer,
} from '@/types/property';
import {
  buildCostSheetData,
  type CostSheetData,
  type CostSheetRow,
  type DownPaymentBasis,
} from '@/services/costSheetBuilder';
import { exportOfferCostSheetToPdf } from '@/services/exportService';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { Button, Input, Label, NumericTextInput, Select } from '@/components/ui/primitives';

interface CostSheetPrintModalProps {
  open: boolean;
  offer: PropertyOffer | null;
  breakdown: PropertyCostBreakdown | null;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  includeOptionalExpenses?: boolean;
  onClose: () => void;
}

function CostSheetRowTr({ row }: { row: CostSheetRow }) {
  if (row.isSectionBanner) {
    return (
      <tr className="bg-slate-100 text-slate-900 font-semibold">
        <td colSpan={2} className="border border-slate-800 px-3 py-1.5 text-xs uppercase tracking-wide">
          {row.label}
        </td>
      </tr>
    );
  }

  const rowClass = row.isGrandTotal
    ? 'bg-slate-100 font-bold text-slate-950'
    : row.isHighlightTotal
    ? 'bg-blue-50/75 font-bold text-slate-950'
    : row.isSubtotal
    ? 'bg-slate-50/80 font-bold text-slate-900'
    : row.isSubtleNote
    ? 'text-slate-600'
    : 'text-slate-900';

  const labelSize = row.isGrandTotal
    ? 'text-base sm:text-lg'
    : row.isHighlightTotal || row.isSubtotal
    ? 'text-sm font-bold'
    : row.isSubtleNote
    ? 'text-xs'
    : 'text-xs sm:text-sm';

  const valueSize = row.isGrandTotal
    ? 'text-base sm:text-lg'
    : row.isHighlightTotal || row.isSubtotal
    ? 'text-sm font-bold'
    : row.isSubtleNote
    ? 'text-xs'
    : 'text-xs sm:text-sm';

  return (
    <tr className={rowClass}>
      <td className={`border border-slate-800 px-3 py-1.5 align-top ${labelSize}`}>
        {row.label}
      </td>
      <td className={`border border-slate-800 px-3 py-1.5 text-right tabular-nums align-top whitespace-nowrap ${valueSize}`}>
        <div>{row.valueText}</div>
        {row.strikeValueText && (
          <div className="text-[11px] font-normal text-slate-500 line-through">
            {row.strikeValueText}
          </div>
        )}
      </td>
    </tr>
  );
}

function CostSheetPaper({ sheet }: { sheet: CostSheetData }) {
  return (
    <div className="bg-white text-slate-900 p-6 sm:p-8 mx-auto max-w-[760px] font-sans">
      {/* Header Title & Unit Block */}
      <div className="mb-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-base font-bold text-slate-950 tracking-tight">
            {sheet.projectHeader}
          </h3>
          {sheet.sellerHeader && (
            <span className="text-xs font-medium text-slate-600">
              {sheet.sellerHeader}
            </span>
          )}
        </div>

        {sheet.unitDetails.length > 0 && (
          <div className="pt-1 space-y-0.5 text-sm sm:text-[15px] leading-snug text-slate-900 font-medium">
            {sheet.unitDetails.map((line, idx) => (
              <div key={idx}>{line}</div>
            ))}
          </div>
        )}
      </div>

      {/* Main Bordered 2-Column Cost Table */}
      <table className="w-full border-collapse border border-slate-800">
        <tbody>
          {sheet.sectionARows.map((row) => (
            <CostSheetRowTr key={row.key} row={row} />
          ))}
          <CostSheetRowTr row={sheet.subtotalARow} />
          {sheet.sectionBRows.map((row) => (
            <CostSheetRowTr key={row.key} row={row} />
          ))}
          {sheet.subtotalBRow && <CostSheetRowTr row={sheet.subtotalBRow} />}
          {sheet.totalBeforeHandoverRow && <CostSheetRowTr row={sheet.totalBeforeHandoverRow} />}
          {sheet.sectionCRows.map((row) => (
            <CostSheetRowTr key={row.key} row={row} />
          ))}
          {sheet.subtotalCRow && <CostSheetRowTr row={sheet.subtotalCRow} />}
          {sheet.totalAfterCRow && <CostSheetRowTr row={sheet.totalAfterCRow} />}
          {sheet.sectionDRows.map((row) => (
            <CostSheetRowTr key={row.key} row={row} />
          ))}
          {sheet.subtotalDRow && <CostSheetRowTr row={sheet.subtotalDRow} />}
          <CostSheetRowTr row={sheet.grandTotalRow} />
        </tbody>
      </table>

      {sheet.downPaymentRows.length > 0 && (
        <table className="w-full border-collapse border border-slate-800 mt-4">
          <tbody>
            {sheet.downPaymentRows.map((row) => (
              <CostSheetRowTr key={row.key} row={row} />
            ))}
          </tbody>
        </table>
      )}

      {sheet.allInclusivePerSftText && (
        <p className="mt-2 text-right text-xs font-semibold text-slate-700 tabular-nums">
          {sheet.allInclusivePerSftText}
        </p>
      )}

      {/* Notes & Terms Footer */}
      <div className="mt-6 space-y-3 text-xs text-slate-800">
        <div className="space-y-1">
          <p className="font-bold text-slate-950">Please Note:-</p>
          {sheet.pleaseNoteLines.map((line, idx) => (
            <p key={idx} className="leading-relaxed">
              {line}
            </p>
          ))}
        </div>

        {sheet.validUntilText && (
          <p className="font-semibold text-slate-900 pt-1">{sheet.validUntilText}</p>
        )}

        {sheet.termsLines.length > 0 && (
          <div className="space-y-1 pt-1">
            <p className="font-bold text-slate-950">Terms &amp; Conditions:</p>
            {sheet.termsLines.map((line, idx) => (
              <p key={idx} className="leading-relaxed">
                {line}
              </p>
            ))}
          </div>
        )}

        <p className="pt-2 text-[11px] text-slate-500">{sheet.generatedDateText}</p>
      </div>
    </div>
  );
}

export function CostSheetPrintModal({
  open,
  offer,
  breakdown,
  currency,
  numberingSystem,
  includeOptionalExpenses = true,
  onClose,
}: CostSheetPrintModalProps) {
  const [includeRegInSheet, setIncludeRegInSheet] = React.useState(true);
  const [groupAdditionalCharges, setGroupAdditionalCharges] = React.useState(false);
  const [showDownPaymentInSheet, setShowDownPaymentInSheet] = React.useState(true);
  const [downPaymentPercent, setDownPaymentPercent] = React.useState<number>(20);
  const [downPaymentBasis, setDownPaymentBasis] =
    React.useState<DownPaymentBasis>('a_gst_corpus_maint');
  const [rackRatePerSft, setRackRatePerSft] = React.useState<number>(0);
  const [validUntil, setValidUntil] = React.useState<string>('');
  const [customTerms, setCustomTerms] = React.useState<string>('');

  React.useEffect(() => {
    if (!open || !offer) return;
    setIncludeRegInSheet(offer.registration.applicable || Boolean(breakdown?.registration.includedInPackage));
    setRackRatePerSft(0);
  }, [open, offer?.id]);

  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const sheetData = React.useMemo(() => {
    if (!offer || !breakdown) return null;
    return buildCostSheetData(offer, breakdown, currency, numberingSystem, {
      includeRegistrationInSheet: includeRegInSheet,
      includeOptionalExpenses,
      groupAdditionalCharges,
      showDownPaymentInSheet,
      downPaymentPercent,
      downPaymentBasis,
      originalRackRatePerSft: rackRatePerSft,
      validUntil,
      customTerms,
    });
  }, [
    offer,
    breakdown,
    currency,
    numberingSystem,
    includeRegInSheet,
    includeOptionalExpenses,
    groupAdditionalCharges,
    showDownPaymentInSheet,
    downPaymentPercent,
    downPaymentBasis,
    rackRatePerSft,
    validUntil,
    customTerms,
  ]);

  if (!open || !offer || !breakdown || !sheetData) return null;

  const displayName = getOfferDisplayName(offer);

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cost-sheet-modal-title"
      >
        <div className="w-full max-w-4xl rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Modal Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 bg-[var(--surface-elevated)]">
            <div className="min-w-0">
              <h2
                id="cost-sheet-modal-title"
                className="text-base font-bold text-[var(--text-primary)] truncate"
              >
                Printable Cost Sheet — {displayName}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Review layout or customize optional print notes before printing or downloading PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print / Save PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportOfferCostSheetToPdf(sheetData, `${displayName}-cost-sheet`)}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={onClose}
                aria-label="Close cost sheet preview"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Print Customization Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 border-b border-[var(--border-subtle)] px-4 py-3 bg-[var(--surface-canvas)] text-xs">
            <div className="space-y-1">
              <Label htmlFor="cs-dp-pct" className="text-xs">
                Down Payment (%)
              </Label>
              <NumericTextInput
                id="cs-dp-pct"
                max={100}
                className="min-h-8 text-xs"
                value={downPaymentPercent}
                onValueChange={setDownPaymentPercent}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cs-dp-basis" className="text-xs">
                Down Payment Basis
              </Label>
              <Select
                id="cs-dp-basis"
                className="min-h-8 py-1 text-xs"
                value={downPaymentBasis}
                onChange={(e) => setDownPaymentBasis(e.target.value as DownPaymentBasis)}
              >
                <option value="a_gst_corpus_maint">A + GST + Corpus + Maint.</option>
                <option value="basic_a_gst">A + GST (Excl. Corpus/Maint.)</option>
                <option value="basic_a">Basic Cost (A) only</option>
                <option value="a_gst_c">A + GST + Sec C (Incl. Doc Fee)</option>
                <option value="total_a_b">Total (A + B)</option>
                <option value="total_a_b_c">Total (A + B + C)</option>
                <option value="grand_total">Grand Total (A + B + C + D)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="cs-rack-rate" className="text-xs">
                Strike-Through Rate / SFT
              </Label>
              <NumericTextInput
                id="cs-rack-rate"
                placeholder="e.g. 7600"
                className="min-h-8 text-xs"
                value={rackRatePerSft}
                onValueChange={setRackRatePerSft}
                disabled={offer.pricingMode !== 'itemized'}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cs-valid-until" className="text-xs">
                Quote Valid Until
              </Label>
              <Input
                id="cs-valid-until"
                placeholder="e.g. 17 December, 2026"
                className="min-h-8 text-xs"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cs-custom-terms" className="text-xs">
                Extra Terms Line
              </Label>
              <Input
                id="cs-custom-terms"
                placeholder="e.g. Water charges ₹50,000"
                className="min-h-8 text-xs"
                value={customTerms}
                onChange={(e) => setCustomTerms(e.target.value)}
              />
            </div>
            <div className="flex flex-col justify-end gap-1 pb-0.5">
              <label className="flex items-center gap-2 cursor-pointer font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={showDownPaymentInSheet}
                  onChange={(e) => setShowDownPaymentInSheet(e.target.checked)}
                />
                <span>Show Down Payment</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={includeRegInSheet}
                  onChange={(e) => setIncludeRegInSheet(e.target.checked)}
                />
                <span>Include Reg in (B)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={groupAdditionalCharges}
                  onChange={(e) => setGroupAdditionalCharges(e.target.checked)}
                />
                <span>Combine C/D 1 line</span>
              </label>
            </div>
          </div>

          {/* Scrollable Paper Preview */}
          <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
            <div className="rounded border border-slate-300 shadow-sm overflow-hidden bg-white">
              <CostSheetPaper sheet={sheetData} />
            </div>
          </div>
        </div>
      </div>

      {/* Portal Print Target: visible ONLY during @media print */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="cost-sheet-print-root" className="hidden print:block">
            <CostSheetPaper sheet={sheetData} />
          </div>,
          document.body
        )}
    </>
  );
}
