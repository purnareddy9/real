import { createEmptyExpense, createEmptyPropertyOffer, createId } from '@/data/defaults';
import { calculatePropertyCost } from '@/engine/costCalculator';
import type {
  AdditionalExpense,
  AmenitiesChargeItem,
  AppSettings,
  CustomTaxItem,
  ExpenseCategory,
  FacingCalculationType,
  FloorRiseCalculationType,
  GstCalculationMethod,
  PricingMode,
  PropertyOffer,
  RegistrationCalculationMethod,
  SavedComparisonGroup,
  TaxCalculationMode,
} from '@/types/property';
import { roundCurrency } from '@/utils/formatters';

export interface CsvImportWarning {
  rowNumber: number;
  offerName: string;
  message: string;
}

export interface CsvImportResult {
  offers: PropertyOffer[];
  warnings: CsvImportWarning[];
  errors: string[];
  headersFound: string[];
  sourceFormat?: 'csv' | 'json';
  comparisons?: SavedComparisonGroup[];
  settings?: Partial<AppSettings>;
  activePropertyIds?: string[];
}

export interface FullAppBackup {
  app: 'propvalue';
  version: number;
  exportedAt: string;
  properties: PropertyOffer[];
  comparisons: SavedComparisonGroup[];
  settings: AppSettings;
  activePropertyIds: string[];
}

type ParsedCell =
  | { kind: 'empty' }
  | { kind: 'included' }
  | { kind: 'not_applicable' }
  | { kind: 'percent'; value: number }
  | { kind: 'number'; value: number }
  | { kind: 'text'; raw: string };

