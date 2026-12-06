import { describe, it, expect, beforeAll, vi } from 'vitest';
import { buildAdminSessionCookie } from '../../src/lib/adminAuth.js';
import enquiriesHandler from '../../src/server/admin/enquiries.js';
import productsHandler from '../../src/server/admin/products.js';
import siteContent from '../../src/server/site-content.js';
import { RATES } from '../../src/lib/giftingQuote.js';

function createMockRes() {
  const res: any = { statusCode: 200, headers: {}, body: null,
    setHeader(k: string, v: string) { res.headers[k.toLowerCase()] = v; return res; },
    status(c: number) { res.statusCode = c; return res; },
    json(d: any) { res.body = d; return res; }, end() { return res; } };
  return res;
}
function authedReq(rest: any) {
  const token = buildAdminSessionCookie().match(/ajerhaus_admin_session=([^;]+)/)![1];
  return { headers: { cookie: `ajerhaus_admin_session=${token}` }, ...rest };
}
beforeAll(() => { process.env.SESSION_SECRET = 'test-secret-do-not-use-in-prod'; });

describe('design services admin', () => {
  it('saves rates and tiers into settings', async () => {
    const upsert = vi.fn().mockResolvedValue({});
    const prisma = { setting: { upsert } };
    const r1 = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'save-rates', enquiryId: 'settings', rates: RATES } }), r1, { prisma });
    expect(r1.statusCode).toBe(200);
    const r2 = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'save-tiers', enquiryId: 'settings', tiers: [{ id: '01', name: 'Signature', addons: { card: 'Cards' }, from: 'From 30 candles', lead: 'Hi,', em: 'there', bullets: ['a'] }] } }), r2, { prisma });
    expect(r2.statusCode).toBe(200);
    expect(r2.body.tiers[0].from).toBe('From 30 candles'); expect(r2.body.tiers[0].name).toBe('Signature'); expect(r2.body.tiers[0].addons.card).toBe('Cards'); expect(r2.body.tiers[0].addons.wrap).toBe('Mini bag + ribbon'); expect(r2.body.tiers[1].name).toBe('Edition');
    expect(r2.body.tiers).toHaveLength(4);
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it('cancels via set-status and deletes an enquiry', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'e1', status: 'CANCELLED' });
    const del = vi.fn().mockResolvedValue({});
    const a = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'set-status', enquiryId: 'e1', status: 'CANCELLED' } }), a, { prisma: { enquiry: { update } } });
    expect(a.statusCode).toBe(200);
    const b = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'delete-enquiry', enquiryId: 'e1' } }), b, { prisma: { enquiry: { delete: del } } });
    expect(b.statusCode).toBe(200);
    expect(del).toHaveBeenCalledWith({ where: { id: 'e1' } });
  });

  it('lists and updates products, rejecting a negative price', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: 'p1' }]);
    const update = vi.fn().mockResolvedValue({ id: 'p1', priceCents: 2800 });
    const prisma = { product: { findMany, update } };
    const l = createMockRes();
    await productsHandler(authedReq({ method: 'GET' }), l, { prisma });
    expect(l.body.products).toHaveLength(1);
    const ok = createMockRes();
    await productsHandler(authedReq({ method: 'POST', body: { action: 'save', productId: 'p1', name: 'X', priceCents: 2800, isActive: true } }), ok, { prisma });
    expect(ok.statusCode).toBe(200);
    const bad = createMockRes();
    await productsHandler(authedReq({ method: 'POST', body: { action: 'save', productId: 'p1', name: 'X', priceCents: -5, isActive: true } }), bad, { prisma });
    expect(bad.statusCode).toBe(400);
  });

  it('serves tiers publicly, falling back to defaults', async () => {
    const res = createMockRes();
    await siteContent({ method: 'GET', headers: {} }, res, { prisma: {} });
    expect(res.statusCode).toBe(200);
    expect(res.body.tiers).toHaveLength(4);
  });
});

import contentHandler from '../../src/server/admin/content.js';
import { sanitizeSiteText } from '../../src/lib/siteContent.js';
describe('website text', () => {
  it('keeps only known keys and trims', () => {
    expect(sanitizeSiteText({ 'shrine.quote': '  “Hi.”  ', 'nope.key': 'x', 'shrine.story': '' })).toEqual({ 'shrine.quote': '“Hi.”' });
  });
  it('saves via admin handler', async () => {
    const upsert = vi.fn().mockResolvedValue({});
    const res = createMockRes();
    await contentHandler(authedReq({ method: 'POST', body: { action: 'save', contentId: 'site', text: { 'fed.sound': 'Trams' } } }), res, { prisma: { setting: { upsert } } });
    expect(res.statusCode).toBe(200);
    expect(res.body.text).toEqual({ 'fed.sound': 'Trams' });
  });
  it('product category defaults to place and accepts floating', async () => {
    const create = vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'p', ...data }));
    const res = createMockRes();
    await productsHandler(authedReq({ method: 'POST', body: { action: 'create', productId: 'new', name: 'Lily', sku: 'AH-F1', priceCents: 600, category: 'floating' } }), res, { prisma: { product: { create } } });
    expect(res.body.product.category).toBe('floating');
  });
});
