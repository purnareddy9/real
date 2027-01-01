import {
  INDIAN_BANK_HOME_LOANS,
  computeMonthlyEmiForRate,
} from '@/features/loan-calculator/data/indianBankRates';

export type RepoRateEra = 'pre_laf_bank_rate' | 'laf_repo' | 'mpc_repo' | 'forecast';

export type ForecastScenarioId = 'baseline' | 'easing' | 'tightening';

export interface RepoRateMilestone {
  date: string; // YYYY-MM-DD
  ratePercent: number;
  era: Exclude<RepoRateEra, 'forecast'>;
  title: string;
  context: string;
}

export interface RepoTimeSeriesPoint {
  time: string; // YYYY-MM-DD
  value: number;
  era: RepoRateEra;
  note: string;
}

export interface RepoForecastPoint {
  time: string; // YYYY-MM-DD
  value: number;
  lower: number;
  upper: number;
  note: string;
}

export interface RepoDateLookupResult {
  date: string;
  ratePercent: number;
  isForecast: boolean;
  era: RepoRateEra;
  eraLabel: string;
  lowerBandPercent?: number;
  upperBandPercent?: number;
  deltaFromCurrentBps: number;
  headline: string;
  contextNote: string;
}

export const CURRENT_RBI_REPO_RATE = 6.0;
export const CURRENT_RBI_REPO_DATE = '2026-12-04';

/**
 * Verified historical Reserve Bank of India monetary policy rates (1990–2026).
 * - 1990–1999: RBI Bank Rate (pre-Liquidity Adjustment Facility benchmark). Source: rbi.org.in.
 * - 2000–2016: RBI LAF Policy Repo Rate.
 * - Oct 2016–Dec 2026: Statutory Monetary Policy Committee (MPC) Repo Rate decisions.
 */
