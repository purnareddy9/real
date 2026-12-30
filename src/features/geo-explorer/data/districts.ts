import type { CityMarkerRecord, SourcedMetric } from '../types/geographicTypes';

const PHASE3_EFFECTIVE_DATE = '2026-04-01';
const PHASE3_VERIFIED_DATE = '2026-12-30';
const PHASE3_MARKET_SOURCE =
  'Market Estimate · PropValue Super Built-Up Benchmark (see State IGRS Portal for Circle Rate)';

function makeDistrictMarketMetric(
  value: number,
  geographicScope: string,
  notes: string
): SourcedMetric<number> {
  return {
    value,
    unit: 'INR/sq.ft',
    geographicScope,
    source: PHASE3_MARKET_SOURCE,
    sourceUrl: 'https://residex.nhbonline.org.in',
    effectiveDate: PHASE3_EFFECTIVE_DATE,
    lastVerifiedDate: PHASE3_VERIFIED_DATE,
    dataKind: 'market_estimate',
    isSampleData: true,
    notes,
  };
}

export interface DistrictSampleSeed {
  districtId: string;
  name: string;
  stateId: string;
  stateName: string;
  avgPriceInr: number;
  minPriceInr: number;
  maxPriceInr: number;
  overviewSummary: string;
  localities: readonly string[];
}

