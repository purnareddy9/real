import type {
  GstDataset,
  PropertyPriceDataset,
  RegistrationDataset,
  SourcedMetric,
  StampDutyDataset,
  StateIntelligenceRecord,
} from '../types/geographicTypes';

const TAX_VERIFIED_DATE = '2026-12-30';
const GST_EFFECTIVE_DATE = '2019-04-01';
const MARKET_EFFECTIVE_DATE = '2026-04-01';
const MARKET_PRICE_SOURCE =
  'Market Estimate · PropValue Super Built-Up Benchmark (check NHB RESIDEX / State Portal for Guideline Value)';
const MARKET_PRICE_URL = 'https://residex.nhbonline.org.in';
const OFFICIAL_GST_SOURCE =
  'CBIC Notification No. 03/2019-Central Tax (Rate) / GST Council';
const OFFICIAL_GST_URL = 'https://gstcouncil.gov.in';

function makeOfficialTaxMetric(
  value: number | null,
  unit: string,
  geographicScope: string,
  source: string,
  sourceUrl: string,
  effectiveDate: string,
  notes?: string
): SourcedMetric<number> {
  return {
    value,
    unit,
    geographicScope,
    source,
    sourceUrl,
    effectiveDate,
    lastVerifiedDate: TAX_VERIFIED_DATE,
    dataKind: value === null ? 'unavailable' : 'official_reference',
    isSampleData: false,
    notes,
  };
}

function makeMarketPriceMetric(
  value: number | null,
  geographicScope: string,
  notes?: string
): SourcedMetric<number> {
  return {
    value,
    unit: 'INR/sq.ft',
    geographicScope,
    source: MARKET_PRICE_SOURCE,
    sourceUrl: MARKET_PRICE_URL,
    effectiveDate: MARKET_EFFECTIVE_DATE,
    lastVerifiedDate: TAX_VERIFIED_DATE,
    dataKind: value === null ? 'unavailable' : 'market_estimate',
    isSampleData: true,
    notes,
  };
}

function makeOfficialGstDataset(stateName: string): GstDataset {
  return {
    underConstructionNonAffordable: {
      category: 'Under-Construction Residential (Non-Affordable)',
      ratePercent: makeOfficialTaxMetric(
        5,
        '%',
        `${stateName} — Under-Construction Non-Affordable Flats`,
        OFFICIAL_GST_SOURCE,
        OFFICIAL_GST_URL,
        GST_EFFECTIVE_DATE,
        'Effective 5% GST (2.5% CGST + 2.5% SGST) without Input Tax Credit (ITC) after 1/3rd land value abatement.'
      ),
      eligibilityConditions: [
        'Applies when consideration or any installment is received before Completion/Occupancy Certificate (CC/OC).',
        'Units exceeding affordable carpet-area or INR 45,00,000 gross value threshold.',
        'Promoters must procure at least 80% inputs/input services from registered suppliers (18% RCM on shortfall) and cannot claim ITC.',
      ],
      itcAllowed: false,
    },
    underConstructionAffordable: {
      category: 'Under-Construction Residential (Affordable Housing)',
      ratePercent: makeOfficialTaxMetric(
        1,
        '%',
        `${stateName} — Under-Construction Affordable Housing`,
        OFFICIAL_GST_SOURCE,
        OFFICIAL_GST_URL,
        GST_EFFECTIVE_DATE,
        'Effective 1% GST (0.5% CGST + 0.5% SGST) without ITC.'
      ),
      eligibilityConditions: [
        'Carpet area <= 60 sq.m in metropolitan cities (Bengaluru, Chennai, Delhi-NCR, Hyderabad, Kolkata, Mumbai) OR <= 90 sq.m in non-metro areas.',
        'Gross amount charged must not exceed INR 45,00,000 (inclusive of PLC, parking, and development charges).',
        'Applies strictly before Completion/Occupancy Certificate issuance.',
      ],
      itcAllowed: false,
    },
    completedReadyToMove: {
      category: 'Completed / Ready-to-Move (After OC/CC)',
      ratePercent: makeOfficialTaxMetric(
        0,
        '%',
        `${stateName} — Ready-to-Move Units with OC/CC`,
        'CGST Act Schedule III (Paragraph 5(b) Exclusion) — CBIC / GST Council',
        OFFICIAL_GST_URL,
        '2017-07-01',
        '0% GST only when the ENTIRE consideration is paid AFTER issuance of Completion/Occupancy Certificate.'
      ),
      eligibilityConditions: [
        'Valid Occupancy Certificate (OC) or Completion Certificate (CC) must be issued by competent authority before booking/consideration.',
        'If even a single installment was demanded/paid prior to OC/CC, 1% or 5% construction-linked GST applies.',
      ],
      itcAllowed: false,
    },
    resaleIndividual: {
      category: 'Secondary Market Resale (Existing Home)',
      ratePercent: makeOfficialTaxMetric(
        0,
        '%',
        `${stateName} — Secondary Resale After First Occupation`,
        'CGST Act Schedule III — Sale of Land & Completed Building',
        OFFICIAL_GST_URL,
        '2017-07-01',
        'Resale of completed residential apartments is outside GST scope; state Stamp Duty & Registration apply.'
      ),
      eligibilityConditions: [
        'Completed unit sold after first occupation / OC issuance.',
        'Separate society transfer/club fees billed independently may still carry applicable GST on services.',
      ],
      itcAllowed: false,
    },
    generalNotes: [
      'Official statutory rates per CBIC Notification No. 03/2019-Central Tax (Rate) & CGST Schedule III.',
      'Standalone maintenance/clubhouse/amenities or separate civil work-order contracts can attract different GST rules (up to 18% GST on standalone services/works). Verify agreement structure.',
    ],
  };
}

