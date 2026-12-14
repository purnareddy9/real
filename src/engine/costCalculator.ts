import type {
  AdditionalExpense,
  AuditTrailLine,
  CustomTaxItem,
  GstCalculationMethod,
  ImpliedPackageBreakdown,
  PropertyCostBreakdown,
  PropertyOffer,
  RegistrationCalculationMethod,
  ValidationWarning,
} from '@/types/property';
import { roundCurrency } from '@/utils/formatters';

export interface CalculationOptions {
  includeOptionalExpensesInTotal?: boolean;
}

function sanitizeNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return value;
}

export function calculatePropertyCost(
  offer: PropertyOffer,
  options: CalculationOptions = {}
): PropertyCostBreakdown {
  const includeOptional = options.includeOptionalExpensesInTotal ?? true;
  const warnings: ValidationWarning[] = [];
  const auditTrail: AuditTrailLine[] = [];

  const flatSizeSft = sanitizeNumber(offer.basicInfo.flatSizeSft);
  const isAllInclusive = offer.pricingMode === 'all_inclusive';
  const incPkg = offer.allInclusivePackage.includedComponents;

  if (flatSizeSft <= 0) {
    warnings.push({
      code: 'MISSING_FLAT_SIZE',
      severity: 'error',
      field: 'basicInfo.flatSizeSft',
      message:
        'Flat size (SFT) is missing or zero; per-SFT metrics and area-based charges cannot be computed accurately.',
      isCriticalMissingData: true,
    });
  }

  // 1. Basic Price / Quoted Package Price
  const rawPricePerSft = sanitizeNumber(offer.basicPrice.pricePerSft);
  const rawTotalBasicPrice = sanitizeNumber(offer.basicPrice.totalBasicPrice);

  let basicPrice = 0;
  let effectiveBasicPricePerSft = 0;

  if (offer.basicPrice.lastEditedField === 'total' && rawTotalBasicPrice > 0) {
    basicPrice = roundCurrency(rawTotalBasicPrice);
    effectiveBasicPricePerSft =
      flatSizeSft > 0 ? roundCurrency(basicPrice / flatSizeSft) : rawPricePerSft;
  } else {
    basicPrice =
      flatSizeSft > 0
        ? roundCurrency(flatSizeSft * rawPricePerSft)
        : roundCurrency(rawTotalBasicPrice);
    effectiveBasicPricePerSft =
      rawPricePerSft > 0
        ? rawPricePerSft
        : flatSizeSft > 0
        ? roundCurrency(basicPrice / flatSizeSft)
        : 0;
  }

  if (rawPricePerSft < 0 || rawTotalBasicPrice < 0) {
    warnings.push({
      code: 'NEGATIVE_BASIC_PRICE',
      severity: 'error',
      field: 'basicPrice',
      message: 'Basic price cannot be negative.',
      isCriticalMissingData: true,
    });
    basicPrice = Math.max(0, basicPrice);
  }

  const quotedPackagePrice = isAllInclusive
    ? Math.max(0, roundCurrency(sanitizeNumber(offer.allInclusivePackage.quotedPackagePrice)))
    : 0;

  if (isAllInclusive) {
    if (quotedPackagePrice <= 0) {
      warnings.push({
        code: 'MISSING_PACKAGE_PRICE',
        severity: 'error',
        field: 'allInclusivePackage.quotedPackagePrice',
        message: 'Quoted all-inclusive package price is missing or zero.',
        isCriticalMissingData: true,
      });
    }
    auditTrail.push({
      key: 'package-price',
      category: 'Package',
      label: 'Quoted All-Inclusive Package Price',
      formula: 'Consolidated quoted package base',
      status: 'counted',
      rawAmount: quotedPackagePrice,
      countedAmount: quotedPackagePrice,
      isEstimated: false,
      isManualOverride: false,
    });
    if (basicPrice > 0) {
      auditTrail.push({
        key: 'basic-price-ref',
        category: 'Basic',
        label: 'Reference Basic Price (Included in Package)',
        formula:
          offer.basicPrice.lastEditedField === 'total'
            ? 'Entered reference basic price'
            : `${flatSizeSft} SFT × ${effectiveBasicPricePerSft}/SFT`,
        status: 'included_in_quote',
        rawAmount: basicPrice,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
    }
  } else {
    if (basicPrice <= 0) {
      warnings.push({
        code: 'MISSING_BASIC_PRICE',
        severity: 'error',
        field: 'basicPrice',
        message: 'Basic price is missing or zero.',
        isCriticalMissingData: true,
      });
    }
    auditTrail.push({
      key: 'basic-price',
      category: 'Basic',
      label: 'Basic Property Price',
      formula:
        offer.basicPrice.lastEditedField === 'total'
          ? `Manual total basic price (${
              flatSizeSft > 0 ? `${effectiveBasicPricePerSft}/SFT` : 'area missing'
            })`
          : `${flatSizeSft} SFT × ${effectiveBasicPricePerSft}/SFT`,
      status: 'counted',
      rawAmount: basicPrice,
      countedAmount: basicPrice,
      isEstimated: false,
      isManualOverride: false,
    });
  }

  // 2. Floor Rise Charges
  const fr = offer.floorRise;
  const floorRiseIncluded = isAllInclusive
    ? incPkg.floorRise
    : fr.includedInQuotedPrice;

  const selectedFloor = sanitizeNumber(fr.selectedFloor);
  const startingFloor = sanitizeNumber(fr.startingFloor);
  const floorRiseRate = sanitizeNumber(fr.rate);

  if (floorRiseRate < 0 || (fr.manualOverrideEnabled && fr.manualOverrideAmount < 0)) {
    warnings.push({
      code: 'NEGATIVE_FLOOR_RISE',
      severity: 'error',
      field: 'floorRise',
      message: 'Floor-rise rate or override amount cannot be negative.',
    });
  }

  let chargeableFloors = 0;
  let floorRiseCalculated = 0;
  let floorRiseAmount = 0;
  let floorRiseExplanation = 'Floor-rise charges not applicable.';

  if (fr.applicable) {
    chargeableFloors =
      selectedFloor >= startingFloor ? Math.max(0, selectedFloor - startingFloor + 1) : 0;

    switch (fr.calculationType) {
      case 'per_sft':
        floorRiseCalculated = roundCurrency(
          chargeableFloors * Math.max(0, floorRiseRate) * Math.max(0, flatSizeSft)
        );
        floorRiseExplanation = `${chargeableFloors} chargeable floor(s) (Floor ${selectedFloor} − Start ${startingFloor} + 1) × ${floorRiseRate}/SFT × ${flatSizeSft} SFT`;
        break;
      case 'total_per_sft':
        floorRiseCalculated = roundCurrency(Math.max(0, floorRiseRate) * Math.max(0, flatSizeSft));
        floorRiseExplanation = `${floorRiseRate}/SFT × ${flatSizeSft} SFT`;
        break;
      case 'per_floor':
        floorRiseCalculated = roundCurrency(chargeableFloors * Math.max(0, floorRiseRate));
        floorRiseExplanation = `${chargeableFloors} chargeable floor(s) (Floor ${selectedFloor} − Start ${startingFloor} + 1) × ${floorRiseRate}/floor`;
        break;
      case 'percentage_basic':
        floorRiseCalculated =
          chargeableFloors > 0
            ? roundCurrency(basicPrice * (Math.max(0, floorRiseRate) / 100))
            : 0;
        floorRiseExplanation =
          chargeableFloors > 0
            ? `${floorRiseRate}% of Basic Price (${basicPrice})`
            : `Selected floor (${selectedFloor}) is below starting floor (${startingFloor})`;
        break;
      case 'custom':
        floorRiseCalculated = roundCurrency(Math.max(0, floorRiseRate));
        floorRiseExplanation = 'Custom floor-rise amount';
        break;
    }

    const rawFloorRise = fr.manualOverrideEnabled
      ? Math.max(0, roundCurrency(sanitizeNumber(fr.manualOverrideAmount)))
      : floorRiseCalculated;

    if (fr.manualOverrideEnabled) {
      floorRiseExplanation = `Manual override (${floorRiseExplanation} was ${floorRiseCalculated})`;
    }

    if (floorRiseIncluded) {
      floorRiseAmount = 0;
      floorRiseExplanation = `Included in quoted price (${floorRiseExplanation})`;
    } else {
      floorRiseAmount = rawFloorRise;
      if (floorRiseRate === 0 && !fr.manualOverrideEnabled && chargeableFloors > 0) {
        warnings.push({
          code: 'ZERO_FLOOR_RISE_RATE',
          severity: 'warning',
          field: 'floorRise.rate',
          message: 'Floor-rise is marked applicable with chargeable floors, but the rate is 0.',
        });
      }
    }

    auditTrail.push({
      key: 'floor-rise',
      category: 'Floor Rise',
      label: 'Floor Rise Charges',
      formula: floorRiseExplanation,
      status: floorRiseIncluded ? 'included_in_quote' : 'counted',
      rawAmount: rawFloorRise,
      countedAmount: floorRiseAmount,
      isEstimated: !fr.manualOverrideEnabled && fr.calculationType === 'percentage_basic',
      isManualOverride: fr.manualOverrideEnabled,
    });
  } else {
    auditTrail.push({
      key: 'floor-rise',
      category: 'Floor Rise',
      label: 'Floor Rise Charges',
      formula: floorRiseExplanation,
      status: 'not_applicable',
      rawAmount: 0,
      countedAmount: 0,
      isEstimated: false,
      isManualOverride: false,
    });
  }

  // 3. Facing / Preferential Location Charges
  const fac = offer.facingCharges ?? {
    applicable: false,
    includedInQuotedPrice: false,
    calculationType: 'per_sft' as const,
    rate: 0,
    manualOverrideEnabled: false,
    manualOverrideAmount: 0,
  };
  const facingIncluded = isAllInclusive
    ? Boolean(incPkg.facingCharges)
    : fac.includedInQuotedPrice;
  const facingRate = sanitizeNumber(fac.rate);

  if (facingRate < 0 || (fac.manualOverrideEnabled && fac.manualOverrideAmount < 0)) {
    warnings.push({
      code: 'NEGATIVE_FACING_CHARGES',
      severity: 'error',
      field: 'facingCharges',
      message: 'Facing charge rate or override amount cannot be negative.',
    });
  }

  let facingCalculated = 0;
  let facingAmount = 0;
  let facingExplanation = 'Facing-wise charges not applicable.';
  const facingTag = offer.basicInfo.facing?.trim() || 'Facing';

  if (fac.applicable) {
    switch (fac.calculationType) {
      case 'per_sft':
        facingCalculated = roundCurrency(Math.max(0, facingRate) * Math.max(0, flatSizeSft));
        facingExplanation = `${facingTag} facing premium: ${facingRate}/SFT × ${flatSizeSft} SFT`;
        break;
      case 'percentage_basic':
        facingCalculated = roundCurrency(basicPrice * (Math.max(0, facingRate) / 100));
        facingExplanation = `${facingTag} facing premium: ${facingRate}% of Basic Price (${basicPrice})`;
        break;
      case 'custom':
        facingCalculated = roundCurrency(Math.max(0, facingRate));
        facingExplanation = `${facingTag} facing custom charge`;
        break;
    }

    const rawFacing = fac.manualOverrideEnabled
      ? Math.max(0, roundCurrency(sanitizeNumber(fac.manualOverrideAmount)))
      : facingCalculated;

    if (fac.manualOverrideEnabled) {
      facingExplanation = `Manual override (${facingExplanation} was ${facingCalculated})`;
    }

    if (facingIncluded) {
      facingAmount = 0;
      facingExplanation = `Included in quoted price (${facingExplanation})`;
    } else {
      facingAmount = rawFacing;
      if (facingRate === 0 && !fac.manualOverrideEnabled) {
        warnings.push({
          code: 'ZERO_FACING_RATE',
          severity: 'warning',
          field: 'facingCharges.rate',
          message: 'Facing charges are marked applicable, but the rate is 0.',
        });
      }
    }

    auditTrail.push({
      key: 'facing-charges',
      category: 'Facing',
      label: `Facing Charges (${facingTag})`,
      formula: facingExplanation,
      status: facingIncluded ? 'included_in_quote' : 'counted',
      rawAmount: rawFacing,
      countedAmount: facingAmount,
      isEstimated: !fac.manualOverrideEnabled && fac.calculationType === 'percentage_basic',
      isManualOverride: fac.manualOverrideEnabled,
    });
  } else {
    auditTrail.push({
      key: 'facing-charges',
      category: 'Facing',
      label: 'Facing Charges',
      formula: facingExplanation,
      status: 'not_applicable',
      rawAmount: 0,
      countedAmount: 0,
      isEstimated: false,
      isManualOverride: false,
    });
  }

  // 4. Amenities & Parking
  const ap = offer.amenitiesAndParking;
  const resolveAmenityOrParking = (
    key: string,
    label: string,
    category: 'Amenities' | 'Parking',
    item: { inclusion: string; amount: number },
    forceIncludedByPackage: boolean
  ): { counted: number; includedValue: number; includedLabel?: string } => {
    const raw = Math.max(0, roundCurrency(sanitizeNumber(item.amount)));
    if (item.amount < 0) {
      warnings.push({
        code: `NEGATIVE_${key.toUpperCase()}`,
        severity: 'error',
        field: `amenitiesAndParking.${key}`,
        message: `${label} amount cannot be negative.`,
      });
    }

    if (item.inclusion === 'not_applicable') {
      auditTrail.push({
        key,
        category,
        label,
        formula: 'Not applicable',
        status: 'not_applicable',
        rawAmount: 0,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
      return { counted: 0, includedValue: 0 };
    }

    if (isAllInclusive) {
      if (forceIncludedByPackage) {
        auditTrail.push({
          key,
          category,
          label,
          formula: 'Included in all-inclusive package (not double-counted)',
          status: 'included_in_quote',
          rawAmount: raw,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
        return { counted: 0, includedValue: raw, includedLabel: label };
      }
      // In all-inclusive mode, if package flag is unchecked and item is marked additional, add it;
      // if marked 'included' in Section D while unchecked in Section B, treat as 0 (not in package).
      if (item.inclusion !== 'additional') {
        auditTrail.push({
          key,
          category,
          label,
          formula: 'Not included in package quote',
          status: 'not_applicable',
          rawAmount: 0,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
        return { counted: 0, includedValue: 0 };
      }
    } else if (item.inclusion === 'included') {
      auditTrail.push({
        key,
        category,
        label,
        formula: 'Included in basic/quoted price (not double-counted)',
        status: 'included_in_quote',
        rawAmount: raw,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
      return { counted: 0, includedValue: raw, includedLabel: label };
    }

    if (raw === 0) {
      warnings.push({
        code: `ZERO_${key.toUpperCase()}`,
        severity: 'info',
        field: `amenitiesAndParking.${key}`,
        message: `${label} is marked as additional charge with amount 0.`,
      });
    }

    auditTrail.push({
      key,
      category,
      label,
      formula: 'Additional charge added to purchase cost',
      status: 'counted',
      rawAmount: raw,
      countedAmount: raw,
      isEstimated: false,
      isManualOverride: false,
    });
    return { counted: raw, includedValue: 0 };
  };

  const pkgAmenitiesIncluded = isAllInclusive && incPkg.amenities;
  const pkgParkingIncluded = isAllInclusive && incPkg.parking;

  const resAmenities = resolveAmenityOrParking(
    'amenities',
    'Amenities',
    'Amenities',
    ap.amenities,
    pkgAmenitiesIncluded
  );
  const resClubhouse = resolveAmenityOrParking(
    'clubhouse',
    'Clubhouse',
    'Amenities',
    ap.clubhouse,
    pkgAmenitiesIncluded
  );
  const resOtherFacilities = resolveAmenityOrParking(
    'otherFacilities',
    'Other Facilities',
    'Amenities',
    ap.otherFacilities,
    pkgAmenitiesIncluded
  );

  const resCoveredParking = resolveAmenityOrParking(
    'coveredCarParking',
    'Covered Car Parking',
    'Parking',
    ap.coveredCarParking,
    pkgParkingIncluded
  );
  const resAdditionalParking = resolveAmenityOrParking(
    'additionalParking',
    'Additional Parking',
    'Parking',
    ap.additionalParking,
    pkgParkingIncluded
  );

  const amenitiesIncludedItems = [
    resAmenities.includedLabel,
    resClubhouse.includedLabel,
    resOtherFacilities.includedLabel,
  ].filter((x): x is string => Boolean(x));

  const parkingIncludedItems = [
    resCoveredParking.includedLabel,
    resAdditionalParking.includedLabel,
  ].filter((x): x is string => Boolean(x));

  const amenitiesTotalAdded = roundCurrency(
    resAmenities.counted + resClubhouse.counted + resOtherFacilities.counted
  );
  const parkingTotalAdded = roundCurrency(
    resCoveredParking.counted + resAdditionalParking.counted
  );

  const includedAmenitiesRefValue = roundCurrency(
    resAmenities.includedValue + resClubhouse.includedValue + resOtherFacilities.includedValue
  );
  const includedParkingRefValue = roundCurrency(
    resCoveredParking.includedValue + resAdditionalParking.includedValue
  );

  // 5. GST & Registration (Simplified 12.5% Combined Mode vs Detailed Mode)
  const taxMode = offer.taxMode ?? 'detailed';
  const simplifiedTax = offer.simplifiedTax ?? {
    includedInQuotedPrice: false,
    manualOverrideEnabled: false,
    manualOverrideAmount: 0,
    isConfirmed: false,
  };
  const gst = offer.gst;
  const reg = offer.registration;

  const gstIncluded = isAllInclusive
    ? incPkg.gst
    : taxMode === 'simplified'
    ? simplifiedTax.includedInQuotedPrice || gst.includedInQuotedPrice
    : gst.includedInQuotedPrice;

  const regIncluded = isAllInclusive
    ? incPkg.registration
    : taxMode === 'simplified'
    ? simplifiedTax.includedInQuotedPrice || reg.includedInQuotedPrice
    : reg.includedInQuotedPrice;

  const stampIncluded = isAllInclusive
    ? incPkg.stampDuty
    : taxMode === 'simplified'
    ? simplifiedTax.includedInQuotedPrice || reg.includedInQuotedPrice
    : reg.includedInQuotedPrice;

  let gstTaxableBase = 0;
  let gstAmount = 0;
  let gstIsEstimated = false;
  let gstExplanation = 'GST not applicable.';

  let regTaxableBase = 0;
  let registrationFee = 0;
  let stampDuty = 0;
  let transferCharges = 0;
  let regIsEstimated = false;
  let regExplanation = 'Registration & stamp duty not applicable.';

  const baseRef = basicPrice > 0 ? basicPrice : quotedPackagePrice;
  const agreementValue = roundCurrency(
    baseRef + floorRiseAmount + facingAmount + amenitiesTotalAdded + parkingTotalAdded
  );

  if (gst.percentage < 0 || gst.customTaxableAmount < 0 || gst.manualAmount < 0) {
    warnings.push({
      code: 'NEGATIVE_GST',
      severity: 'error',
      field: 'gst',
      message: 'GST percentage or amounts cannot be negative.',
    });
  }
  if (
    reg.registrationPercentage < 0 ||
    reg.customTaxableAmount < 0 ||
    reg.manualRegistrationAmount < 0 ||
    reg.stampDutyPercentage < 0 ||
    reg.stampDutyManualAmount < 0 ||
    reg.transferDocumentationCharges < 0 ||
    simplifiedTax.manualOverrideAmount < 0
  ) {
    warnings.push({
      code: 'NEGATIVE_REGISTRATION',
      severity: 'error',
      field: 'registration',
      message: 'Registration, stamp duty, or tax amounts cannot be negative.',
    });
  }

  const resolveForwardTaxBase = (
    method: GstCalculationMethod | RegistrationCalculationMethod,
    customAmount: number,
    customRatePerSft?: number,
    customIncludeExtras?: boolean
  ): { taxableBase: number; label: string } => {
    switch (method) {
      case 'percentage_basic':
        return { taxableBase: baseRef, label: 'Basic Price' };
      case 'percentage_basic_amenities':
        return {
          taxableBase: roundCurrency(baseRef + amenitiesTotalAdded),
          label: amenitiesTotalAdded > 0 ? 'Basic + Amenities' : 'Basic Price',
        };
      case 'percentage_basic_amenities_floor_facing': {
        const addedExtras = roundCurrency(amenitiesTotalAdded + floorRiseAmount + facingAmount);
        return {
          taxableBase: roundCurrency(baseRef + addedExtras),
          label: addedExtras > 0 ? 'Basic + Amenities + Floor Rise + Facing' : 'Basic Price',
        };
      }
      case 'percentage_basic_amenities_parking':
        return {
          taxableBase: roundCurrency(baseRef + amenitiesTotalAdded + parkingTotalAdded),
          label: 'Basic + Amenities + Parking',
        };
      case 'percentage_agreement':
        return { taxableBase: agreementValue, label: 'Agreement Value' };
      case 'percentage_custom': {
        const customRate = Math.max(0, sanitizeNumber(customRatePerSft));
        if (customRate > 0) {
          const customBaseFromRate = roundCurrency(customRate * Math.max(0, flatSizeSft));
          const extrasAdded =
            customIncludeExtras === false
              ? 0
              : roundCurrency(amenitiesTotalAdded + floorRiseAmount + facingAmount);
          const totalCustom = roundCurrency(customBaseFromRate + extrasAdded);
          return {
            taxableBase: totalCustom,
            label:
              extrasAdded > 0
                ? `Custom ${customRate}/SFT + Amenities + Floor & Facing`
                : `Custom ${customRate}/SFT × ${flatSizeSft} SFT`,
          };
        }
        return {
          taxableBase: Math.max(0, roundCurrency(sanitizeNumber(customAmount))),
          label: 'Custom Base',
        };
      }
      case 'manual':
        return {
          taxableBase: Math.max(0, roundCurrency(sanitizeNumber(customAmount))) || agreementValue,
          label: 'Manual',
        };
    }
  };

  if (taxMode === 'simplified') {
    const gstPct = gst.applicable ? Math.max(0, sanitizeNumber(gst.percentage)) : 0;
    const regPct = reg.applicable ? Math.max(0, sanitizeNumber(reg.registrationPercentage)) : 0;
    const stampPct =
      reg.applicable && reg.stampDutyUsePercentage
        ? Math.max(0, sanitizeNumber(reg.stampDutyPercentage))
        : 0;
    const combinedPct = roundCurrency(gstPct + regPct + stampPct);

    const effectiveGstMethod = gst.calculationMethod ?? 'percentage_basic_amenities';
    const effectiveRegMethod = reg.calculationMethod ?? 'percentage_basic_amenities';
    const resolvedGst = resolveForwardTaxBase(
      effectiveGstMethod,
      gst.customTaxableAmount,
      gst.customRatePerSft,
      gst.customIncludeExtras
    );
    const resolvedReg = resolveForwardTaxBase(
      effectiveRegMethod,
      reg.customTaxableAmount,
      reg.customRatePerSft,
      reg.customIncludeExtras
    );

    gstTaxableBase = effectiveGstMethod === 'manual' ? 0 : resolvedGst.taxableBase;
    regTaxableBase = resolvedReg.taxableBase;

    if (simplifiedTax.manualOverrideEnabled && !gstIncluded && !regIncluded) {
      const overrideAmt = Math.max(0, roundCurrency(sanitizeNumber(simplifiedTax.manualOverrideAmount)));
      const denom = combinedPct > 0 ? combinedPct : 1;
      gstAmount = gst.applicable ? roundCurrency(overrideAmt * (gstPct / denom)) : 0;
      registrationFee = roundCurrency(overrideAmt - gstAmount);
      gstIsEstimated = !simplifiedTax.isConfirmed;
      regIsEstimated = !simplifiedTax.isConfirmed;
      gstExplanation = `Manual override combined tax (${simplifiedTax.isConfirmed ? 'Confirmed' : 'Estimated'})`;
      regExplanation = `Manual override combined tax (${simplifiedTax.isConfirmed ? 'Confirmed' : 'Estimated'})`;

      auditTrail.push({
        key: 'simplified-tax-override',
        category: 'GST',
        label: 'Simplified Combined Tax (Manual Override)',
        formula: `Manual override amount = ${overrideAmt}`,
        status: 'counted',
        rawAmount: overrideAmt,
        countedAmount: overrideAmt,
        isEstimated: !simplifiedTax.isConfirmed,
        isManualOverride: true,
      });
    } else {
      if (gst.applicable) {
        const isManualGst = effectiveGstMethod === 'manual';
        const rawGst = isManualGst
          ? Math.max(0, roundCurrency(sanitizeNumber(gst.manualAmount)))
          : roundCurrency(gstTaxableBase * (gstPct / 100));
        if (gstIncluded) {
          gstAmount = 0;
          gstIsEstimated = false;
          gstExplanation = `Included in quoted price (${gstPct}% ref)`;
          auditTrail.push({
            key: 'gst',
            category: 'GST',
            label: 'GST (Simplified)',
            formula: gstExplanation,
            status: 'included_in_quote',
            rawAmount: rawGst,
            countedAmount: 0,
            isEstimated: false,
            isManualOverride: isManualGst,
          });
        } else {
          gstAmount = rawGst;
          gstIsEstimated = !isManualGst && !simplifiedTax.isConfirmed;
          gstExplanation = isManualGst
            ? 'Manual GST amount'
            : `${gstPct}% of (${resolvedGst.label} = ${gstTaxableBase})`;
          auditTrail.push({
            key: 'gst',
            category: 'GST',
            label: 'GST (Simplified)',
            formula: gstExplanation,
            status: 'counted',
            rawAmount: gstAmount,
            countedAmount: gstAmount,
            isEstimated: gstIsEstimated,
            isManualOverride: isManualGst,
          });
        }
      } else {
        auditTrail.push({
          key: 'gst',
          category: 'GST',
          label: 'GST (Simplified)',
          formula: gstExplanation,
          status: 'not_applicable',
          rawAmount: 0,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
      }

      if (reg.applicable) {
        const isManualReg = effectiveRegMethod === 'manual';
        const rawReg = isManualReg
          ? Math.max(0, roundCurrency(sanitizeNumber(reg.manualRegistrationAmount)))
          : roundCurrency(regTaxableBase * (regPct / 100));
        const rawStamp = reg.stampDutyUsePercentage
          ? roundCurrency(regTaxableBase * (stampPct / 100))
          : Math.max(0, roundCurrency(sanitizeNumber(reg.stampDutyManualAmount)));
        const rawTransfer = Math.max(
          0,
          roundCurrency(sanitizeNumber(reg.transferDocumentationCharges))
        );

        registrationFee = regIncluded ? 0 : rawReg;
        stampDuty = stampIncluded ? 0 : rawStamp;
        transferCharges = regIncluded ? 0 : rawTransfer;
        regIsEstimated = ((!regIncluded && !isManualReg) || !stampIncluded) && !simplifiedTax.isConfirmed;
        regExplanation = regIncluded
          ? `Included in quoted price (${regPct}% ref)`
          : isManualReg
          ? 'Manual registration fee'
          : `${regPct}% of (${resolvedReg.label} = ${regTaxableBase})`;

        auditTrail.push({
          key: 'registration-fee',
          category: 'Registration',
          label: 'Registration (Simplified)',
          formula: regExplanation,
          status: regIncluded ? 'included_in_quote' : 'counted',
          rawAmount: rawReg,
          countedAmount: registrationFee,
          isEstimated: !regIncluded && !isManualReg && !simplifiedTax.isConfirmed,
          isManualOverride: isManualReg,
        });

        if (rawStamp > 0) {
          auditTrail.push({
            key: 'stamp-duty',
            category: 'Stamp Duty',
            label: 'Stamp Duty',
            formula: stampIncluded
              ? 'Included in quoted price'
              : `${stampPct}% of (${resolvedReg.label} = ${regTaxableBase})`,
            status: stampIncluded ? 'included_in_quote' : 'counted',
            rawAmount: rawStamp,
            countedAmount: stampDuty,
            isEstimated: !stampIncluded && !simplifiedTax.isConfirmed,
            isManualOverride: false,
          });
        }
      } else {
        auditTrail.push({
          key: 'registration-fee',
          category: 'Registration',
          label: 'Registration (Simplified)',
          formula: regExplanation,
          status: 'not_applicable',
          rawAmount: 0,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
      }
    }
  } else {
    // Detailed Tax Mode
    if (gst.applicable) {
      const pct = Math.max(0, sanitizeNumber(gst.percentage));
      if (gst.calculationMethod === 'manual') {
        gstTaxableBase = 0;
        gstIsEstimated = false;
        gstAmount = Math.max(0, roundCurrency(sanitizeNumber(gst.manualAmount)));
        gstExplanation = 'Manual GST amount';
      } else {
        const resolvedGst = resolveForwardTaxBase(
          gst.calculationMethod,
          gst.customTaxableAmount,
          gst.customRatePerSft,
          gst.customIncludeExtras
        );
        gstTaxableBase = resolvedGst.taxableBase;
        gstIsEstimated = true;
        gstExplanation = `${pct}% of (${resolvedGst.label} = ${gstTaxableBase})`;
        gstAmount = roundCurrency(gstTaxableBase * (pct / 100));
      }

      if (gstIncluded) {
        const refGst = gstAmount;
        gstAmount = 0;
        gstIsEstimated = false;
        gstExplanation = `Included in quoted price (not added again${
          refGst > 0 ? `; rate ref ${pct}%` : ''
        })`;
        auditTrail.push({
          key: 'gst',
          category: 'GST',
          label: 'GST',
          formula: gstExplanation,
          status: 'included_in_quote',
          rawAmount: refGst,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
      } else {
        if (gstAmount === 0 && gst.calculationMethod !== 'manual' && pct === 0) {
          warnings.push({
            code: 'MISSING_GST_RATE',
            severity: 'warning',
            field: 'gst.percentage',
            message: 'GST is marked applicable and excluded from quoted price, but GST rate is 0%.',
          });
        }
        auditTrail.push({
          key: 'gst',
          category: 'GST',
          label: 'GST',
          formula: gstExplanation,
          status: 'counted',
          rawAmount: gstAmount,
          countedAmount: gstAmount,
          isEstimated: gstIsEstimated,
          isManualOverride: gst.calculationMethod === 'manual',
        });
      }
    } else {
      auditTrail.push({
        key: 'gst',
        category: 'GST',
        label: 'GST',
        formula: gstExplanation,
        status: 'not_applicable',
        rawAmount: 0,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
    }

    if (reg.applicable) {
      const regPct = Math.max(0, sanitizeNumber(reg.registrationPercentage));
      const resolvedReg = resolveForwardTaxBase(
        reg.calculationMethod,
        reg.customTaxableAmount,
        reg.customRatePerSft,
        reg.customIncludeExtras
      );
      regTaxableBase = resolvedReg.taxableBase;

      if (reg.calculationMethod === 'manual') {
        registrationFee = Math.max(
          0,
          roundCurrency(sanitizeNumber(reg.manualRegistrationAmount))
        );
        regExplanation = 'Manual registration fee';
      } else {
        regIsEstimated = true;
        registrationFee = roundCurrency(regTaxableBase * (regPct / 100));
        regExplanation = `Reg ${regPct}% of (${resolvedReg.label} = ${regTaxableBase})`;
      }

      const stampPct = Math.max(0, sanitizeNumber(reg.stampDutyPercentage));
      const stampBase = regTaxableBase > 0 ? regTaxableBase : agreementValue;
      const rawStampDuty = reg.stampDutyUsePercentage
        ? roundCurrency(stampBase * (stampPct / 100))
        : Math.max(0, roundCurrency(sanitizeNumber(reg.stampDutyManualAmount)));

      const rawTransfer = Math.max(
        0,
        roundCurrency(sanitizeNumber(reg.transferDocumentationCharges))
      );

      const countedRegFee = regIncluded ? 0 : registrationFee;
      const countedStampDuty = stampIncluded ? 0 : rawStampDuty;
      const countedTransfer = regIncluded ? 0 : rawTransfer;

      if (reg.stampDutyUsePercentage && !stampIncluded) {
        regIsEstimated = true;
      }

      if (!regIncluded && countedRegFee === 0 && reg.calculationMethod !== 'manual' && regPct === 0) {
        warnings.push({
          code: 'MISSING_REGISTRATION_RATE',
          severity: 'warning',
          field: 'registration.registrationPercentage',
          message: 'Registration is marked applicable and excluded, but registration percentage is 0%.',
        });
      }

      auditTrail.push({
        key: 'registration-fee',
        category: 'Registration',
        label: 'Registration Fee',
        formula: regIncluded ? `Included in quoted price (${regExplanation})` : regExplanation,
        status: regIncluded ? 'included_in_quote' : 'counted',
        rawAmount: registrationFee,
        countedAmount: countedRegFee,
        isEstimated: !regIncluded && reg.calculationMethod !== 'manual',
        isManualOverride: reg.calculationMethod === 'manual',
      });

      auditTrail.push({
        key: 'stamp-duty',
        category: 'Stamp Duty',
        label: 'Stamp Duty',
        formula: stampIncluded
          ? 'Included in quoted price'
          : reg.stampDutyUsePercentage
          ? `${stampPct}% of ${stampBase}`
          : 'Manual stamp duty amount',
        status: stampIncluded ? 'included_in_quote' : 'counted',
        rawAmount: rawStampDuty,
        countedAmount: countedStampDuty,
        isEstimated: !stampIncluded && reg.stampDutyUsePercentage,
        isManualOverride: !reg.stampDutyUsePercentage,
      });

      if (rawTransfer > 0) {
        auditTrail.push({
          key: 'transfer-charges',
          category: 'Registration',
          label: 'Transfer / Documentation Charges',
          formula: regIncluded ? 'Included in quoted price' : 'Transfer & legal documentation fee',
          status: regIncluded ? 'included_in_quote' : 'counted',
          rawAmount: rawTransfer,
          countedAmount: countedTransfer,
          isEstimated: false,
          isManualOverride: false,
        });
      }

      registrationFee = countedRegFee;
      stampDuty = countedStampDuty;
      transferCharges = countedTransfer;
    } else {
      auditTrail.push({
        key: 'registration-fee',
        category: 'Registration',
        label: 'Registration & Stamp Duty',
        formula: regExplanation,
        status: 'not_applicable',
        rawAmount: 0,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
    }
  }

  // 6b. Custom Taxes / Other Government Charges
  const rawCustomTaxes = offer.customTaxes ?? [];
  let customTaxesTotalAdded = 0;
  let customTaxesIncludedInPackageFixed = 0;
  let customTaxesPctOnBasic = 0;
  let customTaxesPctOnAgreement = 0;

  const evaluatedCustomTaxes: Array<
    CustomTaxItem & { calculatedAmount: number; countedAmount: number }
  > = rawCustomTaxes.map((tax) => {
    const val = Math.max(0, roundCurrency(sanitizeNumber(tax.value)));
    if (!tax.applicable) {
      auditTrail.push({
        key: `tax-${tax.id}`,
        category: 'Registration',
        label: tax.name || 'Custom Tax',
        formula: 'Not applicable',
        status: 'not_applicable',
        rawAmount: 0,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
      return { ...tax, value: val, calculatedAmount: 0, countedAmount: 0 };
    }

    let calc = 0;
    let formula = '';
    switch (tax.calculationType) {
      case 'percentage_basic':
        calc = roundCurrency(baseRef * (val / 100));
        formula = `${val}% of Basic Price (${baseRef})`;
        if (tax.includedInQuotedPrice) customTaxesPctOnBasic += val / 100;
        break;
      case 'percentage_agreement':
        calc = roundCurrency(agreementValue * (val / 100));
        formula = `${val}% of Agreement Value (${agreementValue})`;
        if (tax.includedInQuotedPrice) customTaxesPctOnAgreement += val / 100;
        break;
      case 'fixed':
        calc = val;
        formula = 'Fixed government / tax charge';
        if (tax.includedInQuotedPrice) customTaxesIncludedInPackageFixed += val;
        break;
    }

    if (tax.includedInQuotedPrice) {
      auditTrail.push({
        key: `tax-${tax.id}`,
        category: 'Registration',
        label: tax.name || 'Custom Tax',
        formula: `Included in quoted price (${formula})`,
        status: 'included_in_quote',
        rawAmount: calc,
        countedAmount: 0,
        isEstimated: false,
        isManualOverride: false,
      });
      return { ...tax, value: val, calculatedAmount: calc, countedAmount: 0 };
    }

    customTaxesTotalAdded = roundCurrency(customTaxesTotalAdded + calc);
    auditTrail.push({
      key: `tax-${tax.id}`,
      category: 'Registration',
      label: tax.name || 'Custom Tax',
      formula,
      status: 'counted',
      rawAmount: calc,
      countedAmount: calc,
      isEstimated: !tax.isConfirmed,
      isManualOverride: tax.calculationType === 'fixed',
    });
    return { ...tax, value: val, calculatedAmount: calc, countedAmount: calc };
  });

  const registrationTotalAdded = roundCurrency(
    registrationFee + stampDuty + transferCharges + customTaxesTotalAdded
  );

  // 7. Additional Expenses / Handover Expenses
  let mandatoryTotal = 0;
  let optionalTotal = 0;
  let handoverExpensesTotal = 0;
  let otherExpensesTotal = 0;
  let includedInPackageTotal = 0;

  const evaluatedExpenses: Array<AdditionalExpense & { countedInTotal: boolean }> =
    offer.additionalExpenses.map((exp) => {
      const calcType = exp.calculationType ?? 'fixed';
      const safeRate = sanitizeNumber(exp.ratePerSft);
      const safeMonths = sanitizeNumber(exp.months);
      const safeSft = Math.max(0, flatSizeSft);

      let amt = Math.max(0, roundCurrency(sanitizeNumber(exp.amount)));
      let formulaDetail = '';
      if (calcType === 'per_sft') {
        amt = Math.max(0, roundCurrency(Math.max(0, safeRate) * safeSft));
        formulaDetail = ` • ${Math.max(0, safeRate)}/SFT × ${safeSft} SFT`;
      } else if (calcType === 'per_sft_months') {
        amt = Math.max(
          0,
          roundCurrency(Math.max(0, safeRate) * Math.max(0, safeMonths) * safeSft)
        );
        formulaDetail = ` • ${Math.max(0, safeRate)}/SFT × ${Math.max(0, safeMonths)} mo × ${safeSft} SFT`;
      }

      if (
        (calcType === 'fixed' && exp.amount < 0) ||
        (calcType !== 'fixed' && (safeRate < 0 || safeMonths < 0))
      ) {
        warnings.push({
          code: `NEGATIVE_EXPENSE_${exp.id}`,
          severity: 'error',
          field: 'additionalExpenses',
          message: `Expense "${exp.name || 'Unnamed'}" cannot have negative amounts or rates.`,
        });
      }

      if (exp.applicable === false) {
        auditTrail.push({
          key: `exp-${exp.id}`,
          category: 'Handover & Other',
          label: exp.name || 'Unnamed Expense',
          formula: `${exp.category}${formulaDetail} • Marked not applicable`,
          status: 'not_applicable',
          rawAmount: 0,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
        return { ...exp, amount: amt, countedInTotal: false };
      }

      if (exp.includedInQuotedPrice) {
        includedInPackageTotal = roundCurrency(includedInPackageTotal + amt);
        auditTrail.push({
          key: `exp-${exp.id}`,
          category: 'Handover & Other',
          label: exp.name || 'Unnamed Expense',
          formula: `${exp.category}${formulaDetail} • Included in quoted price (not double-counted)`,
          status: 'included_in_quote',
          rawAmount: amt,
          countedAmount: 0,
          isEstimated: false,
          isManualOverride: false,
        });
        return { ...exp, amount: amt, countedInTotal: false };
      }

      const shouldCount = exp.requirement === 'mandatory' || includeOptional;
      if (shouldCount) {
        if (exp.requirement === 'mandatory') {
          mandatoryTotal = roundCurrency(mandatoryTotal + amt);
        } else {
          optionalTotal = roundCurrency(optionalTotal + amt);
        }
        if (
          exp.category === 'Handover & Association' ||
          exp.category === 'Corpus & Maintenance'
        ) {
          handoverExpensesTotal = roundCurrency(handoverExpensesTotal + amt);
        } else {
          otherExpensesTotal = roundCurrency(otherExpensesTotal + amt);
        }
      }

      auditTrail.push({
        key: `exp-${exp.id}`,
        category: 'Handover & Other',
        label: exp.name || 'Unnamed Expense',
        formula: `${exp.category}${formulaDetail} • ${exp.requirement === 'mandatory' ? 'Mandatory' : 'Optional'}${
          !shouldCount ? ' (excluded by global setting)' : ''
        }`,
        status: shouldCount ? 'counted' : 'excluded',
        rawAmount: amt,
        countedAmount: shouldCount ? amt : 0,
        isEstimated: exp.isConfirmed === false,
        isManualOverride: false,
      });

      return { ...exp, amount: amt, countedInTotal: shouldCount };
    });

  const otherExpensesTotalAdded = roundCurrency(mandatoryTotal + optionalTotal);

  // 8. Reverse / Implied Base Price Solver for All-Inclusive Packages
  let impliedPackage: ImpliedPackageBreakdown | null = null;
  if (isAllInclusive && quotedPackagePrice > 0) {
    // Linear equation: PackagePrice = a * B + c
    let a = 1;
    let c = 0;

    // Included Floor Rise
    let frPctOnB = 0;
    let frFixedInPkg = 0;
    if (fr.applicable && floorRiseIncluded) {
      if (fr.manualOverrideEnabled) {
        frFixedInPkg = Math.max(0, roundCurrency(sanitizeNumber(fr.manualOverrideAmount)));
      } else if (fr.calculationType === 'percentage_basic') {
        frPctOnB = chargeableFloors > 0 ? Math.max(0, floorRiseRate) / 100 : 0;
      } else {
        frFixedInPkg = floorRiseCalculated;
      }
      a += frPctOnB;
      c += frFixedInPkg;
    }

    // Included Facing Charges
    let facPctOnB = 0;
    let facFixedInPkg = 0;
    if (fac.applicable && facingIncluded) {
      if (fac.manualOverrideEnabled) {
        facFixedInPkg = Math.max(0, roundCurrency(sanitizeNumber(fac.manualOverrideAmount)));
      } else if (fac.calculationType === 'percentage_basic') {
        facPctOnB = Math.max(0, facingRate) / 100;
      } else {
        facFixedInPkg = facingCalculated;
      }
      a += facPctOnB;
      c += facFixedInPkg;
    }

    // Included Amenities, Parking & Custom Expenses
    c += includedAmenitiesRefValue + includedParkingRefValue + includedInPackageTotal;

    // Included GST
    let gstPctOnB = 0;
    let gstFixedInPkg = 0;
    const gstActiveForPkg =
      taxMode === 'simplified' ? gst.applicable && gstIncluded : (gst.applicable || incPkg.gst) && gstIncluded;
    if (gstActiveForPkg) {
      const pct = Math.max(0, sanitizeNumber(gst.percentage)) / 100;
      const effectiveGstMethod = gst.calculationMethod ?? 'percentage_basic_amenities';
      switch (effectiveGstMethod) {
        case 'percentage_basic':
          gstPctOnB = pct * (1 + frPctOnB + facPctOnB);
          gstFixedInPkg = pct * (frFixedInPkg + facFixedInPkg);
          break;
        case 'percentage_basic_amenities':
        case 'percentage_basic_amenities_floor_facing':
          gstPctOnB = pct * (1 + frPctOnB + facPctOnB);
          gstFixedInPkg = pct * (frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue);
          break;
        case 'percentage_basic_amenities_parking':
          gstPctOnB = pct * (1 + frPctOnB + facPctOnB);
          gstFixedInPkg =
            pct * (frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue + includedParkingRefValue);
          break;
        case 'percentage_custom': {
          const customGstRate = Math.max(0, sanitizeNumber(gst.customRatePerSft));
          const customGstBase =
            customGstRate > 0
              ? roundCurrency(customGstRate * Math.max(0, flatSizeSft)) +
                (gst.customIncludeExtras === false
                  ? 0
                  : frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue)
              : Math.max(0, sanitizeNumber(gst.customTaxableAmount));
          gstFixedInPkg = pct * customGstBase;
          break;
        }
        case 'manual':
          gstFixedInPkg = Math.max(0, sanitizeNumber(gst.manualAmount));
          break;
      }
      a += gstPctOnB;
      c += gstFixedInPkg;
    }

    // Included Registration & Stamp Duty
    const regActiveForPkg =
      taxMode === 'simplified'
        ? reg.applicable
        : reg.applicable || incPkg.registration || incPkg.stampDuty;
    const regPct = regActiveForPkg
      ? Math.max(0, sanitizeNumber(reg.registrationPercentage)) / 100
      : 0;
    const stampPct = regActiveForPkg
      ? Math.max(0, sanitizeNumber(reg.stampDutyPercentage)) / 100
      : 0;

    let regBaseA = 0;
    let regBaseC = 0;
    const effectiveRegMethod = reg.calculationMethod ?? 'percentage_basic_amenities';
    if (regActiveForPkg) {
      switch (effectiveRegMethod) {
        case 'percentage_basic':
          regBaseA = 1 + frPctOnB + facPctOnB;
          regBaseC = frFixedInPkg + facFixedInPkg;
          break;
        case 'percentage_basic_amenities':
        case 'percentage_basic_amenities_floor_facing':
          regBaseA = 1 + frPctOnB + facPctOnB;
          regBaseC = frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue;
          break;
        case 'percentage_agreement':
          regBaseA = 1 + frPctOnB + facPctOnB;
          regBaseC = frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue + includedParkingRefValue;
          break;
        case 'percentage_custom': {
          const customRegRate = Math.max(0, sanitizeNumber(reg.customRatePerSft));
          regBaseA = 0;
          regBaseC =
            customRegRate > 0
              ? roundCurrency(customRegRate * Math.max(0, flatSizeSft)) +
                (reg.customIncludeExtras === false
                  ? 0
                  : frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue)
              : Math.max(0, sanitizeNumber(reg.customTaxableAmount));
          break;
        }
        case 'manual':
          if (sanitizeNumber(reg.customTaxableAmount) > 0) {
            regBaseA = 0;
            regBaseC = sanitizeNumber(reg.customTaxableAmount);
          } else {
            regBaseA = 1 + frPctOnB + facPctOnB;
            regBaseC =
              frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue + includedParkingRefValue;
          }
          break;
      }
    }

    let regFeeA = 0;
    let regFeeC = 0;
    let transferInPkg = 0;
    if (regActiveForPkg && regIncluded) {
      if (effectiveRegMethod === 'manual') {
        regFeeC = Math.max(0, sanitizeNumber(reg.manualRegistrationAmount));
      } else {
        regFeeA = regBaseA * regPct;
        regFeeC = regBaseC * regPct;
      }
      transferInPkg = Math.max(0, sanitizeNumber(reg.transferDocumentationCharges));
      a += regFeeA;
      c += regFeeC + transferInPkg;
    }

    let stampA = 0;
    let stampC = 0;
    if (regActiveForPkg && stampIncluded) {
      if (reg.stampDutyUsePercentage) {
        stampA = regBaseA * stampPct;
        stampC = regBaseC * stampPct;
      } else {
        stampC = Math.max(0, sanitizeNumber(reg.stampDutyManualAmount));
      }
      a += stampA;
      c += stampC;
    }

    // Included Custom Taxes
    a += customTaxesPctOnBasic + customTaxesPctOnAgreement * (1 + frPctOnB + facPctOnB);
    c +=
      customTaxesIncludedInPackageFixed +
      customTaxesPctOnAgreement *
        (frFixedInPkg + facFixedInPkg + includedAmenitiesRefValue + includedParkingRefValue);

    const impliedBasicPrice = Math.max(0, roundCurrency((quotedPackagePrice - c) / (a || 1)));
    const impliedBasicPricePerSft =
      flatSizeSft > 0 ? roundCurrency(impliedBasicPrice / flatSizeSft) : 0;

    const impliedFloorRise = roundCurrency(frPctOnB * impliedBasicPrice + frFixedInPkg);
    const impliedFacing = roundCurrency(facPctOnB * impliedBasicPrice + facFixedInPkg);
    const impliedGst = roundCurrency(gstPctOnB * impliedBasicPrice + gstFixedInPkg);
    const impliedReg = roundCurrency(regFeeA * impliedBasicPrice + regFeeC);
    const impliedStamp = roundCurrency(stampA * impliedBasicPrice + stampC);

    const factors: string[] = ['100% Base'];
    if (frPctOnB > 0) factors.push(`${roundCurrency(frPctOnB * 100)}% Floor Rise`);
    if (facPctOnB > 0) factors.push(`${roundCurrency(facPctOnB * 100)}% Facing`);
    if (gstPctOnB > 0) factors.push(`${roundCurrency(gstPctOnB * 100)}% GST`);
    if (regFeeA > 0) factors.push(`${roundCurrency(regFeeA * 100)}% Reg`);
    if (stampA > 0) factors.push(`${roundCurrency(stampA * 100)}% Stamp`);

    const fixedDeducted = roundCurrency(c);
    const formulaExplanation = `Implied Base = (Package ${quotedPackagePrice} − Fixed Included Charges ${fixedDeducted}) ÷ ${roundCurrency(
      a
    )} (${factors.join(' + ')})`;

    impliedPackage = {
      hasImpliedCalculation: true,
      impliedBasicPrice,
      impliedBasicPricePerSft,
      includedFloorRise: impliedFloorRise,
      includedFacingCharges: impliedFacing,
      includedAmenities: includedAmenitiesRefValue,
      includedParking: includedParkingRefValue,
      includedGst: impliedGst,
      includedRegistration: impliedReg,
      includedStampDuty: impliedStamp,
      includedTransferCharges: transferInPkg,
      includedCustomExpenses: includedInPackageTotal,
      formulaExplanation,
    };

    // If user didn't enter a separate manual reference basic price, expose implied per SFT cleanly
    if (basicPrice === 0) {
      effectiveBasicPricePerSft = impliedBasicPricePerSft;
    }
  }

  // 9. Totals
  const baseAnchor = isAllInclusive ? quotedPackagePrice : basicPrice;
  const totalAdditionalCharges = roundCurrency(
    floorRiseAmount +
      facingAmount +
      amenitiesTotalAdded +
      parkingTotalAdded +
      gstAmount +
      registrationTotalAdded +
      otherExpensesTotalAdded
  );

  const totalEstimatedPurchaseCost = roundCurrency(baseAnchor + totalAdditionalCharges);
  const allInclusivePricePerSft =
    flatSizeSft > 0 ? roundCurrency(totalEstimatedPurchaseCost / flatSizeSft) : 0;

  // UDS (Undivided Share of Land) & Estimated Land Value metrics (informational equity breakdown, does not add to purchase cost)
  const rawUdsArea = Math.max(0, sanitizeNumber(offer.uds?.udsArea ?? 0));
  const udsUnit = offer.uds?.udsUnit ?? 'sq_yds';
  const rawLandRate = Math.max(0, sanitizeNumber(offer.uds?.landRatePerUnit ?? 0));
  const udsSqYds =
    udsUnit === 'sft' ? Number((rawUdsArea / 9).toFixed(2)) : Number(rawUdsArea.toFixed(2));
  const udsSft = udsUnit === 'sft' ? rawUdsArea : roundCurrency(rawUdsArea * 9);
  const landRatePerSqYd =
    udsUnit === 'sft' ? roundCurrency(rawLandRate * 9) : roundCurrency(rawLandRate);
  const landValue =
    rawUdsArea > 0 && rawLandRate > 0 ? roundCurrency(rawUdsArea * rawLandRate) : 0;
  const landSharePercentOfTotal =
    landValue > 0 && totalEstimatedPurchaseCost > 0
      ? Number(((landValue / totalEstimatedPurchaseCost) * 100).toFixed(1))
      : 0;
  const effectiveStructureCost =
    landValue > 0 ? roundCurrency(Math.max(0, totalEstimatedPurchaseCost - landValue)) : 0;
  const structureCostPerFlatSft =
    landValue > 0 && flatSizeSft > 0 ? roundCurrency(effectiveStructureCost / flatSizeSft) : 0;
  const totalCostPerUdsSqYd =
    udsSqYds > 0 && totalEstimatedPurchaseCost > 0
      ? roundCurrency(totalEstimatedPurchaseCost / udsSqYds)
      : 0;

  const uds = {
    hasUdsData: rawUdsArea > 0,
    udsArea: rawUdsArea,
    udsUnit,
    udsSqYds,
    udsSft,
    landRatePerUnit: rawLandRate,
    landRatePerSqYd,
    landValue,
    landSharePercentOfTotal,
    effectiveStructureCost,
    structureCostPerFlatSft,
    totalCostPerUdsSqYd,
  };

  const isEstimated =
    (!gstIncluded && gstIsEstimated && gstAmount > 0) ||
    (!regIncluded && regIsEstimated && registrationTotalAdded > 0) ||
    evaluatedCustomTaxes.some((t) => t.countedAmount > 0 && !t.isConfirmed) ||
    evaluatedExpenses.some((e) => e.countedInTotal && e.isConfirmed === false) ||
    (fr.applicable &&
      !floorRiseIncluded &&
      !fr.manualOverrideEnabled &&
      fr.calculationType === 'percentage_basic') ||
    (fac.applicable &&
      !facingIncluded &&
      !fac.manualOverrideEnabled &&
      fac.calculationType === 'percentage_basic');

  const hasCriticalMissingData = warnings.some((w) => w.isCriticalMissingData);

  return {
    propertyId: offer.id,
    pricingMode: offer.pricingMode,
    quotedPackagePrice,
    basicPrice,
    effectiveBasicPricePerSft,
    impliedPackage,
    floorRise: {
      chargeableFloors,
      calculatedAmount: floorRiseCalculated,
      amount: floorRiseAmount,
      isManualOverride: fr.manualOverrideEnabled,
      includedInPackage: floorRiseIncluded,
      explanation: floorRiseExplanation,
    },
    facingCharges: {
      calculatedAmount: facingCalculated,
      amount: facingAmount,
      isManualOverride: fac.manualOverrideEnabled,
      includedInPackage: facingIncluded,
      explanation: facingExplanation,
    },
    amenities: {
      amenitiesAmount: resAmenities.counted,
      clubhouseAmount: resClubhouse.counted,
      otherFacilitiesAmount: resOtherFacilities.counted,
      totalAdded: amenitiesTotalAdded,
      includedItems: amenitiesIncludedItems,
      explanation:
        amenitiesIncludedItems.length > 0
          ? `Included: ${amenitiesIncludedItems.join(', ')}`
          : amenitiesTotalAdded > 0
          ? 'Additional amenity charges added'
          : 'No additional amenity charges',
    },
    parking: {
      coveredCarParkingAmount: resCoveredParking.counted,
      additionalParkingAmount: resAdditionalParking.counted,
      totalAdded: parkingTotalAdded,
      includedItems: parkingIncludedItems,
      explanation:
        parkingIncludedItems.length > 0
          ? `Included: ${parkingIncludedItems.join(', ')}`
          : parkingTotalAdded > 0
          ? 'Additional parking charges added'
          : 'No additional parking charges',
    },
    gst: {
      taxableBase: gstTaxableBase,
      amount: gstAmount,
      includedInPackage: gstIncluded,
      isEstimated: !gstIncluded && gstIsEstimated,
      explanation: gstExplanation,
    },
    registration: {
      taxableBase: regTaxableBase,
      registrationFee,
      stampDuty,
      transferCharges,
      totalAdded: registrationTotalAdded,
      includedInPackage: regIncluded && stampIncluded,
      isEstimated: !regIncluded && regIsEstimated,
      explanation: regExplanation,
    },
    customTaxes: {
      totalAdded: customTaxesTotalAdded,
      items: evaluatedCustomTaxes,
      explanation:
        evaluatedCustomTaxes.length > 0
          ? `${evaluatedCustomTaxes.filter((t) => t.applicable && !t.includedInQuotedPrice).length} custom tax(es) applied`
          : 'No custom taxes added',
    },
    otherExpenses: {
      mandatoryTotal,
      optionalTotal,
      handoverExpensesTotal,
      otherExpensesTotal,
      totalAdded: otherExpensesTotalAdded,
      includedInPackageTotal,
      items: evaluatedExpenses,
      explanation: `${evaluatedExpenses.filter((e) => e.countedInTotal).length} counted expense(s)${
        includedInPackageTotal > 0 ? ` • ${includedInPackageTotal} included in quote` : ''
      }`,
    },
    totalAdditionalCharges,
    totalEstimatedPurchaseCost,
    allInclusivePricePerSft,
    uds,
    isEstimated,
    hasCriticalMissingData,
    warnings,
    auditTrail,
  };
}
