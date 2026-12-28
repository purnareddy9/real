import { calculatePropertyCost } from '@/engine/costCalculator';
import type {
  AdditionalExpense,
  AmenitiesChargeItem,
  AppSettings,
  CustomTaxItem,
  PropertyOffer,
  SavedComparisonGroup,
} from '@/types/property';
import type { FullAppBackup } from '@/features/comparison/services/csvTypes';

export type { FullAppBackup };

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatAmenityExportCell(item: AmenitiesChargeItem): string | number {
  if (item.inclusion === 'included') return 'Included';
  if (item.inclusion === 'not_applicable') return 'N/A';
  return item.amount || 0;
}

function serializeKeyValueRule(parts: Record<string, string | number | boolean>): string {
  return Object.entries(parts)
    .map(([k, v]) => `${k}:${String(v).replace(/[|;\r\n]/g, ' ')}`)
    .join('|');
}

function serializeAdditionalExpenses(expenses: AdditionalExpense[]): string {
  return expenses
    .map((e) => {
      const safeName = e.name.replace(/[=;|,\r\n]/g, ' ').trim() || 'Expense';
      const flags = [
        `cat=${e.category}`,
        `req=${e.requirement}`,
        `app=${e.applicable ? 1 : 0}`,
        `incl=${e.includedInQuotedPrice ? 1 : 0}`,
        `conf=${e.isConfirmed ? 1 : 0}`,
      ];
      if (e.calculationType && e.calculationType !== 'fixed') {
        flags.push(`ctype=${e.calculationType}`);
        flags.push(`rate=${e.ratePerSft ?? 0}`);
        if (e.calculationType === 'per_sft_months') {
          flags.push(`mo=${e.months ?? 0}`);
        }
      }
      if (e.costSheetSection) {
        flags.push(`sec=${e.costSheetSection === 'section_d' ? 'D' : 'C'}`);
      }
      if (e.notes.trim()) {
        flags.push(`notes=${e.notes.replace(/[=;|]/g, ' ').trim()}`);
      }
      return `${safeName}=${e.amount} [${flags.join('|')}]`;
    })
    .join('; ');
}

function serializeCustomTaxes(taxes: CustomTaxItem[]): string {
  return taxes
    .map((t) =>
      serializeKeyValueRule({
        name: t.name || 'Custom Tax',
        type: t.calculationType,
        val: t.value,
        app: t.applicable ? 1 : 0,
        incl: t.includedInQuotedPrice ? 1 : 0,
        conf: t.isConfirmed ? 1 : 0,
      })
    )
    .join('; ');
}

/**
 * Exports ALL added property offers to a complete, human-readable CSV that preserves
 * itemized rates, floor-rise/facing rules, tax configuration, and individual expense rows
 * so users can export from one tab/browser and import cleanly into another.
 */
