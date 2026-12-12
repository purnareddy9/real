import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import { calculatePropertyCost } from '@/engine/costCalculator';
import {
  downloadCsvTemplate,
  importDataFromText,
  type CsvImportResult,
} from '@/services/csvImportService';
import { formatCurrency, formatNumber } from '@/utils/formatters';
import { Badge, Button, Textarea } from '@/components/ui/primitives';

interface ImportCsvModalProps {
  open: boolean;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onClose: () => void;
  onImportResult: (result: CsvImportResult, replaceExisting: boolean) => void;
}

export function ImportCsvModal({
  open,
  currency,
  numberingSystem,
  onClose,
  onImportResult,
}: ImportCsvModalProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const titleId = React.useId();

  const [fileName, setFileName] = React.useState('');
  const [rawText, setRawText] = React.useState('');
  const [replaceExisting, setReplaceExisting] = React.useState(false);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const resetAndClose = () => {
    setFileName('');
    setRawText('');
    setReplaceExisting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const parseResult: CsvImportResult | null = React.useMemo(() => {
    if (!rawText.trim()) return null;
    return importDataFromText(rawText);
  }, [rawText]);

  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);

  const handleConfirmImport = () => {
    if (!parseResult || parseResult.offers.length === 0) return;
    onImportResult(parseResult, replaceExisting);
    resetAndClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={resetAndClose}
      closedby="closerequest"
      className="max-w-[min(95vw,48rem)]!"
    >
      <div className="p-4 sm:p-6 space-y-4 max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[var(--brand-primary)]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id={titleId} className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                Import Property Offers (CSV / Backup)
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Upload an exported CSV / JSON backup from another tab, or paste copied data below.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={resetAndClose}
            aria-label="Close import modal"
            className="shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Upload & Template Controls */}
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={handleFileChange}
                className="sr-only"
                id="csv-file-upload"
              />
              <Button
                type="button"
                variant="default"
                size="sm"
                className="min-h-10"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Choose CSV / JSON File
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                onClick={downloadCsvTemplate}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Sample CSV
              </Button>
            </div>
            {fileName && (
              <span className="text-xs font-medium text-[var(--status-success)] truncate max-w-full">
                Loaded: {fileName}
              </span>
            )}
          </div>

          <div>
            <label
              htmlFor="csv-paste-input"
              className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
            >
              Or paste exported CSV / JSON text copied from another tab:
            </label>
            <Textarea
              id="csv-paste-input"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste copied CSV or JSON data here, or choose a file above..."
              className="font-mono text-xs bg-[var(--surface-card)]"
            />
          </div>
        </div>

        {/* Parse Errors */}
        {parseResult && parseResult.errors.length > 0 && (
          <div className="rounded-lg border border-rose-300 bg-[var(--status-danger-bg)] p-3 text-xs sm:text-sm text-[var(--status-danger)] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>{parseResult.errors.join(' ')}</div>
          </div>
        )}

        {/* Parse Warnings */}
        {parseResult && parseResult.warnings.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)] space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Notes on imported rows:
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[var(--text-primary)]">
              {parseResult.warnings.slice(0, 5).map((w, idx) => (
                <li key={idx}>
                  Row {w.rowNumber} ({w.offerName}): {w.message}
                </li>
              ))}
              {parseResult.warnings.length > 5 && (
                <li>+{parseResult.warnings.length - 5} more warning(s)</li>
              )}
            </ul>
          </div>
        )}

        {/* Parsed Preview */}
        {parseResult && parseResult.offers.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--status-success)]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Ready to import {parseResult.offers.length} property offer(s)
                {parseResult.comparisons && parseResult.comparisons.length > 0
                  ? ` + ${parseResult.comparisons.length} saved group(s)`
                  : ''}
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)]"
                />
                Replace existing offers instead of appending
              </label>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Offer / Seller</th>
                    <th className="px-3 py-2 font-semibold">Mode</th>
                    <th className="px-3 py-2 text-right font-semibold">SFT</th>
                    <th className="px-3 py-2 text-right font-semibold">Base / Pkg</th>
                    <th className="px-3 py-2 text-right font-semibold">Est. Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {parseResult.offers.map((offer) => {
                    const breakdown = calculatePropertyCost(offer);
                    const baseOrPkg =
                      offer.pricingMode === 'all_inclusive'
                        ? breakdown.quotedPackagePrice
                        : breakdown.basicPrice;

                    return (
                      <tr key={offer.id}>
                        <td className="px-3 py-2 font-medium text-[var(--text-primary)]">
                          {offer.label || offer.basicInfo.builderOrSellerName || 'Imported Offer'}
                          {offer.basicInfo.projectName && (
                            <span className="block text-[11px] font-normal text-[var(--text-muted)]">
                              {offer.basicInfo.projectName}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={offer.pricingMode === 'all_inclusive' ? 'primary' : 'neutral'}
                          >
                            {offer.pricingMode === 'all_inclusive' ? 'All-Inclusive' : 'Itemized'}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {offer.basicInfo.flatSizeSft > 0
                            ? formatNumber(offer.basicInfo.flatSizeSft, numberingSystem)
                            : '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {fmt(baseOrPkg)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {fmt(breakdown.totalEstimatedPurchaseCost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <Button type="button" variant="outline" size="sm" onClick={resetAndClose} className="min-h-10">
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="min-h-10"
            disabled={!parseResult || parseResult.offers.length === 0}
            onClick={handleConfirmImport}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {parseResult && parseResult.offers.length > 0
              ? `Import ${parseResult.offers.length} Offer${parseResult.offers.length === 1 ? '' : 's'}`
              : 'Import Offers'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