/**
 * Parses RFC-4180 compliant CSV text (supports BOM, quoted commas, escaped quotes, CRLF/LF).
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (char === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
      i++;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[%₹$€£]/g, (m) => (m === '%' ? 'pct' : ''))
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseCellValue(rawValue: string | undefined): ParsedCell {
  const raw = (rawValue ?? '').trim();
  if (!raw || raw === '-' || raw === '—') {
    return { kind: 'empty' };
  }

  const lower = raw.toLowerCase();
  if (lower === 'included' || lower === 'incl' || lower === 'incl.' || lower === 'yes') {
    return { kind: 'included' };
  }
  if (lower === 'n/a' || lower === 'na' || lower === 'not applicable' || lower === 'none') {
    return { kind: 'not_applicable' };
  }

  if (raw.endsWith('%')) {
    const numeric = Number(raw.slice(0, -1).replace(/[^0-9.-]/g, ''));
    if (Number.isFinite(numeric)) {
      return { kind: 'percent', value: numeric };
    }
  }

  const cleanedNumber = raw.replace(/[₹$€£,\s]/g, '').replace(/\/sft$/i, '');
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleanedNumber)) {
    const numeric = Number(cleanedNumber);
    if (Number.isFinite(numeric)) {
      return { kind: 'number', value: numeric };
    }
  }

  return { kind: 'text', raw };
}

function parseOfferNameAndLabel(rawOffer: string): {
  label: string;
  builderOrSellerName: string;
} {
  const trimmed = rawOffer.trim();
  if (!trimmed) return { label: '', builderOrSellerName: '' };

  const parts = trimmed.split(/\s+[–-]\s+/);
  if (parts.length >= 2) {
    return {
      label: parts[0].trim(),
      builderOrSellerName: parts.slice(1).join(' - ').trim(),
    };
  }
  return {
    label: trimmed,
    builderOrSellerName: trimmed,
  };
}

function parseFloorString(raw: string): { floorNumber?: number; totalFloors?: number } {
  const match = raw.match(/(\d+)\s*(?:\/|of)\s*(\d+)/i);
  if (match) {
    return {
      floorNumber: Number(match[1]),
      totalFloors: Number(match[2]),
    };
  }
  const single = raw.match(/\d+/);
  if (single) {
    return { floorNumber: Number(single[0]) };
  }
  return {};
}

function findColumnIndex(
  normalizedHeaders: string[],
  aliases: string[],
  excludeIndices: number[] = []
): number {
  for (const alias of aliases) {
    const exact = normalizedHeaders.findIndex(
      (h, idx) => !excludeIndices.includes(idx) && h === alias
    );
    if (exact !== -1) return exact;
  }
  for (const alias of aliases) {
    const partial = normalizedHeaders.findIndex(
      (h, idx) => !excludeIndices.includes(idx) && h.includes(alias)
    );
    if (partial !== -1) return partial;
  }
  return -1;
}

function parseAmenityCell(
  cell: ParsedCell,
  fallback: AmenitiesChargeItem
): AmenitiesChargeItem {
  if (cell.kind === 'included') return { inclusion: 'included', amount: 0 };
  if (cell.kind === 'not_applicable') return { inclusion: 'not_applicable', amount: 0 };
  if (cell.kind === 'number') {
    return cell.value > 0
      ? { inclusion: 'additional', amount: cell.value }
      : { inclusion: 'not_applicable', amount: 0 };
  }
  return fallback;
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

function parseKeyValueRule(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of raw.split('|')) {
    const idx = part.indexOf(':');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = val;
    }
  }
  return result;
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

function parseAdditionalExpensesDetail(raw: string): AdditionalExpense[] {
  if (!raw.trim()) return [];
  const validCategories: ExpenseCategory[] = [
    'Corpus & Maintenance',
    'Utilities & Connections',
    'Legal & Documentation',
    'Handover & Association',
    'Other',
  ];

  const items: AdditionalExpense[] = [];
  for (const entry of raw.split(';')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;

    const bracketMatch = trimmed.match(/^(.+?)=([+-]?\d+(?:\.\d+)?)\s*(?:\[(.*)\])?$/);
    if (!bracketMatch) continue;

    const name = bracketMatch[1].trim();
    const amount = Number(bracketMatch[2]);
    if (!Number.isFinite(amount)) continue;

    const meta = parseKeyValueRule((bracketMatch[3] ?? '').replace(/=/g, ':'));
    const category = validCategories.includes(meta.cat as ExpenseCategory)
      ? (meta.cat as ExpenseCategory)
      : 'Other';

    items.push(
      createEmptyExpense({
        name,
        calculationType:
          meta.ctype === 'per_sft' || meta.ctype === 'per_sft_months'
            ? meta.ctype
            : 'fixed',
        costSheetSection:
          meta.sec === 'D' ? 'section_d' : meta.sec === 'C' ? 'section_c' : undefined,
        ratePerSft: Number(meta.rate) || 0,
        months: Number(meta.mo) || 0,
        amount: Math.max(0, amount),
        category,
        requirement: meta.req === 'optional' ? 'optional' : 'mandatory',
        applicable: meta.app !== '0',
        includedInQuotedPrice: meta.incl === '1',
        isConfirmed: meta.conf !== '0',
        notes: meta.notes ?? '',
      })
    );
  }
  return items;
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

function parseCustomTaxes(raw: string): CustomTaxItem[] {
  if (!raw.trim()) return [];
  const validTypes: CustomTaxItem['calculationType'][] = [
    'percentage_basic',
    'percentage_agreement',
    'fixed',
  ];
  const result: CustomTaxItem[] = [];
  for (const entry of raw.split(';')) {
    if (!entry.trim()) continue;
    const kv = parseKeyValueRule(entry);
    if (!kv.name) continue;
    result.push({
      id: createId('tax'),
      name: kv.name,
      calculationType: validTypes.includes(kv.type as CustomTaxItem['calculationType'])
        ? (kv.type as CustomTaxItem['calculationType'])
        : 'percentage_basic',
      value: Number(kv.val) || 0,
      applicable: kv.app !== '0',
      includedInQuotedPrice: kv.incl === '1',
      isConfirmed: kv.conf === '1',
    });
  }
  return result;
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

function sanitizeImportedOffer(raw: Partial<PropertyOffer>, index: number): PropertyOffer {
  const base = createEmptyPropertyOffer(raw.label ?? `Imported Offer ${index + 1}`);
  const merged: PropertyOffer = {
    ...base,
    ...raw,
    id: createId('prop'),
    isSample: false,
    basicInfo: { ...base.basicInfo, ...(raw.basicInfo ?? {}) },
    basicPrice: { ...base.basicPrice, ...(raw.basicPrice ?? {}) },
    allInclusivePackage: {
      ...base.allInclusivePackage,
      ...(raw.allInclusivePackage ?? {}),
      includedComponents: {
        ...base.allInclusivePackage.includedComponents,
        ...(raw.allInclusivePackage?.includedComponents ?? {}),
      },
    },
    floorRise: { ...base.floorRise, ...(raw.floorRise ?? {}) },
    facingCharges: { ...base.facingCharges, ...(raw.facingCharges ?? {}) },
    amenitiesAndParking: {
      amenities: {
        ...base.amenitiesAndParking.amenities,
        ...(raw.amenitiesAndParking?.amenities ?? {}),
      },
      coveredCarParking: {
        ...base.amenitiesAndParking.coveredCarParking,
        ...(raw.amenitiesAndParking?.coveredCarParking ?? {}),
      },
      additionalParking: {
        ...base.amenitiesAndParking.additionalParking,
        ...(raw.amenitiesAndParking?.additionalParking ?? {}),
      },
      clubhouse: {
        ...base.amenitiesAndParking.clubhouse,
        ...(raw.amenitiesAndParking?.clubhouse ?? {}),
      },
      otherFacilities: {
        ...base.amenitiesAndParking.otherFacilities,
        ...(raw.amenitiesAndParking?.otherFacilities ?? {}),
      },
    },
    simplifiedTax: { ...base.simplifiedTax, ...(raw.simplifiedTax ?? {}) },
    gst: { ...base.gst, ...(raw.gst ?? {}) },
    registration: { ...base.registration, ...(raw.registration ?? {}) },
    customTaxes: Array.isArray(raw.customTaxes)
      ? raw.customTaxes.map((t) => ({ ...t, id: createId('tax') }))
      : [],
    additionalExpenses: Array.isArray(raw.additionalExpenses)
      ? raw.additionalExpenses.map((e) => ({ ...e, id: createId('exp') }))
      : [],
    uds: {
      udsArea: raw.uds?.udsArea ?? base.uds?.udsArea ?? 0,
      udsUnit: raw.uds?.udsUnit ?? base.uds?.udsUnit ?? 'sq_yds',
      landRatePerUnit: raw.uds?.landRatePerUnit ?? base.uds?.landRatePerUnit ?? 0,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return merged;
}

/**
 * Unified importer supporting CSV files/text (full-fidelity export or generic spreadsheet)
 * as well as PropValue JSON backups.
 */
