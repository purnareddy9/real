import * as React from 'react';
import {
  AlertTriangle,
  Banknote,
  ChevronDown,
  ChevronUp,
  Handshake,
} from 'lucide-react';
import type {
  ComparisonItem,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import {
  buildNegotiationScenarios,
  calculateAgreementNegotiationPlan,
  calculateAgreementTaxArbitrage,
  calculateLoanPlan,
  type FullTaxBasisMode,
} from '@/engine/loanCalculator';
import { formatCurrency, formatPercent, roundCurrency } from '@/utils/formatters';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
  Select,
} from '@/components/ui/primitives';

interface NegotiationAndLoanPanelProps {
  items: ComparisonItem[];
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

export function NegotiationAndLoanPanel({
  items,
  currency,
  numberingSystem,
}: NegotiationAndLoanPanelProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);

  const packageOffers = React.useMemo(
    () => items.filter((i) => i.offer.pricingMode === 'all_inclusive'),
    [items]
  );
  const itemizedOffers = React.useMemo(
    () => items.filter((i) => i.offer.pricingMode === 'itemized'),
    [items]
  );

  // Negotiation state
  const [negOpen, setNegOpen] = React.useState(true);
  const [negOfferId, setNegOfferId] = React.useState<string>(
    () => packageOffers[0]?.offer.id ?? items[0]?.offer.id ?? ''
  );
  const [benchmarkOfferId, setBenchmarkOfferId] = React.useState<string>(
    () => itemizedOffers[0]?.offer.id ?? items[1]?.offer.id ?? ''
  );
  const [stepAmount, setStepAmount] = React.useState<number>(100000);
  const [customTargetPrice, setCustomTargetPrice] = React.useState<number>(0);

  // Custom Agreement Value & Registration-Based Negotiation Ask Solver
  const [useCustomAgreementValue, setUseCustomAgreementValue] = React.useState<boolean>(false);
  const [customAgreementValue, setCustomAgreementValue] = React.useState<number>(0);
  const [lowerAgreementRatePerSft, setLowerAgreementRatePerSft] = React.useState<number>(0);
  const [desiredNetSavings, setDesiredNetSavings] = React.useState<number>(300000);
  const [negRegPercent, setNegRegPercent] = React.useState<number>(7.5);
  const [negRegIncluded, setNegRegIncluded] = React.useState<boolean>(false);
  const [negGstPercent, setNegGstPercent] = React.useState<number>(0);
  const [negGstIncluded, setNegGstIncluded] = React.useState<boolean>(false);
  const [investorOriginalRatePerSft, setInvestorOriginalRatePerSft] = React.useState<number>(0);
  const [investorEarlierTaxPercent, setInvestorEarlierTaxPercent] = React.useState<number>(10);

  // Tax Arbitrage Check (same base price vs lower agreement value)
  const [fullTaxBasisMode, setFullTaxBasisMode] = React.useState<FullTaxBasisMode>(
    'implied_after_amenities'
  );
  const [customClaimedFullTaxAmount, setCustomClaimedFullTaxAmount] =
    React.useState<number>(1200000);
  const [builderBaseRatePerSft, setBuilderBaseRatePerSft] = React.useState<number>(0);
  const [customTotalBasePriceArb, setCustomTotalBasePriceArb] = React.useState<number>(0);
  const [refExtrasForArbitrage, setRefExtrasForArbitrage] = React.useState<number>(0);
  const [arbFullGstPct, setArbFullGstPct] = React.useState<number>(5);
  const [arbFullRegPct, setArbFullRegPct] = React.useState<number>(7.5);
  const [actualGstOnLowerAgrPct, setActualGstOnLowerAgrPct] = React.useState<number>(5);
  const [actualRegOnLowerAgrPct, setActualRegOnLowerAgrPct] = React.useState<number>(7.5);

  React.useEffect(() => {
    if (items.length === 0) return;
    if (!items.some((i) => i.offer.id === negOfferId)) {
      setNegOfferId(packageOffers[0]?.offer.id ?? items[0].offer.id);
    }
    if (!items.some((i) => i.offer.id === benchmarkOfferId)) {
      setBenchmarkOfferId(
        itemizedOffers[0]?.offer.id ??
          items.find((i) => i.offer.id !== negOfferId)?.offer.id ??
          items[0].offer.id
      );
    }
  }, [items, packageOffers, itemizedOffers, negOfferId, benchmarkOfferId]);

  const selectedNegItem = items.find((i) => i.offer.id === negOfferId) ?? items[0];
  const selectedBenchmarkItem =
    items.find((i) => i.offer.id === benchmarkOfferId) ?? null;

  const basePackageQuote = selectedNegItem
    ? selectedNegItem.offer.pricingMode === 'all_inclusive'
      ? selectedNegItem.breakdown.quotedPackagePrice
      : selectedNegItem.breakdown.totalEstimatedPurchaseCost
    : 0;

  React.useEffect(() => {
    if (basePackageQuote > 0 && customTargetPrice === 0) {
      setCustomTargetPrice(Math.max(0, roundCurrency(basePackageQuote - stepAmount * 2)));
    }
  }, [basePackageQuote, customTargetPrice, stepAmount]);

  const selectedNegOfferId = selectedNegItem?.offer.id;
  React.useEffect(() => {
    if (!selectedNegItem) return;
    const { offer, breakdown } = selectedNegItem;
    setNegRegIncluded(breakdown.registration.includedInPackage);
    setNegGstIncluded(breakdown.gst.includedInPackage);
    const derivedRegPct =
      offer.taxMode === 'detailed'
        ? offer.registration.registrationPercentage +
          (offer.registration.stampDutyUsePercentage ? offer.registration.stampDutyPercentage : 0)
        : 7.5;
    setNegRegPercent(derivedRegPct || 7.5);
    setNegGstPercent(
      offer.basicInfo.saleType === 'Resale'
        ? 0
        : offer.taxMode === 'detailed'
        ? offer.gst.percentage
        : 5
    );
    const refAgreement =
      offer.pricingMode === 'all_inclusive'
        ? breakdown.impliedPackage?.impliedBasicPrice || breakdown.quotedPackagePrice
        : breakdown.basicPrice;
    const cleanAgr = roundCurrency(refAgreement);
    setCustomAgreementValue(cleanAgr);
    setLowerAgreementRatePerSft(
      offer.basicInfo.flatSizeSft > 0 ? roundCurrency(cleanAgr / offer.basicInfo.flatSizeSft) : 0
    );
  }, [selectedNegOfferId]);

