// src/lib/siteContent.ts
// Editable website text. Each field has a key, a label and the CSS selectors of
// the place(s) on the page where its text shows. Values are saved under Setting
// "siteText" ({ key: text }) in the admin's Website text tab, and applied by
// src/scripts/site.js. Plain text only. An empty value means "use the page's own text".

export type TextField = {
  key: string;
  label: string;
  hint?: string;
  selectors: string[];
  mode?: 'text' | 'afterBold'; // afterBold keeps the bold label and replaces the text after it
  long?: boolean;
};

export const PLACES: { id: string; no: string; name: string }[] = [
  { id: 'shrine', no: 'P.01', name: 'Strangers at the Shrine' },
  { id: 'hosier', no: 'P.02', name: 'Love Affair at Hosier' },
  { id: 'yarra', no: 'P.03', name: 'Yarra at Dusk' },
  { id: 'fed', no: 'P.04', name: 'Night Out at Fed Square' },
];


function f(p: string, id: string, label: string, selectors: string[], extra: Partial<TextField> = {}): TextField {
  return { key: `${p}.${id}`, label, selectors, ...extra };
}

export function placeFields(p: string): { group: string; fields: TextField[] }[] {
  const spec = (n: number, label: string) => f(p, `spec${n}`, label, [`#pp-${p}-0 .specs > div:nth-child(${n}) dd`]);
  return [
    {
      group: 'Stamp and product headline',
      fields: [
        f(p, 'quote', 'Memory quote', [`#card-${p} .mem`, `#p-${p} .lead`], { hint: 'Shown on the map card, the stamp and the top of the Description.', long: true }),
        f(p, 'notesShort', 'Scent notes, short', [`#card-${p} .notes`], { hint: 'The line on the stamp.' }),
        f(p, 'notesLong', 'Scent notes, full line', [`#p-${p} .notesline`], { hint: 'The line under the product title.' }),
      ],
    },
    {
      group: 'Description tab',
      fields: [
        f(p, 'story', 'Short story of this place', [`#pp-${p}-0 > p:nth-of-type(2)`], { long: true }),
        f(p, 'notesPara', 'Scent notes (after the bold label)', [`#pp-${p}-0 > p:nth-of-type(3)`], { mode: 'afterBold' }),
        spec(1, 'Size'), spec(2, 'Wax'), spec(3, 'Vessel'), spec(4, 'Made'), spec(5, 'Burn time'), spec(6, 'Wick'),
        f(p, 'inside', "What's in it (after the bold label)", [`#pp-${p}-0 > p:nth-of-type(4)`], { mode: 'afterBold', long: true }),
      ],
    },
    {
      group: 'Burn & care tab',
      fields: [f(p, 'burn', 'Burn and care text', [`#pp-${p}-1 > p:nth-of-type(1)`], { long: true })],
    },
    {
      group: 'Music',
      fields: [f(p, 'playlistSize', 'Playlist size', [], { hint: 'Type compact (small, default), medium or full (full width).' }), f(p, 'playlist', 'Spotify playlist link', [], { hint: 'Paste a Spotify playlist link, for example https://open.spotify.com/playlist/… It appears on this place’s page. Leave empty for none.' })],
    },
    {
      group: 'Field notes',
      fields: [
        f(p, 'fnIntro', 'Introduction', [`#p-${p} section.fn > p:first-of-type`], { long: true }),
        f(p, 'fn1', 'Texture 1 prompt', [`#p-${p} .fn .hunt figure:nth-child(1) figcaption`]),
        f(p, 'fn2', 'Texture 2 prompt', [`#p-${p} .fn .hunt figure:nth-child(2) figcaption`]),
        f(p, 'fn3', 'Texture 3 prompt', [`#p-${p} .fn .hunt figure:nth-child(3) figcaption`]),
        f(p, 'fnNote', 'Note about visiting', [`#p-${p} .fn .fn-note`], { long: true }),
        f(p, 'sound', 'Sound', [`#p-${p} .fn .senses > div:nth-child(1) dd`]),
        f(p, 'light', 'Light and hour', [`#p-${p} .fn .senses > div:nth-child(2) dd`]),
        f(p, 'noticed', 'Overheard or noticed', [`#p-${p} .fn .senses > div:nth-child(3) dd`]),
      ],
    },
  ];
}