export const DISTRICT_SAMPLE_SEEDS: readonly DistrictSampleSeed[] = [
  // Telangana (36)
  {
    districtId: '36-536',
    name: 'Hyderabad',
    stateId: '36',
    stateName: 'Telangana',
    avgPriceInr: 8900,
    minPriceInr: 6200,
    maxPriceInr: 14500,
    overviewSummary:
      'Central Hyderabad urban core spanning Jubilee Hills, Banjara Hills, Begumpet, and Somajiguda residential micro-markets.',
    localities: ['Jubilee Hills', 'Banjara Hills', 'Begumpet', 'Somajiguda', 'Madhapur Border'],
  },
  {
    districtId: '36-537',
    name: 'Ranga Reddy',
    stateId: '36',
    stateName: 'Telangana',
    avgPriceInr: 8600,
    minPriceInr: 5800,
    maxPriceInr: 13800,
    overviewSummary:
      'High-rise IT growth corridor covering Gachibowli, Kokapet, Narsingi, Financial District, and Mokila.',
    localities: ['Gachibowli', 'Kokapet', 'Narsingi', 'Financial District', 'Adibatla'],
  },
  {
    districtId: '36-742',
    name: 'Medchal Malkajgiri',
    stateId: '36',
    stateName: 'Telangana',
    avgPriceInr: 6100,
    minPriceInr: 4400,
    maxPriceInr: 8400,
    overviewSummary:
      'North & East Hyderabad residential belt including Kompally, Sainikpuri, Uppal, and Bachupally.',
    localities: ['Kompally', 'Bachupally', 'Uppal', 'Sainikpuri', 'Alwal'],
  },
  {
    districtId: '36-740',
    name: 'Sangareddy',
    stateId: '36',
    stateName: 'Telangana',
    avgPriceInr: 5600,
    minPriceInr: 3900,
    maxPriceInr: 7800,
    overviewSummary:
      'Western ORR expansion zone covering Tellapur, Kollur, Ameenpur, and Patancheru gated communities.',
    localities: ['Tellapur', 'Kollur', 'Ameenpur', 'Patancheru'],
  },
  {
    districtId: '36-540',
    name: 'Warangal Urban',
    stateId: '36',
    stateName: 'Telangana',
    avgPriceInr: 4200,
    minPriceInr: 3100,
    maxPriceInr: 5500,
    overviewSummary:
      'Tier-2 administrative and educational hub spanning Hanamkonda and Kazipet residential layouts.',
    localities: ['Hanamkonda', 'Kazipet', 'Subedari'],
  },
  // Maharashtra (27)
  {
    districtId: '27-519',
    name: 'Mumbai',
    stateId: '27',
    stateName: 'Maharashtra',
    avgPriceInr: 23500,
    minPriceInr: 14500,
    maxPriceInr: 44000,
    overviewSummary:
      'Island City & core MMR apartments spanning Lower Parel, Dadar, Worli, and South-Central corridors.',
    localities: ['Worli', 'Lower Parel', 'Dadar', 'Wadala', 'Bandra'],
  },
  {
    districtId: '27-521',
    name: 'Pune',
    stateId: '27',
    stateName: 'Maharashtra',
    avgPriceInr: 7800,
    minPriceInr: 5200,
    maxPriceInr: 13500,
    overviewSummary:
      'Western & Eastern IT hubs including Hinjewadi, Baner, Wakad, Kharadi, and Viman Nagar.',
    localities: ['Baner', 'Hinjewadi', 'Kharadi', 'Wakad', 'Kothrud'],
  },
  {
    districtId: '27-517',
    name: 'Thane',
    stateId: '27',
    stateName: 'Maharashtra',
    avgPriceInr: 10900,
    minPriceInr: 7200,
    maxPriceInr: 17500,
    overviewSummary:
      'MMR high-rise belt across Ghodbunder Road, Pokhran Road, Majiwada, and Kalyan-Dombivli.',
    localities: ['Ghodbunder Road', 'Majiwada', 'Pokhran Road', 'Dombivli East'],
  },
  {
    districtId: '27-505',
    name: 'Nagpur',
    stateId: '27',
    stateName: 'Maharashtra',
    avgPriceInr: 5100,
    minPriceInr: 3600,
    maxPriceInr: 7400,
    overviewSummary:
      'MIHAN corridor and Wardha Road residential estates in Vidarbha.',
    localities: ['Wardha Road', 'Dharampeth', 'MIHAN'],
  },
  // Karnataka (29)
  {
    districtId: '29-572',
    name: 'Bengaluru Urban',
    stateId: '29',
    stateName: 'Karnataka',
    avgPriceInr: 9600,
    minPriceInr: 6400,
    maxPriceInr: 17500,
    overviewSummary:
      'Core Bengaluru tech & metro residential districts across Whitefield, Sarjapur Road, Hebbal, and Yelahanka.',
    localities: ['Whitefield', 'Sarjapur Road', 'Hebbal', 'Electronic City', 'Indiranagar'],
  },
  {
    districtId: '29-577',
    name: 'Mysuru',
    stateId: '29',
    stateName: 'Karnataka',
    avgPriceInr: 4900,
    minPriceInr: 3600,
    maxPriceInr: 6900,
    overviewSummary:
      'Planned residential layouts centered on Vijayanagar, Jayalakshmipuram, and Bogadi.',
    localities: ['Vijayanagar', 'Hebbal Industrial Belt', 'Gokulam'],
  },
  // Tamil Nadu (33)
  {
    districtId: '33-603',
    name: 'Chennai',
    stateId: '33',
    stateName: 'Tamil Nadu',
    avgPriceInr: 8600,
    minPriceInr: 5800,
    maxPriceInr: 16200,
    overviewSummary:
      'City limits spanning Anna Nagar, Adyar, Velachery, and Inner OMR residential pockets.',
    localities: ['Anna Nagar', 'Adyar', 'Velachery', 'T. Nagar'],
  },
  {
    districtId: '33-0-46',
    name: 'Chengalpattu',
    stateId: '33',
    stateName: 'Tamil Nadu',
    avgPriceInr: 6200,
    minPriceInr: 4300,
    maxPriceInr: 9200,
    overviewSummary:
      'OMR IT Highway & GST Road southern suburban growth corridor (Sholinganallur, Kelambakkam, Tambaram).',
    localities: ['Sholinganallur', 'Siruseri', 'Kelambakkam', 'Guduvanchery'],
  },
  {
    districtId: '33-632',
    name: 'Coimbatore',
    stateId: '33',
    stateName: 'Tamil Nadu',
    avgPriceInr: 5200,
    minPriceInr: 3800,
    maxPriceInr: 7600,
    overviewSummary:
      'Industrial & educational corridor anchored along Avinashi Road and Saravanampatti.',
    localities: ['Avinashi Road', 'Saravanampatti', 'RS Puram'],
  },
  // Delhi / Haryana / UP NCR
  {
    districtId: '07-375',
    name: 'Delhi',
    stateId: '07',
    stateName: 'Delhi',
    avgPriceInr: 14800,
    minPriceInr: 7200,
    maxPriceInr: 34000,
    overviewSummary:
      'NCT Delhi circle-rate zones spanning South Delhi builder floors, Dwarka, and Rohini group housing.',
    localities: ['Dwarka', 'Greater Kailash', 'Vasant Kunj', 'Rohini'],
  },
  {
    districtId: '06-086',
    name: 'Gurugram',
    stateId: '06',
    stateName: 'Haryana',
    avgPriceInr: 12900,
    minPriceInr: 7800,
    maxPriceInr: 24000,
    overviewSummary:
      'Luxury & expressway high-rise corridor on Golf Course Extension Road, Dwarka Expressway, and Sohna Road.',
    localities: ['Golf Course Extension', 'Dwarka Expressway', 'Sohna Road', 'DLF Phases'],
  },
  {
    districtId: '09-141',
    name: 'Gautam Buddha Nagar',
    stateId: '09',
    stateName: 'Uttar Pradesh',
    avgPriceInr: 8400,
    minPriceInr: 5200,
    maxPriceInr: 13500,
    overviewSummary:
      'Noida Expressway, Sector 150, and Greater Noida West planned high-rise sectors.',
    localities: ['Noida Sector 150', 'Noida Expressway', 'Greater Noida West'],
  },
  // Gujarat, West Bengal, Rajasthan, Kerala, AP, Goa
  {
    districtId: '24-474',
    name: 'Ahmedabad',
    stateId: '24',
    stateName: 'Gujarat',
    avgPriceInr: 6100,
    minPriceInr: 4100,
    maxPriceInr: 9800,
    overviewSummary:
      'SG Highway, Sindhu Bhavan Road, Science City, and South Bopal residential hubs.',
    localities: ['SG Highway', 'South Bopal', 'Science City', 'Prahlad Nagar'],
  },
  {
    districtId: '24-492',
    name: 'Surat',
    stateId: '24',
    stateName: 'Gujarat',
    avgPriceInr: 4800,
    minPriceInr: 3300,
    maxPriceInr: 7200,
    overviewSummary:
      'High-absorption residential corridors centered around Vesu, Pal, and Piplod.',
    localities: ['Vesu', 'Pal', 'Piplod', 'Adajan'],
  },
  {
    districtId: '19-342',
    name: 'Kolkata',
    stateId: '19',
    stateName: 'West Bengal',
    avgPriceInr: 7400,
    minPriceInr: 4900,
    maxPriceInr: 13200,
    overviewSummary:
      'Core Kolkata municipal wards, EM Bypass, Alipore, and Ballygunge residential enclaves.',
    localities: ['EM Bypass', 'Ballygunge', 'Alipore', 'Tollygunge'],
  },
  {
    districtId: '19-337',
    name: 'North 24 Parganas',
    stateId: '19',
    stateName: 'West Bengal',
    avgPriceInr: 5900,
    minPriceInr: 4100,
    maxPriceInr: 8600,
    overviewSummary:
      'New Town Action Areas, Rajarhat, and Salt Lake IT township clusters.',
    localities: ['New Town', 'Rajarhat', 'Salt Lake'],
  },
  {
    districtId: '08-110',
    name: 'Jaipur',
    stateId: '08',
    stateName: 'Rajasthan',
    avgPriceInr: 5100,
    minPriceInr: 3500,
    maxPriceInr: 8400,
    overviewSummary:
      'Vaishali Nagar, Jagatpura, Mansarovar Extension, and Ajmer Road apartment growth zones.',
    localities: ['Vaishali Nagar', 'Jagatpura', 'Mansarovar Extension'],
  },
  {
    districtId: '32-595',
    name: 'Ernakulam',
    stateId: '32',
    stateName: 'Kerala',
    avgPriceInr: 6300,
    minPriceInr: 4400,
    maxPriceInr: 9600,
    overviewSummary:
      'Kochi metro & Infopark corridor anchored in Kakkanad, Edappally, and Marine Drive.',
    localities: ['Kakkanad', 'Edappally', 'Vyttila', 'Marine Drive'],
  },
  {
    districtId: '37-544',
    name: 'Visakhapatnam',
    stateId: '37',
    stateName: 'Andhra Pradesh',
    avgPriceInr: 5900,
    minPriceInr: 4100,
    maxPriceInr: 8900,
    overviewSummary:
      'Coastal growth belt spanning Madhurawada IT Hills, Rushikonda, and MVP Colony.',
    localities: ['Madhurawada', 'Rushikonda', 'MVP Colony', 'Seethammadhara'],
  },
  {
    districtId: '30-585',
    name: 'North Goa',
    stateId: '30',
    stateName: 'Goa',
    avgPriceInr: 10800,
    minPriceInr: 6800,
    maxPriceInr: 18500,
    overviewSummary:
      'Porvorim, Assagao, Candolim, and Mapusa gated villa & second-home corridors.',
    localities: ['Porvorim', 'Assagao', 'Candolim', 'Siolim'],
  },
];