  const selectedBenchmarkId = selectedBenchmarkItem?.offer.id;
  React.useEffect(() => {
    if (!selectedBenchmarkItem) return;
    const b = selectedBenchmarkItem.breakdown;
    const benchOffer = selectedBenchmarkItem.offer;
    const bExtras = roundCurrency(
      b.amenities.totalAdded +
        b.parking.totalAdded +
        (b.impliedPackage
          ? b.impliedPackage.includedAmenities + b.impliedPackage.includedParking
          : 0)
    );
    const sft = benchOffer.basicInfo.flatSizeSft || selectedNegItem?.offer.basicInfo.flatSizeSft || 0;
    let bBase = 0;
    if (benchOffer.pricingMode === 'all_inclusive') {
      bBase =
        b.impliedPackage && b.impliedPackage.impliedBasicPrice > 0
          ? b.impliedPackage.impliedBasicPrice
          : roundCurrency(Math.max(0, b.quotedPackagePrice - bExtras) / 1.125);
    } else {
      bBase = b.basicPrice;
    }
    const rate = sft > 0 ? roundCurrency(bBase / sft) : 0;
    setBuilderBaseRatePerSft(rate);
    setCustomTotalBasePriceArb(roundCurrency(bBase));
    setRefExtrasForArbitrage(bExtras);
    setArbFullGstPct(benchOffer.taxMode === 'detailed' ? benchOffer.gst.percentage : 5);
    setArbFullRegPct(
      benchOffer.taxMode === 'detailed'
        ? benchOffer.registration.registrationPercentage +
            (benchOffer.registration.stampDutyUsePercentage
              ? benchOffer.registration.stampDutyPercentage
              : 0)
        : 7.5
    );
  }, [selectedBenchmarkId]);

  const arbFlatSft = selectedNegItem?.offer.basicInfo.flatSizeSft || 0;
  const handleChangeLowerAgreementValue = (val: number) => {
    const cleanVal = Math.max(0, val);
    setCustomAgreementValue(cleanVal);
    if (arbFlatSft > 0) {
      setLowerAgreementRatePerSft(roundCurrency(cleanVal / arbFlatSft));
    }
  };
  const handleChangeLowerAgreementRatePerSft = (rate: number) => {
    const cleanRate = Math.max(0, rate);
    setLowerAgreementRatePerSft(cleanRate);
    if (arbFlatSft > 0) {
      setCustomAgreementValue(roundCurrency(arbFlatSft * cleanRate));
    }
  };
  const handleChangeArbBaseRatePerSft = (rate: number) => {
    const cleanRate = Math.max(0, rate);
    setBuilderBaseRatePerSft(cleanRate);
    if (arbFlatSft > 0) {
      setCustomTotalBasePriceArb(roundCurrency(arbFlatSft * cleanRate));
    }
  };
  const handleChangeArbTotalBasePrice = (total: number) => {
    const cleanTotal = Math.max(0, total);
    setCustomTotalBasePriceArb(cleanTotal);
    if (arbFlatSft > 0) {
      setBuilderBaseRatePerSft(roundCurrency(cleanTotal / arbFlatSft));
    }
  };

  const refBasePriceForArbitrage = React.useMemo(() => {
    if (customTotalBasePriceArb > 0) return roundCurrency(customTotalBasePriceArb);
    return arbFlatSft > 0 ? roundCurrency(arbFlatSft * Math.max(0, builderBaseRatePerSft)) : 0;
  }, [arbFlatSft, builderBaseRatePerSft, customTotalBasePriceArb]);

  const taxArbitrage = React.useMemo(() => {
    if (!selectedNegItem || !useCustomAgreementValue || customAgreementValue <= 0) {
      return null;
    }
    const benchOffer = selectedBenchmarkItem?.offer;
    const fullGstInclExtras =
      benchOffer?.taxMode === 'detailed'
        ? benchOffer.gst.calculationMethod !== 'percentage_basic'
        : false;

    return calculateAgreementTaxArbitrage({
      quotedPackagePrice: basePackageQuote,
      referenceBasePrice: refBasePriceForArbitrage,
      referenceIncludedExtras: refExtrasForArbitrage,
      fullRateGstPercent: arbFullGstPct,
      fullRateGstIncludesExtras: fullGstInclExtras,
      fullRateRegPercent: arbFullRegPct,
      lowerAgreementValue: customAgreementValue,
      actualGstPercentOnAgreement: actualGstOnLowerAgrPct,
      actualRegPercentOnAgreement: actualRegOnLowerAgrPct,
      fullTaxBasisMode,
      customClaimedFullTaxAmount,
    });
  }, [
    selectedNegItem,
    selectedBenchmarkItem,
    useCustomAgreementValue,
    customAgreementValue,
    basePackageQuote,
    refBasePriceForArbitrage,
    refExtrasForArbitrage,
    arbFullGstPct,
    arbFullRegPct,
    actualGstOnLowerAgrPct,
    actualRegOnLowerAgrPct,
    fullTaxBasisMode,
    customClaimedFullTaxAmount,
  ]);

  const agreementPlan = React.useMemo(() => {
    if (!selectedNegItem) return null;
    const { offer, breakdown } = selectedNegItem;
    const benchBd = selectedBenchmarkItem?.breakdown ?? null;
    const benchTaxes = benchBd
      ? benchBd.gst.amount + benchBd.registration.totalAdded
      : 0;
    const excludedHandover = roundCurrency(
      breakdown.otherExpenses.totalAdded +
        (offer.pricingMode === 'itemized'
          ? breakdown.floorRise.amount +
            breakdown.facingCharges.amount +
            breakdown.amenities.totalAdded +
            breakdown.parking.totalAdded
          : 0)
    );
    return calculateAgreementNegotiationPlan({
      quotedSellingPrice: basePackageQuote,
      flatSizeSft: offer.basicInfo.flatSizeSft,
      benchmarkTotalCost: benchBd?.totalEstimatedPurchaseCost ?? 0,
      benchmarkTaxAndRegAmount: benchTaxes,
      desiredNetSavings,
      useCustomAgreementValue,
      customAgreementValue,
      registrationPercent: negRegPercent,
      registrationIncludedInPrice: negRegIncluded,
      gstPercent: negGstPercent,
      gstIncludedInPrice: negGstIncluded,
      excludedHandoverCharges: excludedHandover,
      investorOriginalRatePerSft,
      investorEarlierTaxPercent,
    });
  }, [
    selectedNegItem,
    selectedBenchmarkItem,
    basePackageQuote,
    desiredNetSavings,
    useCustomAgreementValue,
    customAgreementValue,
    negRegPercent,
    negRegIncluded,
    negGstPercent,
    negGstIncluded,
    investorOriginalRatePerSft,
    investorEarlierTaxPercent,
  ]);

