// src/lib/schemas/enquiry.ts, the gifting quote form and "suggest a place".
import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max, 'That is too long');
const required = (msg: string, max: number) => z.string({ message: msg }).trim().min(1, msg).max(max, 'That is too long');
const email = z.string({ message: 'Please enter your email address' }).trim().toLowerCase().email({ message: 'Please enter a valid email address' }).max(255);
const gotcha = z.string().max(0, 'Spam detected').optional().nullable();

export const QUOTE_TIERS = {
  '01': { label: '01 · Your logo, our place', min: 24 },
  '02': { label: '02 · Your colours, our world', min: 48 },
  '03': { label: '03 · Your place, illustrated', min: 96 },
  '04': { label: '04 · Your place, sculpted', min: 192 },
  '': { label: 'Not sure yet', min: 24 },
  story: { label: 'Private Scent Story (team session)', min: 1 },
} as const;

export const ADD_ONS = {
  card: 'Message card',
  wrap: 'Mini bag + ribbon',
  post: 'Several addresses',
  story: 'Scent Story session',
  scent: 'Your new scent by Ajer Haus',
  sculpt: 'Your place sculpture',
} as const;

// 3 MB of file is about 4 MB as base64, which stays under Vercel's 4.5 MB request limit.
const MAX_LOGO_BASE64 = 4_000_000;

export const QuoteSchema = z
  .object({
    name: required('Please enter your name', 100),
    email,
    phone: text(40).regex(/^[\d\s+()-]*$/, 'Check the phone number').optional().default(''),
    tier: z.enum(['01', '02', '03', '04', '', 'story']),
    addons: z.array(z.enum(['card', 'wrap', 'post', 'story', 'scent', 'sculpt'])).max(6).default([]),
    occasion: required('Choose the occasion', 80),
    quantity: z.number().int('Enter a whole number').min(1, 'Enter a quantity').max(100000),
    neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose the date you need them'),
    logoStatus: z.enum(['upload', 'later', 'none']),
    logo: z
      .object({
        filename: required('The logo needs a file name', 120).regex(/\.(png|jpe?g|webp|svg)$/i, 'Upload a PNG, JPG, WebP or SVG file'),
        content: z.string().min(1).max(MAX_LOGO_BASE64, 'That logo file is too big (3 MB at most)').regex(/^[A-Za-z0-9+/]+=*$/, 'The logo could not be read'),
      })
      .optional(),
    notes: text(2000).optional().default(''),
    _gotcha: gotcha,
  })
  .superRefine((q, ctx) => {
    if (q.tier !== 'story') {
      const { min } = QUOTE_TIERS[q.tier];
      if (q.quantity < min) ctx.addIssue({ code: 'custom', path: ['quantity'], message: `This option starts at ${min} candles` });
      else if (q.quantity % 24 !== 0) ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Candles come in lots of 24' });
    }
    if (q.logoStatus === 'upload' && !q.logo) ctx.addIssue({ code: 'custom', path: ['logo'], message: 'The logo is missing' });
  });

export const SuggestPlaceSchema = z.object({
  place: required('Name the place', 200),
  email,
  _gotcha: gotcha,
});