export const RBI_HISTORICAL_MILESTONES: RepoRateMilestone[] = [
  // Pre-LAF Bank Rate Era (1990–1999)
  {
    date: '1990-01-01',
    ratePercent: 10.0,
    era: 'pre_laf_bank_rate',
    title: 'RBI Bank Rate 10.00% (Pre-LAF Benchmark)',
    context: 'Set effective July 1981 and held steady at 10.00% through 1990.',
  },
  {
    date: '1991-07-04',
    ratePercent: 11.0,
    era: 'pre_laf_bank_rate',
    title: 'BoP Crisis Tightening (+100 bps)',
    context: 'Bank Rate raised during 1991 Balance of Payments liberalization measures.',
  },
  {
    date: '1991-10-09',
    ratePercent: 12.0,
    era: 'pre_laf_bank_rate',
    title: '1991–1995 Peak Tightening (+100 bps)',
    context: 'Bank Rate raised to 12.00% and held through 1995 to anchor inflation.',
  },
  {
    date: '1998-01-17',
    ratePercent: 10.5,
    era: 'pre_laf_bank_rate',
    title: 'Late-1990s Rate Cut',
    context: 'Bank Rate cut to 10.50% before Asian financial crisis currency volatility.',
  },
  {
    date: '1998-03-28',
    ratePercent: 10.25,
    era: 'pre_laf_bank_rate',
    title: 'Modest Easing Step',
    context: 'Bank Rate reduced by 25 bps to 10.25%.',
  },
  {
    date: '1998-04-11',
    ratePercent: 11.0,
    era: 'pre_laf_bank_rate',
    title: 'INR Pressure Defense Hike',
    context: 'Raised by 75 bps to stabilize exchange-rate pressures.',
  },
  {
    date: '1998-08-29',
    ratePercent: 12.0,
    era: 'pre_laf_bank_rate',
    title: 'Secondary Liquidity Tightening',
    context: 'Raised to 12.00% in August 1998 to curb speculative capital outflows.',
  },
  {
    date: '1999-03-13',
    ratePercent: 11.0,
    era: 'pre_laf_bank_rate',
    title: '1999 Normalization Cut (-100 bps)',
    context: 'Post-crisis easing as domestic liquidity and inflation stabilized.',
  },
  {
    date: '1999-05-08',
    ratePercent: 10.0,
    era: 'pre_laf_bank_rate',
    title: 'Continued Easing (-100 bps)',
    context: 'Bank Rate brought back down to 10.00%.',
  },
  {
    date: '1999-11-06',
    ratePercent: 9.0,
    era: 'pre_laf_bank_rate',
    title: 'Pre-LAF Transition Cut (-100 bps)',
    context: 'Reduced to 9.00% ahead of the 2000 LAF Repo framework rollout.',
  },

  // LAF Policy Repo Rate Era (2000–2016)
  {
    date: '2000-06-05',
    ratePercent: 10.0,
    era: 'laf_repo',
    title: 'LAF Policy Repo Introduced (2000)',
    context: 'Volatile oil-shock & rupee pressure year (mid-year spikes reached 16.00%).',
  },
  {
    date: '2001-10-22',
    ratePercent: 8.5,
    era: 'laf_repo',
    title: 'Post Dot-Com Easing Cycle',
    context: 'Repo rate eased to 8.50% to support industrial growth.',
  },
  {
    date: '2002-10-29',
    ratePercent: 7.5,
    era: 'laf_repo',
    title: 'Drought & Slowdown Support Cut',
    context: 'Cut to 7.50% to maintain ample banking liquidity.',
  },
  {
    date: '2003-08-25',
    ratePercent: 6.0,
    era: 'laf_repo',
    title: 'Soft Interest Regime Established',
    context: 'Extended easing to 6.00% triggered India’s mid-2000s housing boom.',
  },
  {
    date: '2005-10-26',
    ratePercent: 6.25,
    era: 'laf_repo',
    title: 'Credit-Boom Tightening Begins (+25 bps)',
    context: 'First tightening move as investment demand & CPI firmed up.',
  },
  {
    date: '2006-10-31',
    ratePercent: 7.25,
    era: 'laf_repo',
    title: 'Pre-GFC Tightening Continuation',
    context: 'Gradual hikes to 7.25% to temper booming credit growth.',
  },
  {
    date: '2007-03-31',
    ratePercent: 7.75,
    era: 'laf_repo',
    title: 'Inflation Containment Hike',
    context: 'Pushed to 7.75% ahead of the 2008 commodity surge.',
  },
  {
    date: '2008-07-29',
    ratePercent: 9.0,
    era: 'laf_repo',
    title: 'Mid-2008 Commodity Shock Peak (9.00%)',
    context: 'Repo peaked at 9.00% in July 2008 before Lehman Brothers collapsed.',
  },
  {
    date: '2008-12-08',
    ratePercent: 6.5,
    era: 'laf_repo',
    title: 'GFC Emergency Cuts to 6.50%',
    context: 'Rapid cuts deployed after the September 2008 Global Financial Crisis.',
  },
  {
    date: '2009-04-21',
    ratePercent: 4.75,
    era: 'laf_repo',
    title: '2009 GFC Stimulus Trough (4.75%)',
    context: 'Historic easing to shield domestic output during global recession.',
  },
  {
    date: '2010-11-02',
    ratePercent: 6.25,
    era: 'laf_repo',
    title: 'Post-Stimulus Normalization (6.25%)',
    context: 'Rapid tightening resumed alongside strong post-GFC inflation.',
  },
  {
    date: '2011-10-25',
    ratePercent: 8.5,
    era: 'laf_repo',
    title: '2011 Sticky Inflation Peak (8.50%)',
    context: 'Series of anti-inflation hikes lifted repo to 8.50%.',
  },
  {
    date: '2012-04-17',
    ratePercent: 8.0,
    era: 'laf_repo',
    title: '2012 Easing Step (-50 bps)',
    context: 'Single 50 bps cut amid slowing industrial output.',
  },
  {
    date: '2013-10-29',
    ratePercent: 7.75,
    era: 'laf_repo',
    title: '2013 Taper Tantrum Recalibration',
    context: 'Liquidity tightening & repo recalibrated at 7.75% during INR volatility.',
  },
  {
    date: '2014-01-28',
    ratePercent: 8.0,
    era: 'laf_repo',
    title: 'Inflation-Targeting Credibility Hike (8.00%)',
    context: 'Held at 8.00% under Governor Raghuram Rajan to squeeze CPI expectations.',
  },
  {
    date: '2015-01-15',
    ratePercent: 7.5,
    era: 'laf_repo',
    title: '2015 Disinflation Easing (-50 bps cumulative)',
    context: 'Unscheduled Jan cut initiated 2015 easing cycle.',
  },
  {
    date: '2015-03-04',
    ratePercent: 7.25,
    era: 'laf_repo',
    title: 'March 2015 Cut (-25 bps)',
    context: 'Off-cycle reduction following softer retail inflation readings.',
  },
  {
    date: '2015-09-29',
    ratePercent: 6.75,
    era: 'laf_repo',
    title: 'Front-Loaded 50 bps Cut',
    context: 'Brought repo down to 6.75% by end-2015.',
  },
  {
    date: '2016-04-05',
    ratePercent: 6.5,
    era: 'laf_repo',
    title: 'April 2016 Cut (-25 bps)',
    context: 'Final pre-MPC cut to 6.50%.',
  },

  // MPC Era (Oct 2016 – Dec 2026)
  {
    date: '2016-10-04',
    ratePercent: 6.25,
    era: 'mpc_repo',
    title: 'Inaugural MPC Cut (-25 bps)',
    context: 'First policy decision by the statutory 6-member Monetary Policy Committee.',
  },
  {
    date: '2017-08-02',
    ratePercent: 6.0,
    era: 'mpc_repo',
    title: 'Post-GST Easing Cut (-25 bps)',
    context: 'Soft CPI enabled a move to 6.00% in August 2017.',
  },
  {
    date: '2018-06-06',
    ratePercent: 6.25,
    era: 'mpc_repo',
    title: '2018 Crude Oil Hike (+25 bps)',
    context: 'Tightened due to rising Brent crude and imported inflation risk.',
  },
  {
    date: '2018-08-01',
    ratePercent: 6.5,
    era: 'mpc_repo',
    title: 'August 2018 Hike (+25 bps)',
    context: 'Consecutive hike to 6.50% before switching to pause.',
  },
  {
    date: '2019-02-07',
    ratePercent: 6.25,
    era: 'mpc_repo',
    title: '2019 Pivot Back to Cuts (-25 bps)',
    context: 'Growth slowdown prompted a reversal toward accommodative policy.',
  },
  {
    date: '2019-04-04',
    ratePercent: 6.0,
    era: 'mpc_repo',
    title: 'April 2019 Cut (-25 bps)',
    context: 'Continued easing to revive urban & rural credit demand.',
  },
  {
    date: '2019-06-06',
    ratePercent: 5.75,
    era: 'mpc_repo',
    title: 'June 2019 Cut (-25 bps)',
    context: 'Third consecutive cut of 2019 easing cycle.',
  },
  {
    date: '2019-08-07',
    ratePercent: 5.4,
    era: 'mpc_repo',
    title: 'August 2019 Non-Standard Cut (-35 bps)',
    context: 'Bold 35 bps step; RBI also mandated EBLR repo linkage for retail home loans in Oct 2019.',
  },
  {
    date: '2019-10-04',
    ratePercent: 5.15,
    era: 'mpc_repo',
    title: 'October 2019 Cut (-25 bps)',
    context: 'Pre-pandemic rate settled at 5.15% with cumulative 135 bps cuts in 2019.',
  },
  {
    date: '2020-03-27',
    ratePercent: 4.4,
    era: 'mpc_repo',
    title: 'COVID-19 Emergency Cut (-75 bps)',
    context: 'Off-cycle emergency cut + 3-month EMI moratorium at pandemic onset.',
  },
  {
    date: '2020-05-22',
    ratePercent: 4.0,
    era: 'mpc_repo',
    title: 'All-Time Historic Low (4.00%)',
    context: 'Record 4.00% repo held for 712 days (May 2020 – May 2022), unlocking sub-7% home loans.',
  },
  {
    date: '2022-05-04',
    ratePercent: 4.4,
    era: 'mpc_repo',
    title: 'Surprise Off-Cycle Hike (+40 bps)',
    context: 'Inflation surge triggered rapid post-COVID tightening.',
  },
  {
    date: '2022-06-08',
    ratePercent: 4.9,
    era: 'mpc_repo',
    title: 'June 2022 Hike (+50 bps)',
    context: 'Broad global inflation & commodity shock response.',
  },
  {
    date: '2022-08-05',
    ratePercent: 5.4,
    era: 'mpc_repo',
    title: 'August 2022 Hike (+50 bps)',
    context: 'Back-to-back 50 bps increases lifted floating home loan EBLRs sharply.',
  },
  {
    date: '2022-09-30',
    ratePercent: 5.9,
    era: 'mpc_repo',
    title: 'September 2022 Hike (+50 bps)',
    context: 'Third consecutive 50 bps hike in 2022.',
  },
  {
    date: '2022-12-07',
    ratePercent: 6.25,
    era: 'mpc_repo',
    title: 'December 2022 Hike (+35 bps)',
    context: 'Moderation in hike pace to 6.25%.',
  },
  {
    date: '2023-02-08',
    ratePercent: 6.5,
    era: 'mpc_repo',
    title: 'Post-COVID Peak (6.50%) & 2023–2024 Pause',
    context: 'Final hike to 6.50%; MPC held unchanged through Dec 2024.',
  },
  {
    date: '2025-02-07',
    ratePercent: 6.25,
    era: 'mpc_repo',
    title: '2025 Easing Begins (-25 bps)',
    context: 'First cut after a 2-year pause as core CPI moderated.',
  },
  {
    date: '2025-04-09',
    ratePercent: 6.0,
    era: 'mpc_repo',
    title: 'April 2025 Cut (-25 bps)',
    context: 'Accommodative policy support lowered repo to 6.00%.',
  },
  {
    date: '2025-06-06',
    ratePercent: 5.5,
    era: 'mpc_repo',
    title: 'June 2025 Cut (-50 bps)',
    context: 'Front-loaded 50 bps cut brought home loan starting offers under 8%.',
  },
  {
    date: '2025-12-05',
    ratePercent: 5.25,
    era: 'mpc_repo',
    title: 'December 2025 Cycle Low (5.25%)',
    context: 'Cumulative 125 bps easing completed in 2025.',
  },
  {
    date: '2026-10-07',
    ratePercent: 5.5,
    era: 'mpc_repo',
    title: 'Oct 2026 Pivot Hike (+25 bps)',
    context: 'MPC shifted stance to calibrated tightening as inflation breached upper bounds.',
  },
  {
    date: '2026-12-04',
    ratePercent: 6.0,
    era: 'mpc_repo',
    title: 'Dec 2026 Hike to 6.00% (+50 bps)',
    context: 'Current prevailing RBI Policy Repo Rate heading into 2027.',
  },
];