interface VerifiedStateSeed {
  id: string;
  code: string;
  name: string;
  regionType: 'State' | 'Union Territory';
  capital: string;
  center: [number, number];
  zoom: number;
  supportedDistrictsCount: number;
  sampleDistrictNames: readonly string[];
  majorCities: readonly string[];
  overviewSummary: string;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  cityPrices: readonly { city: string; avg: number; min: number; max: number; note: string }[];
  stampDuty: number;
  femaleStampDuty: number | null;
  transferDuty: number | null;
  taxEffectiveDate: string;
  stampConditions: readonly string[];
  stampExemptions: readonly string[];
  stampGovRef: string;
  officialPortalUrl: string;
  regFee: number;
  regRule: string;
  regConditions: readonly string[];
  regGovRef: string;
}

function buildVerifiedState(input: VerifiedStateSeed): StateIntelligenceRecord {
  const propertyPrices: PropertyPriceDataset = {
    averageResidentialPerSqft: makeMarketPriceMetric(
      input.avgPrice,
      `${input.name} Residential Market Estimate`,
      'Indicative Phase 3 super built-up benchmark across tracked urban hubs. Official government valuation uses Ready Reckoner / Guideline / Circle Rate portals.'
    ),
    minPerSqft: input.minPrice,
    maxPerSqft: input.maxPrice,
    districtPricesAvailable: true,
    districtLevelNote:
      '25 urban districts carry Phase 3 market benchmark estimates; remaining districts display Data not available until official ward/SRO feeds are connected.',
    officialGuidelinePortalUrl: input.officialPortalUrl,
    officialGuidelineNote: `Official Guideline / Circle / Market Value lookup: ${input.stampGovRef}`,
    cityPrices: input.cityPrices.map((c) => ({
      city: c.city,
      averagePerSqft: makeMarketPriceMetric(c.avg, `${c.city}, ${input.name}`, c.note),
      minPerSqft: c.min,
      maxPerSqft: c.max,
      trendNote: c.note,
    })),
  };

  const stampDuty: StampDutyDataset = {
    standardRatePercent: makeOfficialTaxMetric(
      input.stampDuty,
      '%',
      `${input.name} Standard Conveyance / Sale Deed`,
      input.stampGovRef,
      input.officialPortalUrl,
      input.taxEffectiveDate
    ),
    femaleBuyerRatePercent: makeOfficialTaxMetric(
      input.femaleStampDuty,
      '%',
      `${input.name} Female Buyer Concession`,
      input.stampGovRef,
      input.officialPortalUrl,
      input.taxEffectiveDate,
      input.femaleStampDuty === null
        ? 'No general stamp duty concession for female buyers in current state schedule.'
        : undefined
    ),
    transferDutyPercent: makeOfficialTaxMetric(
      input.transferDuty,
      '%',
      `${input.name} Municipal / Local Body Transfer Duty`,
      input.stampGovRef,
      input.officialPortalUrl,
      input.taxEffectiveDate,
      input.transferDuty === null
        ? 'No separate municipal transfer duty line outside primary stamp/cess slab.'
        : undefined
    ),
    conditions: input.stampConditions,
    exemptions: input.stampExemptions,
    governmentReferenceName: input.stampGovRef,
    officialPortalUrl: input.officialPortalUrl,
  };

  const registration: RegistrationDataset = {
    registrationFeePercent: makeOfficialTaxMetric(
      input.regFee,
      '%',
      `${input.name} Statutory Registration Fee`,
      input.regGovRef,
      input.officialPortalUrl,
      input.taxEffectiveDate
    ),
    capOrMinimumRule: input.regRule,
    applicableConditions: input.regConditions,
    governmentReferenceName: input.regGovRef,
    officialPortalUrl: input.officialPortalUrl,
  };

  return {
    id: input.id,
    code: input.code,
    name: input.name,
    regionType: input.regionType,
    capital: input.capital,
    center: input.center,
    zoom: input.zoom,
    supportedDistrictsCount: input.supportedDistrictsCount,
    sampleDistrictNames: input.sampleDistrictNames,
    majorCities: input.majorCities,
    dataAvailable: true,
    overviewSummary: input.overviewSummary,
    propertyPrices,
    stampDuty,
    registration,
    gst: makeOfficialGstDataset(input.name),
  };
}

