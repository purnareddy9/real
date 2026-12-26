import type { CurrencyCode, NumberingSystem, PropertyOffer } from '@/types/property';
import { roundCurrency } from '@/utils/formatters';

export interface SharedQuotePayload {
  v: 1;
  offer: PropertyOffer;
  customerName: string;
  customerMobile: string;
  builderTagline: string;
  validUntil: string;
  originalRackRatePerSft: number;
  discountApplied: number;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  createdAt: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function applyQuoteDiscountToOffer(
  offer: PropertyOffer,
  discountPerSft: number,
  flatDiscount: number
): { discountedOffer: PropertyOffer; originalRackRatePerSft: number; totalDiscountOnBase: number } {
  const sft = Math.max(0, offer.basicInfo.flatSizeSft || 0);
  const discPerSft = Math.max(0, discountPerSft);
  const discFlat = Math.max(0, flatDiscount);

  if (offer.pricingMode === 'all_inclusive') {
    const pkg = offer.allInclusivePackage.quotedPackagePrice;
    const totalDisc = roundCurrency(discPerSft * sft + discFlat);
    const nextPkg = Math.max(0, roundCurrency(pkg - totalDisc));
    return {
      discountedOffer: {
        ...offer,
        allInclusivePackage: {
          ...offer.allInclusivePackage,
          quotedPackagePrice: nextPkg,
        },
      },
      originalRackRatePerSft: 0,
      totalDiscountOnBase: Math.min(pkg, totalDisc),
    };
  }

  const origRate =
    offer.basicPrice.pricePerSft > 0
      ? offer.basicPrice.pricePerSft
      : sft > 0
      ? roundCurrency(offer.basicPrice.totalBasicPrice / sft)
      : 0;
  const origTotal =
    offer.basicPrice.totalBasicPrice > 0
      ? offer.basicPrice.totalBasicPrice
      : roundCurrency(origRate * sft);

  const totalDisc = roundCurrency(discPerSft * sft + discFlat);
  const nextTotal = Math.max(0, roundCurrency(origTotal - totalDisc));
  const nextRate = sft > 0 ? roundCurrency(nextTotal / sft) : Math.max(0, roundCurrency(origRate - discPerSft));

  return {
    discountedOffer: {
      ...offer,
      basicPrice: {
        ...offer.basicPrice,
        pricePerSft: nextRate,
        totalBasicPrice: nextTotal,
        lastEditedField: 'per_sft',
      },
    },
    originalRackRatePerSft: totalDisc > 0 ? origRate : 0,
    totalDiscountOnBase: Math.min(origTotal, totalDisc),
  };
}

export function encodeSharedQuote(payload: SharedQuotePayload): string {
  return toBase64Url(JSON.stringify(payload));
}

export function decodeSharedQuote(encoded: string): SharedQuotePayload | null {
  try {
    const raw = fromBase64Url(encoded.trim());
    const parsed = JSON.parse(raw) as Partial<SharedQuotePayload>;
    if (!parsed || parsed.v !== 1 || !parsed.offer) return null;
    return parsed as SharedQuotePayload;
  } catch {
    return null;
  }
}

export function buildShareableQuoteUrl(payload: SharedQuotePayload): string {
  const token = encodeSharedQuote(payload);
  if (typeof window === 'undefined') {
    return `?quote=${token}`;
  }
  const url = new URL(window.location.href);
  url.searchParams.set('quote', token);
  return url.toString();
}