/**
 * Generates an evenly spaced monthly historical timeline (1990-01 to 2026-12)
 * using carry-forward exact policy steps for smooth TradingView zooming & crosshair inspection.
 */
export function buildMonthlyHistoricalSeries(): RepoTimeSeriesPoint[] {
  const points: RepoTimeSeriesPoint[] = [];
  let cursorIdx = 0;

  for (let year = 1990; year <= 2026; year++) {
    for (let month = 1; month <= 12; month++) {
      const monthEnd = `${year}-${String(month).padStart(2, '0')}-28`;
      const displayDate = `${year}-${String(month).padStart(2, '0')}-01`;
      while (
        cursorIdx + 1 < RBI_HISTORICAL_MILESTONES.length &&
        RBI_HISTORICAL_MILESTONES[cursorIdx + 1].date <= monthEnd
      ) {
        cursorIdx++;
      }
      const m = RBI_HISTORICAL_MILESTONES[cursorIdx];
      points.push({
        time: displayDate,
        value: m.ratePercent,
        era: m.era,
        note: `${m.title} — ${m.context}`,
      });
    }
  }
  return points;
}

/**
 * Generates bi-monthly MPC cycle simulation path from Jan 2027 through Dec 2028 (24 months).
 * Illustrative quantitative mean-reverting simulation — NOT an official RBI projection.
 */