export function importDataFromText(rawText: string): CsvImportResult {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      offers: [],
      warnings: [],
      errors: ['Input data is empty.'],
      headersFound: [],
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<FullAppBackup> | Partial<PropertyOffer>[];
      const rawOffers = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.properties)
        ? parsed.properties
        : null;

      if (!rawOffers) {
        return {
          offers: [],
          warnings: [],
          errors: ['Invalid JSON backup format: expected a "properties" array.'],
          headersFound: [],
          sourceFormat: 'json',
        };
      }

      const idMap = new Map<string, string>();
      const offers = rawOffers.map((raw, idx) => {
        const sanitized = sanitizeImportedOffer(raw, idx);
        if (raw.id) {
          idMap.set(raw.id, sanitized.id);
        }
        return sanitized;
      });

      const comparisons: SavedComparisonGroup[] | undefined = !Array.isArray(parsed) && Array.isArray(parsed.comparisons)
        ? parsed.comparisons.map((grp) => ({
            ...grp,
            id: createId('cmp'),
            propertyIds: (grp.propertyIds ?? []).map((oldId) => idMap.get(oldId) ?? oldId),
            createdAt: grp.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }))
        : undefined;

      const activePropertyIds: string[] | undefined =
        !Array.isArray(parsed) && Array.isArray(parsed.activePropertyIds)
          ? parsed.activePropertyIds
              .map((oldId) => idMap.get(oldId))
              .filter((id): id is string => Boolean(id))
          : undefined;

      return {
        offers,
        warnings: [],
        errors: offers.length === 0 ? ['The JSON backup contains 0 offers.'] : [],
        headersFound: ['JSON Backup'],
        sourceFormat: 'json',
        comparisons,
        settings: !Array.isArray(parsed) ? parsed.settings : undefined,
        activePropertyIds,
      };
    } catch {
      return {
        offers: [],
        warnings: [],
        errors: ['Could not parse JSON backup text. Check that the full JSON was copied.'],
        headersFound: [],
        sourceFormat: 'json',
      };
    }
  }

  const csvResult = importPropertyOffersFromCsv(trimmed);
  return { ...csvResult, sourceFormat: 'csv' };
}

