import type {
  GstDataset,
  PropertyPriceDataset,
  RegistrationDataset,
  SourcedMetric,
  StampDutyDataset,
  StateIntelligenceRecord,
} from '../types/geographicTypes';

const SAMPLE_EFFECTIVE_DATE = '2026-04-01';
const SAMPLE_VERIFIED_DATE = '2026-12-30';
const SAMPLE_PRICE_SOURCE = 'SAMPLE DATA · PropValue Phase 1 Illustrative Market Dataset';
const SAMPLE_TAX_SOURCE = 'SAMPLE DATA · Illustrative Reference Pending Phase 3 Verification';
const SAMPLE_GST_SOURCE = 'SAMPLE DATA · Central GST Council Residential Schedule Reference (Illustrative)';

function makeSampleMetric(
  value: number | null,
  unit: string,
  geographicScope: string,
  source: string,
  notes?: string,
  dataKind: 'sample_estimate' | 'official_reference' | 'unavailable' = value === null
    ? 'unavailable'
    : 'sample_estimate'
): SourcedMetric<number> {
  return {
    value,
    unit,
    geographicScope,
    source,
    effectiveDate: SAMPLE_EFFECTIVE_DATE,
    lastVerifiedDate: SAMPLE_VERIFIED_DATE,
    dataKind,
    isSampleData: dataKind !== 'official_reference',
    notes,
  };
}

function makeStandardGstDataset(stateName: string): GstDataset {
  return {
    underConstructionNonAffordable: {
      category: 'Under-Construction Residential (Non-Affordable)',
      ratePercent: makeSampleMetric(
        5,
        '%',
        `${stateName} — Under-Construction Non-Affordable Flats`,
        SAMPLE_GST_SOURCE,
        'Effective composite rate without Input Tax Credit (ITC) after 1/3rd land abatement.'
      ),
      eligibilityConditions: [
        'Applies only before Completion Certificate (CC) or Occupancy Certificate (OC) is issued.',
        'For residential units above affordable price or carpet-area thresholds.',
        'Builder cannot claim Input Tax Credit (ITC) under this 5% scheme.',
      ],
      itcAllowed: false,
    },
    underConstructionAffordable: {
      category: 'Under-Construction Residential (Affordable Housing)',
      ratePercent: makeSampleMetric(
        1,
        '%',
        `${stateName} — Under-Construction Affordable Housing`,
        SAMPLE_GST_SOURCE,
        'Effective 1% GST without ITC when both carpet area and price cap criteria are satisfied.'
      ),
      eligibilityConditions: [
        'Carpet area up to 60 sq.m in metropolitan cities or up to 90 sq.m in non-metropolitan areas.',
        'Agreement value up to INR 45,00,000 cap (verify project-level notification before signing).',
        'Applies only prior to Occupancy Certificate issuance.',
      ],
      itcAllowed: false,
    },
    completedReadyToMove: {
      category: 'Completed / Ready-to-Move (After OC/CC)',
      ratePercent: makeSampleMetric(
        0,
        '%',
        `${stateName} — Completed Units with Occupancy Certificate`,
        SAMPLE_GST_SOURCE,
        'No GST payable where entire consideration is paid after issuance of Occupancy Certificate (Schedule III).'
      ),
      eligibilityConditions: [
        'Valid Occupancy Certificate (OC) or Completion Certificate (CC) issued before sale execution.',
        'Do not confuse under-construction installments with OC-ready transfer.',
      ],
      itcAllowed: false,
    },
    resaleIndividual: {
      category: 'Secondary Market Resale (Existing Home)',
      ratePercent: makeSampleMetric(
        0,
        '%',
        `${stateName} — Completed Resale Properties`,
        SAMPLE_GST_SOURCE,
        'Resale of completed residential apartments is exempt from GST; Stamp Duty & Registration still apply.'
      ),
      eligibilityConditions: [
        'Existing completed residential unit sold after first occupation / OC.',
        'Ancillary society transfer charges or club transfers may attract separate service GST if billed separately.',
      ],
      itcAllowed: false,
    },
    generalNotes: [
      'Phase 1 SAMPLE summary: always verify builder RERA registration, OC status, and separate work-order/amenities tax billing.',
      'Preferential location charges (PLC), floor rise, and club/amenities in a builder package may attract residential GST differently from standalone maintenance.',
    ],
  };
}