export function generateRepoForecastSeries(
  scenario: ForecastScenarioId
): RepoForecastPoint[] {
  const stepDeltasByScenario: Record<
    ForecastScenarioId,
    Array<{ date: string; rate: number; bandHalfWidth: number; note: string }>
  > = {
    baseline: [
      { date: '2027-01-01', rate: 6.0, bandHalfWidth: 0.0, note: 'Current RBI Repo anchor (6.00%)' },
      { date: '2027-02-05', rate: 6.0, bandHalfWidth: 0.15, note: 'MPC Feb 2027 Hold — monitors Q4 CPI' },
      { date: '2027-04-07', rate: 6.0, bandHalfWidth: 0.25, note: 'MPC Apr 2027 Hold at 6.00%' },
      { date: '2027-06-06', rate: 6.25, bandHalfWidth: 0.35, note: 'Simulated +25 bps calibrated buffer toward 25Y avg' },
      { date: '2027-08-06', rate: 6.25, bandHalfWidth: 0.4, note: 'Extended pause as monsoon & core CPI settle' },
      { date: '2027-10-08', rate: 6.25, bandHalfWidth: 0.45, note: 'Neutral-tight pause at 6.25%' },
      { date: '2027-12-06', rate: 6.0, bandHalfWidth: 0.5, note: 'Simulated -25 bps normalization cut' },
      { date: '2028-02-07', rate: 6.0, bandHalfWidth: 0.55, note: 'Mean-reverting plateau near 6.00%' },
      { date: '2028-06-07', rate: 5.75, bandHalfWidth: 0.65, note: 'Simulated easing to 5.75% as inflation cools' },
      { date: '2028-12-06', rate: 5.75, bandHalfWidth: 0.75, note: '24M equilibrium horizon near 5.75% (±0.75%)' },
    ],
    easing: [
      { date: '2027-01-01', rate: 6.0, bandHalfWidth: 0.0, note: 'Current RBI Repo anchor (6.00%)' },
      { date: '2027-02-05', rate: 6.0, bandHalfWidth: 0.15, note: 'Pause as food inflation decelerates' },
      { date: '2027-04-07', rate: 5.75, bandHalfWidth: 0.25, note: 'Simulated -25 bps pivot to support growth' },
      { date: '2027-06-06', rate: 5.5, bandHalfWidth: 0.35, note: 'Simulated -25 bps easing cut (5.50%)' },
      { date: '2027-08-06', rate: 5.5, bandHalfWidth: 0.4, note: 'Liquidity transmission watch' },
      { date: '2027-10-08', rate: 5.25, bandHalfWidth: 0.45, note: 'Simulated -25 bps back to 2025 trough (5.25%)' },
      { date: '2027-12-06', rate: 5.25, bandHalfWidth: 0.5, note: 'Accommodative hold at 5.25%' },
      { date: '2028-06-07', rate: 5.0, bandHalfWidth: 0.6, note: 'Simulated cyclical floor at 5.00%' },
      { date: '2028-12-06', rate: 5.0, bandHalfWidth: 0.65, note: '24M dovish cycle target 5.00% (±0.65%)' },
    ],
    tightening: [
      { date: '2027-01-01', rate: 6.0, bandHalfWidth: 0.0, note: 'Current RBI Repo anchor (6.00%)' },
      { date: '2027-02-05', rate: 6.25, bandHalfWidth: 0.15, note: 'Simulated +25 bps calibrated tightening follow-up' },
      { date: '2027-04-07', rate: 6.5, bandHalfWidth: 0.25, note: 'Simulated +25 bps matching 2023 peak (6.50%)' },
      { date: '2027-06-06', rate: 6.5, bandHalfWidth: 0.35, note: 'Restrictive hold at 6.50%' },
      { date: '2027-10-08', rate: 6.75, bandHalfWidth: 0.45, note: 'Simulated +25 bps anti-inflation defense' },
      { date: '2028-02-07', rate: 6.75, bandHalfWidth: 0.5, note: 'Extended high-for-longer stance at 6.75%' },
      { date: '2028-06-07', rate: 6.5, bandHalfWidth: 0.6, note: 'Modest step-down once CPI cools' },
      { date: '2028-12-06', rate: 6.25, bandHalfWidth: 0.7, note: '24M restrictive plateau near 6.25% (±0.70%)' },
    ],
  };

  return stepDeltasByScenario[scenario].map((item) => ({
    time: item.date,
    value: item.rate,
    lower: Number(Math.max(3.5, item.rate - item.bandHalfWidth).toFixed(2)),
    upper: Number((item.rate + item.bandHalfWidth).toFixed(2)),
    note: item.note,
  }));
}

