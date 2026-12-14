import { calculatePropertyCost } from '@/engine/costCalculator';
import type {
  CurrencyCode,
  NumberingSystem,
  PropertyCostBreakdown,
  PropertyOffer,
} from '@/types/property';
import { formatCurrency, formatNumber, roundCurrency } from '@/utils/formatters';

export interface CostSheetRow {
  key: string;
  label: string;
  valueText: string;
  strikeValueText?: string;
  isSubtleNote?: boolean;
  isSubtotal?: boolean;
  isGrandTotal?: boolean;
}

export interface CostSheetOptions {
  includeRegistrationInSheet?: boolean;
  includeOptionalExpenses?: boolean;
  groupAdditionalCharges?: boolean;
  originalRackRatePerSft?: number;
  validUntil?: string;
  customTerms?: string;
}

export interface CostSheetData {
  projectHeader: string;
  sellerHeader: string;
  unitDetails: string[];
  sectionARows: CostSheetRow[];
  subtotalARow: CostSheetRow;
  sectionBRows: CostSheetRow[];
  subtotalBRow: CostSheetRow;
  grandTotalRow: CostSheetRow;
  allInclusivePerSftText: string;
  pleaseNoteLines: string[];
  validUntilText: string;
  generatedDateText: string;
  termsLines: string[];
  subtotalA: number;
  subtotalB: number;
  grandTotal: number;
  excludedRegistrationEstimate: number;
}