interface SeedStateInput {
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
  stampConditions: readonly string[];
  stampExemptions: readonly string[];
  stampGovRef: string;
  regFee: number;
  regRule: string;
  regConditions: readonly string[];
  regGovRef: string;
}

function buildSeedState(input: SeedStateInput): StateIntelligenceRecord {
  const propertyPrices: PropertyPriceDataset = {
    averageResidentialPerSqft: makeSampleMetric(
      input.avgPrice,
      'INR/sq.ft',
      `${input.name} Residential Benchmark`,
      SAMPLE_PRICE_SOURCE,
      'Phase 1 sample state average across major urban residential clusters.'
    ),
    minPerSqft: input.minPrice,
    maxPerSqft: input.maxPrice,
    districtPricesAvailable: true,
    districtLevelNote:
      'Phase 2 district boundary polygons and sample city/district benchmarks are active — select any district on the map or Overview tab to inspect.',
    cityPrices: input.cityPrices.map((c) => ({
      city: c.city,
      averagePerSqft: makeSampleMetric(
        c.avg,
        'INR/sq.ft',
        `${c.city}, ${input.name}`,
        SAMPLE_PRICE_SOURCE,
        c.note
      ),
      minPerSqft: c.min,
      maxPerSqft: c.max,
      trendNote: c.note,
    })),
  };

  const stampDuty: StampDutyDataset = {
    standardRatePercent: makeSampleMetric(
      input.stampDuty,
      '%',
      `${input.name} Standard Sale Deed`,
      SAMPLE_TAX_SOURCE
    ),
    femaleBuyerRatePercent: makeSampleMetric(
      input.femaleStampDuty,
      '%',
      `${input.name} Female Buyer Rate`,
      SAMPLE_TAX_SOURCE,
      input.femaleStampDuty === null ? 'No separate gender concession configured in Phase 1 sample.' : undefined
    ),
    transferDutyPercent: makeSampleMetric(
      input.transferDuty,
      '%',
      `${input.name} Local Transfer Duty / Surcharge`,
      SAMPLE_TAX_SOURCE,
      input.transferDuty === null ? 'No standalone transfer duty entered in Phase 1 sample.' : undefined
    ),
    conditions: input.stampConditions,
    exemptions: input.stampExemptions,
    governmentReferenceName: input.stampGovRef,
  };

  const registration: RegistrationDataset = {
    registrationFeePercent: makeSampleMetric(
      input.regFee,
      '%',
      `${input.name} Registration Fee`,
      SAMPLE_TAX_SOURCE
    ),
    capOrMinimumRule: input.regRule,
    applicableConditions: input.regConditions,
    governmentReferenceName: input.regGovRef,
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
    gst: makeStandardGstDataset(input.name),
  };
}