export function lookupRepoRateOnDate(
  dateStr: string,
  scenario: ForecastScenarioId = 'baseline'
): RepoDateLookupResult {
  const safeDate =
    /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr >= '1990-01-01'
      ? dateStr <= '2028-12-31'
        ? dateStr
        : '2028-12-31'
      : CURRENT_RBI_REPO_DATE;

  if (safeDate <= '2026-12-31') {
    let active = RBI_HISTORICAL_MILESTONES[0];
    for (const milestone of RBI_HISTORICAL_MILESTONES) {
      if (milestone.date <= safeDate) {
        active = milestone;
      } else {
        break;
      }
    }
    const eraLabel =
      active.era === 'pre_laf_bank_rate'
        ? 'Historical RBI Bank Rate (Pre-LAF)'
        : active.era === 'laf_repo'
          ? 'Historical RBI LAF Policy Repo'
          : 'Historical RBI MPC Policy Repo';
    return {
      date: safeDate,
      ratePercent: active.ratePercent,
      isForecast: false,
      era: active.era,
      eraLabel,
      deltaFromCurrentBps: Math.round((active.ratePercent - CURRENT_RBI_REPO_RATE) * 100),
      headline: active.title,
      contextNote: active.context,
    };
  }

  const forecast = generateRepoForecastSeries(scenario);
  let activeForecast = forecast[0];
  for (const pt of forecast) {
    if (pt.time <= safeDate) {
      activeForecast = pt;
    } else {
      break;
    }
  }
  return {
    date: safeDate,
    ratePercent: activeForecast.value,
    isForecast: true,
    era: 'forecast',
    eraLabel:
      scenario === 'easing'
        ? 'Simulated Easing Forecast'
        : scenario === 'tightening'
          ? 'Simulated Tightening Forecast'
          : 'Simulated Baseline Forecast',
    lowerBandPercent: activeForecast.lower,
    upperBandPercent: activeForecast.upper,
    deltaFromCurrentBps: Math.round((activeForecast.value - CURRENT_RBI_REPO_RATE) * 100),
    headline: `Projected RBI Repo Rate: ${activeForecast.value.toFixed(2)}%`,
    contextNote: activeForecast.note,
  };
}