  const targetPrices = React.useMemo(() => {
    if (basePackageQuote <= 0) return [];
    const step = Math.max(0, stepAmount);
    const list = [
      basePackageQuote,
      basePackageQuote - step * 2,
      basePackageQuote - step * 3,
      basePackageQuote - step * 4,
      basePackageQuote - step * 5,
    ].filter((p) => p > 0);
    if (customTargetPrice > 0 && !list.includes(customTargetPrice)) {
      list.push(customTargetPrice);
    }
    return [...new Set(list)].sort((a, b) => b - a);
  }, [basePackageQuote, stepAmount, customTargetPrice]);

  const scenarios = React.useMemo(() => {
    if (!selectedNegItem) return [];
    return buildNegotiationScenarios(
      selectedNegItem.offer,
      targetPrices,
      selectedBenchmarkItem?.breakdown ?? null
    );
  }, [selectedNegItem, targetPrices, selectedBenchmarkItem]);

  // Loan & Cash-Needed Planner state
  const [loanOpen, setLoanOpen] = React.useState(false);
  const [loanOfferId, setLoanOfferId] = React.useState<string>(
    () => items[0]?.offer.id ?? ''
  );

  React.useEffect(() => {
    if (items.length > 0 && !items.some((i) => i.offer.id === loanOfferId)) {
      setLoanOfferId(items[0].offer.id);
    }
  }, [items, loanOfferId]);

  const loanItem = items.find((i) => i.offer.id === loanOfferId) ?? items[0];

  const defaultPropVal = loanItem
    ? loanItem.offer.pricingMode === 'all_inclusive'
      ? loanItem.breakdown.quotedPackagePrice
      : roundCurrency(
          loanItem.breakdown.basicPrice +
            loanItem.breakdown.floorRise.amount +
            loanItem.breakdown.facingCharges.amount +
            loanItem.breakdown.amenities.totalAdded +
            loanItem.breakdown.parking.totalAdded
        )
    : 0;

  const defaultNonFinanced = loanItem
    ? roundCurrency(
        loanItem.breakdown.totalEstimatedPurchaseCost - defaultPropVal
      )
    : 0;

  const [eligiblePropertyValue, setEligiblePropertyValue] = React.useState<number>(defaultPropVal);
  const [nonFinancedCashExtras, setNonFinancedCashExtras] = React.useState<number>(defaultNonFinanced);
  const [maxLtvPercent, setMaxLtvPercent] = React.useState<number>(75);
  const [totalSavingsAvailable, setTotalSavingsAvailable] = React.useState<number>(2500000);
  const [emergencyReserveToKeep, setEmergencyReserveToKeep] = React.useState<number>(300000);
  const [annualInterestRatePercent, setAnnualInterestRatePercent] = React.useState<number>(8.5);
  const [tenureYears, setTenureYears] = React.useState<number>(25);
  const [monthlyNetIncome, setMonthlyNetIncome] = React.useState<number>(125000);

  // Sync property value & cash extras when user switches selected offer
  const handleSelectLoanOffer = (id: string) => {
    setLoanOfferId(id);
    const found = items.find((i) => i.offer.id === id);
    if (!found) return;
    const pv =
      found.offer.pricingMode === 'all_inclusive'
        ? found.breakdown.quotedPackagePrice
        : roundCurrency(
            found.breakdown.basicPrice +
              found.breakdown.floorRise.amount +
              found.breakdown.facingCharges.amount +
              found.breakdown.amenities.totalAdded +
              found.breakdown.parking.totalAdded
          );
    const extras = roundCurrency(Math.max(0, found.breakdown.totalEstimatedPurchaseCost - pv));
    setEligiblePropertyValue(pv);
    setNonFinancedCashExtras(extras);
  };

  const loanResult = React.useMemo(
    () =>
      calculateLoanPlan({
        eligiblePropertyValue,
        nonFinancedCashExtras,
        maxLtvPercent,
        totalSavingsAvailable,
        emergencyReserveToKeep,
        annualInterestRatePercent,
        tenureYears,
        monthlyNetIncome,
      }),
    [
      eligiblePropertyValue,
      nonFinancedCashExtras,
      maxLtvPercent,
      totalSavingsAvailable,
      emergencyReserveToKeep,
      annualInterestRatePercent,
      tenureYears,
      monthlyNetIncome,
    ]
  );

