import { describe, it, expect, beforeEach, vi } from 'vitest';
import Stripe from 'stripe';

// Self-contained: inventory and Prisma enums are mocked, so these run without a generated client.
vi.mock('node:fs', () => ({ default: { existsSync: () => false, readFileSync: () => '' } }));
vi.mock('@prisma/client', () => ({ DeliveryMethod: { PICKUP: 'PICKUP', DELIVERY: 'DELIVERY' }, PrismaClient: class {}, Prisma: { sql: () => '' } }));
vi.mock('../../src/lib/prisma.js', () => ({ default: null }));
vi.mock('resend', () => ({ Resend: class { emails = { send: vi.fn().mockResolvedValue({}) }; } }));

const { mockReserve, mockRelease, mockConvert } = vi.hoisted(() => ({ mockReserve: vi.fn(), mockRelease: vi.fn(), mockConvert: vi.fn() }));
vi.mock('../../src/lib/inventory.js', () => ({
  reserveStockForBatch: (...a: any[]) => mockReserve(...a),
  releaseReservation: (...a: any[]) => mockRelease(...a),
  markReservationConverted: (...a: any[]) => mockConvert(...a),
  InsufficientStockError: class extends Error { available = 0; constructor(_b: string, _w: number, available: number) { super('x'); this.available = available; } },
  BatchNotFoundError: class extends Error {},
}));

import checkout from '../../api/create-checkout-session.js';
import webhook from '../../api/stripe-webhook.js';
import { encodeOrderIntakeMetadata, decodeOrderIntake, intakeItems } from '../../src/lib/orderIntake.js';
import { limiter } from '../../src/lib/rateLimit.js';

const res = () => {
  const r: any = { statusCode: 200, headers: {}, body: null, setHeader: (k: string, v: string) => { r.headers[k.toLowerCase()] = v; return r; }, status: (c: number) => { r.statusCode = c; return r; }, json: (d: any) => { r.body = d; return r; } };
  return r;
};
const SHRINE = { id: 'p-shrine', slug: 'shrine-of-remembrance', isActive: true, name: 'Strangers at the Shrine', tagline: null, currency: 'AUD', priceCents: 2600, batches: [{ id: 'b-shrine', status: 'LIVE' }] };
const FLOAT = { id: 'p-float', slug: 'floating-candles', isActive: true, name: 'Floating candles (set of 3)', tagline: null, currency: 'AUD', priceCents: 1800, batches: [{ id: 'b-float', status: 'LIVE' }] };
const bag = (items: any[], extra: any = {}) => ({ items, name: 'Jo', email: 'jo@example.com', method: 'pickup', ...extra });

describe('multi-item intake metadata', () => {
  it('round-trips extra lines and stays under the 500 character cap', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    const meta = encodeOrderIntakeMetadata({ reservationId: uuid, productId: uuid, batchId: uuid, quantity: 2, recipientName: 'Jo', deliveryMethod: 'pickup', deliveryFeeCents: 0, address: null, marketingOptIn: false,
      extraItems: [{ reservationId: uuid, productId: uuid, batchId: uuid, quantity: 3 }, { reservationId: uuid, productId: uuid, batchId: uuid, quantity: 1 }, { reservationId: uuid, productId: uuid, batchId: uuid, quantity: 1 }] });
    expect(Math.max(...Object.values(meta).map((v) => v.length))).toBeLessThan(500);
    expect(intakeItems(decodeOrderIntake(meta)).map((i) => i.quantity)).toEqual([2, 3, 1, 1]);
  });
  it('a single product has no extraItems key', () => {
    const meta = encodeOrderIntakeMetadata({ reservationId: 'r', productId: 'p', batchId: 'b', quantity: 1, recipientName: 'Jo', deliveryMethod: 'pickup', deliveryFeeCents: 0, address: null, marketingOptIn: false });
    expect('extraItems' in meta).toBe(false);
    expect('extraItems' in decodeOrderIntake(meta)).toBe(false);
  });
});