export function computeHistoricalRepoStats() {
  const lafPoints = RBI_HISTORICAL_MILESTONES.filter((m) => m.era !== 'pre_laf_bank_rate');
  const rates = lafPoints.map((m) => m.ratePercent);
  const minRate = Math.min(...rates);
  const maxRate = Math.max(...rates);
  const avgRate = Number((rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(2));
  return {
    minRate,
    maxRate,
    avgRate,
    currentRate: CURRENT_RBI_REPO_RATE,
    currentDate: CURRENT_RBI_REPO_DATE,
  };
}

export interface BankRepoTransmissionRow {
  bankId: string;
  bankName: string;
  sector: 'psu' | 'private';
  currentStartingRate: number;
  spreadOverCurrentRepo: number;
  projectedStartingRate: number;
  currentEmi: number;
  projectedEmi: number;
  monthlyEmiDelta: number;
}

export function computeBankRepoTransmission(params: {
  projectedRepoRate: number;
  loanAmount: number;
  tenureYears: number;
}): BankRepoTransmissionRow[] {
  return INDIAN_BANK_HOME_LOANS.map((bank) => {
    const spread = Number((bank.startingRatePercent - CURRENT_RBI_REPO_RATE).toFixed(2));
    const projectedRate = Number(
      Math.max(4.5, params.projectedRepoRate + spread).toFixed(2)
    );
    const currentEmi = computeMonthlyEmiForRate(
      params.loanAmount,
      bank.startingRatePercent,
      params.tenureYears
    );
    const projectedEmi = computeMonthlyEmiForRate(
      params.loanAmount,
      projectedRate,
      params.tenureYears
    );
    return {
      bankId: bank.id,
      bankName: bank.name,
      sector: bank.sector,
      currentStartingRate: bank.startingRatePercent,
      spreadOverCurrentRepo: spread,
      projectedStartingRate: projectedRate,
      currentEmi,
      projectedEmi,
      monthlyEmiDelta: projectedEmi - currentEmi,
    };
  });
}
