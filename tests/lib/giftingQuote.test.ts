import { describe, it, expect } from 'vitest';
import { calculateQuote } from '../../src/lib/giftingQuote.js';

const base = { quantity: 24, scent: 'S0', label: 'L1', packaging: 'P0' };

describe('calculateQuote', () => {
  it('prices at retail when cost is low, adds the design fee, splits deposit', () => {
    const q = calculateQuote(base);
    expect(q.unitPriceCents).toBe(2600);
    expect(q.itemsCents).toBe(62400);
    expect(q.designFeesCents).toBe(25000);
    expect(q.totalCents).toBe(87400);
    expect(q.depositCents + q.balanceCents).toBe(q.totalCents);
    expect(q.warnings).toEqual([]);
  });

  it('raises the unit price to hold the margin when packaging cost is high', () => {
    const q = calculateQuote({ ...base, quantity: 100, label: 'L2', packaging: 'P2' });
    // cost 650 + 335 = 985 -> floor ceil(985 / 0.3) = 3284
    expect(q.unitPriceCents).toBe(3284);
    expect(q.marginPercent).toBeGreaterThanOrEqual(70);
  });

  it('flags quantities below the minimum and quote-only packaging', () => {
    const q = calculateQuote({ ...base, quantity: 10, packaging: 'P3' });
    expect(q.warnings.join(' ')).toMatch(/Minimum for these choices is 250/);
    expect(q.warnings.join(' ')).toMatch(/quote-only/);
  });

  it('uses the entered unit cost for quote-only packaging and applies a discount', () => {
    const q = calculateQuote({ quantity: 250, scent: 'S0', label: 'L0', packaging: 'P3', packagingUnitCostCents: 800, discountPercent: 10 });
    expect(q.unitCostCents).toBe(1450);
    expect(q.discountCents).toBe(Math.round(((q.itemsCents + q.designFeesCents) * 10) / 100));
  });

  it('rejects unknown levels', () => {
    expect(() => calculateQuote({ ...base, scent: 'S9' })).toThrow();
  });
});
