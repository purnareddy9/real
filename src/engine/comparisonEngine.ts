import type {
  ComparisonAnalysis,
  ComparisonItem,
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import { calculatePropertyCost, type CalculationOptions } from '@/engine/costCalculator';
import { formatCurrency, formatPercent, roundCurrency } from '@/utils/formatters';

export interface ComparisonOptions extends CalculationOptions {
  currency?: CurrencyCode;
  numberingSystem?: NumberingSystem;
}

export interface HeadToHeadRow {
  label: string;
  offerAValue: number;
  offerBValue: number;
  deltaBMinusA: number; // Negative means Offer B is cheaper by |delta|
  noteA?: string;
  noteB?: string;
  displayA?: string;
  displayB?: string;
  displayDelta?: string;
  isSummary?: boolean;
}

export interface HeadToHeadComparison {
  offerA: ComparisonItem;
  offerB: ComparisonItem;
  rows: HeadToHeadRow[];
  netSavings: number; // positive means cheapest saves this amount vs other
  cheaperOfferLabel: string;
  summaryHighlights: string[];
}

export function getOfferDisplayName(offer: PropertyOffer): string {
  const prefix = offer.label?.trim() ? `${offer.label.trim()} – ` : '';
  const builder = offer.basicInfo.builderOrSellerName.trim() || 'Unnamed Seller';
  const project = offer.basicInfo.projectName.trim();
  return project ? `${prefix}${builder} (${project})` : `${prefix}${builder}`;
}

export function getEffectiveBasePrice(item: ComparisonItem): {
  baseAmount: number;
  basePerSft: number;
  isImplied: boolean;
} {
  const { offer, breakdown } = item;
  if (offer.pricingMode === 'all_inclusive' && breakdown.impliedPackage) {
    return {
      baseAmount: breakdown.impliedPackage.impliedBasicPrice,
      basePerSft: breakdown.impliedPackage.impliedBasicPricePerSft,
      isImplied: true,
    };
  }
  return {
    baseAmount: breakdown.basicPrice,
    basePerSft: breakdown.effectiveBasicPricePerSft,
    isImplied: false,
  };
}

export function compareTwoOffersHeadToHead(
  itemA: ComparisonItem,
  itemB: ComparisonItem,
  currency: CurrencyCode = 'INR',
  numberingSystem: NumberingSystem = 'indian'
): HeadToHeadComparison {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const baseA = getEffectiveBasePrice(itemA);
  const baseB = getEffectiveBasePrice(itemB);

  const a = itemA.breakdown;
  const b = itemB.breakdown;

  // For itemized vs package, compare both out-of-pocket AND implied-inside-package components cleanly
  const aFacing = a.facingCharges.includedInPackage
    ? a.impliedPackage?.includedFacingCharges ?? 0
    : a.facingCharges.amount;
  const bFacing = b.facingCharges.includedInPackage
    ? b.impliedPackage?.includedFacingCharges ?? 0
    : b.facingCharges.amount;

  const aFloorRise = a.floorRise.includedInPackage
    ? a.impliedPackage?.includedFloorRise ?? 0
    : a.floorRise.amount;
  const bFloorRise = b.floorRise.includedInPackage
    ? b.impliedPackage?.includedFloorRise ?? 0
    : b.floorRise.amount;

  const aAmenitiesParking =
    a.amenities.totalAdded +
    a.parking.totalAdded +
    (a.impliedPackage
      ? a.impliedPackage.includedAmenities + a.impliedPackage.includedParking
      : 0);
  const bAmenitiesParking =
    b.amenities.totalAdded +
    b.parking.totalAdded +
    (b.impliedPackage
      ? b.impliedPackage.includedAmenities + b.impliedPackage.includedParking
      : 0);

  const aGst = a.gst.includedInPackage
    ? a.impliedPackage?.includedGst ?? 0
    : a.gst.amount;
  const bGst = b.gst.includedInPackage
    ? b.impliedPackage?.includedGst ?? 0
    : b.gst.amount;

  const aReg = a.registration.includedInPackage
    ? (a.impliedPackage?.includedRegistration ?? 0) +
      (a.impliedPackage?.includedStampDuty ?? 0) +
      (a.impliedPackage?.includedTransferCharges ?? 0)
    : a.registration.totalAdded;
  const bReg = b.registration.includedInPackage
    ? (b.impliedPackage?.includedRegistration ?? 0) +
      (b.impliedPackage?.includedStampDuty ?? 0) +
      (b.impliedPackage?.includedTransferCharges ?? 0)
    : b.registration.totalAdded;

  const aOther =
    a.otherExpenses.totalAdded + (a.impliedPackage?.includedCustomExpenses ?? 0);
  const bOther =
    b.otherExpenses.totalAdded + (b.impliedPackage?.includedCustomExpenses ?? 0);

  const rows: HeadToHeadRow[] = [
    {
      label: 'Net / Implied Base Price',
      offerAValue: baseA.baseAmount,
      offerBValue: baseB.baseAmount,
      deltaBMinusA: roundCurrency(baseB.baseAmount - baseA.baseAmount),
      noteA: baseA.isImplied ? 'Back-calculated from package' : 'Quoted basic price',
      noteB: baseB.isImplied ? 'Back-calculated from package' : 'Quoted basic price',
    },
    {
      label: 'Effective Base Price / SFT',
      offerAValue: baseA.basePerSft,
      offerBValue: baseB.basePerSft,
      deltaBMinusA: roundCurrency(baseB.basePerSft - baseA.basePerSft),
      noteA: baseA.isImplied ? 'Implied / SFT' : 'Basic / SFT',
      noteB: baseB.isImplied ? 'Implied / SFT' : 'Basic / SFT',
    },
    {
      label: 'Facing Charges',
      offerAValue: aFacing,
      offerBValue: bFacing,
      deltaBMinusA: roundCurrency(bFacing - aFacing),
      noteA: a.facingCharges.includedInPackage ? 'Included in package' : itemA.offer.basicInfo.facing,
      noteB: b.facingCharges.includedInPackage ? 'Included in package' : itemB.offer.basicInfo.facing,
    },
    {
      label: 'Floor Rise Charges',
      offerAValue: aFloorRise,
      offerBValue: bFloorRise,
      deltaBMinusA: roundCurrency(bFloorRise - aFloorRise),
      noteA: a.floorRise.includedInPackage ? 'Included in package' : `Floor ${itemA.offer.basicInfo.floorNumber}`,
      noteB: b.floorRise.includedInPackage ? 'Included in package' : `Floor ${itemB.offer.basicInfo.floorNumber}`,
    },
    {
      label: 'Amenities & Parking',
      offerAValue: aAmenitiesParking,
      offerBValue: bAmenitiesParking,
      deltaBMinusA: roundCurrency(bAmenitiesParking - aAmenitiesParking),
      noteA: itemA.offer.pricingMode === 'all_inclusive' && a.amenities.totalAdded === 0 ? 'Inside package' : 'Added',
      noteB: itemB.offer.pricingMode === 'all_inclusive' && b.amenities.totalAdded === 0 ? 'Inside package' : 'Added',
    },
    {
      label: 'GST (Explicit / Implied)',
      offerAValue: aGst,
      offerBValue: bGst,
      deltaBMinusA: roundCurrency(bGst - aGst),
      noteA: a.gst.includedInPackage ? 'Included in package' : 'Added',
      noteB: b.gst.includedInPackage ? 'Included in package' : 'Added',
    },
    {
      label: 'Registration, Stamp Duty & Transfer',
      offerAValue: aReg,
      offerBValue: bReg,
      deltaBMinusA: roundCurrency(bReg - aReg),
      noteA: a.registration.includedInPackage ? 'Included in package' : 'Added',
      noteB: b.registration.includedInPackage ? 'Included in package' : 'Added',
    },
    {
      label: 'Handover & Other Expenses',
      offerAValue: aOther,
      offerBValue: bOther,
      deltaBMinusA: roundCurrency(bOther - aOther),
    },
    {
      label: 'Total Estimated Purchase Cost',
      offerAValue: a.totalEstimatedPurchaseCost,
      offerBValue: b.totalEstimatedPurchaseCost,
      deltaBMinusA: roundCurrency(b.totalEstimatedPurchaseCost - a.totalEstimatedPurchaseCost),
      isSummary: true,
    },
  ];

  if (a.uds.hasUdsData || b.uds.hasUdsData) {
    const udsDiff = Number((b.uds.udsSqYds - a.uds.udsSqYds).toFixed(2));
    rows.push({
      label: 'UDS (Undivided Share of Land)',
      offerAValue: a.uds.udsSqYds,
      offerBValue: b.uds.udsSqYds,
      deltaBMinusA: udsDiff,
      displayA: a.uds.hasUdsData ? `${a.uds.udsSqYds} Sq.Yds` : '—',
      displayB: b.uds.hasUdsData ? `${b.uds.udsSqYds} Sq.Yds` : '—',
      noteA: a.uds.hasUdsData ? `${a.uds.udsSft} SFT` : undefined,
      noteB: b.uds.hasUdsData ? `${b.uds.udsSft} SFT` : undefined,
      displayDelta:
        udsDiff === 0
          ? 'Equal'
          : udsDiff > 0
          ? `+${udsDiff} Sq.Yds (B more land)`
          : `${udsDiff} Sq.Yds (A more land)`,
    });

    if (a.uds.landValue > 0 || b.uds.landValue > 0) {
      const landDiff = roundCurrency(b.uds.landValue - a.uds.landValue);
      rows.push({
        label: 'Estimated Land Value (Equity Inside Price)',
        offerAValue: a.uds.landValue,
        offerBValue: b.uds.landValue,
        deltaBMinusA: landDiff,
        noteA: a.uds.landValue > 0 ? `${a.uds.landSharePercentOfTotal}% of total` : undefined,
        noteB: b.uds.landValue > 0 ? `${b.uds.landSharePercentOfTotal}% of total` : undefined,
        displayDelta:
          landDiff === 0
            ? 'Equal'
            : landDiff > 0
            ? `+${fmt(landDiff)} (B more land value)`
            : `−${fmt(Math.abs(landDiff))} (A more land value)`,
      });

      const structDiff = roundCurrency(b.uds.effectiveStructureCost - a.uds.effectiveStructureCost);
      rows.push({
        label: 'Net Structure & Charges (Total − Land)',
        offerAValue: a.uds.effectiveStructureCost,
        offerBValue: b.uds.effectiveStructureCost,
        deltaBMinusA: structDiff,
        noteA:
          a.uds.structureCostPerFlatSft > 0
            ? `${fmt(a.uds.structureCostPerFlatSft)}/SFT`
            : undefined,
        noteB:
          b.uds.structureCostPerFlatSft > 0
            ? `${fmt(b.uds.structureCostPerFlatSft)}/SFT`
            : undefined,
      });
    }
  }

  const diffTotal = roundCurrency(
    a.totalEstimatedPurchaseCost - b.totalEstimatedPurchaseCost
  );
  const netSavings = Math.abs(diffTotal);
  const cheaperOffer = diffTotal >= 0 ? itemB : itemA;
  const pricierOffer = diffTotal >= 0 ? itemA : itemB;
  const cheaperName = getOfferDisplayName(cheaperOffer.offer);
  const pricierName = getOfferDisplayName(pricierOffer.offer);

  const summaryHighlights: string[] = [];
  if (netSavings > 0) {
    summaryHighlights.push(
      `${cheaperName} saves ${fmt(netSavings)} overall compared to ${pricierName}.`
    );
  } else {
    summaryHighlights.push('Both selected offers have the exact same estimated total cost.');
  }

  // Highlight savings specifically from waived Facing & Floor Rise charges!
  const cheaperFacing = diffTotal >= 0 ? bFacing : aFacing;
  const pricierFacing = diffTotal >= 0 ? aFacing : bFacing;
  if (pricierFacing > cheaperFacing) {
    summaryHighlights.push(
      `Saves ${fmt(roundCurrency(pricierFacing - cheaperFacing))} on Facing charges (${cheaperFacing === 0 ? 'no separate facing charge' : 'lower facing premium'}).`
    );
  }

  const cheaperFR = diffTotal >= 0 ? bFloorRise : aFloorRise;
  const pricierFR = diffTotal >= 0 ? aFloorRise : bFloorRise;
  if (pricierFR > cheaperFR) {
    summaryHighlights.push(
      `Saves ${fmt(roundCurrency(pricierFR - cheaperFR))} on Floor Rise charges (${cheaperFR === 0 ? 'no floor-rise charge' : 'lower floor-rise'}).`
    );
  }

  // Compare effective net base price / SFT
  const cheaperBase = diffTotal >= 0 ? baseB : baseA;
  const pricierBase = diffTotal >= 0 ? baseA : baseB;
  if (cheaperBase.isImplied && cheaperBase.basePerSft > 0) {
    summaryHighlights.push(
      `After removing included taxes & amenities from its package quote, ${cheaperName} offers an implied base rate of ${fmt(
        cheaperBase.basePerSft
      )}/SFT (${fmt(cheaperBase.baseAmount)} total) vs ${fmt(
        pricierBase.basePerSft
      )}/SFT on ${pricierName}.`
    );
  }

  if (a.uds.hasUdsData && b.uds.hasUdsData && a.uds.udsSqYds !== b.uds.udsSqYds) {
    const moreLandItem = b.uds.udsSqYds > a.uds.udsSqYds ? itemB : itemA;
    const lessLandItem = b.uds.udsSqYds > a.uds.udsSqYds ? itemA : itemB;
    const extraSqYds = Number(
      (moreLandItem.breakdown.uds.udsSqYds - lessLandItem.breakdown.uds.udsSqYds).toFixed(2)
    );
    const extraLandValue = roundCurrency(
      moreLandItem.breakdown.uds.landValue - lessLandItem.breakdown.uds.landValue
    );
    summaryHighlights.push(
      `${getOfferDisplayName(moreLandItem.offer)} provides ${extraSqYds} Sq.Yds more UDS (${moreLandItem.breakdown.uds.udsSqYds} vs ${lessLandItem.breakdown.uds.udsSqYds} Sq.Yds)${
        extraLandValue > 0 ? `, adding ~${fmt(extraLandValue)} in estimated land value` : ''
      }.`
    );
  }

  return {
    offerA: itemA,
    offerB: itemB,
    rows,
    netSavings,
    cheaperOfferLabel: cheaperName,
    summaryHighlights,
  };
}

export function compareProperties(
  offers: PropertyOffer[],
  options: ComparisonOptions = {}
): ComparisonAnalysis {
  const currency = options.currency ?? 'INR';
  const numbering = options.numberingSystem ?? 'indian';

  const evaluated = offers.map((offer) => ({
    offer,
    breakdown: calculatePropertyCost(offer, options),
  }));

  const completeItems = evaluated.filter(
    (entry) =>
      !entry.breakdown.hasCriticalMissingData &&
      entry.breakdown.totalEstimatedPurchaseCost > 0
  );

  const incompleteProperties = evaluated
    .filter(
      (entry) =>
        entry.breakdown.hasCriticalMissingData ||
        entry.breakdown.totalEstimatedPurchaseCost <= 0
    )
    .map((entry) => ({
      id: entry.offer.id,
      label: getOfferDisplayName(entry.offer),
      reasons:
        entry.breakdown.warnings
          .filter((w) => w.isCriticalMissingData)
          .map((w) => w.message) || ['Missing required cost information'],
    }));

  const sortedByTotal = [...evaluated].sort((a, b) => {
    const aValid =
      !a.breakdown.hasCriticalMissingData && a.breakdown.totalEstimatedPurchaseCost > 0;
    const bValid =
      !b.breakdown.hasCriticalMissingData && b.breakdown.totalEstimatedPurchaseCost > 0;
    if (aValid !== bValid) return aValid ? -1 : 1;
    return a.breakdown.totalEstimatedPurchaseCost - b.breakdown.totalEstimatedPurchaseCost;
  });

  const sortedCompleteByPerSft = [...completeItems].sort(
    (a, b) => a.breakdown.allInclusivePricePerSft - b.breakdown.allInclusivePricePerSft
  );

  const minTotal =
    completeItems.length > 0
      ? Math.min(...completeItems.map((i) => i.breakdown.totalEstimatedPurchaseCost))
      : 0;

  const items: ComparisonItem[] = evaluated.map((entry) => {
    const total = entry.breakdown.totalEstimatedPurchaseCost;
    const diff =
      completeItems.length > 0 && !entry.breakdown.hasCriticalMissingData && total > 0
        ? roundCurrency(total - minTotal)
        : 0;
    const pct = minTotal > 0 && diff > 0 ? roundCurrency((diff / minTotal) * 100) : 0;

    const totalRank = sortedByTotal.findIndex((s) => s.offer.id === entry.offer.id) + 1;
    const perSftRankIndex = sortedCompleteByPerSft.findIndex(
      (s) => s.offer.id === entry.offer.id
    );

    return {
      offer: entry.offer,
      breakdown: entry.breakdown,
      differenceFromCheapest: diff,
      percentAboveCheapest: pct,
      rankByTotalCost: totalRank,
      rankByPerSft: perSftRankIndex >= 0 ? perSftRankIndex + 1 : 0,
    };
  });

  const validComparisonItems = items
    .filter(
      (i) =>
        !i.breakdown.hasCriticalMissingData && i.breakdown.totalEstimatedPurchaseCost > 0
    )
    .sort(
      (a, b) => a.breakdown.totalEstimatedPurchaseCost - b.breakdown.totalEstimatedPurchaseCost
    );

  const cheapestOption = validComparisonItems[0] ?? null;
  const mostExpensiveOption =
    validComparisonItems.length > 0
      ? validComparisonItems[validComparisonItems.length - 1]
      : null;

  const cheapestPerSftOption =
    validComparisonItems.length > 0
      ? [...validComparisonItems].sort(
          (a, b) => a.breakdown.allInclusivePricePerSft - b.breakdown.allInclusivePricePerSft
        )[0]
      : null;

  const potentialSavings =
    cheapestOption && mostExpensiveOption
      ? roundCurrency(
          mostExpensiveOption.breakdown.totalEstimatedPurchaseCost -
            cheapestOption.breakdown.totalEstimatedPurchaseCost
        )
      : 0;

  const potentialSavingsPercent =
    mostExpensiveOption && mostExpensiveOption.breakdown.totalEstimatedPurchaseCost > 0
      ? roundCurrency(
          (potentialSavings / mostExpensiveOption.breakdown.totalEstimatedPurchaseCost) * 100
        )
      : 0;

  const averageAllInclusivePerSft =
    validComparisonItems.length > 0
      ? roundCurrency(
          validComparisonItems.reduce(
            (sum, i) => sum + i.breakdown.allInclusivePricePerSft,
            0
          ) / validComparisonItems.length
        )
      : 0;

  const canRecommendBestValue =
    offers.length >= 2 &&
    incompleteProperties.length === 0 &&
    validComparisonItems.length >= 2;

  const insights: string[] = [];
  const bestValueReasons: string[] = [];

  if (cheapestOption && mostExpensiveOption && validComparisonItems.length >= 2) {
    const cheapName = getOfferDisplayName(cheapestOption.offer);
    const expensiveName = getOfferDisplayName(mostExpensiveOption.offer);

    if (potentialSavings > 0) {
      insights.push(
        `You can save ${formatCurrency(potentialSavings, currency, numbering)} (${formatPercent(
          potentialSavingsPercent
        )}) by choosing ${cheapName} instead of ${expensiveName}.`
      );
    } else {
      insights.push('All compared offers currently have the same estimated total purchase cost.');
    }

    // Implied base price insight for all-inclusive packages
    if (cheapestOption.breakdown.impliedPackage) {
      const imp = cheapestOption.breakdown.impliedPackage;
      insights.push(
        `${cheapName} quotes ${formatCurrency(
          cheapestOption.breakdown.quotedPackagePrice,
          currency,
          numbering
        )} all-inclusive — implying a net base rate of ${formatCurrency(
          imp.impliedBasicPricePerSft,
          currency,
          numbering
        )}/SFT (${formatCurrency(imp.impliedBasicPrice, currency, numbering)}) after deducting included taxes and charges.`
      );
    }

    // Highlight floor-rise + facing charge savings when cheapest avoids them
    const cheapFloorFacing =
      cheapestOption.breakdown.floorRise.amount +
      cheapestOption.breakdown.facingCharges.amount;
    const expFloorFacing =
      mostExpensiveOption.breakdown.floorRise.amount +
      mostExpensiveOption.breakdown.facingCharges.amount;
    if (expFloorFacing > cheapFloorFacing) {
      insights.push(
        `${cheapName} saves ${formatCurrency(
          roundCurrency(expFloorFacing - cheapFloorFacing),
          currency,
          numbering
        )} on floor-rise and facing charges compared to ${expensiveName}.`
      );
    }

    // Check for "lower basic price, higher final cost" trap
    for (const item of validComparisonItems) {
      if (item.offer.id === cheapestOption.offer.id) continue;
      const itemBase =
        item.offer.pricingMode === 'all_inclusive'
          ? item.breakdown.impliedPackage?.impliedBasicPrice ?? item.breakdown.quotedPackagePrice
          : item.breakdown.basicPrice;
      const cheapBase =
        cheapestOption.offer.pricingMode === 'all_inclusive'
          ? cheapestOption.breakdown.impliedPackage?.impliedBasicPrice ??
            cheapestOption.breakdown.quotedPackagePrice
          : cheapestOption.breakdown.basicPrice;

      if (
        itemBase > 0 &&
        cheapBase > 0 &&
        itemBase < cheapBase &&
        item.breakdown.totalEstimatedPurchaseCost >
          cheapestOption.breakdown.totalEstimatedPurchaseCost
      ) {
        insights.push(
          `${getOfferDisplayName(
            item.offer
          )} has a lower base price, but its additional charges (${formatCurrency(
            item.breakdown.totalAdditionalCharges,
            currency,
            numbering
          )}) make the final cost ${formatCurrency(
            item.differenceFromCheapest,
            currency,
            numbering
          )} higher.`
        );
      }
    }

    if (cheapestOption.offer.pricingMode === 'all_inclusive') {
      bestValueReasons.push(
        `All-inclusive package (${formatCurrency(
          cheapestOption.breakdown.quotedPackagePrice,
          currency,
          numbering
        )}) avoids separate floor-rise, facing, or tax markups.`
      );
      if (cheapestOption.breakdown.impliedPackage) {
        bestValueReasons.push(
          `Implied net base price works out to ${formatCurrency(
            cheapestOption.breakdown.impliedPackage.impliedBasicPricePerSft,
            currency,
            numbering
          )}/SFT (${formatCurrency(
            cheapestOption.breakdown.impliedPackage.impliedBasicPrice,
            currency,
            numbering
          )}).`
        );
      }
    }

    if (
      cheapestOption.breakdown.totalAdditionalCharges <
      mostExpensiveOption.breakdown.totalAdditionalCharges
    ) {
      const chargeDelta = roundCurrency(
        mostExpensiveOption.breakdown.totalAdditionalCharges -
          cheapestOption.breakdown.totalAdditionalCharges
      );
      bestValueReasons.push(
        `Additional charges over base are ${formatCurrency(
          chargeDelta,
          currency,
          numbering
        )} lower than ${expensiveName}.`
      );
    }

    if (cheapestPerSftOption && cheapestPerSftOption.offer.id === cheapestOption.offer.id) {
      bestValueReasons.push(
        `Offers the lowest all-inclusive rate at ${formatCurrency(
          cheapestOption.breakdown.allInclusivePricePerSft,
          currency,
          numbering
        )}/SFT.`
      );
    }

    if (bestValueReasons.length === 0) {
      bestValueReasons.push(
        `Lowest overall estimated purchase cost at ${formatCurrency(
          cheapestOption.breakdown.totalEstimatedPurchaseCost,
          currency,
          numbering
        )}.`
      );
    }

    const withUds = validComparisonItems.filter((i) => i.breakdown.uds.hasUdsData);
    if (withUds.length >= 2) {
      const sortedByUds = [...withUds].sort(
        (a, b) => b.breakdown.uds.udsSqYds - a.breakdown.uds.udsSqYds
      );
      const topUds = sortedByUds[0];
      const lowUds = sortedByUds[sortedByUds.length - 1];
      if (topUds.breakdown.uds.udsSqYds > lowUds.breakdown.uds.udsSqYds) {
        const landDiff = roundCurrency(
          topUds.breakdown.uds.landValue - lowUds.breakdown.uds.landValue
        );
        insights.push(
          `${getOfferDisplayName(topUds.offer)} gives the largest land share (${
            topUds.breakdown.uds.udsSqYds
          } Sq.Yds vs ${lowUds.breakdown.uds.udsSqYds} Sq.Yds)${
            landDiff > 0
              ? ` — ${formatCurrency(landDiff, currency, numbering)} more estimated land value.`
              : '.'
          }`
        );
      }
    }
  }

  return {
    items,
    comparedCount: offers.length,
    completeCount: completeItems.length,
    incompleteProperties,
    canRecommendBestValue,
    cheapestOption,
    mostExpensiveOption,
    cheapestPerSftOption,
    potentialSavings,
    potentialSavingsPercent,
    averageAllInclusivePerSft,
    insights,
    bestValueReasons,
  };
}
