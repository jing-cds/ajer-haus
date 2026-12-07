// src/lib/fees.ts
// Payment transaction fee: a percentage plus a fixed amount, both editable in
// the admin (stored in the Setting table under "fees"). Stripe's standard
// Australian card rate is a starting point; confirm against your Stripe pricing.

export type FeeSettings = { percent: number; fixedCents: number };
export const DEFAULT_FEES: FeeSettings = { percent: 1.75, fixedCents: 30 };

export function computeFeeCents(amountCents: number, fees: FeeSettings = DEFAULT_FEES): number {
  if (!amountCents || amountCents <= 0) return 0;
  return Math.max(0, Math.round((amountCents * fees.percent) / 100) + Math.round(fees.fixedCents));
}

/** Reads the saved fee settings; never throws (falls back to the defaults). */
export async function getFeeSettings(db: any): Promise<FeeSettings> {
  try {
    const row = await db?.setting?.findUnique?.({ where: { key: 'fees' } });
    const v = row?.value;
    if (v && typeof v.percent === 'number' && typeof v.fixedCents === 'number') {
      return { percent: v.percent, fixedCents: v.fixedCents };
    }
  } catch {
    /* table not created yet: use defaults */
  }
  return DEFAULT_FEES;
}
