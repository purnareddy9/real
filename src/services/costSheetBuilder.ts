import { calculatePropertyCost } from '@/engine/costCalculator';
import { computeOfferLoanEligibleBreakdown } from '@/engine/loanCalculator';
import type {
  AdditionalExpense,
  CurrencyCode,
  ExpenseCostSheetSection,
  NumberingSystem,
  PropertyCostBreakdown,
  PropertyOffer,
} from '@/types/property';
import { formatCurrency, formatNumber, roundCurrency } from '@/utils/formatters';

export function resolveExpenseCostSheetSection(exp: {
  name?: string;
  category?: string;
  costSheetSection?: ExpenseCostSheetSection;
}): ExpenseCostSheetSection {
  if (exp.costSheetSection === 'section_c' || exp.costSheetSection === 'section_d') {
    return exp.costSheetSection;
  }
  if (exp.category === 'Utilities & Connections') return 'section_d';
  const nameLower = (exp.name || '').toLowerCase();
  if (/(water|manjeera|majeera|electric|power|transformer|gas|meter)/.test(nameLower)) {
    return 'section_d';
  }
  return 'section_c';
}

export interface CostSheetRow {
  key: string;
  label: string;
  valueText: string;
  strikeValueText?: string;
  isSubtleNote?: boolean;
  isSectionBanner?: boolean;
  isHighlightTotal?: boolean;
  isSubtotal?: boolean;
  isGrandTotal?: boolean;
}

export type DownPaymentBasis =
  | 'a_gst_corpus_maint'
  | 'basic_a_gst'
  | 'basic_a'
  | 'a_gst_c'
  | 'total_a_b'
  | 'total_a_b_c'
  | 'grand_total';

export interface CostSheetOptions {
  includeRegistrationInSheet?: boolean;
  includeOptionalExpenses?: boolean;
  groupAdditionalCharges?: boolean;
  showDownPaymentInSheet?: boolean;
  downPaymentPercent?: number;
  downPaymentBasis?: DownPaymentBasis;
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
  subtotalBRow: CostSheetRow | null;
  totalBeforeHandoverRow: CostSheetRow | null;
  sectionCRows: CostSheetRow[];
  subtotalCRow: CostSheetRow | null;
  totalAfterCRow: CostSheetRow | null;
  sectionDRows: CostSheetRow[];
  subtotalDRow: CostSheetRow | null;
  grandTotalRow: CostSheetRow;
  downPaymentRows: CostSheetRow[];
  downPaymentAmount: number;
  remainingAmount: number;
  allInclusivePerSftText: string;
  pleaseNoteLines: string[];
  validUntilText: string;
  generatedDateText: string;
  termsLines: string[];
  subtotalA: number;
  subtotalB: number;
  totalBeforeHandover: number;
  subtotalC: number;
  totalAfterC: number;
  subtotalD: number;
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

  // Section B Rows (Taxes & Registration)
  const sectionBRows: CostSheetRow[] = [];
  let subtotalB = 0;

