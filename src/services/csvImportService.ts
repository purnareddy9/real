import { createEmptyExpense, createEmptyPropertyOffer, createId } from '@/data/defaults';
import type { PricingMode, PropertyOffer } from '@/types/property';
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

  // Strip currency symbols, spaces, commas; only treat as numeric if digits exist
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

  // Match "Label – Builder Name" or "Label - Builder Name"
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
  const gstPctCol = findColumnIndex(normHeaders, ['gst pct', 'gst rate']);
  const gstCol = findColumnIndex(normHeaders, ['gst', 'gst amount'], [gstPctCol]);
  const regPctCol = findColumnIndex(normHeaders, [
    'registration pct',
    'reg pct',
    'reg stamp pct',
  ]);
  const regCol = findColumnIndex(
    normHeaders,
    ['reg stamp duty', 'reg stamp', 'registration', 'registration stamp duty', 'registration amount'],
    [regPctCol]
  );
  const stampDutyCol = findColumnIndex(normHeaders, ['stamp duty'], [regCol]);

  const col = {
    offer: findColumnIndex(normHeaders, ['offer', 'offer name', 'label', 'title', 'name']),
    builder: findColumnIndex(normHeaders, ['builder seller', 'builder', 'seller', 'investor', 'seller name']),
    project: findColumnIndex(normHeaders, ['project', 'project name', 'property name', 'community']),
    propertyType: findColumnIndex(normHeaders, ['property type', 'type']),
    unit: findColumnIndex(normHeaders, ['unit', 'unit no', 'unit number', 'flat no', 'flat number']),
    mode: findColumnIndex(normHeaders, ['mode', 'pricing mode']),
    location: findColumnIndex(normHeaders, ['location', 'area', 'city', 'locality']),
    configuration: findColumnIndex(normHeaders, ['configuration', 'config', 'bhk']),
    size: findColumnIndex(normHeaders, ['size sft', 'flat size sft', 'flat size', 'sft', 'area sft', 'sqft']),
    floor: findColumnIndex(normHeaders, ['floor', 'floor number', 'floor no']),
    totalFloors: findColumnIndex(normHeaders, ['total floors', 'floors']),
    facing: findColumnIndex(normHeaders, ['facing', 'direction']),
    possession: findColumnIndex(normHeaders, ['possession', 'possession date', 'handover date']),
    saleType: findColumnIndex(normHeaders, ['sale type', 'new resale']),
    basicPerSft: basicPerSftCol,
    basicOrPackage: basicOrPackageCol,
    packageOnly: packageOnlyCol,
    floorRise: findColumnIndex(normHeaders, ['floor rise', 'floor rise charges', 'floor rise amount']),
    facingCharge: findColumnIndex(normHeaders, ['facing charges', 'facing charge', 'facing cost']),
    amenities: findColumnIndex(normHeaders, ['amenities', 'amenities cost', 'amenities charges']),
    parking: findColumnIndex(normHeaders, ['parking', 'car parking', 'covered car parking']),
    gstPct: gstPctCol,
    gst: gstCol,
    regPct: regPctCol,
    reg: regCol,
    stampDuty: stampDutyCol,
    otherExpenses: findColumnIndex(normHeaders, ['other handover', 'other handover expenses', 'additional charges', 'other expenses', 'handover charges']),
    corpus: findColumnIndex(normHeaders, ['corpus fund', 'corpus']),
    maintenance: findColumnIndex(normHeaders, ['maintenance', 'maintenance advance']),
    documentation: findColumnIndex(normHeaders, ['documentation', 'documentation charges']),
    water: findColumnIndex(normHeaders, ['water', 'water meter', 'water connection']),
    electricity: findColumnIndex(normHeaders, ['electricity', 'electricity charges']),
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

    const offer = createEmptyPropertyOffer(parsedOfferName.label);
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

    if (pricingMode === 'all_inclusive') {
      offer.allInclusivePackage.quotedPackagePrice = baseOrPkgNum;
      // Preserve reference SFT price if available
      if (perSftNum > 0) {
        offer.basicPrice.pricePerSft = perSftNum;
        offer.basicPrice.totalBasicPrice =
          flatSize > 0 ? roundCurrency(flatSize * perSftNum) : 0;
        offer.basicPrice.lastEditedField = 'per_sft';
      }
      // In all-inclusive mode, default included flags based on parsed cells when present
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
    } else {
      if (perSftNum > 0 && flatSize > 0) {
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

    // Floor Rise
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

    // Facing Charges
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

    // Amenities
    const amenitiesCell = getParsed(col.amenities);
    if (amenitiesCell.kind === 'included') {
      offer.amenitiesAndParking.amenities = { inclusion: 'included', amount: 0 };
    } else if (amenitiesCell.kind === 'number' && amenitiesCell.value > 0) {
      offer.amenitiesAndParking.amenities = {
        inclusion: 'additional',
        amount: amenitiesCell.value,
      };
    }

    // Parking
    const parkingCell = getParsed(col.parking);
    if (parkingCell.kind === 'included') {
      offer.amenitiesAndParking.coveredCarParking = { inclusion: 'included', amount: 0 };
    } else if (parkingCell.kind === 'number' && parkingCell.value > 0) {
      offer.amenitiesAndParking.coveredCarParking = {
        inclusion: 'additional',
        amount: parkingCell.value,
      };
    }

    // Taxes (GST + Registration & Stamp Duty)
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

      // GST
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

      // Registration & Stamp Duty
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
      // No tax values given in CSV -> default 12.5% simplified mode
      offer.taxMode = 'simplified';
    }

    // Additional / Handover Expenses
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

    // Validation warnings per row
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'property-offers-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
