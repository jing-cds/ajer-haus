// src/lib/siteTiers.ts
// The gifting tier cards on the public site (name, "from N candles", bullet
// points). Stored under Setting "giftingTiers" and editable in the admin's
// Design services tab. These defaults match the text currently in the page.

export type SiteTier = {
  id: string; // "01" | "02" | "03" | "04"
  name: string; // package name, e.g. "Signature"
  from: string; // e.g. "From 24 candles"
  lead: string; // "Your logo,"
  em: string; // "our place" (shown in italics)
  bullets: string[];
  addons: Record<string, string>; // add-on id -> button label
};

export const DEFAULT_TIERS: SiteTier[] = [
  { id: '01', name: 'Signature', from: 'From 24 candles', lead: 'Your logo,', em: 'our place', bullets: ['Existing Place Collection scent', 'Your logo or graphics on a lid sticker or card', 'Turnaround: about 2–3 weeks'], addons: { card: 'Message card', wrap: 'Mini bag + ribbon' } },
  { id: '02', name: 'Edition', from: 'From 48 candles', lead: 'Your colours,', em: 'our world', bullets: ['Existing Place Collection scent', 'Co-branded label in your colours', 'Turnaround: about 3-4 weeks'], addons: { card: 'Message card', wrap: 'Mini bag + ribbon', post: 'Several addresses' } },
  { id: '03', name: 'Bespoke', from: 'From 96 candles', lead: 'Your place,', em: 'illustrated', bullets: ['Illustrated label of your place', 'Existing Place Collection scent or create a new one', 'Turnaround: about 4-8 weeks'], addons: { scent: 'Your new scent by Ajer Haus', story: 'Scent Story session', wrap: 'Mini bag + ribbon' } },
  { id: '04', name: 'Sculpture', from: 'From 192 candles', lead: 'Your place,', em: 'sculpted', bullets: ['Existing sculpture candle or sculpture of your place', 'Existing Place Collection scent or create a new one', 'Turnaround: about 8-12 weeks'], addons: { sculpt: 'Your place sculpture', scent: 'Your new scent by Ajer Haus', story: 'Scent Story session', wrap: 'Mini bag + ribbon' } },
];

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Cleans tiers from the admin. Only known ids, bounded text, 1-6 bullets. */
export function sanitizeTiers(input: unknown): SiteTier[] {
  const list = Array.isArray(input) ? input : [];
  return DEFAULT_TIERS.map((d) => {
    const t: any = list.find((x: any) => x?.id === d.id) || d;
    const bullets = (Array.isArray(t.bullets) ? t.bullets : d.bullets).map((b: unknown) => text(b, 160)).filter(Boolean).slice(0, 6);
    return {
      id: d.id,
      name: text(t.name, 40) || d.name,
      from: text(t.from, 60) || d.from,
      lead: text(t.lead, 60) || d.lead,
      em: text(t.em, 60),
      bullets: bullets.length ? bullets : d.bullets,
      addons: Object.fromEntries(Object.entries(d.addons).map(([k, def]) => [k, text(t.addons?.[k], 60) || def])),
    };
  });
}

export async function getTiers(db: any): Promise<SiteTier[]> {
  try {
    const row = await db?.setting?.findUnique?.({ where: { key: 'giftingTiers' } });
    if (row?.value) return sanitizeTiers(row.value);
  } catch {
    /* table not created yet: use the defaults */
  }
  return DEFAULT_TIERS;
}
