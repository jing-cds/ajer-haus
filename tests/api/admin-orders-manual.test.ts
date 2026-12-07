import { describe, it, expect, beforeAll, vi } from 'vitest';
import { buildAdminSessionCookie } from '../../src/lib/adminAuth.js';
import ordersHandler from '../../src/server/admin/orders.js';
import { computeFeeCents } from '../../src/lib/fees.js';

function res0() {
  const res: any = { statusCode: 200, headers: {}, body: null,
    setHeader(k: string, v: string) { res.headers[k.toLowerCase()] = v; return res; },
    status(c: number) { res.statusCode = c; return res; }, json(d: any) { res.body = d; return res; } };
  return res;
}
const authed = (rest: any) => {
  const token = buildAdminSessionCookie().match(/ajerhaus_admin_session=([^;]+)/)![1];
  return { headers: { cookie: `ajerhaus_admin_session=${token}` }, ...rest };
};
beforeAll(() => { process.env.SESSION_SECRET = 'test-secret-do-not-use-in-prod'; });

describe('fees', () => {
  it('computes percent plus fixed, rounded to cents', () => {
    expect(computeFeeCents(2600, { percent: 1.75, fixedCents: 30 })).toBe(76);
    expect(computeFeeCents(0)).toBe(0);
  });
});

describe('admin orders: manual order and fee', () => {
  it('creates a paid manual order with a payment and fee', async () => {
    const orderCreate = vi.fn().mockResolvedValue({ id: 'o1' });
    const paymentCreate = vi.fn().mockResolvedValue({});
    const tx = {
      customer: { upsert: vi.fn().mockResolvedValue({ id: 'c1' }) },
      address: { create: vi.fn() },
      order: { create: orderCreate },
      payment: { create: paymentCreate },
    };
    const prisma: any = {
      product: { findUnique: vi.fn().mockResolvedValue({ id: 'p1', batches: [{ id: 'b1', status: 'LIVE' }] }) },
      setting: { findUnique: vi.fn().mockResolvedValue(null) },
      $transaction: (fn: any) => fn(tx),
    };
    const res = res0();
    await ordersHandler(authed({ method: 'POST', body: { action: 'create-manual', orderId: 'new', email: 'A@b.com', name: 'A', productId: 'p1', quantity: 2, unitPriceCents: 2600, deliveryMethod: 'PICKUP', paymentMethod: 'CASH' } }), res, { prisma });
    expect(res.statusCode).toBe(200);
    const data = orderCreate.mock.calls[0]![0].data;
    expect(data.status).toBe('PAID');
    expect(data.totalCents).toBe(5200);
    expect(data.items.create[0].batchId).toBe('b1');
    expect(paymentCreate.mock.calls[0]![0].data).toMatchObject({ amountCents: 5200, method: 'CASH', feeCents: 0 });
  });

  it('rejects a bad email and a missing batch', async () => {
    const prisma: any = { product: { findUnique: vi.fn().mockResolvedValue({ id: 'p1', batches: [] }) }, setting: {} };
    const bad = res0();
    await ordersHandler(authed({ method: 'POST', body: { action: 'create-manual', orderId: 'new', email: 'nope', productId: 'p1', quantity: 1 } }), bad, { prisma });
    expect(bad.statusCode).toBe(400);
    const nob = res0();
    await ordersHandler(authed({ method: 'POST', body: { action: 'create-manual', orderId: 'new', email: 'a@b.com', productId: 'p1', quantity: 1, unitPriceCents: 100 } }), nob, { prisma });
    expect(nob.statusCode).toBe(400);
  });

  it('recomputes a payment fee from a new percent', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'pay1', feeCents: 100 });
    const prisma: any = { order: { findUnique: vi.fn().mockResolvedValue({ payment: { amountCents: 10000 } }) }, payment: { update } };
    const res = res0();
    await ordersHandler(authed({ method: 'POST', body: { action: 'set-fee', orderId: 'o1', percent: 2.9, fixedCents: 30 } }), res, { prisma });
    expect(update.mock.calls[0]![0].data.feeCents).toBe(320);
  });

  it('deletes an order with its payment and items', async () => {
    const tx = { payment: { deleteMany: vi.fn() }, orderItem: { deleteMany: vi.fn() }, order: { delete: vi.fn() } };
    const prisma: any = { $transaction: (fn: any) => fn(tx) };
    const res = res0();
    await ordersHandler(authed({ method: 'POST', body: { action: 'delete-order', orderId: 'o1' } }), res, { prisma });
    expect(res.statusCode).toBe(200);
    expect(tx.order.delete).toHaveBeenCalledWith({ where: { id: 'o1' } });
    expect(tx.payment.deleteMany).toHaveBeenCalled();
  });
});