export function formatFloorOrdinal(floor: number): string {
  if (!Number.isFinite(floor) || floor <= 0) return '';
  const n = Math.round(floor);
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th Floor`;
  switch (n % 10) {
    case 1:
      return `${n}st Floor`;
    case 2:
      return `${n}nd Floor`;
    case 3:
      return `${n}rd Floor`;
    default:
      return `${n}th Floor`;
  }
}

export function buildCostSheetData(
  offer: PropertyOffer,
  breakdown: PropertyCostBreakdown,
  currency: CurrencyCode,
  numberingSystem: NumberingSystem,
  options: CostSheetOptions = {}
): CostSheetData {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const includeReg = options.includeRegistrationInSheet ?? true;
  const includeOptional = options.includeOptionalExpenses ?? true;
  const sft = Math.max(0, offer.basicInfo.flatSizeSft || 0);

  // Optional comparison / rack price calculation when user enters higher strike-through /SFT rate
  const rackRate =
    offer.pricingMode === 'itemized' &&
    typeof options.originalRackRatePerSft === 'number' &&
    options.originalRackRatePerSft > breakdown.effectiveBasicPricePerSft
      ? options.originalRackRatePerSft
      : 0;

  let strikeGrandTotalText: string | undefined;
  let strikeRateText: string | undefined;
  if (rackRate > 0) {
    const rackOffer: PropertyOffer = {
      ...offer,
      basicPrice: {
        ...offer.basicPrice,
        pricePerSft: rackRate,
        totalBasicPrice: sft > 0 ? roundCurrency(sft * rackRate) : offer.basicPrice.totalBasicPrice,
        lastEditedField: 'per_sft',
      },
    };
    const rackBd = calculatePropertyCost(rackOffer, {
      includeOptionalExpensesInTotal: includeOptional,
    });
    const rackRegTotal = roundCurrency(
      rackBd.registration.registrationFee +
        rackBd.registration.stampDuty +
        rackBd.registration.transferCharges
    );
    const rackGrandTotal = includeReg
      ? rackBd.totalEstimatedPurchaseCost
      : Math.max(0, roundCurrency(rackBd.totalEstimatedPurchaseCost - rackRegTotal));
    strikeRateText = fmt(rackRate);
    strikeGrandTotalText = fmt(rackGrandTotal);
  }

  // Unit Header Lines (matching classic builder Cost Sheet block)
  const projectHeader = offer.basicInfo.projectName.trim() || offer.label.trim() || 'Property Cost Sheet';
  const sellerParts = [
    offer.basicInfo.builderOrSellerName.trim(),
    offer.basicInfo.unitNumber.trim() ? `Unit ${offer.basicInfo.unitNumber.trim()}` : '',
    offer.basicInfo.location.trim(),
  ].filter(Boolean);
  const sellerHeader = sellerParts.join(' • ');

  const unitDetails: string[] = [];
  if (offer.basicInfo.configuration.trim()) unitDetails.push(offer.basicInfo.configuration.trim());
  const floorLabel = formatFloorOrdinal(offer.basicInfo.floorNumber);
  if (floorLabel) unitDetails.push(floorLabel);
  if (offer.basicInfo.propertyType.trim()) unitDetails.push(offer.basicInfo.propertyType.trim());
  if (offer.basicInfo.facing.trim()) {
    const f = offer.basicInfo.facing.trim();
    unitDetails.push(f.toLowerCase().includes('facing') ? f : `${f} Facing`);
  }
  if (offer.basicInfo.possessionDate.trim()) {
    unitDetails.push(
      `${offer.basicInfo.saleType} (${offer.basicInfo.possessionDate.trim()})`
    );
  } else if (offer.basicInfo.saleType) {
    unitDetails.push(offer.basicInfo.saleType);
  }

  // Section A Rows
  const sectionARows: CostSheetRow[] = [
    {
      key: 'area',
      label: 'Super Builtup Area in sq.ft.',
      valueText: sft > 0 ? `${formatNumber(sft, numberingSystem)} SFT` : '—',
    },
  ];

  if (offer.pricingMode === 'all_inclusive') {
    sectionARows.push({
      key: 'package-price',
      label: 'Quoted All-Inclusive Package Price',
      valueText: fmt(breakdown.quotedPackagePrice),
    });
    if (breakdown.impliedPackage) {
      sectionARows.push({
        key: 'implied-base',
        label: 'Implied Net Base Cost (Excl. Included Items)',
        valueText: `${fmt(breakdown.impliedPackage.impliedBasicPrice)} (${fmt(
          breakdown.impliedPackage.impliedBasicPricePerSft
        )}/SFT)`,
        isSubtleNote: true,
      });
    }
  } else {
    sectionARows.push({
      key: 'base-rate',
      label: 'Base Rate (per sq.ft.)',
      valueText: fmt(breakdown.effectiveBasicPricePerSft),
      strikeValueText: strikeRateText,
    });
    sectionARows.push({
      key: 'basic-cost',
      label: 'Basic Cost',
      valueText: fmt(breakdown.basicPrice),
    });
  }

  if (offer.floorRise.applicable || breakdown.floorRise.includedInPackage) {
    sectionARows.push({
      key: 'floor-rise',
      label: `Floor Rise Charges (${breakdown.floorRise.explanation})`,
      valueText: breakdown.floorRise.includedInPackage
        ? 'Included in Package'
        : fmt(breakdown.floorRise.amount),
    });
  }

  if (offer.facingCharges.applicable || breakdown.facingCharges.includedInPackage) {
    const facingPrefix = offer.basicInfo.facing ? `${offer.basicInfo.facing} ` : '';
    sectionARows.push({
      key: 'facing-charges',
      label: `${facingPrefix}Facing Charges (${breakdown.facingCharges.explanation})`,
      valueText: breakdown.facingCharges.includedInPackage
        ? 'Included in Package'
        : fmt(breakdown.facingCharges.amount),
    });
  }

  const ap = offer.amenitiesAndParking;
  const combineParkingWithAmenities =
    ap.amenities.inclusion === 'additional' &&
    ap.coveredCarParking.inclusion === 'included' &&
    ap.coveredCarParking.amount === 0;

  if (ap.amenities.inclusion !== 'not_applicable') {
    sectionARows.push({
      key: 'amenities',
      label: combineParkingWithAmenities
        ? 'Amenities Charges (Incl. Car Parking)'
        : 'Amenities Charges',
      valueText:
        ap.amenities.inclusion === 'included'
          ? ap.amenities.amount > 0
            ? `Included (${fmt(ap.amenities.amount)} ref)`
            : 'Included'
          : fmt(ap.amenities.amount),
    });
  }

  if (!combineParkingWithAmenities && ap.coveredCarParking.inclusion !== 'not_applicable') {
    sectionARows.push({
      key: 'covered-parking',
      label: 'Covered Car Parking',
      valueText:
        ap.coveredCarParking.inclusion === 'included'
          ? ap.coveredCarParking.amount > 0
            ? `Included (${fmt(ap.coveredCarParking.amount)} ref)`
            : 'Included'
          : fmt(ap.coveredCarParking.amount),
    });
  }

  if (ap.additionalParking.inclusion !== 'not_applicable') {
    sectionARows.push({
      key: 'additional-parking',
      label: 'Additional Parking',
      valueText:
        ap.additionalParking.inclusion === 'included'
          ? 'Included'
          : fmt(ap.additionalParking.amount),
    });
  }

  if (ap.clubhouse.inclusion !== 'not_applicable') {
    sectionARows.push({
      key: 'clubhouse',
      label: 'Clubhouse Charges',
      valueText:
        ap.clubhouse.inclusion === 'included' ? 'Included' : fmt(ap.clubhouse.amount),
    });
  }

  if (ap.otherFacilities.inclusion !== 'not_applicable') {
    sectionARows.push({
      key: 'other-facilities',
      label: 'Other Facilities',
      valueText:
        ap.otherFacilities.inclusion === 'included'
          ? 'Included'
          : fmt(ap.otherFacilities.amount),
    });
  }

  const baseAnchorA =
    offer.pricingMode === 'all_inclusive' ? breakdown.quotedPackagePrice : breakdown.basicPrice;
  const subtotalA = roundCurrency(
    baseAnchorA +
      breakdown.floorRise.amount +
      breakdown.facingCharges.amount +
      breakdown.amenities.totalAdded +
      breakdown.parking.totalAdded
  );

  const subtotalARow: CostSheetRow = {
    key: 'subtotal-a',
    label: offer.pricingMode === 'all_inclusive' ? 'Package Total (A)' : 'Basic Cost (A)',
    valueText: fmt(subtotalA),
    isSubtotal: true,
  };

  // Section B Rows (Taxes, Registration & Other Handover Expenses)
  const sectionBRows: CostSheetRow[] = [];
  let subtotalB = 0;

  if (offer.gst.applicable || breakdown.gst.includedInPackage) {
    sectionBRows.push({
      key: 'gst',
      label: `GST (${breakdown.gst.explanation})`,
      valueText: breakdown.gst.includedInPackage ? 'Included' : fmt(breakdown.gst.amount),
    });
    subtotalB += breakdown.gst.amount;
  }

  const countedRegOnly = roundCurrency(
    breakdown.registration.registrationFee +
      breakdown.registration.stampDuty +
      breakdown.registration.transferCharges
  );

  if (includeReg && (offer.registration.applicable || breakdown.registration.includedInPackage)) {
    const regPctSum = roundCurrency(
      (offer.registration.registrationPercentage || 0) +
        (offer.registration.stampDutyUsePercentage ? offer.registration.stampDutyPercentage || 0 : 0)
    );
    sectionBRows.push({
      key: 'registration',
      label: breakdown.registration.includedInPackage
        ? `Registration & Stamp Duty (${regPctSum}% ref)`
        : `Registration & Stamp Duty (${breakdown.registration.explanation})`,
      valueText: breakdown.registration.includedInPackage ? 'Included' : fmt(countedRegOnly),
    });
    subtotalB += countedRegOnly;
  }

  breakdown.customTaxes.items.forEach((tax) => {
    if (!tax.applicable) return;
    sectionBRows.push({
      key: `custom-tax-${tax.id}`,
      label: `${tax.name}`,
      valueText: tax.includedInQuotedPrice ? 'Included' : fmt(tax.countedAmount),
    });
    subtotalB += tax.countedAmount;
  });

  const activeExpenses = breakdown.otherExpenses.items.filter(
    (exp) => exp.applicable && (includeOptional || exp.requirement === 'mandatory')
  );

  const additionalChargesTotal = roundCurrency(
    activeExpenses.reduce(
      (sum, exp) => sum + (exp.countedInTotal && !exp.includedInQuotedPrice ? exp.amount : 0),
      0
    )
  );

  if (activeExpenses.length > 0) {
    if (options.groupAdditionalCharges) {
      sectionBRows.push({
        key: 'additional-charges-grouped',
        label: 'Additional Charges',
        valueText: fmt(additionalChargesTotal),
      });
    } else {
      if (activeExpenses.length > 1) {
        sectionBRows.push({
          key: 'additional-charges-header',
          label: 'Additional Charges (Breakdown)',
          valueText: fmt(additionalChargesTotal),
          isSubtleNote: true,
        });
      }
      activeExpenses.forEach((exp) => {
        const calcType = exp.calculationType ?? 'fixed';
        let rateFormula = '';
        if (calcType === 'per_sft') {
          rateFormula = `${fmt(exp.ratePerSft ?? 0)} per sq.ft. × ${formatNumber(
            sft,
            numberingSystem
          )} SFT`;
        } else if (calcType === 'per_sft_months') {
          rateFormula = `${fmt(exp.ratePerSft ?? 0)}/SFT × ${exp.months ?? 0} months × ${formatNumber(
            sft,
            numberingSystem
          )} SFT`;
        }
        const descParts = [rateFormula, exp.notes?.trim()].filter(Boolean);
        const prefix = activeExpenses.length > 1 ? '• ' : '';
        sectionBRows.push({
          key: `expense-${exp.id}`,
          label: `${prefix}${exp.name}${descParts.length > 0 ? ` (${descParts.join(' • ')})` : ''}`,
          valueText: exp.includedInQuotedPrice ? 'Included' : fmt(exp.amount),
        });
      });
    }
    subtotalB += additionalChargesTotal;
  }

  subtotalB = roundCurrency(subtotalB);
  const subtotalBRow: CostSheetRow = {
    key: 'subtotal-b',
    label: 'Total (B)',
    valueText: fmt(subtotalB),
    isSubtotal: true,
  };

  const grandTotal = roundCurrency(subtotalA + subtotalB);
  const grandTotalPerSft = sft > 0 ? roundCurrency(grandTotal / sft) : 0;

  const grandTotalRow: CostSheetRow = {
    key: 'grand-total',
    label: 'Grand Total (A+B)',
    valueText: fmt(grandTotal),
    strikeValueText: strikeGrandTotalText,
    isGrandTotal: true,
  };

  const pleaseNoteLines: string[] = ['*1 Square meter = 10.76 sft'];
  if (breakdown.uds.hasUdsData) {
    pleaseNoteLines.push(
      `*Undivided Share (UDS): ${breakdown.uds.udsSqYds} Sq.Yds (${breakdown.uds.udsSft} SFT)${
        breakdown.uds.landValue > 0 ? ` — Est. Land Value: ${fmt(breakdown.uds.landValue)}` : ''
      }`
    );
  }

  const termsLines: string[] = [];
  if (!includeReg && countedRegOnly > 0) {
    termsLines.push(
      `*Registration charges and stamp duty are as per actuals (Est. ${fmt(countedRegOnly)} excluded from Total B above).`
    );
  } else if (!offer.registration.applicable && !breakdown.registration.includedInPackage) {
    termsLines.push('*Registration charges and stamp duty are as per actuals.');
  }

  if (offer.basicInfo.notes.trim()) {
    termsLines.push(`*${offer.basicInfo.notes.trim()}`);
  }

  // Note excluded inactive handover expenses if user left any as notes
  const inactiveExpenses = offer.additionalExpenses.filter((e) => !e.applicable && e.amount > 0);
  inactiveExpenses.forEach((exp) => {
    termsLines.push(`*${exp.name} (${fmt(exp.amount)}) is marked as payable separately / not applicable in total.`);
  });

  if (options.customTerms?.trim()) {
    options.customTerms
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        termsLines.push(line.startsWith('*') ? line : `*${line}`);
      });
  }

  if (breakdown.isEstimated) {
    termsLines.push(
      '*Calculated taxes and rate-derived amounts are estimates. Verify official cost sheet prior to booking.'
    );
  }

  return {
    projectHeader,
    sellerHeader,
    unitDetails,
    sectionARows,
    subtotalARow,
    sectionBRows,
    subtotalBRow,
    grandTotalRow,
    allInclusivePerSftText:
      sft > 0 ? `All-Inclusive Effective Rate: ${fmt(grandTotalPerSft)} / SFT` : '',
    pleaseNoteLines,
    validUntilText: options.validUntil?.trim()
      ? `This quote is valid until: ${options.validUntil.trim()}`
      : '',
    generatedDateText: `Generated on ${new Date().toLocaleDateString()}`,
    termsLines,
    subtotalA,
    subtotalB,
    grandTotal,
    excludedRegistrationEstimate: includeReg ? 0 : countedRegOnly,
  };
}
