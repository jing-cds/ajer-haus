// src/lib/giftingQuote.ts
// Gifting quote calculator. Pure maths, shared by the admin screen (live
// preview) and the server (which recalculates before saving, so a stored
// quote can never disagree with the rules).
//
// Rules follow claude/TIERED_CUSTOMISATION_MODEL.md: the client picks one level
// on each of three axes (Scent, Label, Packaging); design fees add; the unit
// price is the higher of retail and loaded cost / (1 - margin target).
// Every number below is a PLACEHOLDER until real costs are in the Studio
// Ledger. Change them in RATES, not in the maths.

export type Level = { label: string; feeCents: number; moq: number; unitCostCents: number | null; lead: string };

export const RATES = {
  retailCents: 2600,
  baseUnitCostCents: 650, // loaded cost of one 90g tin
  marginTarget: 0.7,
  depositShare: 0.5,
  scent: {
    S0: { label: 'Existing scent, as is', feeCents: 0, moq: 12, unitCostCents: 0, lead: '1–2 weeks' },
    S1: { label: 'Tweaked scent', feeCents: 65000, moq: 60, unitCostCents: 0, lead: '3–4 weeks' },
    S2: { label: 'Bespoke scent', feeCents: 450000, moq: 200, unitCostCents: 0, lead: '8–10 weeks' },
  } as Record<string, Level>,
  label: {
    L0: { label: 'Ajer Haus label', feeCents: 0, moq: 12, unitCostCents: 0, lead: '' },
    L1: { label: 'Logo on lid sticker or card', feeCents: 25000, moq: 24, unitCostCents: 0, lead: '+1 week' },
    L2: { label: 'Co-branded label', feeCents: 140000, moq: 60, unitCostCents: 0, lead: '+3 weeks' },
    L3: { label: 'Custom illustrated label', feeCents: 340000, moq: 100, unitCostCents: 0, lead: '+4–5 weeks' },
  } as Record<string, Level>,
  packaging: {
    P0: { label: 'Standard tin and shipper', feeCents: 0, moq: 12, unitCostCents: 0, lead: '' },
    P1: { label: 'Seal, tag or tissue', feeCents: 50000, moq: 60, unitCostCents: 90, lead: '' },
    P2: { label: 'Fabric pouch', feeCents: 50000, moq: 100, unitCostCents: 335, lead: '' },
    P3: { label: 'Fabric wrap or sewn pouch (quote)', feeCents: 100000, moq: 250, unitCostCents: null, lead: '' },
  } as Record<string, Level>,
} as const;

export type QuoteInput = {
  quantity: number;
  scent: string;
  label: string;
  packaging: string;
  /** Unit cost for packaging levels that are "quote only" (P3), in cents. */
  packagingUnitCostCents?: number;
  /** Any other per-unit cost (postage to several addresses, wrap, ribbon), in cents. */
  extraUnitCostCents?: number;
  /** Optional discount on the total, as a whole percent 0–100. */
  discountPercent?: number;
};

export type QuoteResult = {
  unitCostCents: number;
  unitPriceCents: number;
  itemsCents: number;
  designFeesCents: number;
  discountCents: number;
  totalCents: number;
  depositCents: number;
  balanceCents: number;
  costCents: number;
  marginPercent: number;
  moq: number;
  leadTimes: string[];
  warnings: string[];
};

const wholeCents = (n: unknown) => Math.max(0, Math.round(Number(n) || 0));

export function calculateQuote(input: QuoteInput, rates = RATES): QuoteResult {
  const quantity = Math.max(0, Math.floor(Number(input.quantity) || 0));
  const scent = rates.scent[input.scent];
  const label = rates.label[input.label];
  const pack = rates.packaging[input.packaging];
  if (!scent || !label || !pack) throw new Error('Unknown scent, label or packaging level.');

  const warnings: string[] = [];
  const packUnit = pack.unitCostCents ?? wholeCents(input.packagingUnitCostCents);
  if (pack.unitCostCents === null && !wholeCents(input.packagingUnitCostCents)) {
    warnings.push(`${pack.label} is quote-only: enter its unit cost.`);
  }

  const unitCostCents = rates.baseUnitCostCents + packUnit + wholeCents(input.extraUnitCostCents);
  const floorCents = Math.ceil(unitCostCents / (1 - rates.marginTarget));
  const unitPriceCents = Math.max(rates.retailCents, floorCents);

  const designFeesCents = scent.feeCents + label.feeCents + pack.feeCents;
  const itemsCents = unitPriceCents * quantity;
  const subtotal = itemsCents + designFeesCents;
  const pct = Math.min(100, Math.max(0, Number(input.discountPercent) || 0));
  const discountCents = Math.round((subtotal * pct) / 100);
  const totalCents = subtotal - discountCents;
  const depositCents = Math.round(totalCents * rates.depositShare);

  // Design fees are priced at 3.33x the cost of the time, so cost = fee x (1 - target).
  const costCents = unitCostCents * quantity + Math.round(designFeesCents * (1 - rates.marginTarget));
  const marginPercent = totalCents > 0 ? Math.round(((totalCents - costCents) / totalCents) * 1000) / 10 : 0;

  const moq = Math.max(scent.moq, label.moq, pack.moq);
  if (quantity < moq) warnings.push(`Minimum for these choices is ${moq} candles.`);
  if (quantity <= 0) warnings.push('Enter a quantity.');
  if (marginPercent < rates.marginTarget * 100 - 0.05 && totalCents > 0) {
    warnings.push(`Margin is under the ${Math.round(rates.marginTarget * 100)}% target.`);
  }

  return {
    unitCostCents,
    unitPriceCents,
    itemsCents,
    designFeesCents,
    discountCents,
    totalCents,
    depositCents,
    balanceCents: totalCents - depositCents,
    costCents,
    marginPercent,
    moq,
    leadTimes: [scent.lead, label.lead].filter(Boolean),
    warnings,
  };
}

/** Stages the team ticks off for a gifting order, in order. Keep in step with the whiteboard. */
export const GIFTING_STAGES = [
  { key: 'quote_sent', label: 'Quote sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'deposit_paid', label: 'Deposit paid (50%)' },
  { key: 'proof', label: 'Proof approved (max 2 rounds)' },
  { key: 'in_production', label: 'In production' },
  { key: 'packed', label: 'Packed' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'balance_paid', label: 'Balance paid' },
] as const;

export const GIFTING_STAGE_KEYS: string[] = GIFTING_STAGES.map((s) => s.key);
