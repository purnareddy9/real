import * as React from 'react';
import { Calculator, Copy, Edit3, Plus, Printer, Send } from 'lucide-react';
import type {
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import type { SharedQuotePayload } from '@/services/quoteShareService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  Label,
  Select,
} from '@/shared/ui';
import { CostBreakdownPanel } from '@/features/property-offers/CostBreakdownPanel';
import { AdSlot } from '@/features/ads';

const LazyCostSheetPrintModal = React.lazy(() =>
  import('@/features/property-offers/CostSheetPrintModal').then((m) => ({
    default: m.CostSheetPrintModal,
  }))
);

const LazyClientQuoteShareModal = React.lazy(() =>
  import('@/features/property-offers/ClientQuoteShareModal').then((m) => ({
    default: m.ClientQuoteShareModal,
  }))
);

export interface StandaloneCalculatorViewProps {
  offers: PropertyOffer[];
  selectedOfferId: string | null;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  includeOptionalExpensesInTotal: boolean;
  onSelectOffer: (id: string) => void;
  onEditOffer: (id: string) => void;
  onDuplicateOffer: (id: string) => void;
  onAddOffer: () => void;
  onPreviewCustomerQuote?: (payload: SharedQuotePayload) => void;
}

export function StandaloneCalculatorView({
  offers,
  selectedOfferId,
  currency,
  numberingSystem,
  includeOptionalExpensesInTotal,
  onSelectOffer,
  onEditOffer,
  onDuplicateOffer,
  onAddOffer,
  onPreviewCustomerQuote,
}: StandaloneCalculatorViewProps) {
  const [showPrintSheet, setShowPrintSheet] = React.useState(false);
  const [showShareModal, setShowShareModal] = React.useState(false);

  const activeOffer = React.useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? offers[0] ?? null,
    [offers, selectedOfferId]
  );

  const breakdown = React.useMemo(() => {
    if (!activeOffer) return null;
    return calculatePropertyCost(activeOffer, { includeOptionalExpensesInTotal });
  }, [activeOffer, includeOptionalExpensesInTotal]);

  if (!activeOffer || !breakdown) {
    return (
      <Card className="p-10 text-center">
        <Calculator className="mx-auto h-12 w-12 text-[var(--text-muted)]" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          No Property Selected
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Add a property offer first to inspect its 10-step cost breakdown and calculation audit trail.
        </p>
        <div className="mt-5">
          <Button onClick={onAddOffer}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Property Offer
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            — Detailed Cost Sheet Breakdown
          </span>
          <h1 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight text-[var(--brand-navy)] mt-0.5">
            Cost Calculator &amp; <em className="italic text-[var(--brand-primary)]">Audit Trail</em>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Inspect every formula, included-in-quote flag, tax base, and manual override for an offer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowShareModal(true)}>
            <Send className="h-4 w-4" aria-hidden="true" />
            Send Quote Link
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowPrintSheet(true)}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Cost Sheet
          </Button>
          <Button variant="outline" size="sm" onClick={() => onDuplicateOffer(activeOffer.id)}>
            <Copy className="h-4 w-4" aria-hidden="true" />
            Duplicate
          </Button>
          <Button size="sm" onClick={() => onEditOffer(activeOffer.id)}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit Inputs &amp; Rates
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-6 space-y-1.5">
              <Label htmlFor="calc-offer-select">Select Property Offer to Inspect</Label>
              <Select
                id="calc-offer-select"
                value={activeOffer.id}
                onChange={(e) => onSelectOffer(e.target.value)}
              >
                {offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {getOfferDisplayName(o)} ({o.basicInfo.flatSizeSft || 0} SFT)
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-6 flex flex-wrap items-center gap-2">
              <Badge variant={activeOffer.pricingMode === 'all_inclusive' ? 'primary' : 'neutral'}>
                {activeOffer.pricingMode === 'all_inclusive'
                  ? 'All-Inclusive Package'
                  : 'Itemized Pricing'}
              </Badge>
              <Badge variant="neutral">{activeOffer.basicInfo.saleType}</Badge>
              <Badge variant="neutral">
                {activeOffer.basicInfo.configuration || activeOffer.basicInfo.propertyType}
              </Badge>
              {activeOffer.isSample && <Badge variant="warning">Sample Data</Badge>}
            </div>
          </div>
          {activeOffer.basicInfo.notes && (
            <CardDescription className="pt-2">
              Notes: {activeOffer.basicInfo.notes}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="pt-0">
          <CostBreakdownPanel
            offer={activeOffer}
            breakdown={breakdown}
            currency={currency}
            numberingSystem={numberingSystem}
          />
        </CardContent>
      </Card>

      <AdSlot slotId="calculator_results" />

      {showPrintSheet && (
        <React.Suspense fallback={null}>
          <LazyCostSheetPrintModal
            open={showPrintSheet}
            offer={activeOffer}
            breakdown={breakdown}
            currency={currency}
            numberingSystem={numberingSystem}
            includeOptionalExpenses={includeOptionalExpensesInTotal}
            onClose={() => setShowPrintSheet(false)}
          />
        </React.Suspense>
      )}

      {showShareModal && (
        <React.Suspense fallback={null}>
          <LazyClientQuoteShareModal
            open={showShareModal}
            offer={activeOffer}
            currency={currency}
            numberingSystem={numberingSystem}
            onPreviewCustomerQuote={(payload) => {
              setShowShareModal(false);
              onPreviewCustomerQuote?.(payload);
            }}
            onClose={() => setShowShareModal(false)}
          />
        </React.Suspense>
      )}
    </div>
  );
}
