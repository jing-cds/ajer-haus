// src/lib/giftingRates.ts
// Loads and validates the editable calculator values (Setting "giftingRates").
import { RATES, type Level } from './giftingQuote.js';

type Rates = typeof RATES;
const num = (v: unknown, fallback: number, min = 0, max = 1e9) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

function cleanGroup(input: any, defaults: Record<string, Level>): Record<string, Level> {
  const out: Record<string, Level> = {};
  for (const [k, d] of Object.entries(defaults)) {
    const v = input?.[k] ?? {};
    out[k] = {
      label: typeof v.label === 'string' && v.label.trim() ? v.label.trim().slice(0, 80) : d.label,
      feeCents: Math.round(num(v.feeCents, d.feeCents)),
      moq: Math.round(num(v.moq, d.moq, 0, 100000)),
      unitCostCents: v.unitCostCents === null || v.unitCostCents === '' ? null : Math.round(num(v.unitCostCents, d.unitCostCents ?? 0)),
      lead: typeof v.lead === 'string' ? v.lead.trim().slice(0, 40) : d.lead,
    };
  }
  return out;
}

export function sanitizeRates(input: any): Rates {
  return {
    retailCents: Math.round(num(input?.retailCents, RATES.retailCents)),
    baseUnitCostCents: Math.round(num(input?.baseUnitCostCents, RATES.baseUnitCostCents)),
    marginTarget: num(input?.marginTarget, RATES.marginTarget, 0, 0.95),
    depositShare: num(input?.depositShare, RATES.depositShare, 0, 1),
    scent: cleanGroup(input?.scent, RATES.scent as any),
    label: cleanGroup(input?.label, RATES.label as any),
    packaging: cleanGroup(input?.packaging, RATES.packaging as any),
  } as Rates;
}

export async function getGiftingRates(db: any): Promise<Rates> {
  try {
    const row = await db?.setting?.findUnique?.({ where: { key: 'giftingRates' } });
    if (row?.value) return sanitizeRates(row.value);
  } catch {
    /* table not created yet: use the defaults */
  }
  return RATES;
}
