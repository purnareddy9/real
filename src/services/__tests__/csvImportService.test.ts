import { describe, expect, it } from 'vitest';
import {
  createSampleOffers,
  createSampleSavedComparison,
  DEFAULT_APP_SETTINGS,
} from '@/data/defaults';
import { compareProperties } from '@/engine/comparisonEngine';
import { calculatePropertyCost } from '@/engine/costCalculator';
import {
  exportAddedOffersToCsv,
  exportFullBackupJson,
  generateCsvTemplateContent,
  importDataFromText,
  importPropertyOffersFromCsv,
  parseCsvMatrix,
} from '@/services/csvImportService';

describe('csvImportService', () => {
  it('parses quoted commas, BOM, and escaped quotes cleanly', () => {
    const csv = '\uFEFF"Offer","Location","Notes"\n"Builder A – Tower 1","West, Zone 2","Includes ""early"" discount"\r\n';
    const matrix = parseCsvMatrix(csv);
    expect(matrix).toHaveLength(2);
    expect(matrix[1]).toEqual([
      'Builder A – Tower 1',
      'West, Zone 2',
      'Includes "early" discount',
    ]);
  });

  it('imports the generated CSV template accurately for both itemized and all-inclusive offers', () => {
    const templateCsv = generateCsvTemplateContent();
    const result = importPropertyOffersFromCsv(templateCsv);

    expect(result.errors).toEqual([]);
    expect(result.offers).toHaveLength(2);

    const [builder, investor] = result.offers;
    expect(builder.pricingMode).toBe('itemized');
    expect(builder.basicInfo.flatSizeSft).toBe(1350);
    expect(builder.basicInfo.floorNumber).toBe(6);
    expect(builder.basicInfo.totalFloors).toBe(14);
    expect(builder.basicPrice.pricePerSft).toBe(6800);

    const builderCalc = calculatePropertyCost(builder);
    expect(builderCalc.basicPrice).toBe(9180000);
    expect(builderCalc.totalEstimatedPurchaseCost).toBeGreaterThan(11000000);

    expect(investor.pricingMode).toBe('all_inclusive');
    expect(investor.allInclusivePackage.quotedPackagePrice).toBe(11200000);
    expect(investor.allInclusivePackage.includedComponents.gst).toBe(true);
    expect(investor.allInclusivePackage.includedComponents.registration).toBe(true);

    const investorCalc = calculatePropertyCost(investor);
    expect(investorCalc.totalEstimatedPurchaseCost).toBe(11200000 + 254700);
  });

  it('imports Indian currency formatted exported comparison CSV accurately', () => {
    const samples = createSampleOffers();
    const analysis = compareProperties(samples);
    const first = analysis.items[0];
    const second = analysis.items[1];

    const exportedCsv = [
      'Offer,Mode,Location,Configuration,Size (SFT),Floor,Basic / SFT,Basic / Package Price,Floor Rise,Facing Charges,Amenities,Parking,GST,Reg. & Stamp Duty,Other / Handover',
      `"Builder (6th Floor) – Sample Builder",Itemized,Main Corridor,3 BHK,1350,6 / 14,"₹6,800","₹91,80,000","₹67,500",₹0,"₹6,00,000",₹0,"₹4,89,000","₹6,88,500","₹2,54,700"`,
      `"Investor Deal – Individual Investor",All-Inclusive Package,Main Corridor,3 BHK,1350,8 / 14,"₹6,979","₹1,12,00,000",Included,Included,Included,Included,Included,Included,"₹2,54,700"`,
    ].join('\n');

    const result = importPropertyOffersFromCsv(exportedCsv);
    expect(result.errors).toEqual([]);
    expect(result.offers).toHaveLength(2);

    const importedFirstCost = calculatePropertyCost(result.offers[0]).totalEstimatedPurchaseCost;
    const importedSecondCost = calculatePropertyCost(result.offers[1]).totalEstimatedPurchaseCost;

    expect(importedFirstCost).toBe(first.breakdown.totalEstimatedPurchaseCost);
    expect(importedSecondCost).toBe(second.breakdown.totalEstimatedPurchaseCost);
  });

  it('returns an error when CSV lacks recognizable columns or data rows', () => {
    expect(importPropertyOffersFromCsv('').errors.length).toBeGreaterThan(0);
    expect(importPropertyOffersFromCsv('ColA,ColB\n1,2').errors.length).toBeGreaterThan(0);
  });

  it('losslessly roundtrips all added offers via exportAddedOffersToCsv -> importDataFromText', () => {
    const samples = createSampleOffers();
    // Mutate Offer A with dynamic floor rise rule, facing rule, and optional expense to verify rule fidelity
    samples[0].floorRise = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: 5,
      selectedFloor: 6,
      rate: 50,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    samples[0].facingCharges = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    samples[0].additionalExpenses[0].requirement = 'optional';

    const csv = exportAddedOffersToCsv(samples);
    const parsed = importDataFromText(csv);

    expect(parsed.sourceFormat).toBe('csv');
    expect(parsed.errors).toEqual([]);
    expect(parsed.offers).toHaveLength(samples.length);

    samples.forEach((orig, idx) => {
      const reimported = parsed.offers[idx];
      expect(calculatePropertyCost(reimported).totalEstimatedPurchaseCost).toBe(
        calculatePropertyCost(orig).totalEstimatedPurchaseCost
      );
      expect(reimported.additionalExpenses.length).toBe(orig.additionalExpenses.length);
      expect(reimported.floorRise.rate).toBe(orig.floorRise.rate);
      expect(reimported.facingCharges.rate).toBe(orig.facingCharges.rate);
      expect(reimported.pricingMode).toBe(orig.pricingMode);
      expect(reimported.uds?.udsArea).toBe(orig.uds?.udsArea);
      expect(reimported.uds?.landRatePerUnit).toBe(orig.uds?.landRatePerUnit);
    });

    expect(parsed.offers[0].additionalExpenses[0].requirement).toBe('optional');
  });

  it('roundtrips full JSON backup including saved comparisons and settings', () => {
    const samples = createSampleOffers();
    const comparisons = [createSampleSavedComparison()];
    const json = exportFullBackupJson({
      properties: samples,
      comparisons,
      settings: { ...DEFAULT_APP_SETTINGS, userNamePlaceholder: 'Purna' },
      activePropertyIds: samples.map((s) => s.id),
    });

    const parsed = importDataFromText(json);
    expect(parsed.sourceFormat).toBe('json');
    expect(parsed.errors).toEqual([]);
    expect(parsed.offers).toHaveLength(samples.length);
    expect(parsed.comparisons).toHaveLength(1);
    expect(parsed.comparisons?.[0].propertyIds).toEqual(parsed.offers.map((o) => o.id));
    expect(parsed.settings?.userNamePlaceholder).toBe('Purna');
  });
});
