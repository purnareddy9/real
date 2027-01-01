import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  DEFAULT_ESTIMATE,
  ZERO_ESTIMATE,
  evaluateQuickEstimate,
  type QuickEstimateInputs,
} from '@/features/home/quickEstimatorAdapter';
import { QuickEstimatorSteps } from '@/features/home/components/QuickEstimatorSteps';
import { formatCurrency } from '@/utils/formatters';
import type { CurrencyFormatterHelpers } from '@/shared/hooks/useCurrencyFormatter';

describe('quickEstimatorAdapter parity with PropValue calculation engines', () => {
  it('matches DEFAULT_ESTIMATE exact baseline totals & formatted INR strings', () => {
    const { calc } = evaluateQuickEstimate(DEFAULT_ESTIMATE, 2130000, 200000);
    const fmt = (v: number) => formatCurrency(v, 'INR', 'indian');

    expect(calc.basicCost).toBe(9180000);
    expect(calc.floorRiseCost).toBe(67500);
    expect(calc.facingCost).toBe(135000);
    expect(calc.amenities).toBe(600000);
    expect(calc.basicPackageA).toBe(9982500);

    expect(calc.gstAmount).toBe(499125);
    expect(calc.regAmount).toBe(748687.5);
    expect(calc.totalTaxes).toBe(1247812.5);
    expect(fmt(calc.totalTaxes)).toBe('₹12,47,813');

    expect(calc.corpusAmount).toBe(67500);
    expect(calc.maintenanceAmount).toBe(97200);
    expect(calc.handover).toBe(164700);

    expect(calc.grandTotal).toBe(11395012.5);
    expect(fmt(calc.grandTotal)).toBe('₹1,13,95,013');
    expect(calc.effectivePerSft).toBe(8440.75);
    expect(fmt(calc.effectivePerSft)).toBe('₹8,441');
    expect(calc.bankLoan).toBe(8517060);
    expect(calc.balanceCashAfterPaid).toBe(2677952.5);
    expect(fmt(calc.balanceCashAfterPaid)).toBe('₹26,77,953');
    expect(calc.extraCashNeeded).toBe(547952.5);
    expect(Math.round(calc.monthlyEmi)).toBe(73913);
    expect(fmt(calc.monthlyEmi)).toBe('₹73,913');

    expect(calc.pctBase.toFixed(1)).toBe('82.3');
    expect(calc.pctTaxes.toFixed(1)).toBe('11.0');
    expect(calc.pctAmenitiesHandover.toFixed(1)).toBe('6.7');
  });

  it('produces clean zeroes for ZERO_ESTIMATE', () => {
    const { calc } = evaluateQuickEstimate(ZERO_ESTIMATE, 0, 0);
    expect(calc.basicCost).toBe(0);
    expect(calc.grandTotal).toBe(0);
    expect(calc.effectivePerSft).toBe(0);
    expect(calc.bankLoan).toBe(0);
    expect(calc.monthlyEmi).toBe(0);
  });

  it('handles base_only tax base and custom section C/D extra expenses identically', () => {
    const customInputs: QuickEstimateInputs = {
      ...DEFAULT_ESTIMATE,
      gstAppliesTo: 'base_only',
      ltvPercent: 75,
      extraExpenses: [
        { id: 'c1', name: 'Club Transfer', amount: 100000, section: 'section_c' },
        { id: 'd1', name: 'Water & Meter', amount: 50000, section: 'section_d' },
      ],
    };

    const { calc } = evaluateQuickEstimate(customInputs, 2130000, 200000);
    expect(calc.gstAmount).toBe(459000);
    expect(calc.regAmount).toBe(688500);
    expect(calc.totalTaxes).toBe(1147500);
    expect(calc.handover).toBe(164700 + 100000 + 50000);
    expect(calc.grandTotal).toBe(9982500 + 1147500 + 314700);
    expect(calc.eligibleLoanBase).toBe(9982500 + 459000 + 164700 + 100000);
    expect(calc.unfinancedCharges).toBe(688500 + 50000);
  });

  it('keeps inner scroll chained to page (overscroll-auto) with sticky footer & meets fast evaluation benchmark', () => {
    const start = performance.now();
    for (let i = 0; i < 500; i++) {
      evaluateQuickEstimate(DEFAULT_ESTIMATE, 2130000, 200000);
    }
    const elapsedMs = performance.now() - start;
    expect(elapsedMs).toBeLessThan(200);

    const { calc } = evaluateQuickEstimate(DEFAULT_ESTIMATE, 2130000, 200000);
    const formatter: CurrencyFormatterHelpers = {
      currency: 'INR',
      numberingSystem: 'indian',
      symbol: '₹',
      rateInr: 1,
      fmt: (v) => formatCurrency(v, 'INR', 'indian'),
      fmtCompact: (v) => formatCurrency(v, 'INR', 'indian', { compact: true }),
      fmtNumber: (v) => v.toLocaleString('en-IN'),
      fmtPercent: (v, d = 1) => `${v.toFixed(d)}%`,
      toInputDisplay: (v) => v,
      fromInputDisplay: (v) => v,
    };
    const html = renderToString(
      React.createElement(QuickEstimatorSteps, {
        activeTab: 'addons',
        inputs: DEFAULT_ESTIMATE,
        calc,
        formatter,
        accountsSummary: {
          grossBalance: 2130000,
          includedCount: 1,
          emergencyReserve: 0,
          usableCash: 2130000,
          totalAlreadyPaid: 200000,
          paidCount: 1,
        },
        onUpdateField: () => {},
        onAddExtraExpense: () => {},
        onUpdateExtraExpense: () => {},
        onRemoveExtraExpense: () => {},
        onNavigateTab: () => {},
        onSelectStep: () => {},
      })
    );
    expect(html).toContain('overscroll-auto');
    expect(html).not.toContain('overscroll-contain');
    expect(html).toContain('sticky');
    expect(html).toContain('estimator-step-footer');
  });
});