export const DISTRICT_METRICS_BY_ID: Record<string, DistrictSampleSeed> = Object.fromEntries(
  DISTRICT_SAMPLE_SEEDS.map((d) => [d.districtId, d])
);

export const INDIA_CITY_MARKERS: readonly CityMarkerRecord[] = [
  {
    id: 'city-hyd-west',
    name: 'Hyderabad (Gachibowli / Kokapet)',
    stateId: '36',
    stateName: 'Telangana',
    districtId: '36-537',
    districtName: 'Ranga Reddy',
    coordinates: [78.348, 17.415],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      8600,
      'West Hyderabad IT Corridor (Ranga Reddy)',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 6200,
    maxPerSqft: 13800,
    localities: ['Gachibowli', 'Kokapet', 'Narsingi', 'Financial District'],
    corridorNote: 'IT Corridor & Outer Ring Road growth belt',
    isMajorNationalHub: true,
  },
  {
    id: 'city-hyd-core',
    name: 'Hyderabad Central',
    stateId: '36',
    stateName: 'Telangana',
    districtId: '36-536',
    districtName: 'Hyderabad',
    coordinates: [78.474, 17.385],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      8900,
      'Hyderabad Urban Core',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 6200,
    maxPerSqft: 14500,
    localities: ['Jubilee Hills', 'Banjara Hills', 'Begumpet'],
    corridorNote: 'Established central urban core',
    isMajorNationalHub: false,
  },
  {
    id: 'city-wgl',
    name: 'Warangal',
    stateId: '36',
    stateName: 'Telangana',
    districtId: '36-540',
    districtName: 'Warangal Urban',
    coordinates: [79.594, 17.968],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      4200,
      'Warangal Urban, Telangana',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 3100,
    maxPerSqft: 5500,
    localities: ['Hanamkonda', 'Kazipet'],
    corridorNote: 'Tier-2 residential & educational hub',
    isMajorNationalHub: false,
  },
  {
    id: 'city-mum',
    name: 'Mumbai',
    stateId: '27',
    stateName: 'Maharashtra',
    districtId: '27-519',
    districtName: 'Mumbai',
    coordinates: [72.877, 19.076],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      23500,
      'Mumbai Metro Core, Maharashtra',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 14500,
    maxPerSqft: 44000,
    localities: ['Worli', 'Lower Parel', 'Bandra', 'Wadala'],
    corridorNote: 'Primary MMR financial & luxury market',
    isMajorNationalHub: true,
  },
  {
    id: 'city-pun',
    name: 'Pune',
    stateId: '27',
    stateName: 'Maharashtra',
    districtId: '27-521',
    districtName: 'Pune',
    coordinates: [73.856, 18.52],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      7800,
      'Pune District, Maharashtra',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 5200,
    maxPerSqft: 13500,
    localities: ['Baner', 'Hinjewadi', 'Kharadi', 'Wakad'],
    corridorNote: 'West/East IT parks & lifestyle corridors',
    isMajorNationalHub: true,
  },
  {
    id: 'city-thn',
    name: 'Thane',
    stateId: '27',
    stateName: 'Maharashtra',
    districtId: '27-517',
    districtName: 'Thane',
    coordinates: [72.978, 19.218],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      10900,
      'Thane Municipal Corridor, Maharashtra',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 7200,
    maxPerSqft: 17500,
    localities: ['Ghodbunder Road', 'Majiwada', 'Pokhran Road'],
    corridorNote: 'High-density MMR township corridor',
    isMajorNationalHub: false,
  },
  {
    id: 'city-blr',
    name: 'Bengaluru',
    stateId: '29',
    stateName: 'Karnataka',
    districtId: '29-572',
    districtName: 'Bengaluru Urban',
    coordinates: [77.594, 12.971],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      9600,
      'Bengaluru Urban, Karnataka',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 6400,
    maxPerSqft: 17500,
    localities: ['Whitefield', 'Sarjapur Road', 'Hebbal', 'Indiranagar'],
    corridorNote: 'East/North Bengaluru tech clusters',
    isMajorNationalHub: true,
  },
  {
    id: 'city-mys',
    name: 'Mysuru',
    stateId: '29',
    stateName: 'Karnataka',
    districtId: '29-577',
    districtName: 'Mysuru',
    coordinates: [76.639, 12.295],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      4900,
      'Mysuru, Karnataka',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 3600,
    maxPerSqft: 6900,
    localities: ['Vijayanagar', 'Gokulam'],
    corridorNote: 'Planned residential Tier-2 market',
    isMajorNationalHub: false,
  },
  {
    id: 'city-chn',
    name: 'Chennai',
    stateId: '33',
    stateName: 'Tamil Nadu',
    districtId: '33-603',
    districtName: 'Chennai',
    coordinates: [80.27, 13.082],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      8600,
      'Chennai City, Tamil Nadu',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 5800,
    maxPerSqft: 16200,
    localities: ['Anna Nagar', 'Adyar', 'Velachery'],
    corridorNote: 'Metro urban residential core',
    isMajorNationalHub: true,
  },
  {
    id: 'city-omr',
    name: 'OMR South (Chengalpattu)',
    stateId: '33',
    stateName: 'Tamil Nadu',
    districtId: '33-0-46',
    districtName: 'Chengalpattu',
    coordinates: [80.227, 12.823],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      6200,
      'Chengalpattu IT Corridor, Tamil Nadu',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 4300,
    maxPerSqft: 9200,
    localities: ['Sholinganallur', 'Siruseri', 'Kelambakkam'],
    corridorNote: 'OMR & GST Road suburban growth belt',
    isMajorNationalHub: false,
  },
  {
    id: 'city-del',
    name: 'New Delhi',
    stateId: '07',
    stateName: 'Delhi',
    districtId: '07-375',
    districtName: 'Delhi',
    coordinates: [77.209, 28.613],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      14800,
      'NCT Delhi',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 7200,
    maxPerSqft: 34000,
    localities: ['Dwarka', 'Vasant Kunj', 'Greater Kailash'],
    corridorNote: 'NCT Capital residential circles A–H',
    isMajorNationalHub: true,
  },
  {
    id: 'city-ggn',
    name: 'Gurugram',
    stateId: '06',
    stateName: 'Haryana',
    districtId: '06-086',
    districtName: 'Gurugram',
    coordinates: [77.026, 28.459],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      12900,
      'Gurugram NCR, Haryana',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 7800,
    maxPerSqft: 24000,
    localities: ['Golf Course Extension', 'Dwarka Expressway', 'Sohna Road'],
    corridorNote: 'NCR luxury & expressway corridor',
    isMajorNationalHub: true,
  },
  {
    id: 'city-noi',
    name: 'Noida',
    stateId: '09',
    stateName: 'Uttar Pradesh',
    districtId: '09-141',
    districtName: 'Gautam Buddha Nagar',
    coordinates: [77.391, 28.535],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      8400,
      'Gautam Buddha Nagar (Noida), UP',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 5200,
    maxPerSqft: 13500,
    localities: ['Sector 150', 'Noida Expressway', 'Greater Noida West'],
    corridorNote: 'Planned NCR expressway high-rise corridor',
    isMajorNationalHub: false,
  },
  {
    id: 'city-amd',
    name: 'Ahmedabad',
    stateId: '24',
    stateName: 'Gujarat',
    districtId: '24-474',
    districtName: 'Ahmedabad',
    coordinates: [72.571, 23.022],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      6100,
      'Ahmedabad, Gujarat',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 4100,
    maxPerSqft: 9800,
    localities: ['SG Highway', 'South Bopal', 'Science City'],
    corridorNote: 'West Ahmedabad residential expansion',
    isMajorNationalHub: true,
  },
  {
    id: 'city-kol',
    name: 'Kolkata',
    stateId: '19',
    stateName: 'West Bengal',
    districtId: '19-342',
    districtName: 'Kolkata',
    coordinates: [88.363, 22.572],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      7400,
      'Kolkata Core, West Bengal',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 4900,
    maxPerSqft: 13200,
    localities: ['EM Bypass', 'Ballygunge', 'Alipore'],
    corridorNote: 'Central Kolkata & EM Bypass corridor',
    isMajorNationalHub: true,
  },
  {
    id: 'city-jai',
    name: 'Jaipur',
    stateId: '08',
    stateName: 'Rajasthan',
    districtId: '08-110',
    districtName: 'Jaipur',
    coordinates: [75.787, 26.912],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      5100,
      'Jaipur, Rajasthan',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 3500,
    maxPerSqft: 8400,
    localities: ['Vaishali Nagar', 'Jagatpura', 'Mansarovar Extension'],
    corridorNote: 'Western & Southern Jaipur residential hubs',
    isMajorNationalHub: false,
  },
  {
    id: 'city-cok',
    name: 'Kochi',
    stateId: '32',
    stateName: 'Kerala',
    districtId: '32-595',
    districtName: 'Ernakulam',
    coordinates: [76.267, 9.931],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      6300,
      'Ernakulam (Kochi), Kerala',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 4400,
    maxPerSqft: 9600,
    localities: ['Kakkanad', 'Edappally', 'Marine Drive'],
    corridorNote: 'Kochi Metro & IT Park residential cluster',
    isMajorNationalHub: false,
  },
  {
    id: 'city-vtz',
    name: 'Visakhapatnam',
    stateId: '37',
    stateName: 'Andhra Pradesh',
    districtId: '37-544',
    districtName: 'Visakhapatnam',
    coordinates: [83.218, 17.686],
    averagePricePerSqftInr: makeDistrictMarketMetric(
      5900,
      'Visakhapatnam, Andhra Pradesh',
      'Phase 2 illustrative marker estimate.'
    ),
    minPerSqft: 4100,
    maxPerSqft: 8900,
    localities: ['Madhurawada', 'Rushikonda', 'MVP Colony'],
    corridorNote: 'Beach Road & IT Hills corridor',
    isMajorNationalHub: false,
  },
];