export function importPropertyOffersFromCsv(csvText: string): CsvImportResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) {
    return {
      offers: [],
      warnings: [],
      errors: ['The CSV file is empty.'],
      headersFound: [],
    };
  }

  if (matrix.length < 2) {
    return {
      offers: [],
      warnings: [],
      errors: ['The CSV must include a header row and at least one property offer row.'],
      headersFound: matrix[0],
    };
  }

  const rawHeaders = matrix[0];
  const normHeaders = rawHeaders.map(normalizeHeader);

  const basicPerSftCol = findColumnIndex(normHeaders, [
    'basic sft',
    'basic price sft',
    'basic price per sft',
    'price per sft',
    'rate sft',
    'rate',
  ]);
  const basicOrPackageCol = findColumnIndex(normHeaders, [
    'basic package price',
    'basic price',
    'quoted price',
    'quoted amount',
  ]);
  const packageOnlyCol = findColumnIndex(
    normHeaders,
    ['quoted package price', 'package price', 'all inclusive price'],
    [basicOrPackageCol]
  );
  const taxModeCol = findColumnIndex(normHeaders, ['tax mode']);
  const gstRuleCol = findColumnIndex(normHeaders, ['gst rule']);
  const regRuleCol = findColumnIndex(normHeaders, ['reg rule', 'registration rule']);
  const stampRuleCol = findColumnIndex(normHeaders, ['stamp duty rule']);
  const simplifiedTaxRuleCol = findColumnIndex(normHeaders, ['simplified tax rule']);
  const floorRiseRuleCol = findColumnIndex(normHeaders, ['floor rise rule']);
  const facingRuleCol = findColumnIndex(normHeaders, ['facing rule']);

  const gstPctCol = findColumnIndex(normHeaders, ['gst pct', 'gst rate'], [gstRuleCol]);
  const gstCol = findColumnIndex(normHeaders, ['gst', 'gst amount'], [gstPctCol, gstRuleCol]);
  const regPctCol = findColumnIndex(
    normHeaders,
    ['registration pct', 'reg pct', 'reg stamp pct'],
    [regRuleCol]
  );
  const regCol = findColumnIndex(
    normHeaders,
    ['reg stamp duty', 'reg stamp', 'registration', 'registration stamp duty', 'registration amount'],
    [regPctCol, regRuleCol]
  );
  const stampDutyCol = findColumnIndex(
    normHeaders,
    ['stamp duty'],
    [regCol, stampRuleCol]
  );

  const floorRiseCol = findColumnIndex(normHeaders, ['floor rise', 'floor rise charges', 'floor rise amount'], [floorRiseRuleCol]);
  const facingCol = findColumnIndex(normHeaders, ['facing', 'direction'], [facingRuleCol]);
  const facingChargeCol = findColumnIndex(
    normHeaders,
    ['facing charges', 'facing charge', 'facing cost'],
    [facingRuleCol, facingCol]
  );
  const additionalParkingCol = findColumnIndex(normHeaders, ['additional parking']);
  const parkingCol = findColumnIndex(
    normHeaders,
    ['parking', 'car parking', 'covered car parking'],
    [additionalParkingCol]
  );
  const otherFacilitiesCol = findColumnIndex(normHeaders, ['other facilities']);
  const additionalExpensesDetailCol = findColumnIndex(normHeaders, ['additional expenses detail']);

  const col = {
    offer: findColumnIndex(normHeaders, ['offer', 'offer name', 'label', 'title', 'name']),
    builder: findColumnIndex(normHeaders, ['builder seller', 'builder', 'seller', 'investor', 'seller name']),
    project: findColumnIndex(normHeaders, ['project', 'project name', 'property name', 'community']),
    propertyType: findColumnIndex(normHeaders, ['property type', 'type']),
    unit: findColumnIndex(normHeaders, ['unit', 'unit no', 'unit number', 'flat no', 'flat number']),
    mode: findColumnIndex(normHeaders, ['mode', 'pricing mode'], [taxModeCol]),
    taxMode: taxModeCol,
    location: findColumnIndex(normHeaders, ['location', 'area', 'city', 'locality']),
    configuration: findColumnIndex(normHeaders, ['configuration', 'config', 'bhk']),
    size: findColumnIndex(normHeaders, ['size sft', 'flat size sft', 'flat size', 'sft', 'area sft', 'sqft']),
    floor: findColumnIndex(normHeaders, ['floor', 'floor number', 'floor no']),
    totalFloors: findColumnIndex(normHeaders, ['total floors', 'floors']),
    facing: facingCol,
    possession: findColumnIndex(normHeaders, ['possession', 'possession date', 'handover date']),
    saleType: findColumnIndex(normHeaders, ['sale type', 'new resale']),
    basicPerSft: basicPerSftCol,
    basicOrPackage: basicOrPackageCol,
    packageOnly: packageOnlyCol,
    lastEditedBase: findColumnIndex(normHeaders, ['last edited base']),
    includedInPackage: findColumnIndex(normHeaders, ['included in package']),
    floorRise: floorRiseCol,
    floorRiseRule: floorRiseRuleCol,
    facingCharge: facingChargeCol,
    facingRule: facingRuleCol,
    amenities: findColumnIndex(normHeaders, ['amenities', 'amenities cost', 'amenities charges']),
    parking: parkingCol,
    additionalParking: additionalParkingCol,
    clubhouse: findColumnIndex(normHeaders, ['clubhouse']),
    otherFacilities: otherFacilitiesCol,
    simplifiedTaxRule: simplifiedTaxRuleCol,
    gstPct: gstPctCol,
    gst: gstCol,
    gstRule: gstRuleCol,
    regPct: regPctCol,
    reg: regCol,
    regRule: regRuleCol,
    stampDuty: stampDutyCol,
    stampRule: stampRuleCol,
    customTaxes: findColumnIndex(normHeaders, ['custom taxes']),
    additionalExpensesDetail: additionalExpensesDetailCol,
    otherExpenses: findColumnIndex(
      normHeaders,
      ['other handover', 'other handover expenses', 'additional charges', 'other expenses', 'handover charges'],
      [additionalExpensesDetailCol]
    ),
    corpus: findColumnIndex(normHeaders, ['corpus fund', 'corpus']),
    maintenance: findColumnIndex(normHeaders, ['maintenance', 'maintenance advance']),
    documentation: findColumnIndex(normHeaders, ['documentation', 'documentation charges']),
    water: findColumnIndex(normHeaders, ['water', 'water meter', 'water connection']),
    electricity: findColumnIndex(normHeaders, ['electricity', 'electricity charges']),
    udsArea: findColumnIndex(normHeaders, ['uds area', 'uds sq yds', 'uds sft', 'uds']),
    udsUnit: findColumnIndex(normHeaders, ['uds unit']),
    landRate: findColumnIndex(normHeaders, ['land rate unit', 'land rate', 'land rate per unit', 'land price']),
    notes: findColumnIndex(normHeaders, ['notes', 'remarks', 'comments']),
  };

  const hasRecognizedPriceOrSize =
    col.size !== -1 ||
    col.basicPerSft !== -1 ||
    col.basicOrPackage !== -1 ||
    col.packageOnly !== -1 ||
    col.offer !== -1 ||
    col.builder !== -1;

  if (!hasRecognizedPriceOrSize) {
    return {
      offers: [],
      warnings: [],
      errors: [
        'Could not recognize property columns in the CSV header. Download the CSV template or check column names like Offer, Mode, Size (SFT), Basic / SFT, or Basic / Package Price.',
      ],
      headersFound: rawHeaders,
    };
  }

  const offers: PropertyOffer[] = [];
  const warnings: CsvImportWarning[] = [];

  for (let rowIdx = 1; rowIdx < matrix.length; rowIdx++) {
    const row = matrix[rowIdx];
    const rowNum = rowIdx + 1;

    const getRaw = (idx: number) => (idx >= 0 && idx < row.length ? row[idx].trim() : '');
    const getParsed = (idx: number) => parseCellValue(idx >= 0 && idx < row.length ? row[idx] : '');

    const offerRaw = getRaw(col.offer);
    const builderRaw = getRaw(col.builder);
    const parsedOfferName = parseOfferNameAndLabel(offerRaw || builderRaw || `Imported Offer ${rowIdx}`);

    const offer = createEmptyPropertyOffer(
      col.builder !== -1 && offerRaw ? offerRaw : parsedOfferName.label
    );
    offer.id = createId('prop');
    offer.isSample = false;
    offer.basicInfo.builderOrSellerName = builderRaw || parsedOfferName.builderOrSellerName;
    offer.basicInfo.projectName = getRaw(col.project);
    if (getRaw(col.propertyType)) offer.basicInfo.propertyType = getRaw(col.propertyType);
    if (getRaw(col.unit)) offer.basicInfo.unitNumber = getRaw(col.unit);
    if (getRaw(col.location)) offer.basicInfo.location = getRaw(col.location);
    if (getRaw(col.configuration)) offer.basicInfo.configuration = getRaw(col.configuration);
    if (getRaw(col.facing)) offer.basicInfo.facing = getRaw(col.facing);
    if (getRaw(col.possession)) offer.basicInfo.possessionDate = getRaw(col.possession);
    if (getRaw(col.notes)) offer.basicInfo.notes = getRaw(col.notes);

    const udsAreaCell = getParsed(col.udsArea);
    const udsUnitRaw = getRaw(col.udsUnit).toLowerCase();
    const landRateCell = getParsed(col.landRate);
    offer.uds = {
      udsArea: udsAreaCell.kind === 'number' ? Math.max(0, udsAreaCell.value) : 0,
      udsUnit: udsUnitRaw.includes('sft') || udsUnitRaw.includes('ft') ? 'sft' : 'sq_yds',
      landRatePerUnit: landRateCell.kind === 'number' ? Math.max(0, landRateCell.value) : 0,
    };

    const saleTypeRaw = getRaw(col.saleType).toLowerCase();
    if (saleTypeRaw.includes('resale')) {
      offer.basicInfo.saleType = 'Resale';
    } else if (saleTypeRaw) {
      offer.basicInfo.saleType = 'New Property';
    }

    const sizeCell = getParsed(col.size);
    if (sizeCell.kind === 'number') {
      offer.basicInfo.flatSizeSft = Math.max(0, sizeCell.value);
    }

    const floorRaw = getRaw(col.floor);
    if (floorRaw) {
      const parsedFloor = parseFloorString(floorRaw);
      if (parsedFloor.floorNumber !== undefined) {
        offer.basicInfo.floorNumber = parsedFloor.floorNumber;
        offer.floorRise.selectedFloor = parsedFloor.floorNumber;
      }
      if (parsedFloor.totalFloors !== undefined) {
        offer.basicInfo.totalFloors = parsedFloor.totalFloors;
      }
    }
    const totalFloorsCell = getParsed(col.totalFloors);
    if (totalFloorsCell.kind === 'number') {
      offer.basicInfo.totalFloors = Math.max(1, totalFloorsCell.value);
    }

    // Pricing Mode detection
    const modeRaw = getRaw(col.mode).toLowerCase();
    const gstCell = getParsed(col.gst);
    const regCell = getParsed(col.reg);
    const stampCell = getParsed(col.stampDuty);
    const packageOnlyCell = getParsed(col.packageOnly);
    const basicOrPackageCell = getParsed(col.basicOrPackage);
    const basicPerSftCell = getParsed(col.basicPerSft);

    let pricingMode: PricingMode = 'itemized';
    if (
      modeRaw.includes('all') ||
      modeRaw.includes('inclusive') ||
      modeRaw.includes('package') ||
      modeRaw.includes('lump')
    ) {
      pricingMode = 'all_inclusive';
    } else if (
      !modeRaw &&
      ((packageOnlyCell.kind === 'number' && packageOnlyCell.value > 0) ||
        (gstCell.kind === 'included' && regCell.kind === 'included'))
    ) {
      pricingMode = 'all_inclusive';
    }
    offer.pricingMode = pricingMode;

    const flatSize = offer.basicInfo.flatSizeSft;
    const perSftNum = basicPerSftCell.kind === 'number' ? Math.max(0, basicPerSftCell.value) : 0;
    const baseOrPkgNum =
      packageOnlyCell.kind === 'number'
        ? Math.max(0, packageOnlyCell.value)
        : basicOrPackageCell.kind === 'number'
        ? Math.max(0, basicOrPackageCell.value)
        : 0;

    const lastEditedBaseRaw = getRaw(col.lastEditedBase);
    if (pricingMode === 'all_inclusive') {
      offer.allInclusivePackage.quotedPackagePrice = baseOrPkgNum;
      if (perSftNum > 0) {
        offer.basicPrice.pricePerSft = perSftNum;
        offer.basicPrice.totalBasicPrice =
          flatSize > 0 ? roundCurrency(flatSize * perSftNum) : 0;
        offer.basicPrice.lastEditedField = 'per_sft';
      }

      const includedInPkgRaw = getRaw(col.includedInPackage);
      if (col.includedInPackage !== -1) {
        const incSet = new Set(
          includedInPkgRaw
            .split(/[;,]/)
            .map((s) => s.trim())
            .filter(Boolean)
        );
        offer.allInclusivePackage.includedComponents = {
          floorRise: incSet.has('floorRise'),
          facingCharges: incSet.has('facingCharges'),
          amenities: incSet.has('amenities'),
          parking: incSet.has('parking'),
          gst: incSet.has('gst'),
          registration: incSet.has('registration'),
          stampDuty: incSet.has('stampDuty'),
        };
      } else {
        offer.allInclusivePackage.includedComponents = {
          floorRise: getParsed(col.floorRise).kind === 'included',
          facingCharges: getParsed(col.facingCharge).kind === 'included',
          amenities: getParsed(col.amenities).kind === 'included',
          parking: getParsed(col.parking).kind === 'included',
          gst: gstCell.kind === 'included',
          registration: regCell.kind === 'included',
          stampDuty:
            stampCell.kind === 'included' ||
            (col.stampDuty === -1 && regCell.kind === 'included'),
        };
      }
    } else {
      if (lastEditedBaseRaw === 'total' && baseOrPkgNum > 0) {
        offer.basicPrice.totalBasicPrice = baseOrPkgNum;
        offer.basicPrice.pricePerSft =
          perSftNum > 0 ? perSftNum : flatSize > 0 ? roundCurrency(baseOrPkgNum / flatSize) : 0;
        offer.basicPrice.lastEditedField = 'total';
      } else if (perSftNum > 0 && flatSize > 0) {
        offer.basicPrice.pricePerSft = perSftNum;
        offer.basicPrice.totalBasicPrice = roundCurrency(perSftNum * flatSize);
        offer.basicPrice.lastEditedField = 'per_sft';
      } else if (baseOrPkgNum > 0) {
        offer.basicPrice.totalBasicPrice = baseOrPkgNum;
        offer.basicPrice.pricePerSft =
          flatSize > 0 ? roundCurrency(baseOrPkgNum / flatSize) : perSftNum;
        offer.basicPrice.lastEditedField = 'total';
      } else if (perSftNum > 0) {
        offer.basicPrice.pricePerSft = perSftNum;
        offer.basicPrice.lastEditedField = 'per_sft';
      }
    }

    // Floor Rise (prefer structured Floor Rise Rule if available)
    const floorRiseRuleRaw = getRaw(col.floorRiseRule);
    if (floorRiseRuleRaw) {
      const rule = parseKeyValueRule(floorRiseRuleRaw);
      const validTypes: FloorRiseCalculationType[] = [
        'per_sft',
        'total_per_sft',
        'per_floor',
        'percentage_basic',
        'custom',
      ];
      offer.floorRise.applicable = rule.app === '1';
      offer.floorRise.includedInQuotedPrice = rule.incl === '1';
      if (validTypes.includes(rule.type as FloorRiseCalculationType)) {
        offer.floorRise.calculationType = rule.type as FloorRiseCalculationType;
      }
      if (rule.start !== undefined) offer.floorRise.startingFloor = Number(rule.start) || 1;
      if (rule.rate !== undefined) offer.floorRise.rate = Number(rule.rate) || 0;
      offer.floorRise.manualOverrideEnabled = rule.ovr === '1';
      if (rule.ovramt !== undefined) {
        offer.floorRise.manualOverrideAmount = Number(rule.ovramt) || 0;
      }
    } else {
      const floorRiseCell = getParsed(col.floorRise);
      if (floorRiseCell.kind === 'included') {
        offer.floorRise.applicable = true;
        offer.floorRise.includedInQuotedPrice = true;
      } else if (floorRiseCell.kind === 'number' && floorRiseCell.value > 0) {
        offer.floorRise.applicable = true;
        offer.floorRise.includedInQuotedPrice = false;
        offer.floorRise.calculationType = 'custom';
        offer.floorRise.manualOverrideEnabled = true;
        offer.floorRise.manualOverrideAmount = floorRiseCell.value;
      }
    }

    // Facing Charges (prefer structured Facing Rule if available)
    const facingRuleRaw = getRaw(col.facingRule);
    if (facingRuleRaw) {
      const rule = parseKeyValueRule(facingRuleRaw);
      const validTypes: FacingCalculationType[] = ['per_sft', 'percentage_basic', 'custom'];
      offer.facingCharges.applicable = rule.app === '1';
      offer.facingCharges.includedInQuotedPrice = rule.incl === '1';
      if (validTypes.includes(rule.type as FacingCalculationType)) {
        offer.facingCharges.calculationType = rule.type as FacingCalculationType;
      }
      if (rule.rate !== undefined) offer.facingCharges.rate = Number(rule.rate) || 0;
      offer.facingCharges.manualOverrideEnabled = rule.ovr === '1';
      if (rule.ovramt !== undefined) {
        offer.facingCharges.manualOverrideAmount = Number(rule.ovramt) || 0;
      }
    } else {
      const facingCell = getParsed(col.facingCharge);
      if (facingCell.kind === 'included') {
        offer.facingCharges.applicable = true;
        offer.facingCharges.includedInQuotedPrice = true;
      } else if (facingCell.kind === 'number' && facingCell.value > 0) {
        offer.facingCharges.applicable = true;
        offer.facingCharges.includedInQuotedPrice = false;
        offer.facingCharges.calculationType = 'custom';
        offer.facingCharges.manualOverrideEnabled = true;
        offer.facingCharges.manualOverrideAmount = facingCell.value;
      }
    }

    // Amenities & Parking items
    offer.amenitiesAndParking.amenities = parseAmenityCell(
      getParsed(col.amenities),
      offer.amenitiesAndParking.amenities
    );
    offer.amenitiesAndParking.coveredCarParking = parseAmenityCell(
      getParsed(col.parking),
      offer.amenitiesAndParking.coveredCarParking
    );
    if (col.additionalParking !== -1) {
      offer.amenitiesAndParking.additionalParking = parseAmenityCell(
        getParsed(col.additionalParking),
        offer.amenitiesAndParking.additionalParking
      );
    }
    if (col.clubhouse !== -1) {
      offer.amenitiesAndParking.clubhouse = parseAmenityCell(
        getParsed(col.clubhouse),
        offer.amenitiesAndParking.clubhouse
      );
    }
    if (col.otherFacilities !== -1) {
      offer.amenitiesAndParking.otherFacilities = parseAmenityCell(
        getParsed(col.otherFacilities),
        offer.amenitiesAndParking.otherFacilities
      );
    }

    // Tax Mode & Rules
    const taxModeRaw = getRaw(col.taxMode).toLowerCase();
    const gstRuleRaw = getRaw(col.gstRule);
    const regRuleRaw = getRaw(col.regRule);
    const stampRuleRaw = getRaw(col.stampRule);
    const simplifiedTaxRuleRaw = getRaw(col.simplifiedTaxRule);

    if (simplifiedTaxRuleRaw) {
      const rule = parseKeyValueRule(simplifiedTaxRuleRaw);
      offer.simplifiedTax.includedInQuotedPrice = rule.incl === '1';
      offer.simplifiedTax.manualOverrideEnabled = rule.ovr === '1';
      offer.simplifiedTax.manualOverrideAmount = Number(rule.ovramt) || 0;
      offer.simplifiedTax.isConfirmed = rule.conf === '1';
    }

    if (gstRuleRaw || regRuleRaw) {
      const explicitTaxMode: TaxCalculationMode = taxModeRaw.includes('detail')
        ? 'detailed'
        : 'simplified';
      offer.taxMode = explicitTaxMode;

      if (gstRuleRaw) {
        const g = parseKeyValueRule(gstRuleRaw);
        const validMethods: GstCalculationMethod[] = [
          'percentage_basic',
          'percentage_basic_amenities',
          'percentage_basic_amenities_floor_facing',
          'percentage_basic_amenities_parking',
          'percentage_custom',
          'manual',
        ];
        offer.gst.applicable = g.app === '1';
        offer.gst.includedInQuotedPrice = g.incl === '1';
        if (validMethods.includes(g.method as GstCalculationMethod)) {
          offer.gst.calculationMethod = g.method as GstCalculationMethod;
        }
        offer.gst.percentage = Number(g.pct) || 0;
        offer.gst.customRatePerSft = Number(g.crate) || 0;
        offer.gst.customIncludeExtras = g.cextras !== '0';
        offer.gst.customTaxableAmount = Number(g.custom) || 0;
        offer.gst.manualAmount = Number(g.manual) || 0;
      }

      if (regRuleRaw) {
        const r = parseKeyValueRule(regRuleRaw);
        const validMethods: RegistrationCalculationMethod[] = [
          'percentage_basic',
          'percentage_basic_amenities',
          'percentage_basic_amenities_floor_facing',
          'percentage_agreement',
          'percentage_custom',
          'manual',
        ];
        offer.registration.applicable = r.app === '1';
        offer.registration.includedInQuotedPrice = r.incl === '1';
        if (validMethods.includes(r.method as RegistrationCalculationMethod)) {
          offer.registration.calculationMethod = r.method as RegistrationCalculationMethod;
        }
        offer.registration.registrationPercentage = Number(r.pct) || 0;
        offer.registration.customRatePerSft = Number(r.crate) || 0;
        offer.registration.customIncludeExtras = r.cextras !== '0';
        offer.registration.customTaxableAmount = Number(r.custom) || 0;
        offer.registration.manualRegistrationAmount = Number(r.manual) || 0;
      }

      if (stampRuleRaw) {
        const s = parseKeyValueRule(stampRuleRaw);
        offer.registration.stampDutyUsePercentage = s.usepct !== '0';
        offer.registration.stampDutyPercentage = Number(s.pct) || 0;
        offer.registration.stampDutyManualAmount = Number(s.manual) || 0;
        offer.registration.transferDocumentationCharges = Number(s.transfer) || 0;
      }
    } else {
      const gstPctCell = getParsed(col.gstPct);
      const regPctCell = getParsed(col.regPct);
      const hasExplicitTaxAmounts =
        gstCell.kind === 'number' ||
        regCell.kind === 'number' ||
        stampCell.kind === 'number' ||
        gstCell.kind === 'percent' ||
        regCell.kind === 'percent' ||
        gstPctCell.kind === 'number' ||
        gstPctCell.kind === 'percent' ||
        regPctCell.kind === 'number' ||
        regPctCell.kind === 'percent';

      if (
        gstCell.kind === 'included' &&
        regCell.kind === 'included' &&
        !hasExplicitTaxAmounts
      ) {
        offer.taxMode = 'simplified';
        offer.simplifiedTax.includedInQuotedPrice = true;
        offer.gst.includedInQuotedPrice = true;
        offer.registration.includedInQuotedPrice = true;
      } else if (hasExplicitTaxAmounts || gstCell.kind === 'included' || regCell.kind === 'included') {
        offer.taxMode = 'detailed';

        if (gstCell.kind === 'included') {
          offer.gst.applicable = true;
          offer.gst.includedInQuotedPrice = true;
        } else if (gstCell.kind === 'percent') {
          offer.gst.applicable = true;
          offer.gst.calculationMethod = 'percentage_basic';
          offer.gst.percentage = gstCell.value;
        } else if (gstPctCell.kind === 'number' || gstPctCell.kind === 'percent') {
          offer.gst.applicable = true;
          offer.gst.calculationMethod = 'percentage_basic';
          offer.gst.percentage = gstPctCell.value;
        } else if (gstCell.kind === 'number') {
          offer.gst.applicable = gstCell.value > 0;
          offer.gst.calculationMethod = 'manual';
          offer.gst.manualAmount = gstCell.value;
        } else {
          offer.gst.applicable = false;
        }

        if (regCell.kind === 'included') {
          offer.registration.applicable = true;
          offer.registration.includedInQuotedPrice = true;
        } else if (regCell.kind === 'percent') {
          offer.registration.applicable = true;
          offer.registration.calculationMethod = 'percentage_basic';
          offer.registration.registrationPercentage = regCell.value;
        } else if (regPctCell.kind === 'number' || regPctCell.kind === 'percent') {
          offer.registration.applicable = true;
          offer.registration.calculationMethod = 'percentage_basic';
          offer.registration.registrationPercentage = regPctCell.value;
        } else if (regCell.kind === 'number') {
          offer.registration.applicable = regCell.value > 0;
          offer.registration.calculationMethod = 'manual';
          offer.registration.manualRegistrationAmount = regCell.value;
        } else {
          offer.registration.applicable = false;
        }

        if (stampCell.kind === 'number' && stampCell.value > 0) {
          offer.registration.applicable = true;
          offer.registration.stampDutyUsePercentage = false;
          offer.registration.stampDutyManualAmount = stampCell.value;
        }
      } else {
        offer.taxMode = 'simplified';
      }
    }

    // Custom Taxes
    const customTaxesRaw = getRaw(col.customTaxes);
    if (customTaxesRaw) {
      offer.customTaxes = parseCustomTaxes(customTaxesRaw);
    }

    // Additional / Handover Expenses (prefer lossless Additional Expenses Detail column)
    const expDetailRaw = getRaw(col.additionalExpensesDetail);
    if (col.additionalExpensesDetail !== -1) {
      offer.additionalExpenses = parseAdditionalExpensesDetail(expDetailRaw);
    } else {
      const namedExpenses: Array<{
        idx: number;
        name: string;
        category: PropertyOffer['additionalExpenses'][number]['category'];
      }> = [
        { idx: col.corpus, name: 'Corpus Fund', category: 'Corpus & Maintenance' },
        { idx: col.maintenance, name: 'Maintenance', category: 'Corpus & Maintenance' },
        { idx: col.documentation, name: 'Documentation Charges', category: 'Legal & Documentation' },
        { idx: col.water, name: 'Water Connection', category: 'Utilities & Connections' },
        { idx: col.electricity, name: 'Electricity Charges', category: 'Utilities & Connections' },
      ];

      let namedTotal = 0;
      for (const item of namedExpenses) {
        const cell = getParsed(item.idx);
        if (cell.kind === 'number' && cell.value > 0) {
          namedTotal += cell.value;
          offer.additionalExpenses.push(
            createEmptyExpense({
              name: item.name,
              amount: cell.value,
              category: item.category,
              requirement: 'mandatory',
              applicable: true,
              includedInQuotedPrice: false,
              isConfirmed: false,
            })
          );
        }
      }

      const otherExpCell = getParsed(col.otherExpenses);
      if (otherExpCell.kind === 'number' && otherExpCell.value > 0) {
        const remainder = otherExpCell.value - namedTotal;
        if (namedTotal === 0) {
          offer.additionalExpenses.push(
            createEmptyExpense({
              name: 'Handover & Other Charges',
              amount: otherExpCell.value,
              category: 'Handover & Association',
              requirement: 'mandatory',
              applicable: true,
              includedInQuotedPrice: false,
              isConfirmed: false,
            })
          );
        } else if (remainder > 0) {
          offer.additionalExpenses.push(
            createEmptyExpense({
              name: 'Other Handover Charges',
              amount: remainder,
              category: 'Handover & Association',
              requirement: 'mandatory',
              applicable: true,
              includedInQuotedPrice: false,
              isConfirmed: false,
            })
          );
        }
      }
    }

    if (offer.basicInfo.flatSizeSft <= 0) {
      warnings.push({
        rowNumber: rowNum,
        offerName: parsedOfferName.label || `Row ${rowNum}`,
        message: 'Missing or 0 Size (SFT).',
      });
    }
    if (
      offer.pricingMode === 'itemized' &&
      offer.basicPrice.pricePerSft <= 0 &&
      offer.basicPrice.totalBasicPrice <= 0
    ) {
      warnings.push({
        rowNumber: rowNum,
        offerName: parsedOfferName.label || `Row ${rowNum}`,
        message: 'Missing Basic Price or Price/SFT.',
      });
    }
    if (
      offer.pricingMode === 'all_inclusive' &&
      offer.allInclusivePackage.quotedPackagePrice <= 0
    ) {
      warnings.push({
        rowNumber: rowNum,
        offerName: parsedOfferName.label || `Row ${rowNum}`,
        message: 'Missing Quoted Package Price.',
      });
    }

    offers.push(offer);
  }

  return {
    offers,
    warnings,
    errors: [],
    headersFound: rawHeaders,
  };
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