export function exportAddedOffersToCsv(offers: PropertyOffer[]): string {
  const headers = [
    'Offer',
    'Builder / Seller',
    'Project',
    'Property Type',
    'Unit',
    'Mode',
    'Tax Mode',
    'Location',
    'Configuration',
    'Size (SFT)',
    'Floor',
    'Total Floors',
    'Facing',
    'Sale Type',
    'Possession Date',
    'Basic / SFT',
    'Basic / Package Price',
    'Last Edited Base',
    'Included In Package',
    'Floor Rise',
    'Floor Rise Rule',
    'Facing Charges',
    'Facing Rule',
    'Amenities',
    'Parking',
    'Additional Parking',
    'Clubhouse',
    'Other Facilities',
    'Simplified Tax Rule',
    'GST',
    'GST Rule',
    'Reg. & Stamp Duty',
    'Reg Rule',
    'Stamp Duty Rule',
    'Custom Taxes',
    'Additional Expenses Detail',
    'Other / Handover',
    'Total Purchase Cost',
    'UDS Area',
    'UDS Unit',
    'Land Rate / Unit',
    'Est. Land Value',
    'Notes',
  ];

  const rows = offers.map((offer) => {
    const breakdown = calculatePropertyCost(offer);
    const incPkg = offer.allInclusivePackage.includedComponents;
    const includedList = (
      [
        ['floorRise', incPkg.floorRise],
        ['facingCharges', incPkg.facingCharges],
        ['amenities', incPkg.amenities],
        ['parking', incPkg.parking],
        ['gst', incPkg.gst],
        ['registration', incPkg.registration],
        ['stampDuty', incPkg.stampDuty],
      ] as const
    )
      .filter(([, checked]) => checked)
      .map(([key]) => key)
      .join(';');

    const floorRiseRule = serializeKeyValueRule({
      app: offer.floorRise.applicable ? 1 : 0,
      incl: offer.floorRise.includedInQuotedPrice ? 1 : 0,
      type: offer.floorRise.calculationType,
      start: offer.floorRise.startingFloor,
      rate: offer.floorRise.rate,
      ovr: offer.floorRise.manualOverrideEnabled ? 1 : 0,
      ovramt: offer.floorRise.manualOverrideAmount,
    });

    const facingRule = serializeKeyValueRule({
      app: offer.facingCharges.applicable ? 1 : 0,
      incl: offer.facingCharges.includedInQuotedPrice ? 1 : 0,
      type: offer.facingCharges.calculationType,
      rate: offer.facingCharges.rate,
      ovr: offer.facingCharges.manualOverrideEnabled ? 1 : 0,
      ovramt: offer.facingCharges.manualOverrideAmount,
    });

    const simplifiedTaxRule = serializeKeyValueRule({
      incl: offer.simplifiedTax.includedInQuotedPrice ? 1 : 0,
      ovr: offer.simplifiedTax.manualOverrideEnabled ? 1 : 0,
      ovramt: offer.simplifiedTax.manualOverrideAmount,
      conf: offer.simplifiedTax.isConfirmed ? 1 : 0,
    });

    const gstRule = serializeKeyValueRule({
      app: offer.gst.applicable ? 1 : 0,
      incl: offer.gst.includedInQuotedPrice ? 1 : 0,
      method: offer.gst.calculationMethod,
      pct: offer.gst.percentage,
      crate: offer.gst.customRatePerSft ?? 0,
      cextras: offer.gst.customIncludeExtras === false ? 0 : 1,
      custom: offer.gst.customTaxableAmount,
      manual: offer.gst.manualAmount,
    });

    const regRule = serializeKeyValueRule({
      app: offer.registration.applicable ? 1 : 0,
      incl: offer.registration.includedInQuotedPrice ? 1 : 0,
      method: offer.registration.calculationMethod,
      pct: offer.registration.registrationPercentage,
      crate: offer.registration.customRatePerSft ?? 0,
      cextras: offer.registration.customIncludeExtras === false ? 0 : 1,
      custom: offer.registration.customTaxableAmount,
      manual: offer.registration.manualRegistrationAmount,
    });

    const stampRule = serializeKeyValueRule({
      usepct: offer.registration.stampDutyUsePercentage ? 1 : 0,
      pct: offer.registration.stampDutyPercentage,
      manual: offer.registration.stampDutyManualAmount,
      transfer: offer.registration.transferDocumentationCharges,
    });

    const gstDisplay = !offer.gst.applicable
      ? 'N/A'
      : offer.gst.includedInQuotedPrice
      ? 'Included'
      : offer.gst.calculationMethod === 'manual'
      ? offer.gst.manualAmount
      : `${offer.gst.percentage}%`;

    const regDisplay = !offer.registration.applicable
      ? 'N/A'
      : offer.registration.includedInQuotedPrice
      ? 'Included'
      : offer.registration.calculationMethod === 'manual'
      ? offer.registration.manualRegistrationAmount
      : `${offer.registration.registrationPercentage}%`;

    return [
      offer.label,
      offer.basicInfo.builderOrSellerName,
      offer.basicInfo.projectName,
      offer.basicInfo.propertyType,
      offer.basicInfo.unitNumber,
      offer.pricingMode === 'all_inclusive' ? 'All-Inclusive Package' : 'Itemized',
      offer.taxMode === 'detailed' ? 'Detailed' : 'Simplified',
      offer.basicInfo.location,
      offer.basicInfo.configuration,
      offer.basicInfo.flatSizeSft,
      offer.basicInfo.floorNumber,
      offer.basicInfo.totalFloors,
      offer.basicInfo.facing,
      offer.basicInfo.saleType,
      offer.basicInfo.possessionDate,
      offer.basicPrice.pricePerSft,
      offer.pricingMode === 'all_inclusive'
        ? offer.allInclusivePackage.quotedPackagePrice
        : breakdown.basicPrice,
      offer.basicPrice.lastEditedField,
      includedList,
      breakdown.floorRise.includedInPackage ? 'Included' : breakdown.floorRise.amount,
      floorRiseRule,
      breakdown.facingCharges.includedInPackage ? 'Included' : breakdown.facingCharges.amount,
      facingRule,
      formatAmenityExportCell(offer.amenitiesAndParking.amenities),
      formatAmenityExportCell(offer.amenitiesAndParking.coveredCarParking),
      formatAmenityExportCell(offer.amenitiesAndParking.additionalParking),
      formatAmenityExportCell(offer.amenitiesAndParking.clubhouse),
      formatAmenityExportCell(offer.amenitiesAndParking.otherFacilities),
      simplifiedTaxRule,
      gstDisplay,
      gstRule,
      regDisplay,
      regRule,
      stampRule,
      serializeCustomTaxes(offer.customTaxes),
      serializeAdditionalExpenses(offer.additionalExpenses),
      breakdown.otherExpenses.totalAdded,
      breakdown.totalEstimatedPurchaseCost,
      offer.uds?.udsArea ?? 0,
      offer.uds?.udsUnit ?? 'sq_yds',
      offer.uds?.landRatePerUnit ?? 0,
      breakdown.uds.landValue,
      offer.basicInfo.notes,
    ];
  });

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  return csvLines.join('\n');
}

