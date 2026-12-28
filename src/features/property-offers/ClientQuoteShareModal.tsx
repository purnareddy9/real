import * as React from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { CurrencyCode, NumberingSystem, PropertyOffer } from '@/types/property';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import {
  applyQuoteDiscountToOffer,
  buildShareableQuoteUrl,
  type SharedQuotePayload,
} from '@/services/quoteShareService';
import { formatCurrency } from '@/utils/formatters';
import { Badge, Button, Input, Label, NumericTextInput } from '@/components/ui/primitives';

interface ClientQuoteShareModalProps {
  open: boolean;
  offer: PropertyOffer | null;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onPreviewCustomerQuote: (payload: SharedQuotePayload) => void;
  onClose: () => void;
}

export function ClientQuoteShareModal({
  open,
  offer,
  currency,
  numberingSystem,
  onPreviewCustomerQuote,
  onClose,
}: ClientQuoteShareModalProps) {
  const [customerName, setCustomerName] = React.useState('');
  const [customerMobile, setCustomerMobile] = React.useState('');
  const [builderTagline, setBuilderTagline] = React.useState('');
  const [validUntil, setValidUntil] = React.useState('');
  const [discountPerSft, setDiscountPerSft] = React.useState<number>(0);
  const [flatDiscount, setFlatDiscount] = React.useState<number>(0);
  const [copiedLink, setCopiedLink] = React.useState(false);

  React.useEffect(() => {
    if (!open || !offer) return;
    setCopiedLink(false);
    setDiscountPerSft(0);
    setFlatDiscount(0);
  }, [open, offer?.id]);

  const discountResult = React.useMemo(() => {
    if (!offer) return null;
    return applyQuoteDiscountToOffer(offer, discountPerSft, flatDiscount);
  }, [offer, discountPerSft, flatDiscount]);

  const discountedBreakdown = React.useMemo(() => {
    if (!discountResult) return null;
    return calculatePropertyCost(discountResult.discountedOffer);
  }, [discountResult]);

  const payload = React.useMemo<SharedQuotePayload | null>(() => {
    if (!discountResult) return null;
    return {
      v: 1,
      offer: discountResult.discountedOffer,
      customerName: customerName.trim(),
      customerMobile: customerMobile.trim(),
      builderTagline: builderTagline.trim(),
      validUntil: validUntil.trim(),
      originalRackRatePerSft: discountResult.originalRackRatePerSft,
      discountApplied: discountResult.totalDiscountOnBase,
      currency,
      numberingSystem,
      createdAt: new Date().toISOString(),
    };
  }, [
    discountResult,
    customerName,
    customerMobile,
    builderTagline,
    validUntil,
    currency,
    numberingSystem,
  ]);

  const quoteUrl = React.useMemo(() => {
    if (!payload) return '';
    return buildShareableQuoteUrl(payload);
  }, [payload]);

  if (!open || !offer || !discountResult || !discountedBreakdown || !payload) return null;

  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const displayName = getOfferDisplayName(offer);

  const cleanMobile = customerMobile.replace(/[^\d]/g, '');
  const waNumber = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
  const greetingName = customerName.trim() ? `Hi ${customerName.trim()},` : 'Hello,';
  const unitInfo = [
    offer.basicInfo.projectName || offer.basicInfo.builderOrSellerName,
    offer.basicInfo.configuration,
    offer.basicInfo.flatSizeSft > 0 ? `${offer.basicInfo.flatSizeSft} SFT` : '',
    offer.basicInfo.facing ? `${offer.basicInfo.facing} Facing` : '',
  ]
    .filter(Boolean)
    .join(' • ');

  const waMessage = `${greetingName}\nHere is your live interactive Cost Sheet for *${unitInfo}*:\n• Final Estimated All-In Total: *${fmt(
    discountedBreakdown.totalEstimatedPurchaseCost
  )}*${
    discountResult.totalDiscountOnBase > 0
      ? ` (Special Discount Applied: ${fmt(discountResult.totalDiscountOnBase)})`
      : ''
  }${validUntil.trim() ? `\n• Valid Until: ${validUntil.trim()}` : ''}\n\nOpen interactive breakdown & loan planner:\n${quoteUrl}`;

  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quoteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-quote-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] px-5 py-4 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-blue-200" aria-hidden="true" />
              <h2 id="share-quote-modal-title" className="text-base font-bold truncate">
                Client Quotation &amp; Shareable Link
              </h2>
            </div>
            <p className="text-xs text-blue-100 mt-0.5 truncate">
              Capture buyer details, apply optional negotiated discount, and send live link on WhatsApp — {displayName}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white hover:bg-white/15"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <Label htmlFor="sq-cust-name" className="text-xs flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Customer / Buyer Name
              </Label>
              <Input
                id="sq-cust-name"
                placeholder="e.g. Rajesh Kumar"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="sq-cust-mobile" className="text-xs">
                Mobile / WhatsApp Number
              </Label>
              <Input
                id="sq-cust-mobile"
                placeholder="e.g. 9876543210"
                value={customerMobile}
                onChange={(e) => setCustomerMobile(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="sq-tagline" className="text-xs">
                Builder Brand / Sales Rep Note (Optional)
              </Label>
              <Input
                id="sq-tagline"
                placeholder="e.g. RERA Approved • Prepared by Sales Team"
                value={builderTagline}
                onChange={(e) => setBuilderTagline(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="sq-valid" className="text-xs">
                Quote Valid Until (Optional)
              </Label>
              <Input
                id="sq-valid"
                placeholder="e.g. 30 Dec, 2026 • 6:00 PM"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </div>

          {/* Negotiated Discount Box */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/20 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--status-success)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Live Deal Negotiation / Discount (Reflects with Strike-Through on Link)
              </span>
              {discountResult.totalDiscountOnBase > 0 && (
                <Badge variant="success">
                  Base Discount: {fmt(discountResult.totalDiscountOnBase)}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sq-disc-sft" className="text-xs">
                  Discount per SFT ({currency})
                </Label>
                <NumericTextInput
                  id="sq-disc-sft"
                  placeholder="e.g. 200"
                  value={discountPerSft}
                  onValueChange={setDiscountPerSft}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sq-disc-flat" className="text-xs">
                  Additional Flat Discount ({currency})
                </Label>
                <NumericTextInput
                  id="sq-disc-flat"
                  placeholder="e.g. 100000"
                  value={flatDiscount}
                  onValueChange={setFlatDiscount}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-2.5 text-xs">
              <span className="text-[var(--text-secondary)]">
                Quoted Grand Total on Link:
              </span>
              <span className="text-base font-bold tabular-nums text-[var(--text-primary)]">
                {fmt(discountedBreakdown.totalEstimatedPurchaseCost)}
              </span>
            </div>
          </div>

          {/* Share Actions */}
          <div className="space-y-2">
            <Label htmlFor="sq-url" className="text-xs">
              Shareable Customer Quotation Link
            </Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                id="sq-url"
                readOnly
                value={quoteUrl}
                className="bg-[var(--surface-muted)] text-xs font-mono"
              />
              <Button type="button" variant="outline" onClick={handleCopy} className="shrink-0">
                {copiedLink ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--status-success)]" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Link
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => onPreviewCustomerQuote(payload)}
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Preview Customer Webpage
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white hover:bg-[#065f46] transition-colors"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Send on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