  if (offer.gst.applicable || breakdown.gst.includedInPackage) {
    const gstBaseFmt =
      breakdown.gst.taxableBase > 0 ? ` on ${fmt(breakdown.gst.taxableBase)}` : '';
    const gstLabel = breakdown.gst.includedInPackage
      ? `GST (${offer.gst.percentage}% ref)`
      : offer.taxMode === 'detailed' && offer.gst.calculationMethod === 'manual'
      ? 'GST (Manual Amount)'
      : `GST (${offer.gst.percentage}%${gstBaseFmt})`;
    sectionBRows.push({
      key: 'gst',
      label: gstLabel,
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
    const regBaseFmt =
      breakdown.registration.taxableBase > 0
        ? ` on ${fmt(breakdown.registration.taxableBase)}`
        : '';
    sectionBRows.push({
      key: 'registration',
      label: breakdown.registration.includedInPackage
        ? `Registration & Stamp Duty (${regPctSum}% ref)`
        : offer.taxMode === 'detailed' && offer.registration.calculationMethod === 'manual'
        ? 'Registration & Stamp Duty (Manual)'
        : `Registration & Stamp Duty (${regPctSum}%${regBaseFmt})`,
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

  subtotalB = roundCurrency(subtotalB);
  const subtotalBRow: CostSheetRow | null =
    sectionBRows.length > 0
      ? {
          key: 'subtotal-b',
          label: 'Total Taxes & Registration (B)',
          valueText: fmt(subtotalB),
          isSubtotal: true,
        }
      : null;

  const totalBeforeHandover = roundCurrency(subtotalA + subtotalB);

  // Split Additional / Handover Expenses cleanly into Section C (Corpus/Maint/Doc) and Section D (Water/Utilities)
  const activeExpenses = breakdown.otherExpenses.items.filter(
    (exp) => exp.applicable && (includeOptional || exp.requirement === 'mandatory')
  );

  const sectionCExpenses = activeExpenses.filter(
    (exp) => resolveExpenseCostSheetSection(exp) === 'section_c'
  );
  const sectionDExpenses = activeExpenses.filter(
    (exp) => resolveExpenseCostSheetSection(exp) === 'section_d'
  );

  const sumCounted = (list: typeof activeExpenses) =>
    roundCurrency(
      list.reduce(
        (sum, exp) => sum + (exp.countedInTotal && !exp.includedInQuotedPrice ? exp.amount : 0),
        0
      )
    );

  const formatExpenseRow = (
    exp: AdditionalExpense & { countedInTotal: boolean }
  ): CostSheetRow => {
    const calcType = exp.calculationType ?? 'fixed';
    let rateFormula = '';
    if (calcType === 'per_sft') {
      rateFormula = `${fmt(exp.ratePerSft ?? 0)}/SFT × ${formatNumber(
        sft,
        numberingSystem
      )} SFT`;
    } else if (calcType === 'per_sft_months') {
      rateFormula = `${fmt(exp.ratePerSft ?? 0)}/SFT × ${exp.months ?? 0} mo × ${formatNumber(
        sft,
        numberingSystem
      )} SFT`;
    }
    const descParts = [rateFormula, exp.notes?.trim()].filter(Boolean);
    return {
      key: `expense-${exp.id}`,
      label: `${exp.name}${descParts.length > 0 ? ` (${descParts.join(' • ')})` : ''}`,
      valueText: exp.includedInQuotedPrice ? 'Included' : fmt(exp.amount),
    };
  };

  const subtotalC = sumCounted(sectionCExpenses);
  const subtotalD = sumCounted(sectionDExpenses);

  const sectionCRows: CostSheetRow[] = [];
  if (sectionCExpenses.length > 0) {
    if (options.groupAdditionalCharges) {
      sectionCRows.push({
        key: 'section-c-grouped',
        label: 'Section C — Corpus, Maintenance & Documentation',
        valueText: fmt(subtotalC),
      });
    } else {
      sectionCRows.push({
        key: 'section-c-banner',
        label: 'Section C — Corpus, Maintenance & Documentation',
        valueText: '',
        isSectionBanner: true,
      });
      sectionCExpenses.forEach((exp) => sectionCRows.push(formatExpenseRow(exp)));
    }
  }

  const sectionDRows: CostSheetRow[] = [];
  if (sectionDExpenses.length > 0) {
    if (options.groupAdditionalCharges) {
      sectionDRows.push({
        key: 'section-d-grouped',
        label: 'Section D — Water Meter, Manjeera & Utility Charges',
        valueText: fmt(subtotalD),
      });
    } else {
      sectionDRows.push({
        key: 'section-d-banner',
        label: 'Section D — Water Meter, Manjeera & Utility Charges',
        valueText: '',
        isSectionBanner: true,
      });
      sectionDExpenses.forEach((exp) => sectionDRows.push(formatExpenseRow(exp)));
    }
  }

  const hasSectionC = sectionCRows.length > 0;
  const hasSectionD = sectionDRows.length > 0;

  const totalBeforeHandoverRow: CostSheetRow | null =
    hasSectionC || hasSectionD
      ? {
          key: 'total-before-handover',
          label: 'Total (A + B) — Property + Taxes',
          valueText: fmt(totalBeforeHandover),
          isHighlightTotal: true,
        }
      : null;

  const subtotalCRow: CostSheetRow | null =
    hasSectionC && !options.groupAdditionalCharges
      ? {
          key: 'subtotal-c',
          label: 'Total (C)',
          valueText: fmt(subtotalC),
          isSubtotal: true,
        }
      : null;

  const totalAfterC = roundCurrency(totalBeforeHandover + subtotalC);
  const totalAfterCRow: CostSheetRow | null =
    hasSectionC && hasSectionD
      ? {
          key: 'total-after-c',
          label: 'Total (A + B + C)',
          valueText: fmt(totalAfterC),
          isHighlightTotal: true,
        }
      : null;

  const subtotalDRow: CostSheetRow | null =
    hasSectionD && !options.groupAdditionalCharges
      ? {
          key: 'subtotal-d',
          label: 'Total (D)',
          valueText: fmt(subtotalD),
          isSubtotal: true,
        }
      : null;

  const grandTotal = roundCurrency(totalAfterC + subtotalD);
  const grandTotalPerSft = sft > 0 ? roundCurrency(grandTotal / sft) : 0;

  const grandLabelParts = ['A', ...(sectionBRows.length > 0 ? ['B'] : []), ...(hasSectionC ? ['C'] : []), ...(hasSectionD ? ['D'] : [])];
  const grandTotalRow: CostSheetRow = {
    key: 'grand-total',
    label: `Grand Total (${grandLabelParts.join(' + ')})`,
    valueText: fmt(grandTotal),
    strikeValueText: strikeGrandTotalText,
    isGrandTotal: true,
  };

  // Down Payment (default 20%) & Remaining Balance
  const showDownPayment = options.showDownPaymentInSheet ?? true;
  const dpPct = Math.min(100, Math.max(0, options.downPaymentPercent ?? 20));
  const dpBasis: DownPaymentBasis = options.downPaymentBasis ?? 'a_gst_corpus_maint';
  const loanEligible = computeOfferLoanEligibleBreakdown(offer, breakdown);
  const countedGstForLoan = loanEligible.countedGst;
  const dpBasisAmount =
    dpBasis === 'basic_a'
      ? subtotalA
      : dpBasis === 'basic_a_gst'
      ? roundCurrency(subtotalA + countedGstForLoan)
      : dpBasis === 'a_gst_corpus_maint'
      ? roundCurrency(subtotalA + countedGstForLoan + loanEligible.corpusAndMaintenance)
      : dpBasis === 'a_gst_c'
      ? roundCurrency(subtotalA + countedGstForLoan + subtotalC)
      : dpBasis === 'total_a_b'
      ? totalBeforeHandover
      : dpBasis === 'total_a_b_c'
      ? totalAfterC
      : grandTotal;
  const dpBasisLabel =
    dpBasis === 'basic_a'
      ? 'Basic Cost (A)'
      : dpBasis === 'basic_a_gst'
      ? 'Project Cost (A + GST)'
      : dpBasis === 'a_gst_corpus_maint'
      ? 'Eligible Loan Cost (A + GST + Corpus + Maint.)'
      : dpBasis === 'a_gst_c'
      ? 'Project Cost + Sec C (A + GST + C)'
      : dpBasis === 'total_a_b'
      ? 'Total (A + B)'
      : dpBasis === 'total_a_b_c'
      ? 'Total (A + B + C)'
      : 'Grand Total';

  const downPaymentAmount = roundCurrency(dpBasisAmount * (dpPct / 100));
  const remainingAmount = roundCurrency(dpBasisAmount - downPaymentAmount); // Loanable / Bank Loan amount
  const remainingPct = roundCurrency(100 - dpPct);
  const extraNonFinancedAmount = roundCurrency(Math.max(0, grandTotal - dpBasisAmount));
  const totalCashRequiredWithExtras = roundCurrency(downPaymentAmount + extraNonFinancedAmount);

  const nonLoanableDesc =
    dpBasis === 'basic_a'
      ? 'Registration, Taxes (B) & Sec C + D (Not Funded by Bank Loan)'
      : dpBasis === 'basic_a_gst'
      ? 'Registration, Stamp Duty & Sec C + D (Not Funded by Bank Loan)'
      : dpBasis === 'a_gst_corpus_maint'
      ? 'Registration, Documentation Fee & Utilities Sec D (Not Funded by Bank Loan)'
      : dpBasis === 'a_gst_c'
      ? 'Registration, Stamp Duty & Utilities Sec D (Not Funded by Bank Loan)'
      : `Charges Outside ${dpBasisLabel}`;

  const downPaymentRows: CostSheetRow[] = [];
  if (showDownPayment && dpPct > 0 && grandTotal > 0) {
    downPaymentRows.push({
      key: 'dp-banner',
      label: `Home Loan & Total Buyer Cash Needed (${dpPct}% Down Payment on ${dpBasisLabel})`,
      valueText: '',
      isSectionBanner: true,
    });
    downPaymentRows.push({
      key: 'dp-amount',
      label: `${dpPct}% Down Payment (on ${dpBasisLabel})`,
      valueText: fmt(downPaymentAmount),
    });
    if (extraNonFinancedAmount > 0) {
      downPaymentRows.push({
        key: 'dp-extra-cash',
        label: nonLoanableDesc,
        valueText: fmt(extraNonFinancedAmount),
      });
      downPaymentRows.push({
        key: 'dp-total-cash',
        label: 'Total Additional / Own Cash Needed (Down Payment + Unfinanced Charges)',
        valueText: fmt(totalCashRequiredWithExtras),
        isHighlightTotal: true,
      });
    }
    downPaymentRows.push({
      key: 'dp-remaining',
      label: `Remaining Amount — Est. Bank Loan (${remainingPct}% of ${dpBasisLabel})`,
      valueText: fmt(remainingAmount),
      isSubtotal: true,
    });
  }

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

  // Work Order / Lower Registered Agreement Value note if taxes use a lower base than subtotal A
  const lowerAgrBase =
    (offer.registration.applicable &&
      breakdown.registration.taxableBase > 0 &&
      breakdown.registration.taxableBase < subtotalA &&
      breakdown.registration.taxableBase) ||
    (offer.gst.applicable &&
      breakdown.gst.taxableBase > 0 &&
      breakdown.gst.taxableBase < subtotalA &&
      breakdown.gst.taxableBase) ||
    0;
  if (lowerAgrBase > 0 && offer.pricingMode === 'itemized') {
    const workOrderDiff = roundCurrency(subtotalA - lowerAgrBase);
    termsLines.push(
      `*Agreement / Work Order Split: Registered agreement / taxable value is ${fmt(
        lowerAgrBase
      )} vs total consideration ${fmt(subtotalA)} (balance ${fmt(
        workOrderDiff
      )} as work order / separate agreement). Home loan LTV generally applies only to the registered value.`
    );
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
    totalBeforeHandoverRow,
    sectionCRows,
    subtotalCRow,
    totalAfterCRow,
    sectionDRows,
    subtotalDRow,
    grandTotalRow,
    downPaymentRows,
    downPaymentAmount,
    remainingAmount,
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
    totalBeforeHandover,
    subtotalC,
    totalAfterC,
    subtotalD,
    grandTotal,
    excludedRegistrationEstimate: includeReg ? 0 : countedRegOnly,
  };
}