export function downloadAddedOffersCsv(
  offers: PropertyOffer[],
  filename = 'property-offers-data.csv'
): void {
  if (offers.length === 0) return;
  const csv = exportAddedOffersToCsv(offers);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, filename);
}

export function exportFullBackupJson(data: {
  properties: PropertyOffer[];
  comparisons: SavedComparisonGroup[];
  settings: AppSettings;
  activePropertyIds: string[];
}): string {
  const payload: FullAppBackup = {
    app: 'propvalue',
    version: 1,
    exportedAt: new Date().toISOString(),
    properties: data.properties,
    comparisons: data.comparisons,
    settings: data.settings,
    activePropertyIds: data.activePropertyIds,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadFullBackupJson(
  data: {
    properties: PropertyOffer[];
    comparisons: SavedComparisonGroup[];
    settings: AppSettings;
    activePropertyIds: string[];
  },
  filename = 'propvalue-backup.json'
): void {
  const json = exportFullBackupJson(data);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  triggerFileDownload(blob, filename);
}

export function generateCsvTemplateContent(): string {
  const headers = [
    'Offer',
    'Mode',
    'Project',
    'Location',
    'Configuration',
    'Size (SFT)',
    'Floor',
    'Facing',
    'Basic / SFT',
    'Basic / Package Price',
    'Floor Rise',
    'Facing Charges',
    'Amenities',
    'Parking',
    'GST',
    'Reg. & Stamp Duty',
    'Other / Handover',
    'Notes',
  ];

  const rows = [
    [
      'Builder Offer – Sample Builder',
      'Itemized',
      'Sample Residency',
      'Main Corridor',
      '3 BHK',
      '1350',
      '6 / 14',
      'East',
      '6800',
      '9180000',
      '67500',
      '0',
      '600000',
      '0',
      '5%',
      '7.5%',
      '254700',
      'Builder itemized sample row',
    ],
    [
      'Investor Deal – Individual Investor',
      'All-Inclusive Package',
      'Sample Residency',
      'Main Corridor',
      '3 BHK',
      '1350',
      '8 / 14',
      'East',
      '0',
      '11200000',
      'Included',
      'Included',
      'Included',
      'Included',
      'Included',
      'Included',
      '254700',
      'Investor all-inclusive package sample row',
    ],
  ];

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function downloadCsvTemplate(): void {
  const blob = new Blob(['\uFEFF' + generateCsvTemplateContent()], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerFileDownload(blob, 'property-offers-template.csv');
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