describe('checkout with a bag of two products', () => {
  beforeEach(() => { mockReserve.mockReset(); mockRelease.mockReset(); mockRelease.mockResolvedValue(undefined); (limiter as any)?.clear?.(); });
  const make = (products: any[]) => {
    const create = vi.fn().mockResolvedValue({ url: 'https://stripe.test/s' });
    const prisma = { product: { findUnique: vi.fn(async ({ where }: any) => products.find((p) => p.slug === where.slug) ?? null) } };
    return { create, deps: { prisma, stripe: { checkout: { sessions: { create } } } } };
  };

  it('reserves both, prices each from the database and carries both in metadata', async () => {
    mockReserve.mockImplementation(async (batchId: string, q: number) => ({ id: 'res-' + batchId, batchId, quantity: q }));
    const { create, deps } = make([SHRINE, FLOAT]);
    const r = res();
    await checkout({ method: 'POST', headers: {}, socket: { remoteAddress: '1.1.1.1' }, body: bag([{ slug: 'shrine-of-remembrance', quantity: 2 }, { slug: 'floating-candles', quantity: 1 }]) }, r, deps);
    expect(r.statusCode).toBe(200);
    const args = create.mock.calls[0][0];
    expect(args.line_items.map((l: any) => [l.price_data.unit_amount, l.quantity])).toEqual([[2600, 2], [1800, 1]]);
    const items = intakeItems(decodeOrderIntake(args.metadata));
    expect(items.map((i) => [i.productId, i.batchId, i.quantity, i.reservationId])).toEqual([['p-shrine', 'b-shrine', 2, 'res-b-shrine'], ['p-float', 'b-float', 1, 'res-b-float']]);
  });

  it('counts the whole bag toward free delivery ($52 + $18 = $70 is still under $75)', async () => {
    mockReserve.mockImplementation(async (batchId: string, q: number) => ({ id: 'res-' + batchId, batchId, quantity: q }));
    const { create, deps } = make([SHRINE, FLOAT]);
    await checkout({ method: 'POST', headers: {}, socket: { remoteAddress: '1.1.1.2' }, body: bag([{ slug: 'shrine-of-remembrance', quantity: 2 }, { slug: 'floating-candles', quantity: 1 }], { method: 'delivery', address: '1 A St', suburb: 'Carlton', postcode: '3053' }) }, res(), deps);
    expect(create.mock.calls[0][0].line_items.at(-1).price_data.unit_amount).toBe(1020);
    const r2 = make([SHRINE, FLOAT]);
    await checkout({ method: 'POST', headers: {}, socket: { remoteAddress: '1.1.1.3' }, body: bag([{ slug: 'shrine-of-remembrance', quantity: 3 }], { method: 'delivery', address: '1 A St', suburb: 'Carlton', postcode: '3053' }) }, res(), r2.deps);
    expect(r2.create.mock.calls[0][0].line_items.some((l: any) => l.price_data.product_data.name.startsWith('Delivery'))).toBe(false);
  });

  it('releases the first reservation when the second item is sold out', async () => {
    const { InsufficientStockError } = await import('../../src/lib/inventory.js');
    mockReserve.mockResolvedValueOnce({ id: 'res-1', batchId: 'b-shrine', quantity: 1 }).mockRejectedValueOnce(new (InsufficientStockError as any)('b-float', 1, 0));
    const { create, deps } = make([SHRINE, FLOAT]);
    const r = res();
    await checkout({ method: 'POST', headers: {}, socket: { remoteAddress: '1.1.1.4' }, body: bag([{ slug: 'shrine-of-remembrance', quantity: 1 }, { slug: 'floating-candles', quantity: 1 }]) }, r, deps);
    expect(r.statusCode).toBe(409);
    expect(r.body.error).toContain('Floating candles');
    expect(mockRelease).toHaveBeenCalledWith('res-1');
    expect(create).not.toHaveBeenCalled();
  });

  it('still accepts the old single-product body', async () => {
    mockReserve.mockResolvedValue({ id: 'res-x', batchId: 'b-shrine', quantity: 1 });
    const { create, deps } = make([SHRINE]);
    const r = res();
    await checkout({ method: 'POST', headers: {}, socket: { remoteAddress: '1.1.1.5' }, body: { slug: 'shrine-of-remembrance', quantity: 1, name: 'Jo', email: 'jo@example.com', method: 'pickup' } }, r, deps);
    expect(r.statusCode).toBe(200);
    expect(create.mock.calls[0][0].line_items).toHaveLength(1);
  });
});

describe('webhook for a two-product order', () => {
  const SECRET = 'whsec_test_mock_secret';
  it('creates one OrderItem per product, converts both reservations and releases both on expiry', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.STRIPE_WEBHOOK_SECRET = SECRET; process.env.SESSION_SECRET = 's'; delete process.env.RESEND_API_KEY;
    const meta = encodeOrderIntakeMetadata({ reservationId: 'r1', productId: 'p-shrine', batchId: 'b-shrine', quantity: 2, recipientName: 'Jo', deliveryMethod: 'pickup', deliveryFeeCents: 0, address: null, marketingOptIn: false, extraItems: [{ reservationId: 'r2', productId: 'p-float', batchId: 'b-float', quantity: 1 }] });
    const orderItems: any[] = [];
    const tx: any = {
      customer: { upsert: vi.fn().mockResolvedValue({ id: 'c1' }) }, subscriber: { upsert: vi.fn() }, address: { create: vi.fn() },
      order: { create: vi.fn().mockResolvedValue({ id: 'o1', orderNumber: 'AH-1' }) },
      product: { findUnique: vi.fn(async ({ where }: any) => ({ 'p-shrine': SHRINE, 'p-float': FLOAT } as any)[where.id]) },
      orderItem: { create: vi.fn(async ({ data }: any) => { orderItems.push(data); }) },
      payment: { create: vi.fn() }, setting: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    const prisma: any = { payment: { findUnique: vi.fn().mockResolvedValue(null) }, $transaction: async (fn: any) => fn(tx) };
    const sign = (payload: any) => { const p = JSON.stringify(payload); return { method: 'POST', headers: { 'stripe-signature': Stripe.webhooks.generateTestHeaderString({ payload: p, secret: SECRET }) }, rawBody: Buffer.from(p) }; };
    const done = { id: 'e1', type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_intent: 'pi_1', amount_total: 7000, currency: 'aud', customer_details: { email: 'jo@example.com' }, metadata: meta } } };
    const r = res();
    await webhook(sign(done), r, { prisma, stripe: new Stripe('sk_test_x') as any });
    expect(r.statusCode).toBe(200);
    expect(orderItems.map((o) => [o.productId, o.quantity, o.unitPriceCents, o.lineTotalCents])).toEqual([['p-shrine', 2, 2600, 5200], ['p-float', 1, 1800, 1800]]);
    expect(mockConvert.mock.calls.map((c) => c[1])).toEqual(['r1', 'r2']);
    mockRelease.mockClear();
    await webhook(sign({ ...done, type: 'checkout.session.expired' }), res(), { prisma, stripe: new Stripe('sk_test_x') as any });
    expect(mockRelease.mock.calls.map((c) => c[0])).toEqual(['r1', 'r2']);
  });
});
