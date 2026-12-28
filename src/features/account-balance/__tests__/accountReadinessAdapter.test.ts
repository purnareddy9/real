import { describe, expect, it } from 'vitest';
import { createSampleOffers } from '@/data/defaults';
import { compareProperties } from '@/engine/comparisonEngine';
import { buildOfferCashReadinessRows } from '@/features/account-balance/accountReadinessAdapter';

describe('accountReadinessAdapter parity', () => {
  it('computes independent per-property LTV rows matching exact sample defaults', () => {
    const offers = createSampleOffers();
    const analysis = compareProperties(offers);
    const rows = buildOfferCashReadinessRows(analysis, 2130000, 200000, {});

    expect(rows).toHaveLength(3);

    // Builder 6th Floor (80% LTV)
    expect(rows[0].ltvPercent).toBe(80);
    expect(rows[0].downPct).toBe(20);
    expect(rows[0].bankLoan).toBe(8400960);
    expect(rows[0].readiness.extraNeeded).toBe(548740);

    // Investor 8th Floor Resale (75% LTV)
    expect(rows[1].ltvPercent).toBe(75);
    expect(rows[1].downPct).toBe(25);
    expect(rows[1].bankLoan).toBe(8523525);
    expect(rows[1].readiness.extraNeeded).toBe(601175);

    // Override Card 1 independently to 70% LTV without disturbing Card 2
    const updated = buildOfferCashReadinessRows(analysis, 2130000, 200000, {
      [offers[0].id]: 70,
    });
    expect(updated[0].ltvPercent).toBe(70);
    expect(updated[0].bankLoan).toBe(7350840);
    expect(updated[0].readiness.extraNeeded).toBe(1598860);
    expect(updated[1].ltvPercent).toBe(75);
  });
});