const POPULATED_STATES: readonly StateIntelligenceRecord[] = [
  buildSeedState({
    id: '36',
    code: '36',
    name: 'Telangana',
    regionType: 'State',
    capital: 'Hyderabad',
    center: [79.276, 17.876],
    zoom: 6.2,
    supportedDistrictsCount: 33,
    sampleDistrictNames: ['Hyderabad', 'Rangareddy', 'Medchal-Malkajgiri', 'Sangareddy', 'Warangal Urban'],
    majorCities: ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam', 'Karimnagar'],
    overviewSummary:
      'High-rise IT corridor growth centered in West Hyderabad (Gachibowli, Kokapet, Kondapur) with sample combined registration + stamp duty + transfer duty around 7.5%–7.6%.',
    avgPrice: 7400,
    minPrice: 4100,
    maxPrice: 13800,
    cityPrices: [
      { city: 'Hyderabad (West Corridor Sample)', avg: 8600, min: 6200, max: 13800, note: 'Financial District / Kokapet / Kondapur' },
      { city: 'Hyderabad (East & North Sample)', avg: 5800, min: 4300, max: 7600, note: 'Uppal / Kompally / Miyapur' },
      { city: 'Warangal', avg: 4200, min: 3100, max: 5400, note: 'Tier-2 residential sample' },
    ],
    stampDuty: 5.5,
    femaleStampDuty: null,
    transferDuty: 1.5,
    stampConditions: [
      'Sample breakdown illustrates 5.5% stamp duty + 1.5% municipal transfer duty in municipal limits.',
      'Computed on higher of agreement value or Telangana Market Value guideline rate.',
    ],
    stampExemptions: ['Phase 1 sample: verify official IGRS Telangana slabs before deed execution.'],
    stampGovRef: 'IGRS Telangana (Phase 1 Sample Reference)',
    regFee: 0.5,
    regRule: '0.5% sample registration rate (+ user/scanning charges at SRO)',
    regConditions: ['Applies separately from stamp duty at sub-registrar office.', 'Check work-order split risk on semi-finished agreements.'],
    regGovRef: 'Telangana Stamps & Registration Dept. (Sample)',
  }),
  buildSeedState({
    id: '27',
    code: '27',
    name: 'Maharashtra',
    regionType: 'State',
    capital: 'Mumbai',
    center: [76.775, 18.821],
    zoom: 5.6,
    supportedDistrictsCount: 35,
    sampleDistrictNames: ['Mumbai Suburban', 'Mumbai City', 'Pune', 'Thane', 'Nagpur'],
    majorCities: ['Mumbai', 'Pune', 'Thane', 'Navi Mumbai', 'Nagpur', 'Nashik'],
    overviewSummary:
      'India’s highest metro variance from Mumbai South/BKC to Pune & Nagpur IT corridors, featuring sample 1% female buyer concession & capped registration fees.',
    avgPrice: 12400,
    minPrice: 4600,
    maxPrice: 42000,
    cityPrices: [
      { city: 'Mumbai Metropolitan Sample', avg: 22500, min: 13500, max: 42000, note: 'Island City, Western & Central Suburbs' },
      { city: 'Pune', avg: 7800, min: 5200, max: 13500, note: 'Hinjewadi, Baner, Kharadi, Wakad' },
      { city: 'Thane / Navi Mumbai', avg: 10900, min: 7200, max: 17500, note: 'Ghodbunder, Kharghar, Panvel' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: 5.0,
    transferDuty: 1.0,
    stampConditions: [
      'Sample 6% standard rate (inclusive of illustrative metro surcharge in MMRDA/PMC corridors).',
      'Female buyer concession modeled at -1% subject to 15-year lock-in / sole or joint women ownership rules.',
    ],
    stampExemptions: ['Phase 1 sample: verify current IGR Maharashtra Ready Reckoner & metro cess notifications.'],
    stampGovRef: 'IGR Maharashtra (Phase 1 Sample Reference)',
    regFee: 1.0,
    regRule: '1% of property value, capped at INR 30,000 for properties above INR 30L (sample rule)',
    regConditions: ['Cap applicability depends on official state notification.', 'Verify Metro Cess applicability by municipal corporation.'],
    regGovRef: 'Department of Registration & Stamps, Maharashtra (Sample)',
  }),
  buildSeedState({
    id: '29',
    code: '29',
    name: 'Karnataka',
    regionType: 'State',
    capital: 'Bengaluru',
    center: [76.335, 15.019],
    zoom: 5.7,
    supportedDistrictsCount: 30,
    sampleDistrictNames: ['Bengaluru Urban', 'Bengaluru Rural', 'Mysuru', 'Dakshina Kannada', 'Belagavi'],
    majorCities: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi-Dharwad'],
    overviewSummary:
      'Anchored by Bengaluru’s East/North tech corridors (Whitefield, Sarjapur, Hebbal), with tiered stamp duty and 1% registration structure in sample data.',
    avgPrice: 8200,
    minPrice: 3900,
    maxPrice: 17500,
    cityPrices: [
      { city: 'Bengaluru', avg: 9600, min: 6400, max: 17500, note: 'Whitefield, Sarjapur, North Bengaluru, Indiranagar' },
      { city: 'Mysuru', avg: 4900, min: 3600, max: 6900, note: 'Vijayanagar & Hebbal residential corridors' },
      { city: 'Mangaluru', avg: 5100, min: 3900, max: 7200, note: 'Coastal residential hubs' },
    ],
    stampDuty: 5.6,
    femaleStampDuty: null,
    transferDuty: null,
    stampConditions: [
      'Sample represents above-INR 45L tiered slab (5% + surcharge/cess = ~5.6% sample estimate).',
      'Lower sample slabs (2%–3%) apply below INR 45L; verify Kaveri Online Services tariff.',
    ],
    stampExemptions: ['Tiered lower duty for INR 20L–45L affordable brackets (verify current Karnataka Finance Act).'],
    stampGovRef: 'Kaveri 2.0 / Dept. of Stamps & Registration Karnataka (Sample)',
    regFee: 1.0,
    regRule: '1% of conveyance value without flat rupee cap in sample reference',
    regConditions: ['Applies over and above stamp duty.', 'Verify scanning/document fee separately at SRO.'],
    regGovRef: 'IGRS Karnataka (Sample)',
  }),
  buildSeedState({
    id: '33',
    code: '33',
    name: 'Tamil Nadu',
    regionType: 'State',
    capital: 'Chennai',
    center: [78.289, 10.821],
    zoom: 5.9,
    supportedDistrictsCount: 37,
    sampleDistrictNames: ['Chennai', 'Chengalpattu', 'Kancheepuram', 'Coimbatore', 'Tiruchirappalli'],
    majorCities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli'],
    overviewSummary:
      'OMR/ECR/Porur apartment corridors in Chennai and industrial residential demand in Coimbatore with sample 7% stamp duty + 2% registration fee.',
    avgPrice: 6700,
    minPrice: 3800,
    maxPrice: 15200,
    cityPrices: [
      { city: 'Chennai', avg: 8100, min: 5200, max: 15200, note: 'OMR, Sholinganallur, Anna Nagar, Porur' },
      { city: 'Coimbatore', avg: 5200, min: 3800, max: 7600, note: 'Avinashi Road & Saravanampatti' },
    ],
    stampDuty: 7.0,
    femaleStampDuty: null,
    transferDuty: null,
    stampConditions: [
      'Higher combined conveyance outlay when UDS + construction agreement split vs composite deed is checked.',
      'Confirm TNREGINET guideline value for Undivided Share (UDS).',
    ],
    stampExemptions: ['Phase 1 sample: construction agreement vs UDS sale deed split affects total registration outflow.'],
    stampGovRef: 'TNREGINET / Registration Dept. Tamil Nadu (Sample)',
    regFee: 2.0,
    regRule: '2% sample registration fee (check UDS sale vs composite deed notifications)',
    regConditions: ['Separate construction agreement registration fee rates may differ from conveyance deed.'],
    regGovRef: 'TNREGINET (Sample)',
  }),
  buildSeedState({
    id: '07',
    code: '07',
    name: 'Delhi',
    regionType: 'Union Territory',
    capital: 'New Delhi',
    center: [77.097, 28.632],
    zoom: 9.0,
    supportedDistrictsCount: 1,
    sampleDistrictNames: ['New Delhi / NCT Delhi Zones'],
    majorCities: ['New Delhi', 'Dwarka', 'Rohini', 'South Delhi'],
    overviewSummary:
      'NCT Delhi features distinct circle-rate categories (A–H) and a significant 2% female buyer stamp duty concession in Phase 1 sample profiles.',
    avgPrice: 14800,
    minPrice: 7200,
    maxPrice: 34000,
    cityPrices: [
      { city: 'South & Central Delhi Sample', avg: 24500, min: 15000, max: 34000, note: 'Category A–C builder floors & group housing' },
      { city: 'Dwarka / Rohini', avg: 10800, min: 7200, max: 14500, note: 'DDA & society apartments' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: 4.0,
    transferDuty: null,
    stampConditions: [
      'Sample 6% standard duty (men) vs 4% (women) — joint male+female ownership is modeled as 5% blended.',
      'Verify MCD transfer duty inclusion under current DORIS Delhi rules.',
    ],
    stampExemptions: ['2% concession when registered solely in female buyer name (sample reference).'],
    stampGovRef: 'DORIS Delhi / Revenue Dept. NCT (Sample)',
    regFee: 1.0,
    regRule: '1% registration fee + pasting charge',
    regConditions: ['Circle rate minimum valuation check mandatory per locality category A–H.'],
    regGovRef: 'Revenue Dept., Govt. of NCT Delhi (Sample)',
  }),
  buildSeedState({
    id: '06',
    code: '06',
    name: 'Haryana',
    regionType: 'State',
    capital: 'Chandigarh',
    center: [76.031, 29.28],
    zoom: 6.4,
    supportedDistrictsCount: 22,
    sampleDistrictNames: ['Gurugram', 'Faridabad', 'Sonipat', 'Panchkula', 'Panipat'],
    majorCities: ['Gurugram', 'Faridabad', 'Sonipat', 'Panchkula'],
    overviewSummary:
      'Driven by Gurugram’s Golf Course Ext., Dwarka Expressway, and Sohna Road high-rise luxury developments with 2% female stamp duty differential in urban areas.',
    avgPrice: 9800,
    minPrice: 4400,
    maxPrice: 24000,
    cityPrices: [
      { city: 'Gurugram', avg: 12900, min: 7800, max: 24000, note: 'Dwarka Expressway, Golf Course Extension' },
      { city: 'Faridabad', avg: 5900, min: 4400, max: 8200, note: 'Greater Faridabad / Neharpar' },
    ],
    stampDuty: 7.0,
    femaleStampDuty: 5.0,
    transferDuty: null,
    stampConditions: ['Sample 7% urban male vs 5% female ownership rate; 6% joint ownership; lower rural rates apply outside municipal limits.'],
    stampExemptions: ['2% urban female buyer reduction (verify Jamabandi / e-Stamping Haryana notifications).'],
    stampGovRef: 'Jamabandi Haryana / Revenue Dept. (Sample)',
    regFee: 0.25,
    regRule: 'Slab-based flat fee (sample effective ~0.1%–0.25%, max capped per slab)',
    regConditions: ['Verify collector rate and Haryana RERA possession timelines.'],
    regGovRef: 'Revenue & Disaster Management Dept. Haryana (Sample)',
  }),
  buildSeedState({
    id: '09',
    code: '09',
    name: 'Uttar Pradesh',
    regionType: 'State',
    capital: 'Lucknow',
    center: [80.867, 27.137],
    zoom: 5.6,
    supportedDistrictsCount: 75,
    sampleDistrictNames: ['Gautam Buddha Nagar (Noida)', 'Ghaziabad', 'Lucknow', 'Kanpur Nagar', 'Varanasi'],
    majorCities: ['Noida', 'Greater Noida', 'Ghaziabad', 'Lucknow', 'Kanpur'],
    overviewSummary:
      'NCR hubs Noida/Greater Noida/Ghaziabad alongside Lucknow residential clusters, featuring sample INR 10,000 female rebate cap + 1% registration.',
    avgPrice: 6400,
    minPrice: 3500,
    maxPrice: 13500,
    cityPrices: [
      { city: 'Noida & Greater Noida', avg: 8400, min: 5200, max: 13500, note: 'Noida Expressway, Noida Extension, Sector 150' },
      { city: 'Lucknow', avg: 5300, min: 3600, max: 7800, note: 'Gomti Nagar Extension & Shaheed Path' },
    ],
    stampDuty: 7.0,
    femaleStampDuty: 6.0,
    transferDuty: null,
    stampConditions: ['1% female rebate capped at INR 10,000 on first INR 10L in UP sample rules (check effective rebate cap!).'],
    stampExemptions: ['Verify NOIDA/GNIDA tripartite sub-lease vs freehold deed charges on builder handover.'],
    stampGovRef: 'IGRS UP (Phase 1 Sample Reference)',
    regFee: 1.0,
    regRule: '1% registration fee without flat rupee cap in sample profile',
    regConditions: ['Authority transfer memorandum / lease rent obligations may apply separately in Noida/Greater Noida.'],
    regGovRef: 'IGRS Uttar Pradesh (Sample)',
  }),
  buildSeedState({
    id: '24',
    code: '24',
    name: 'Gujarat',
    regionType: 'State',
    capital: 'Gandhinagar',
    center: [71.283, 22.416],
    zoom: 5.8,
    supportedDistrictsCount: 34,
    sampleDistrictNames: ['Ahmedabad', 'Surat', 'Vadodara', 'Gandhinagar', 'Rajkot'],
    majorCities: ['Ahmedabad', 'Surat', 'Vadodara', 'Gandhinagar', 'Rajkot'],
    overviewSummary:
      'Strong affordability-to-income markets across Ahmedabad (SG Highway, Bopal) and Surat with sample 4.9% stamp duty + 1% female buyer registration waiver.',
    avgPrice: 5400,
    minPrice: 3200,
    maxPrice: 9800,
    cityPrices: [
      { city: 'Ahmedabad', avg: 6100, min: 4100, max: 9800, note: 'SG Highway, Science City, South Bopal' },
      { city: 'Surat', avg: 4800, min: 3300, max: 7200, note: 'Vesu, Pal, Adajan' },
    ],
    stampDuty: 4.9,
    femaleStampDuty: 4.9,
    transferDuty: null,
    stampConditions: ['Illustrative 3.5% basic duty + 40% surcharge = 4.9% combined sample stamp duty.', 'Check revised Gujarat Jantri valuation rates.'],
    stampExemptions: ['Women buyers typically receive 1% registration fee waiver rather than stamp duty concession (verify gARVI Gujarat).'],
    stampGovRef: 'IGRS Gujarat / gARVI (Phase 1 Sample Reference)',
    regFee: 1.0,
    regRule: '1% for male/joint buyers · 0% sample registration fee waiver for female ownership',
    regConditions: ['Jantri circle value acts as minimum floor for stamp valuation.'],
    regGovRef: 'Superintendent of Stamps Gujarat (Sample)',
  }),
  buildSeedState({
    id: '19',
    code: '19',
    name: 'West Bengal',
    regionType: 'State',
    capital: 'Kolkata',
    center: [87.843, 24.388],
    zoom: 5.8,
    supportedDistrictsCount: 23,
    sampleDistrictNames: ['Kolkata', 'North 24 Parganas', 'South 24 Parganas', 'Howrah', 'Darjeeling'],
    majorCities: ['Kolkata', 'New Town / Rajarhat', 'Howrah', 'Siliguri'],
    overviewSummary:
      'Eastern India residential hub led by New Town, Rajarhat, EM Bypass, and South Kolkata with tiered urban municipal stamp duty.',
    avgPrice: 6100,
    minPrice: 3400,
    maxPrice: 12400,
    cityPrices: [
      { city: 'Kolkata (EM Bypass / New Town)', avg: 6900, min: 4600, max: 12400, note: 'New Town Action Area I–III, Rajarhat, Ballygunge' },
      { city: 'Siliguri', avg: 4100, min: 3200, max: 5400, note: 'North Bengal residential market' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: null,
    transferDuty: null,
    stampConditions: ['Sample 6% standard municipal rate; check +1% slab above INR 1 Cr and temporary rebate windows on WBRegistration.'],
    stampExemptions: ['Verify active West Bengal stamp duty rebate notifications at time of booking.'],
    stampGovRef: 'Directorate of Registration & Stamp Revenue WB (Sample)',
    regFee: 1.0,
    regRule: '1% registration fee on market/agreement value',
    regConditions: ['Computed on higher of agreement value or IGR WB e-Assessment market value.'],
    regGovRef: 'WBRegistration (Sample)',
  }),
  buildSeedState({
    id: '08',
    code: '08',
    name: 'Rajasthan',
    regionType: 'State',
    capital: 'Jaipur',
    center: [73.877, 26.626],
    zoom: 5.6,
    supportedDistrictsCount: 33,
    sampleDistrictNames: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer'],
    majorCities: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota'],
    overviewSummary:
      'Jaipur’s Mansarovar/Jagatpura/Vaishali Nagar corridors and Udaipur heritage/villa belt with sample female stamp duty concession.',
    avgPrice: 4600,
    minPrice: 2800,
    maxPrice: 8400,
    cityPrices: [
      { city: 'Jaipur', avg: 5100, min: 3500, max: 8400, note: 'Vaishali Nagar, Jagatpura, Mansarovar' },
      { city: 'Udaipur', avg: 4500, min: 3100, max: 7200, note: 'Sukher & Bhuwana residential zones' },
    ],
    stampDuty: 6.0,
    femaleStampDuty: 5.0,
    transferDuty: null,
    stampConditions: ['Sample surcharge on stamp duty (Cow/Infrastructure cess) may bring effective rate slightly above base 6%/5%. Verify e-Panjiyan Rajasthan.'],
    stampExemptions: ['Concessional slab modeled for female sole buyers.'],
    stampGovRef: 'IGRS Rajasthan / e-Panjiyan (Sample)',
    regFee: 1.0,
    regRule: '1% sample registration fee (subject to state maximum ceiling)',
    regConditions: ['Verify DLC (District Level Committee) rate for apartment/plot category.'],
    regGovRef: 'Registration & Stamps Dept. Rajasthan (Sample)',
  }),
  buildSeedState({
    id: '32',
    code: '32',
    name: 'Kerala',
    regionType: 'State',
    capital: 'Thiruvananthapuram',
    center: [76.136, 10.525],
    zoom: 6.4,
    supportedDistrictsCount: 14,
    sampleDistrictNames: ['Ernakulam', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kottayam'],
    majorCities: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur'],
    overviewSummary:
      'NRI-driven apartment & villa corridors centered around Kochi (Kakkanad, Edappally) and Technopark Thiruvananthapuram.',
    avgPrice: 5600,
    minPrice: 3600,
    maxPrice: 9600,
    cityPrices: [
      { city: 'Kochi', avg: 6300, min: 4400, max: 9600, note: 'Kakkanad, Edappally, Marine Drive' },
      { city: 'Thiruvananthapuram', avg: 5400, min: 3800, max: 8200, note: 'Kazhakkoottam & Kowdiar' },
    ],
    stampDuty: 8.0,
    femaleStampDuty: null,
    transferDuty: null,
    stampConditions: ['High headline stamp duty rate (8% in sample) calculated on fair value of land / apartment consideration. Verify Pearl Kerala fair value notifications.'],
    stampExemptions: ['Check intra-family conveyance vs open-market sale deed rates.'],
    stampGovRef: 'Dept. of Registration Kerala / PEARL (Sample)',
    regFee: 2.0,
    regRule: '2% sample registration fee',
    regConditions: ['Check Kerala Fair Value schedule on official Registration portal.'],
    regGovRef: 'Kerala Registration Dept. (Sample)',
  }),
  buildSeedState({
    id: '37',
    code: '37',
    name: 'Andhra Pradesh',
    regionType: 'State',
    capital: 'Amaravati',
    center: [80.763, 15.873],
    zoom: 5.8,
    supportedDistrictsCount: 13,
    sampleDistrictNames: ['Visakhapatnam', 'Krishna', 'Guntur', 'Chittoor', 'East Godavari'],
    majorCities: ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati'],
    overviewSummary:
      'Coastal growth anchored by Visakhapatnam and Vijayawada–Amaravati corridor with combined ~7.5% sample stamp, transfer, and registration outlay.',
    avgPrice: 5100,
    minPrice: 3200,
    maxPrice: 8900,
    cityPrices: [
      { city: 'Visakhapatnam', avg: 5900, min: 4100, max: 8900, note: 'Madhurawada, Rushikonda, MVP Colony' },
      { city: 'Vijayawada', avg: 4900, min: 3500, max: 7200, note: 'Benz Circle & Tadepalli corridors' },
    ],
    stampDuty: 5.0,
    femaleStampDuty: null,
    transferDuty: 1.5,
    stampConditions: ['Sample 5% stamp duty + 1.5% transfer duty in municipal/corporation limits.'],
    stampExemptions: ['Verify official IGRS AP market value & municipal transfer duty table.'],
    stampGovRef: 'IGRS Andhra Pradesh (Sample)',
    regFee: 1.0,
    regRule: '1% sample registration fee',
    regConditions: ['Computed on market value or document consideration whichever is higher.'],
    regGovRef: 'IGRS AP (Sample)',
  }),
  buildSeedState({
    id: '30',
    code: '30',
    name: 'Goa',
    regionType: 'State',
    capital: 'Panaji',
    center: [74.005, 15.325],
    zoom: 8.2,
    supportedDistrictsCount: 2,
    sampleDistrictNames: ['North Goa', 'South Goa'],
    majorCities: ['Panaji', 'Margao', 'Mapusa', 'Vasco da Gama'],
    overviewSummary:
      'Premium second-home, villa, and coastal apartment market across North & South Goa with tiered conveyance value slabs.',
    avgPrice: 9200,
    minPrice: 5600,
    maxPrice: 18500,
    cityPrices: [
      { city: 'North Goa (Porvorim / Assagao Sample)', avg: 10800, min: 6800, max: 18500, note: 'Coastal luxury villas & gated apartments' },
      { city: 'South Goa (Margao / Colva Sample)', avg: 7100, min: 5200, max: 11200, note: 'Residential & holiday flats' },
    ],
    stampDuty: 4.5,
    femaleStampDuty: null,
    transferDuty: null,
    stampConditions: ['Tiered value slabs (3.5% to 5%+ in Goa NGDRS sample schedule). Confirm exact property bracket slab.'],
    stampExemptions: ['Verify Goa Stamp Act slab thresholds before deed execution.'],
    stampGovRef: 'NGDRS Goa / Registration Dept. (Sample)',
    regFee: 3.0,
    regRule: 'Slab-based registration fee (~2%–3.5% illustrative range in higher brackets)',
    regConditions: ['Confirm CRZ / TCP & Form I & XIV title verification independently.'],
    regGovRef: 'Dept. of Registration Goa (Sample)',
  }),
];

export const SAMPLE_STATE_METRICS_BY_ID: Record<string, StateIntelligenceRecord> = Object.fromEntries(
  POPULATED_STATES.map((s) => [s.id, s])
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
      'State boundary geometry is active, but residential pricing, stamp duty, and registration schedules for this region are marked as Data not available in Phase 1 (scheduled for Phase 3 verified state rollout).',
    propertyPrices: null,
    stampDuty: null,
    registration: null,
    gst: makeStandardGstDataset(params.name),
  };
}