  if (items.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* 1. Negotiation What-If Target Table */}
      <Card>
        <CardHeader className="p-0">
          <button
            type="button"
            onClick={() => setNegOpen((v) => !v)}
            aria-expanded={negOpen}
            className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer hover:bg-[var(--surface-elevated)] rounded-t-xl"
          >
            <div className="flex items-center gap-2.5">
              <Handshake className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <div>
                <CardTitle className="text-base">
                  Negotiation Target &amp; Implied Base Rate Simulator
                </CardTitle>
                <p className="text-xs text-[var(--text-secondary)]">
                  Test target package prices (e.g., ₹1.10 Cr, ₹1.08 Cr, ₹1.07 Cr) against your benchmark offer.
                </p>
              </div>
            </div>
            {negOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>
        </CardHeader>

        {negOpen && selectedNegItem && (
          <CardContent className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label htmlFor="neg-offer" className="text-xs">Offer to Negotiate</Label>
                <Select
                  id="neg-offer"
                  value={selectedNegItem.offer.id}
                  onChange={(e) => {
                    setNegOfferId(e.target.value);
                    setCustomTargetPrice(0);
                  }}
                  className="min-h-9 py-1 text-xs"
                >
                  {items.map((i) => (
                    <option key={i.offer.id} value={i.offer.id}>
                      {getOfferDisplayName(i.offer)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="neg-bench" className="text-xs">Benchmark Offer (Compare Savings)</Label>
                <Select
                  id="neg-bench"
                  value={selectedBenchmarkItem?.offer.id ?? ''}
                  onChange={(e) => setBenchmarkOfferId(e.target.value)}
                  className="min-h-9 py-1 text-xs"
                >
                  {items.map((i) => (
                    <option key={i.offer.id} value={i.offer.id}>
                      {getOfferDisplayName(i.offer)} ({fmt(i.breakdown.totalEstimatedPurchaseCost)})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="neg-step" className="text-xs">Step Down ({currency})</Label>
                <NumericTextInput
                  id="neg-step"
                  className="min-h-9"
                  value={stepAmount}
                  onValueChange={setStepAmount}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="neg-custom" className="text-xs">Custom Target Package ({currency})</Label>
                <NumericTextInput
                  id="neg-custom"
                  className="min-h-9"
                  value={customTargetPrice}
                  onValueChange={setCustomTargetPrice}
                />
              </div>
            </div>

            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full min-w-[540px] text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                    <th className="py-2 pr-3 text-left">Target Package Quote</th>
                    <th className="py-2 px-3 text-right">Total Cost (Incl. Handover)</th>
                    <th className="py-2 px-3 text-right">Implied Base Price</th>
                    <th className="py-2 px-3 text-right">Implied Rate / SFT</th>
                    <th className="py-2 pl-3 text-right">
                      vs {selectedBenchmarkItem ? getOfferDisplayName(selectedBenchmarkItem.offer) : 'Benchmark'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {scenarios.map((row) => (
                    <tr
                      key={row.targetPackagePrice}
                      className={
                        row.targetPackagePrice === customTargetPrice
                          ? 'bg-blue-50/50 dark:bg-blue-950/20'
                          : ''
                      }
                    >
                      <td className="py-2 pr-3 font-medium tabular-nums">
                        {fmt(row.targetPackagePrice)}
                        {row.targetPackagePrice === basePackageQuote && (
                          <Badge variant="neutral" className="ml-2">Current Quote</Badge>
                        )}
                        {row.targetPackagePrice === customTargetPrice &&
                          row.targetPackagePrice !== basePackageQuote && (
                            <Badge variant="primary" className="ml-2">Custom Target</Badge>
                          )}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(row.totalPurchaseCost)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(row.impliedBasicPrice)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">
                        {fmt(row.impliedRatePerSft)}/SFT
                      </td>
                      <td className="py-2 pl-3 text-right tabular-nums">
                        {row.savingsVsBenchmark > 0 ? (
                          <span className="font-semibold text-[var(--status-success)]">
                            Save {fmt(row.savingsVsBenchmark)}
                          </span>
                        ) : row.savingsVsBenchmark < 0 ? (
                          <span className="font-semibold text-[var(--status-danger)]">
                            +{fmt(Math.abs(row.savingsVsBenchmark))} pricier
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">Break-even</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Custom Agreement Value & Savings-Based Ask Calculator */}
            {agreementPlan && (
              <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                      Custom Agreement Value, Registration Savings &amp; Target Ask Solver
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Model lower registered agreement value, resale GST/registration savings, or investor earlier cost to calculate how much to ask.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useCustomAgreementValue}
                      onChange={(e) => setUseCustomAgreementValue(e.target.checked)}
                      className="h-4 w-4 rounded border-[var(--border-strong)]"
                    />
                    Register at custom / lower agreement value
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="neg-desired-savings" className="text-xs">
                      Desired Net Savings vs Benchmark ({currency})
                    </Label>
                    <NumericTextInput
                      id="neg-desired-savings"
                      className="min-h-9"
                      value={desiredNetSavings}
                      onValueChange={setDesiredNetSavings}
                    />
                  </div>

                  {useCustomAgreementValue && (
                    <>
                      <div className="space-y-1">
                        <Label htmlFor="neg-lower-agr-rate" className="text-xs">
                          Lower Agreement Rate / SFT (e.g. 3500)
                        </Label>
                        <NumericTextInput
                          id="neg-lower-agr-rate"
                          className="min-h-9"
                          placeholder="e.g. 3500"
                          value={lowerAgreementRatePerSft}
                          onValueChange={handleChangeLowerAgreementRatePerSft}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="neg-custom-agreement" className="text-xs">
                          Lower Agreement Value ({currency})
                        </Label>
                        <NumericTextInput
                          id="neg-custom-agreement"
                          className="min-h-9"
                          value={customAgreementValue}
                          onValueChange={handleChangeLowerAgreementValue}
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="neg-reg-pct" className="text-xs">
                        Reg + Stamp (%)
                      </Label>
                      <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={negRegIncluded}
                          onChange={(e) => setNegRegIncluded(e.target.checked)}
                        />
                        Incl.
                      </label>
                    </div>
                    <NumericTextInput
                      id="neg-reg-pct"
                      max={50}
                      className="min-h-9"
                      disabled={negRegIncluded}
                      value={negRegPercent}
                      onValueChange={setNegRegPercent}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="neg-gst-pct" className="text-xs">
                        GST (%)
                      </Label>
                      <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={negGstIncluded}
                          onChange={(e) => setNegGstIncluded(e.target.checked)}
                        />
                        Incl.
                      </label>
                    </div>
                    <NumericTextInput
                      id="neg-gst-pct"
                      max={50}
                      className="min-h-9"
                      disabled={negGstIncluded}
                      value={negGstPercent}
                      onValueChange={setNegGstPercent}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="neg-orig-rate" className="text-xs">
                      Seller Original Rate / SFT (Optional)
                    </Label>
                    <NumericTextInput
                      id="neg-orig-rate"
                      className="min-h-9"
                      placeholder="e.g. 4000"
                      value={investorOriginalRatePerSft}
                      onValueChange={setInvestorOriginalRatePerSft}
                    />
                  </div>

                  {investorOriginalRatePerSft > 0 && (
                    <div className="space-y-1">
                      <Label htmlFor="neg-orig-tax" className="text-xs">
                        Seller Earlier GST + Reg (%)
                      </Label>
                      <NumericTextInput
                        id="neg-orig-tax"
                        max={50}
                        className="min-h-9"
                        value={investorEarlierTaxPercent}
                        onValueChange={setInvestorEarlierTaxPercent}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Card A: Recommended Ask Price */}
                  <div className="rounded-xl border border-emerald-500/35 bg-[var(--status-success-bg)]/50 p-3.5 space-y-1.5 text-xs">
                    <div className="font-semibold uppercase tracking-wider text-[var(--status-success)]">
                      Recommended Ask Price
                    </div>
                    <div className="text-xl font-bold tabular-nums text-[var(--status-success)]">
                      {fmt(agreementPlan.recommendedAskSellingPrice)}
                      {agreementPlan.recommendedAskPerSft > 0 && (
                        <span className="ml-1.5 text-xs font-semibold">
                          ({fmt(agreementPlan.recommendedAskPerSft)}/SFT)
                        </span>
                      )}
                    </div>
                    <div className="space-y-0.5 text-[var(--text-primary)]">
                      <div>
                        {agreementPlan.negotiationCutFromQuote > 0
                          ? `Ask ${fmt(agreementPlan.negotiationCutFromQuote)} reduction from current quote`
                          : `Quote is already ${fmt(Math.abs(agreementPlan.negotiationCutFromQuote))} below target`}
                      </div>
                      <div className="text-[var(--text-secondary)]">
                        Opening Offer: <strong>{fmt(agreementPlan.aggressiveOpeningAsk)}</strong> · Walk-Away Cap:{' '}
                        <strong>{fmt(agreementPlan.breakEvenMaxSellingPrice)}</strong>
                      </div>
                    </div>
                    <div className="pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() =>
                          setCustomTargetPrice(agreementPlan.recommendedAskSellingPrice)
                        }
                      >
                        Test in Target Table ↑
                      </Button>
                    </div>
                  </div>

                  {/* Card B: Registration & Tax Effect */}
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-1.5 text-xs">
                    <div className="font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Tax &amp; Agreement Impact
                    </div>
                    <div className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      Taxes &amp; Reg Payable: {fmt(agreementPlan.totalTaxAndRegPayable)}
                    </div>
                    <div className="space-y-0.5 text-[var(--text-secondary)]">
                      <div>
                        Reg &amp; Stamp: {fmt(agreementPlan.buyerRegistrationOnAgreement)} · GST:{' '}
                        {fmt(agreementPlan.buyerGstAmount)}
                      </div>
                      {agreementPlan.registrationSavedViaCustomAgreement > 0 && (
                        <div className="font-medium text-[var(--status-success)]">
                          Saves {fmt(agreementPlan.registrationSavedViaCustomAgreement)} in registration vs full quote
                        </div>
                      )}
                      {agreementPlan.taxAdvantageVsBenchmark !== 0 && (
                        <div
                          className={
                            agreementPlan.taxAdvantageVsBenchmark > 0
                              ? 'font-medium text-[var(--status-success)]'
                              : 'text-[var(--status-danger)]'
                          }
                        >
                          {agreementPlan.taxAdvantageVsBenchmark > 0
                            ? `${fmt(agreementPlan.taxAdvantageVsBenchmark)} lower tax/reg than benchmark`
                            : `${fmt(Math.abs(agreementPlan.taxAdvantageVsBenchmark))} higher tax/reg than benchmark`}
                        </div>
                      )}
                      {agreementPlan.unregisteredBalanceOverAgreement > 0 && (
                        <div className="text-[var(--status-warning)] font-medium">
                          Non-agreement balance: {fmt(agreementPlan.unregisteredBalanceOverAgreement)} (not bank-loan eligible)
                        </div>
                      )}
                    </div>
                    <div className="pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => {
                          const extras = roundCurrency(
                            agreementPlan.unregisteredBalanceOverAgreement +
                              agreementPlan.totalTaxAndRegPayable +
                              selectedNegItem.breakdown.otherExpenses.totalAdded
                          );
                          setEligiblePropertyValue(agreementPlan.effectiveAgreementValue);
                          setNonFinancedCashExtras(extras);
                          setLoanOpen(true);
                        }}
                      >
                        Apply Agreement to Loan Planner ↓
                      </Button>
                    </div>
                  </div>

                  {/* Card C: Investor / Seller Earlier Purchase Margin */}
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 dark:border-blue-900 dark:bg-blue-950/20 p-3.5 space-y-1.5 text-xs">
                    <div className="font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
                      Seller Negotiation Room
                    </div>
                    {investorOriginalRatePerSft > 0 &&
                    agreementPlan.investorEstimatedAllInCost > 0 ? (
                      <>
                        <div className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                          Est. Seller Cost: {fmt(agreementPlan.investorEstimatedAllInCost)}
                        </div>
                        <div className="space-y-0.5 text-[var(--text-secondary)]">
                          <div>
                            Profit at Quote:{' '}
                            <strong className="text-[var(--text-primary)]">
                              {fmt(agreementPlan.investorProfitAtCurrentQuote)}
                            </strong>
                          </div>
                          <div>
                            Profit at Your Ask ({fmt(agreementPlan.recommendedAskSellingPrice)}):{' '}
                            <strong className="text-[var(--status-success)]">
                              {fmt(agreementPlan.investorProfitAtRecommendedAsk)} (
                              {agreementPlan.investorMarginPercentAtAsk}%)
                            </strong>
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="text-[var(--text-secondary)]">
                        Enter Seller Original Rate/SFT (e.g. 4000) to estimate how much margin the investor still earns at your negotiated ask price.
                      </p>
                    )}
                  </div>
                </div>

                {/* Lower Agreement Value Tax Arbitrage Audit */}
                {taxArbitrage && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-50/45 dark:bg-amber-950/20 p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h5 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                          Lower Agreement Tax Audit: Who Keeps the GST &amp; Registration Savings?
                        </h5>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Checks if a seller quoting an all-inclusive price is charging full taxes while actually paying lower GST/Registration on {fmt(customAgreementValue)}.
                        </p>
                      </div>
                      <Badge variant={taxArbitrage.excessPocketedBySeller > 0 ? 'warning' : 'success'}>
                        {taxArbitrage.excessPocketedBySeller > 0
                          ? `Seller Pockets ${fmt(taxArbitrage.excessPocketedBySeller)}`
                          : `Fair / Cheaper by ${fmt(Math.abs(taxArbitrage.excessPocketedBySeller))}`}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Full Tax Basis:
                      </span>
                      {(
                        [
                          ['implied_after_amenities', 'Deduct Amenities & Tax Inside Quote'],
                          ['benchmark_base', 'Investor / Builder Base + Amenities + Lower Tax'],
                          ['full_quote', `On Full Quote (${fmt(basePackageQuote)})`],
                          ['custom_tax', 'Custom Claimed Tax (₹)'],
                        ] as const
                      ).map(([modeKey, label]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => setFullTaxBasisMode(modeKey)}
                          className={`rounded-md border px-2 py-1 text-[11px] cursor-pointer ${
                            fullTaxBasisMode === modeKey
                              ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white font-medium'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {fullTaxBasisMode === 'custom_tax' ? (
                        <div className="space-y-1 sm:col-span-2">
                          <Label htmlFor="arb-custom-tax" className="text-[11px]">
                            Full Tax Seller Claims Is Included ({currency}, e.g. 1200000)
                          </Label>
                          <NumericTextInput
                            id="arb-custom-tax"
                            className="min-h-8 bg-[var(--surface-card)]"
                            value={customClaimedFullTaxAmount}
                            onValueChange={setCustomClaimedFullTaxAmount}
                          />
                        </div>
                      ) : fullTaxBasisMode === 'full_quote' ? (
                        <>
                          <div className="space-y-1">
                            <Label htmlFor="arb-full-gst" className="text-[11px]">
                              Full Quote GST (%)
                            </Label>
                            <NumericTextInput
                              id="arb-full-gst"
                              max={50}
                              className="min-h-8 bg-[var(--surface-card)]"
                              value={arbFullGstPct}
                              onValueChange={setArbFullGstPct}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="arb-full-reg" className="text-[11px]">
                              Full Quote Reg + Stamp (%)
                            </Label>
                            <NumericTextInput
                              id="arb-full-reg"
                              max={50}
                              className="min-h-8 bg-[var(--surface-card)]"
                              value={arbFullRegPct}
                              onValueChange={setArbFullRegPct}
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="space-y-1">
                            <Label htmlFor="arb-builder-rate" className="text-[11px]">
                              Investor / Builder Base Rate / SFT
                            </Label>
                            <NumericTextInput
                              id="arb-builder-rate"
                              className="min-h-8 bg-[var(--surface-card)]"
                              placeholder="e.g. 6600"
                              value={builderBaseRatePerSft}
                              onValueChange={handleChangeArbBaseRatePerSft}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="arb-base-total" className="text-[11px]">
                              Investor / Builder Base Price ({currency})
                            </Label>
                            <NumericTextInput
                              id="arb-base-total"
                              className="min-h-8 bg-[var(--surface-card)]"
                              placeholder="e.g. 8910000"
                              value={customTotalBasePriceArb}
                              onValueChange={handleChangeArbTotalBasePrice}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="arb-ref-extras" className="text-[11px]">
                              Amenities &amp; Parking Included ({currency})
                            </Label>
                            <NumericTextInput
                              id="arb-ref-extras"
                              className="min-h-8 bg-[var(--surface-card)]"
                              value={refExtrasForArbitrage}
                              onValueChange={setRefExtrasForArbitrage}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="arb-full-gst" className="text-[11px]">
                              Full-Rate GST (%)
                            </Label>
                            <NumericTextInput
                              id="arb-full-gst"
                              max={50}
                              className="min-h-8 bg-[var(--surface-card)]"
                              value={arbFullGstPct}
                              onValueChange={setArbFullGstPct}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="arb-full-reg" className="text-[11px]">
                              Full-Rate Reg + Stamp (%)
                            </Label>
                            <NumericTextInput
                              id="arb-full-reg"
                              max={50}
                              className="min-h-8 bg-[var(--surface-card)]"
                              value={arbFullRegPct}
                              onValueChange={setArbFullRegPct}
                            />
                          </div>
                        </>
                      )}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <Label htmlFor="arb-act-gst" className="text-[11px]">
                            Actual GST % on Lower Agr.
                          </Label>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => setActualGstOnLowerAgrPct(0)}
                              className={`rounded px-1.5 py-0.5 text-[10px] border cursor-pointer ${
                                actualGstOnLowerAgrPct === 0
                                  ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] font-semibold'
                                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-muted)]'
                              }`}
                            >
                              0%
                            </button>
                            <button
                              type="button"
                              onClick={() => setActualGstOnLowerAgrPct(5)}
                              className={`rounded px-1.5 py-0.5 text-[10px] border cursor-pointer ${
                                actualGstOnLowerAgrPct === 5
                                  ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] font-semibold'
                                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-muted)]'
                              }`}
                            >
                              5%
                            </button>
                          </div>
                        </div>
                        <NumericTextInput
                          id="arb-act-gst"
                          max={50}
                          className="min-h-8 bg-[var(--surface-card)]"
                          value={actualGstOnLowerAgrPct}
                          onValueChange={setActualGstOnLowerAgrPct}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="arb-act-reg" className="text-[11px]">
                          Actual Reg % on Lower Agreement
                        </Label>
                        <NumericTextInput
                          id="arb-act-reg"
                          max={50}
                          className="min-h-8 bg-[var(--surface-card)]"
                          value={actualRegOnLowerAgrPct}
                          onValueChange={setActualRegOnLowerAgrPct}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5 space-y-1">
                        <span className="text-[11px] text-[var(--text-secondary)] block">
                          Tax Savings from Lower Agreement
                        </span>
                        <span className="text-sm font-bold text-[var(--status-success)] tabular-nums">
                          {fmt(taxArbitrage.totalTaxSavedByLowerAgreement)}
                        </span>
                        <span className="block text-[11px] text-[var(--text-muted)]">
                          Full Tax {fmt(taxArbitrage.totalFullRateTaxes)} vs Actual{' '}
                          {fmt(taxArbitrage.totalActualTaxes)} (GST {fmt(taxArbitrage.gstSaved)} + Reg{' '}
                          {fmt(taxArbitrage.regSaved)})
                        </span>
                      </div>

                      <div className="rounded-lg border border-emerald-500/30 bg-[var(--surface-card)] p-2.5 space-y-1">
                        <span className="text-[11px] text-[var(--text-secondary)] block">
                          Fair Price (100% Tax Savings to You)
                        </span>
                        <span className="text-sm font-bold text-[var(--status-success)] tabular-nums">
                          {fmt(
                            fullTaxBasisMode === 'benchmark_base'
                              ? taxArbitrage.fairPackageAtSameBaseWithActualTax
                              : taxArbitrage.fairPackageDeductingTaxSavings
                          )}
                        </span>
                        <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {fullTaxBasisMode === 'benchmark_base'
                              ? 'Base + Extras + Actual Tax'
                              : `${fmt(basePackageQuote)} − ${fmt(
                                  Math.max(0, taxArbitrage.totalTaxSavedByLowerAgreement)
                                )}`}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[10px]"
                            onClick={() =>
                              setCustomTargetPrice(
                                fullTaxBasisMode === 'benchmark_base'
                                  ? taxArbitrage.fairPackageAtSameBaseWithActualTax
                                  : taxArbitrage.fairPackageDeductingTaxSavings
                              )
                            }
                          >
                            Use ↑
                          </Button>
                        </div>
                      </div>

                      <div className="rounded-lg border border-blue-500/30 bg-[var(--surface-card)] p-2.5 space-y-1">
                        <span className="text-[11px] text-[var(--text-secondary)] block">
                          50/50 Split of Tax Savings
                        </span>
                        <span className="text-sm font-bold text-[var(--brand-primary)] tabular-nums">
                          {fmt(taxArbitrage.splitFiftyFiftyTargetPackage)}
                        </span>
                        <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {fullTaxBasisMode === 'benchmark_base'
                              ? `Full-Tax Fair Ref: ${fmt(taxArbitrage.fairPackageAtSameBaseWithFullTax)}`
                              : `Seller keeps half (${fmt(
                                  roundCurrency(Math.max(0, taxArbitrage.totalTaxSavedByLowerAgreement) / 2)
                                )})`}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-6 px-2 text-[10px]"
                            onClick={() =>
                              setCustomTargetPrice(taxArbitrage.splitFiftyFiftyTargetPackage)
                            }
                          >
                            Use ↑
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* 4-Tier Tax-Savings Negotiation Ladder: Fair 0 -> Fair 3 */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          Fair Price Negotiation Tiers (Deducting Tax Savings from {fmt(basePackageQuote)})
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Tax Diff: {fmt(taxArbitrage.selectedFullTaxAmount)} − {fmt(taxArbitrage.totalActualTaxes)} ={' '}
                          <strong className="text-[var(--status-success)]">
                            {fmt(taxArbitrage.negotiableReductionFromTaxOnly)}
                          </strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {taxArbitrage.fairTiers.map((tier) => (
                          <div
                            key={tier.tierCode}
                            className={`rounded-lg border p-2.5 space-y-1 bg-[var(--surface-card)] ${
                              tier.tierCode === 'fair_3'
                                ? 'border-emerald-500/45'
                                : tier.tierCode === 'fair_2'
                                ? 'border-blue-500/40'
                                : 'border-[var(--border-subtle)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                                {tier.title}
                              </span>
                            </div>
                            <div
                              className={`text-sm font-bold tabular-nums ${
                                tier.tierCode === 'fair_3'
                                  ? 'text-[var(--status-success)]'
                                  : tier.tierCode === 'fair_2'
                                  ? 'text-[var(--brand-primary)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {fmt(tier.targetPackagePrice)}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--text-muted)]">
                              <span>
                                {tier.taxDiscountApplied > 0
                                  ? `−${fmt(tier.taxDiscountApplied)} tax share`
                                  : 'No tax discount'}
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-6 px-2 text-[10px]"
                                onClick={() => setCustomTargetPrice(tier.targetPackagePrice)}
                              >
                                Use ↑
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Direct Additive Builder: Base + Amenities + Lower Agreement Tax vs Quoted Price */}
                    {refBasePriceForArbitrage > 0 && (
                      <div className="rounded-lg border border-emerald-500/35 bg-[var(--status-success-bg)]/45 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[var(--text-primary)]">
                            Estimated Package (Investor/Builder Base + Amenities + Lower-Agreement Tax):{' '}
                            <span className="text-sm font-bold text-[var(--status-success)] tabular-nums">
                              {fmt(taxArbitrage.fairPackageAtSameBaseWithActualTax)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            Base {fmt(refBasePriceForArbitrage)} ({fmt(builderBaseRatePerSft)}/SFT) + Amenities{' '}
                            {fmt(refExtrasForArbitrage)} + Tax on {fmt(customAgreementValue)}{' '}
                            ({fmt(taxArbitrage.totalActualTaxes)}) vs Full Quoted{' '}
                            <strong className="text-[var(--text-primary)]">{fmt(basePackageQuote)}</strong> →{' '}
                            {basePackageQuote > taxArbitrage.fairPackageAtSameBaseWithActualTax ? (
                              <strong className="text-[var(--status-danger)]">
                                Ask {fmt(basePackageQuote - taxArbitrage.fairPackageAtSameBaseWithActualTax)} less
                              </strong>
                            ) : (
                              <strong className="text-[var(--status-success)]">
                                Quoted price is {fmt(taxArbitrage.fairPackageAtSameBaseWithActualTax - basePackageQuote)} lower
                              </strong>
                            )}
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] bg-[var(--surface-card)]"
                          onClick={() =>
                            setCustomTargetPrice(taxArbitrage.fairPackageAtSameBaseWithActualTax)
                          }
                        >
                          Use Estimated Price ↑
                        </Button>
                      </div>
                    )}

                    {/* Step-by-Step Detailed Explanation Summary */}
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-1.5 text-[11px] sm:text-xs">
                      <div className="font-semibold text-[var(--text-primary)]">
                        Detailed Tax &amp; Negotiation Explanation Summary
                      </div>
                      <ul className="space-y-1 text-[var(--text-secondary)] list-disc pl-4">
                        <li>
                          <strong>1. Full-Value Tax Included/Assumed:</strong>{' '}
                          {fullTaxBasisMode === 'implied_after_amenities' ? (
                            <>
                              Removing included amenities ({fmt(refExtrasForArbitrage)}) from {fmt(basePackageQuote)} yields implied net base{' '}
                              <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.impliedNetBaseAfterAmenitiesAndTax)}</strong>{' '}
                              ({selectedNegItem.offer.basicInfo.flatSizeSft > 0
                                ? `${fmt(
                                    roundCurrency(
                                      taxArbitrage.impliedNetBaseAfterAmenitiesAndTax /
                                        selectedNegItem.offer.basicInfo.flatSizeSft
                                    )
                                  )}/SFT`
                                : ''}
                              ), with full-rate GST <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.fullRateGstAmount)}</strong> + Reg{' '}
                              <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.fullRateRegAmount)}</strong> ={' '}
                              <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.selectedFullTaxAmount)}</strong>.
                            </>
                          ) : (
                            <>
                              GST <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.fullRateGstAmount)}</strong> + Reg{' '}
                              <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.fullRateRegAmount)}</strong> ={' '}
                              <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.selectedFullTaxAmount)}</strong>
                              {fullTaxBasisMode === 'full_quote'
                                ? ` (on full quote ${fmt(basePackageQuote)})`
                                : fullTaxBasisMode === 'custom_tax'
                                ? ' (seller claimed tax saving)'
                                : ` (on Builder base ${fmt(refBasePriceForArbitrage)} at ${fmt(builderBaseRatePerSft)}/SFT + ${fmt(refExtrasForArbitrage)} amenities)`}
                              .
                            </>
                          )}
                        </li>
                        <li>
                          <strong>2. Actual Tax Paid on Lower Agreement ({fmt(customAgreementValue)}):</strong>{' '}
                          {actualGstOnLowerAgrPct}% GST (<strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.actualGstOnAgreement)}</strong>) +{' '}
                          {actualRegOnLowerAgrPct}% Reg (<strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.actualRegOnAgreement)}</strong>) ={' '}
                          <strong className="text-[var(--text-primary)]">{fmt(taxArbitrage.totalActualTaxes)}</strong>.
                        </li>
                        <li>
                          <strong>3. Unshared GST &amp; Registration Tax Savings (Full Tax − Lower Agreement Tax):</strong>{' '}
                          {fmt(taxArbitrage.selectedFullTaxAmount)} − {fmt(taxArbitrage.totalActualTaxes)} ={' '}
                          <strong className="text-[var(--status-success)]">{fmt(taxArbitrage.totalTaxSavedByLowerAgreement)}</strong>{' '}
                          (GST diff {fmt(taxArbitrage.gstSaved)} + Reg diff {fmt(taxArbitrage.regSaved)}).
                        </li>
                        <li>
                          <strong>4. Fair Negotiated Price Deducting This Benefit from {fmt(basePackageQuote)}:</strong>{' '}
                          {fullTaxBasisMode === 'benchmark_base' ? (
                            <>
                              Builder base ({fmt(refBasePriceForArbitrage)}) + amenities ({fmt(refExtrasForArbitrage)}) + actual lower-agreement tax ({fmt(taxArbitrage.totalActualTaxes)}) ={' '}
                              <strong className="text-[var(--status-success)]">{fmt(taxArbitrage.fairPackageAtSameBaseWithActualTax)}</strong>
                              {taxArbitrage.baseDifferenceVsBenchmark > 0
                                ? ` (saves ${fmt(taxArbitrage.totalTaxSavedByLowerAgreement)} on taxes + ${fmt(
                                    Math.max(0, basePackageQuote - taxArbitrage.fairPackageAtSameBaseWithFullTax)
                                  )} base gap vs ${fmt(builderBaseRatePerSft)}/SFT).`
                                : '.'}
                            </>
                          ) : (
                            <>
                              {fmt(basePackageQuote)} − {fmt(Math.max(0, taxArbitrage.totalTaxSavedByLowerAgreement))} ={' '}
                              <strong className="text-[var(--status-success)]">{fmt(taxArbitrage.fairPackageDeductingTaxSavings)}</strong> (passing 100% of the lower-agreement tax savings to you).
                            </>
                          )}{' '}
                          {taxArbitrage.negotiableReductionTotal > 0 && (
                            <>
                              You can ask for{' '}
                              <strong className="text-[var(--status-danger)]">{fmt(taxArbitrage.negotiableReductionTotal)}</strong> off{' '}
                              {fmt(basePackageQuote)}, or aim for{' '}
                              <strong className="text-[var(--brand-primary)]">{fmt(taxArbitrage.splitFiftyFiftyTargetPackage)}</strong> on a 50/50 split.
                            </>
                          )}
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* 2. Home Loan, LTV, Upfront Cash & EMI Planner */}
      <Card>
        <CardHeader className="p-0">
          <button
            type="button"
            onClick={() => setLoanOpen((v) => !v)}
            aria-expanded={loanOpen}
            className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer hover:bg-[var(--surface-elevated)] rounded-t-xl"
          >
            <div className="flex items-center gap-2.5">
              <Banknote className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <div>
                <CardTitle className="text-base">
                  Home Loan, LTV &amp; Upfront Cash-Needed Planner
                </CardTitle>
                <p className="text-xs text-[var(--text-secondary)]">
                  Estimate down payment, bank loan at your LTV %, cash shortfall/surplus, and monthly EMI.
                </p>
              </div>
            </div>
            {loanOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>
        </CardHeader>

        {loanOpen && (
          <CardContent className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="loan-offer-select" className="text-xs">
                  Pre-fill Values From Offer
                </Label>
                <Select
                  id="loan-offer-select"
                  value={loanOfferId}
                  onChange={(e) => handleSelectLoanOffer(e.target.value)}
                  className="min-h-9 py-1 text-xs"
                >
                  {items.map((i) => (
                    <option key={i.offer.id} value={i.offer.id}>
                      {getOfferDisplayName(i.offer)} — {fmt(i.breakdown.totalEstimatedPurchaseCost)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-prop-val" className="text-xs">
                  Bank-Eligible Property Value ({currency})
                </Label>
                <NumericTextInput
                  id="loan-prop-val"
                  className="min-h-9"
                  value={eligiblePropertyValue}
                  onValueChange={setEligiblePropertyValue}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-extras" className="text-xs">
                  Non-Financed Taxes &amp; Handover ({currency})
                </Label>
                <NumericTextInput
                  id="loan-extras"
                  className="min-h-9"
                  value={nonFinancedCashExtras}
                  onValueChange={setNonFinancedCashExtras}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-ltv" className="text-xs">Max LTV (%)</Label>
                <NumericTextInput
                  id="loan-ltv"
                  max={100}
                  className="min-h-9"
                  value={maxLtvPercent}
                  onValueChange={setMaxLtvPercent}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-savings" className="text-xs">Total Savings Available ({currency})</Label>
                <NumericTextInput
                  id="loan-savings"
                  className="min-h-9"
                  value={totalSavingsAvailable}
                  onValueChange={setTotalSavingsAvailable}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-reserve" className="text-xs">Emergency Reserve to Keep ({currency})</Label>
                <NumericTextInput
                  id="loan-reserve"
                  className="min-h-9"
                  value={emergencyReserveToKeep}
                  onValueChange={setEmergencyReserveToKeep}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-income" className="text-xs">Monthly In-Hand Income ({currency})</Label>
                <NumericTextInput
                  id="loan-income"
                  className="min-h-9"
                  value={monthlyNetIncome}
                  onValueChange={setMonthlyNetIncome}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-rate" className="text-xs">Interest Rate (% p.a.)</Label>
                <NumericTextInput
                  id="loan-rate"
                  max={40}
                  className="min-h-9"
                  value={annualInterestRatePercent}
                  onValueChange={setAnnualInterestRatePercent}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="loan-tenure" className="text-xs">Tenure (Years)</Label>
                <NumericTextInput
                  id="loan-tenure"
                  integer
                  max={40}
                  className="min-h-9"
                  value={tenureYears}
                  onValueChange={setTenureYears}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                <span className="text-xs text-[var(--text-secondary)]">Max Bank Loan ({maxLtvPercent}% LTV)</span>
                <p className="mt-1 text-lg font-bold tabular-nums">{fmt(loanResult.maxLoanAmount)}</p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Actual loan needed: {fmt(loanResult.effectiveLoanToTake)}
                </span>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                <span className="text-xs text-[var(--text-secondary)]">Total Upfront Cash Needed</span>
                <p className="mt-1 text-lg font-bold tabular-nums">{fmt(loanResult.totalCashRequiredUpfront)}</p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Down {fmt(loanResult.minimumDownPayment)} + Extras {fmt(loanResult.nonFinancedCashExtras)}
                </span>
              </div>

              <div
                className={`rounded-lg border p-3 ${
                  loanResult.cashSurplusOrShortfall < 0
                    ? 'border-red-500/30 bg-[var(--status-danger-bg)]'
                    : 'border-emerald-500/30 bg-[var(--status-success-bg)]'
                }`}
              >
                <span className="text-xs font-medium">
                  {loanResult.cashSurplusOrShortfall < 0 ? 'Cash Shortfall' : 'Cash Surplus After Reserve'}
                </span>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    loanResult.cashSurplusOrShortfall < 0
                      ? 'text-[var(--status-danger)]'
                      : 'text-[var(--status-success)]'
                  }`}
                >
                  {loanResult.cashSurplusOrShortfall < 0
                    ? `−${fmt(Math.abs(loanResult.cashSurplusOrShortfall))}`
                    : `+${fmt(loanResult.cashSurplusOrShortfall)}`}
                </p>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Usable savings: {fmt(loanResult.usableOwnContribution)}
                </span>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                <span className="text-xs text-[var(--text-secondary)]">Estimated Monthly EMI</span>
                <p className="mt-1 text-lg font-bold tabular-nums">{fmt(loanResult.monthlyEmi)}/mo</p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {monthlyNetIncome > 0
                    ? `${formatPercent(loanResult.emiToIncomePercent)} of monthly income`
                    : `${tenureYears} yrs @ ${annualInterestRatePercent}%`}
                </span>
              </div>
            </div>

            {loanResult.cashSurplusOrShortfall < 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Your usable savings ({fmt(loanResult.usableOwnContribution)}) fall short of the required upfront cash ({fmt(loanResult.totalCashRequiredUpfront)}) by {fmt(Math.abs(loanResult.cashSurplusOrShortfall))}. Adjust LTV %, emergency reserve, or negotiate a lower purchase price.
                </span>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