export const PLACE_BY_SLUG: Record<string, string> = {
  'shrine-of-remembrance': 'shrine',
  'love-affair-at-hosier': 'hosier',
  'yarra-at-dusk': 'yarra',
  'night-out-at-fed-square': 'fed',
};

export const GIFTING_FIELDS: TextField[] = [
  { key: 'gifting.kick', label: 'Top line (small heading)', selectors: ['#gifting .g-top .kick'] },
  { key: 'gifting.intro', label: 'Intro under the headline', selectors: ['#gifting .g-top .split-words > p'], long: true },
  { key: 'gifting.catalogueBlurb', label: 'Catalogue: blurb', selectors: ['#gifting .catalogue p'] },
  { key: 'gifting.catalogueUrl', label: 'Catalogue: PDF link', selectors: [], hint: 'Paste the link to the PDF (for example a Google Drive share link). The button turns on once there is a link.' },
  { key: 'gifting.cardsIntro', label: 'Under "Choose your starting point"', selectors: ['#gifting .mk-intro'], long: true },
  ...[1, 2, 3, 4, 5, 6].flatMap((n): TextField[] => [
    { key: `gifting.step${n}t`, label: `How it works, step ${n}: title`, selectors: [`#gifting .tline li:nth-child(${n}) b`] },
    { key: `gifting.step${n}d`, label: `How it works, step ${n}: description`, selectors: [`#gifting .tline li:nth-child(${n}) p`], long: true },
  ]),
  { key: 'gifting.fine', label: 'How it works: small print', selectors: ['#gifting .tline + .fine'] },
];

export const GLOBAL_FIELDS: TextField[] = [
  { key: 'floats.intro', label: 'Floating candles: intro line', selectors: ['.floats > p:first-of-type'], long: true },
  { key: 'floats.price', label: 'Floating candles: price line', selectors: ['.floats .fprice'] },
];

export const ALL_FIELDS: TextField[] = [
  ...PLACES.flatMap((pl) => placeFields(pl.id).flatMap((g) => g.fields)),
  ...GLOBAL_FIELDS,
  ...GIFTING_FIELDS,
];
const KNOWN = new Set(ALL_FIELDS.map((x) => x.key));

/** Keeps only known keys with non-empty plain text of bounded length. */
export function sanitizeSiteText(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!KNOWN.has(k) || typeof v !== 'string') continue;
    const t = v.trim().slice(0, 1500);
    if (t) out[k] = t;
  }
  return out;
}

export async function getSiteText(db: any): Promise<Record<string, string>> {
  try {
    const row = await db?.setting?.findUnique?.({ where: { key: 'siteText' } });
    if (row?.value) return sanitizeSiteText(row.value);
  } catch {
    /* table not created yet */
  }
  return {};
}

/** Applies saved text to a document. Used by the live site and by the admin preview of defaults. */
export function applyText(root: ParentNode, text: Record<string, string>): void {
  for (const field of ALL_FIELDS) {
    const value = text[field.key];
    if (!value) continue;
    for (const sel of field.selectors) {
      let els: Element[] = [];
      try { els = Array.from(root.querySelectorAll(sel)); } catch { continue; }
      for (const el of els) {
        if (field.mode === 'afterBold') {
          const b = el.querySelector('b');
          if (!b) { el.textContent = value; continue; }
          while (b.nextSibling) b.nextSibling.remove();
          el.appendChild(document.createTextNode(' ' + value));
        } else {
          el.textContent = value;
        }
      }
    }
  }
}

/** Reads the page's own text for a field (first selector that exists). */
export function readDefault(root: ParentNode, field: TextField): string {
  for (const sel of field.selectors) {
    let el: Element | null = null;
    try { el = root.querySelector(sel); } catch { continue; }
    if (!el) continue;
    if (field.mode === 'afterBold') {
      const b = el.querySelector('b');
      const full = (el.textContent || '').trim();
      const label = (b?.textContent || '').trim();
      return label && full.startsWith(label) ? full.slice(label.length).trim() : full;
    }
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return '';
}