const VERIFIED_STATES: readonly StateIntelligenceRecord[] = [
  buildVerifiedState({
    id: '36',
    code: '36',
    name: 'Telangana',
    regionType: 'State',
    capital: 'Hyderabad',
    center: [79.276, 17.876],
    zoom: 6.2,
    supportedDistrictsCount: 33,
    sampleDistrictNames: ['Hyderabad', 'Ranga Reddy', 'Medchal Malkajgiri', 'Sangareddy', 'Warangal Urban'],
    majorCities: ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam', 'Karimnagar'],
    overviewSummary:
      'Urban GHMC / municipal registrations total 7.5% statutory duty (5.5% stamp duty + 1.5% transfer duty + 0.5% registration) plus ~0.1% mutation fee, computed on the higher of agreement or IGRS Market Value.',
    avgPrice: 7400,
    minPrice: 4100,
    maxPrice: 13800,
    cityPrices: [
      { city: 'Hyderabad (West Corridor Estimate)', avg: 8600, min: 6200, max: 13800, note: 'Market Estimate · Financial District / Kokapet / Gachibowli' },
      { city: 'Hyderabad (East & North Estimate)', avg: 5800, min: 4300, max: 7600, note: 'Market Estimate · Uppal / Kompally / Bachupally' },
      { city: 'Warangal', avg: 4200, min: 3100, max: 5500, note: 'Market Estimate · Hanamkonda / Kazipet' },
    ],
    stampDuty: 5.5,
    femaleStampDuty: null,
    transferDuty: 1.5,
    taxEffectiveDate: '2021-07-22',
    stampConditions: [
      'Urban areas (GHMC / Municipal Corporations): 5.5% Stamp Duty + 1.5% Transfer Duty + 0.5% Registration = 7.5% total (+ ~0.1% mutation fee).',
      'Rural / Gram Panchayat areas: 5.5% Stamp Duty + 2.0% Registration = 7.5% total.',
      'Levied on higher of declared sale value or IGRS Telangana Market Value card.',
    ],
    stampExemptions: ['No gender-based stamp duty discount in Telangana.'],
    stampGovRef: 'IGRS Telangana (Registration & Stamps Dept.)',
    officialPortalUrl: 'https://registration.telangana.gov.in',
    regFee: 0.5,
    regRule: '0.5% in Urban Municipal / GHMC limits · 2.0% in Rural Gram Panchayat areas',
    regConditions: [
      'Additional ~0.1% mutation fee and user/scanning charges apply at Sub-Registrar Office.',
      'Verify full agreement vs work-order deed split impact on taxable base before signing.',
    ],
    regGovRef: 'IGRS Telangana',
  }),
  buildVerifiedState({
    id: '27',
    code: '27',
    name: 'Maharashtra',
    regionType: 'State',
    capital: 'Mumbai',
    center: [76.775, 18.821],
    zoom: 5.6,
    supportedDistrictsCount: 35,
    sampleDistrictNames: ['Mumbai', 'Pune', 'Thane', 'Nagpur'],
    majorCities: ['Mumbai', 'Pune', 'Thane', 'Navi Mumbai', 'Nagpur', 'Nashik'],
    overviewSummary:
      'Mumbai BMC charges 6% (male) / 5% (female) incl. 1% Metro Cess; Pune, Thane & Nagpur municipal limits charge 7% (male) / 6% (female) incl. 1% LBT. Registration is 1%, capped at INR 30,000 above INR 30L.',
    avgPrice: 12400,
    minPrice: 4600,
    maxPrice: 42000,
    cityPrices: [
      { city: 'Mumbai Metropolitan Estimate', avg: 23500, min: 14500, max: 44000, note: 'Market Estimate · Worli, Lower Parel, Bandra, Western/Central Suburbs' },
      { city: 'Pune', avg: 7800, min: 5200, max: 13500, note: 'Market Estimate · Baner, Hinjewadi, Kharadi, Wakad' },
      { city: 'Thane / Navi Mumbai', avg: 10900, min: 7200, max: 17500, note: 'Market Estimate · Ghodbunder Road, Majiwada, Pokhran' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: 5.0,
    transferDuty: 1.0,
    taxEffectiveDate: '2022-04-01',
    stampConditions: [
      'Mumbai BMC limits: 5% Base Stamp Duty + 1% Metro Cess = 6% (Male) / 5% (Female) / 5.5% (Joint Male+Female).',
      'Pune, Thane & Nagpur Municipal Corporations: 5% Base + 1% Metro Cess + 1% Local Body Tax (LBT) = 7% (Male) / 6% (Female) / 6.5% (Joint).',
      'Computed on higher of agreement value or Annual Statement of Rates (Ready Reckoner).',
    ],
    stampExemptions: [
      '1% female buyer concession subject to statutory lock-in / resale restriction rules (check current IGR Maharashtra circular).',
    ],
    stampGovRef: 'IGR Maharashtra (Dept. of Registration & Stamps)',
    officialPortalUrl: 'https://igrmaharashtra.gov.in',
    regFee: 1.0,
    regRule: '1% of property value, capped at a maximum of INR 30,000 for properties above INR 30L',
    regConditions: [
      'Maximum INR 30,000 registration fee ceiling applies on residential sale deeds above INR 30,00,000.',
      'Ready Reckoner valuation checked digitally via IGR e-ASR / iSarita system.',
    ],
    regGovRef: 'IGR Maharashtra',
  }),
  buildVerifiedState({
    id: '29',
    code: '29',
    name: 'Karnataka',
    regionType: 'State',
    capital: 'Bengaluru',
    center: [76.335, 15.019],
    zoom: 5.7,
    supportedDistrictsCount: 30,
    sampleDistrictNames: ['Bengaluru Urban', 'Bengaluru Rural', 'Mysuru', 'Dakshina Kannada'],
    majorCities: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi-Dharwad'],
    overviewSummary:
      'Tiered stamp duty (2% up to INR 20L, 3% INR 20L–45L, 5% above INR 45L) plus 10% cess & 2% urban surcharge (~5.6% urban SD > INR 45L) and revised 2% registration fee (~7.6% total urban > INR 45L).',
    avgPrice: 8200,
    minPrice: 3900,
    maxPrice: 17500,
    cityPrices: [
      { city: 'Bengaluru', avg: 9600, min: 6400, max: 17500, note: 'Market Estimate · Whitefield, Sarjapur Road, Hebbal, Indiranagar' },
      { city: 'Mysuru', avg: 4900, min: 3600, max: 6900, note: 'Market Estimate · Vijayanagar, Gokulam' },
    ],
    stampDuty: 5.6,
    femaleStampDuty: null,
    transferDuty: null,
    taxEffectiveDate: '2025-08-31',
    stampConditions: [
      'Slabs: 2% (<= INR 20L), 3% (INR 20L–45L), 5% (> INR 45L).',
      'Additional 10% Cess on Stamp Duty + 2% Urban Surcharge (BBMP/corporations) -> 5% × 1.12 = 5.6% effective urban stamp duty above INR 45L.',
      'Computed on higher of agreement value or Karnataka Guidance Value on Kaveri 2.0.',
    ],
    stampExemptions: [
      'No general gender-based stamp duty discount for female buyers in Karnataka.',
    ],
    stampGovRef: 'Kaveri 2.0 / Dept. of Stamps & Registration Karnataka',
    officialPortalUrl: 'https://kaveri.karnataka.gov.in',
    regFee: 2.0,
    regRule: '2% of higher of market/agreement value (revised upward from 1%; combined urban total ~7.6%)',
    regConditions: [
      '2% statutory registration rate applies without flat cap on standard conveyance.',
      'Confirm Kaveri 2.0 Guidance Value for specific BBMP/BDA/BMRDA project survey number.',
    ],
    regGovRef: 'Dept. of Stamps & Registration, Karnataka',
  }),
  buildVerifiedState({
    id: '33',
    code: '33',
    name: 'Tamil Nadu',
    regionType: 'State',
    capital: 'Chennai',
    center: [78.289, 10.821],
    zoom: 5.9,
    supportedDistrictsCount: 37,
    sampleDistrictNames: ['Chennai', 'Chengalpattu', 'Coimbatore'],
    majorCities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli'],
    overviewSummary:
      'Standard urban conveyance carries 7% stamp duty plus 4% registration fee (11% combined on UDS/guideline conveyance value); separate construction agreement splits carry different statutory fee slabs.',
    avgPrice: 6700,
    minPrice: 3800,
    maxPrice: 15200,
    cityPrices: [
      { city: 'Chennai Core', avg: 8600, min: 5800, max: 16200, note: 'Market Estimate · Anna Nagar, Adyar, Velachery' },
      { city: 'OMR South (Chengalpattu)', avg: 6200, min: 4300, max: 9200, note: 'Market Estimate · Sholinganallur, Siruseri, Kelambakkam' },
      { city: 'Coimbatore', avg: 5200, min: 3800, max: 7600, note: 'Market Estimate · Avinashi Road, Saravanampatti' },
    ],
    stampDuty: 7.0,
    femaleStampDuty: null,
    transferDuty: null,
    taxEffectiveDate: '2023-04-01',
    stampConditions: [
      'Standard conveyance / sale deed carries 7% Stamp Duty on guideline or market consideration (whichever is higher).',
      'Under-construction apartments split into Undivided Share (UDS) Sale Deed + Construction Agreement have distinct stamp/registration treatments on TNREGINET.',
    ],
    stampExemptions: [
      'No general female buyer discount; limited concession available on qualifying low-value deeds (<= INR 10L).',
    ],
    stampGovRef: 'TNREGINET (Registration Dept., Govt. of Tamil Nadu)',
    officialPortalUrl: 'https://tnreginet.gov.in',
    regFee: 4.0,
    regRule: '4% standard registration fee on conveyance deed (11% combined with 7% stamp duty)',
    regConditions: [
      'Verify UDS sale deed vs construction agreement split registration schedules directly on TNREGINET.',
    ],
    regGovRef: 'TNREGINET Tamil Nadu',
  }),
  buildVerifiedState({
    id: '07',
    code: '07',
    name: 'Delhi',
    regionType: 'Union Territory',
    capital: 'New Delhi',
    center: [77.097, 28.632],
    zoom: 9.0,
    supportedDistrictsCount: 1,
    sampleDistrictNames: ['Delhi'],
    majorCities: ['New Delhi', 'Dwarka', 'Rohini', 'South Delhi'],
    overviewSummary:
      'NCT Delhi charges 6% stamp duty for male buyers, 4% for sole female buyers (2% concession), and 5% for joint male+female deeds, plus 1% registration fee + INR 100 pasting charge.',
    avgPrice: 14800,
    minPrice: 7200,
    maxPrice: 34000,
    cityPrices: [
      { city: 'New Delhi / NCT Categories A–H', avg: 14800, min: 7200, max: 34000, note: 'Market Estimate · Builder floors & group housing' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: 4.0,
    transferDuty: null,
    taxEffectiveDate: '2021-01-01',
    stampConditions: [
      'Male Buyer: 6% · Female Buyer: 4% · Joint Male + Female: 5%.',
      'Minimum valuation benchmark determined by Delhi Circle Rate locality category (A through H).',
    ],
    stampExemptions: [
      '2% stamp duty concession strictly for sole/proportionate female registration.',
    ],
    stampGovRef: 'Revenue Dept., Govt. of NCT Delhi (DORIS)',
    officialPortalUrl: 'https://revenue.delhi.gov.in',
    regFee: 1.0,
    regRule: '1% of property consideration + INR 100 pasting fee',
    regConditions: ['Applies uniformly on residential sale deeds over NCT Delhi circle rate floor.'],
    regGovRef: 'Revenue Dept. NCT Delhi',
  }),
  buildVerifiedState({
    id: '06',
    code: '06',
    name: 'Haryana',
    regionType: 'State',
    capital: 'Chandigarh',
    center: [76.031, 29.28],
    zoom: 6.4,
    supportedDistrictsCount: 22,
    sampleDistrictNames: ['Gurugram', 'Faridabad'],
    majorCities: ['Gurugram', 'Faridabad', 'Sonipat', 'Panchkula'],
    overviewSummary:
      'Urban Municipal Corporation limits (incl. Gurugram MCG) levy 7% male / 5% female / 6% joint stamp duty (rural 5%/3%/4%), plus 1% registration fee capped at INR 50,000.',
    avgPrice: 9800,
    minPrice: 4400,
    maxPrice: 24000,
    cityPrices: [
      { city: 'Gurugram', avg: 12900, min: 7800, max: 24000, note: 'Market Estimate · Golf Course Ext., Dwarka Expressway, Sohna Rd' },
      { city: 'Faridabad Estimate', avg: 5900, min: 4400, max: 8200, note: 'Market Estimate · Greater Faridabad / Neharpar' },
    ],
    stampDuty: 7.0,
    femaleStampDuty: 5.0,
    transferDuty: null,
    taxEffectiveDate: '2021-01-01',
    stampConditions: [
      'Urban limits (MC / MCG): 7% (Male), 5% (Female), 6% (Joint Male & Female).',
      'Rural / Panchayat limits: 5% (Male), 3% (Female), 4% (Joint).',
    ],
    stampExemptions: ['2% concession when deed is executed in sole female ownership.'],
    stampGovRef: 'HARIS / Revenue & Disaster Management Dept., Haryana',
    officialPortalUrl: 'https://jamabandi.nic.in',
    regFee: 1.0,
    regRule: '1% of property value, capped at a maximum of INR 50,000',
    regConditions: ['Computed against Haryana Collector Rate or transaction value, whichever is higher.'],
    regGovRef: 'Jamabandi / e-Gras Haryana',
  }),
  buildVerifiedState({
    id: '09',
    code: '09',
    name: 'Uttar Pradesh',
    regionType: 'State',
    capital: 'Lucknow',
    center: [80.867, 27.137],
    zoom: 5.6,
    supportedDistrictsCount: 75,
    sampleDistrictNames: ['Gautam Buddha Nagar', 'Lucknow', 'Ghaziabad'],
    majorCities: ['Noida', 'Greater Noida', 'Ghaziabad', 'Lucknow', 'Kanpur'],
    overviewSummary:
      'Urban development authority areas carry 7% male / 6% female stamp duty (female 1% rebate up to INR 1 Cr property value; 5% rural base) plus 1% registration fee.',
    avgPrice: 6400,
    minPrice: 3500,
    maxPrice: 13500,
    cityPrices: [
      { city: 'Noida & Greater Noida', avg: 8400, min: 5200, max: 13500, note: 'Market Estimate · Sector 150, Noida Expressway, Greater Noida West' },
      { city: 'Lucknow Estimate', avg: 5300, min: 3600, max: 7800, note: 'Market Estimate · Gomti Nagar Ext. & Shaheed Path' },
    ],
    stampDuty: 7.0,
    femaleStampDuty: 6.0,
    transferDuty: null,
    taxEffectiveDate: '2025-07-01',
    stampConditions: [
      'Urban / Development Authority: 7% standard (Male); 6% for female buyers up to INR 1 Crore (7% above INR 1 Cr); proportional ~6.5% on equal joint ownership <= INR 1 Cr.',
      'Rural Panchayat areas generally carry 5% base stamp duty.',
    ],
    stampExemptions: [
      '1% female rebate up to INR 1 Cr consideration ceiling under updated UP stamp notifications (confirm SRO circle rate on IGRS UP).',
    ],
    stampGovRef: 'IGRS UP (Stamps & Registration Dept.)',
    officialPortalUrl: 'https://igrsup.gov.in',
    regFee: 1.0,
    regRule: '1% of higher of transaction price or DM circle rate',
    regConditions: ['Tripartite lease deed / authority transfer memorandum fees in Noida/GNIDA are separate.'],
    regGovRef: 'IGRS Uttar Pradesh',
  }),
  buildVerifiedState({
    id: '24',
    code: '24',
    name: 'Gujarat',
    regionType: 'State',
    capital: 'Gandhinagar',
    center: [71.283, 22.416],
    zoom: 5.8,
    supportedDistrictsCount: 34,
    sampleDistrictNames: ['Ahmedabad', 'Surat'],
    majorCities: ['Ahmedabad', 'Surat', 'Vadodara', 'Gandhinagar', 'Rajkot'],
    overviewSummary:
      'Gujarat applies a flat 4.9% stamp duty (3.5% base + 40% surcharge) for all buyers; standard registration fee is 1%, which is 100% waived (0%) when registered solely in a female buyer’s name.',
    avgPrice: 5400,
    minPrice: 3200,
    maxPrice: 9800,
    cityPrices: [
      { city: 'Ahmedabad', avg: 6100, min: 4100, max: 9800, note: 'Market Estimate · SG Highway, South Bopal, Science City' },
      { city: 'Surat', avg: 4800, min: 3300, max: 7200, note: 'Market Estimate · Vesu, Pal, Piplod' },
    ],
    stampDuty: 4.9,
    femaleStampDuty: 4.9,
    transferDuty: null,
    taxEffectiveDate: '2023-04-15',
    stampConditions: [
      '3.5% Basic Stamp Duty + 1.4% Surcharge (40% of basic duty) = 4.9% effective stamp duty across male and female buyers.',
      'Valuation checked against Gujarat Jantri circle rate floor.',
    ],
    stampExemptions: [
      'Concession is granted on Registration Fee (1% waived to 0% for sole female owner), not Stamp Duty.',
    ],
    stampGovRef: 'GARVI Gujarat (Superintendent of Stamps & IGR)',
    officialPortalUrl: 'https://garvi.gujarat.gov.in',
    regFee: 1.0,
    regRule: '1% for male/joint deeds · 0% (waived) when registered in sole female buyer name',
    regConditions: ['Must verify revised Gujarat Jantri schedules on gARVI portal prior to e-stamping.'],
    regGovRef: 'GARVI Gujarat',
  }),
  buildVerifiedState({
    id: '19',
    code: '19',
    name: 'West Bengal',
    regionType: 'State',
    capital: 'Kolkata',
    center: [87.843, 24.388],
    zoom: 5.8,
    supportedDistrictsCount: 23,
    sampleDistrictNames: ['Kolkata', 'North 24 Parganas'],
    majorCities: ['Kolkata', 'New Town / Rajarhat', 'Howrah', 'Siliguri'],
    overviewSummary:
      'Urban municipal areas carry 6% stamp duty up to INR 1 Cr (7% above INR 1 Cr; rural 5%/6%) plus 1% flat registration fee, with pandemic-era rebates expired.',
    avgPrice: 6100,
    minPrice: 3400,
    maxPrice: 12400,
    cityPrices: [
      { city: 'Kolkata (Core & EM Bypass)', avg: 7400, min: 4900, max: 13200, note: 'Market Estimate · EM Bypass, Ballygunge, Alipore' },
      { city: 'New Town / Rajarhat (North 24 Parganas)', avg: 5900, min: 4100, max: 8600, note: 'Market Estimate · Action Areas I–III, Salt Lake' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: null,
    transferDuty: null,
    taxEffectiveDate: '2024-07-01',
    stampConditions: [
      'Urban / Municipal Corporation areas: 6% up to INR 1 Cr · 7% above INR 1 Cr.',
      'Rural / Panchayat areas: 5% up to INR 1 Cr · 6% above INR 1 Cr.',
      'Assessed on higher of agreement value or IGR WB e-Assessment market value.',
    ],
    stampExemptions: [
      'Temporary stamp duty rebates have expired; no gender-based concession currently applies.',
    ],
    stampGovRef: 'Directorate of Registration & Stamp Revenue, WB',
    officialPortalUrl: 'https://banglarbhumi.gov.in',
    regFee: 1.0,
    regRule: 'Flat 1% registration fee across property value brackets',
    regConditions: ['Computed on market valuation determined via e-Nathikaran.'],
    regGovRef: 'WB Registration Directorate',
  }),
  buildVerifiedState({
    id: '08',
    code: '08',
    name: 'Rajasthan',
    regionType: 'State',
    capital: 'Jaipur',
    center: [73.877, 26.626],
    zoom: 5.6,
    supportedDistrictsCount: 33,
    sampleDistrictNames: ['Jaipur'],
    majorCities: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota'],
    overviewSummary:
      'Base stamp duty of 6% (5% female) plus 33% state surcharges on the duty amount yields ~7.98% male / ~6.65% female effective stamp duty, plus 1% uncapped registration (~8.98% / ~7.65% total).',
    avgPrice: 4600,
    minPrice: 2800,
    maxPrice: 8400,
    cityPrices: [
      { city: 'Jaipur', avg: 5100, min: 3500, max: 8400, note: 'Market Estimate · Vaishali Nagar, Jagatpura, Mansarovar' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: 5.0,
    transferDuty: 1.98,
    taxEffectiveDate: '2024-07-01',
    stampConditions: [
      'Base Stamp Duty: 6% (Male/Joint) · 5% (Sole Female).',
      'Mandatory 33% Surcharges calculated on stamp duty amount (13% Infra + 20% Cow/Social surcharge) add ~1.98% (male) or ~1.65% (female) -> ~7.98% / ~6.65% effective stamp outgo.',
      'Valuation based on higher of declared consideration or DLC (District Level Committee) rate.',
    ],
    stampExemptions: [
      '1% base stamp duty concession (5% vs 6%) for sole female buyers lowers combined outgo from ~8.98% to ~7.65%.',
    ],
    stampGovRef: 'IGRS Rajasthan / e-Panjiyan',
    officialPortalUrl: 'https://epanjiyan.rajasthan.gov.in',
    regFee: 1.0,
    regRule: '1% of property / DLC value (no maximum rupee cap)',
    regConditions: ['Paid digitally via e-GRAS / e-Panjiyan prior to SRO slot execution.'],
    regGovRef: 'e-Panjiyan Rajasthan',
  }),
  buildVerifiedState({
    id: '32',
    code: '32',
    name: 'Kerala',
    regionType: 'State',
    capital: 'Thiruvananthapuram',
    center: [76.136, 10.525],
    zoom: 6.4,
    supportedDistrictsCount: 14,
    sampleDistrictNames: ['Ernakulam'],
    majorCities: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur'],
    overviewSummary:
      'Kerala applies a combined 10% statutory outlay on standard residential sales: 8% stamp duty plus 2% registration fee computed on agreement value or official Fair Value.',
    avgPrice: 5600,
    minPrice: 3600,
    maxPrice: 9600,
    cityPrices: [
      { city: 'Kochi (Ernakulam)', avg: 6300, min: 4400, max: 9600, note: 'Market Estimate · Kakkanad, Edappally, Marine Drive' },
    ],
    stampDuty: 8.0,
    femaleStampDuty: null,
    transferDuty: null,
    taxEffectiveDate: '2023-04-01',
    stampConditions: [
      '8% uniform residential stamp duty evaluated against official Kerala Fair Value or sale price, whichever is higher.',
    ],
    stampExemptions: [
      'No general female buyer discount on open-market residential conveyance; separate slab applies for intra-family settlement/partition deeds.',
    ],
    stampGovRef: 'Dept. of Registration, Govt. of Kerala (PEARL)',
    officialPortalUrl: 'https://keralaregistration.gov.in',
    regFee: 2.0,
    regRule: '2% uniform registration fee (10% total combined statutory charge with 8% stamp duty)',
    regConditions: ['Verify survey-wise Fair Value notifications directly on Kerala Registration portal.'],
    regGovRef: 'Dept. of Registration Kerala',
  }),
  buildVerifiedState({
    id: '37',
    code: '37',
    name: 'Andhra Pradesh',
    regionType: 'State',
    capital: 'Amaravati',
    center: [80.763, 15.873],
    zoom: 5.8,
    supportedDistrictsCount: 13,
    sampleDistrictNames: ['Visakhapatnam'],
    majorCities: ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati'],
    overviewSummary:
      'Three-component state levy totaling 7.5% in urban municipal areas (5% stamp duty + 1.5% municipal transfer duty + 1% registration fee) or 6.5% in rural areas (0.5% transfer duty).',
    avgPrice: 5100,
    minPrice: 3200,
    maxPrice: 8900,
    cityPrices: [
      { city: 'Visakhapatnam', avg: 5900, min: 4100, max: 8900, note: 'Market Estimate · Madhurawada, Rushikonda, MVP Colony' },
    ],
    stampDuty: 5.0,
    femaleStampDuty: null,
    transferDuty: 1.5,
    taxEffectiveDate: '2025-02-01',
    stampConditions: [
      '5% Stamp Duty + 1.5% Urban Municipal Transfer Duty (+ 1% Registration = 7.5% urban total).',
      'Rural / Panchayat areas attract 0.5% transfer duty (6.5% combined total).',
    ],
    stampExemptions: [
      'Computed on higher of transaction consideration or IGRS AP Market Value.',
    ],
    stampGovRef: 'IGRS Andhra Pradesh',
    officialPortalUrl: 'https://registration.ap.gov.in',
    regFee: 1.0,
    regRule: '1% statutory registration fee on conveyance value',
    regConditions: ['Check revised AP Market Value table per ward/revenue village before execution.'],
    regGovRef: 'IGRS Andhra Pradesh',
  }),
  buildVerifiedState({
    id: '30',
    code: '30',
    name: 'Goa',
    regionType: 'State',
    capital: 'Panaji',
    center: [74.005, 15.325],
    zoom: 8.2,
    supportedDistrictsCount: 2,
    sampleDistrictNames: ['North Goa'],
    majorCities: ['Panaji', 'Margao', 'Mapusa', 'Vasco da Gama'],
    overviewSummary:
      'Standard sale deeds scale up to 5% stamp duty plus 3% registration fee (~8% typical combined outlay on NGDRS Goa), uniform across buyer gender.',
    avgPrice: 9200,
    minPrice: 5600,
    maxPrice: 18500,
    cityPrices: [
      { city: 'North Goa Market Estimate', avg: 10800, min: 6800, max: 18500, note: 'Market Estimate · Porvorim, Assagao, Candolim' },
    ],
    stampDuty: 5.0,
    femaleStampDuty: null,
    transferDuty: null,
    taxEffectiveDate: '2023-04-01',
    stampConditions: [
      'Tiered stamp slabs scaling up to 5% on higher residential property brackets.',
      'Evaluated on higher of agreement value or NGDRS Goa market guidance valuation.',
    ],
    stampExemptions: [
      'No reduced stamp duty rates for female buyers in Goa; rates apply uniformly.',
    ],
    stampGovRef: 'NGDRS Goa / Dept. of Registration',
    officialPortalUrl: 'https://ngdrs.goa.gov.in',
    regFee: 3.0,
    regRule: '3% standard registration fee (~8% combined typical sale deed charge with up to 5% SD)',
    regConditions: ['Calculate exact survey/village bracket on NGDRS Goa prior to e-stamping.'],
    regGovRef: 'NGDRS Goa',
  }),
];

export const SAMPLE_STATE_METRICS_BY_ID: Record<string, StateIntelligenceRecord> = Object.fromEntries(
  VERIFIED_STATES.map((s) => [s.id, s])
);

export function createUnavailableStateRecord(params: {
  id: string;
  code: string;
  name: string;
  districtCount: number;
  center: [number, number];
}): StateIntelligenceRecord {
  return {
    id: params.id,
    code: params.code,
    name: params.name,
    regionType: 'State',
    capital: 'Data not available',
    center: params.center,
    zoom: 6.2,
    supportedDistrictsCount: params.districtCount,
    sampleDistrictNames: [],
    majorCities: [],
    dataAvailable: false,
    overviewSummary:
      'State and district boundaries are active, while verified state stamp duty, registration schedules, and residential market benchmarks for this region are currently marked Data not available.',
    propertyPrices: null,
    stampDuty: null,
    registration: null,
    gst: makeOfficialGstDataset(params.name),
  };
}
