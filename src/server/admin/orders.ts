// src/server/admin/orders.ts
// GET  -> list orders (most recent first) plus what the "new order" form needs
//         (active products with their batches, fee settings).
// POST -> { action, orderId, ... }:
//   mark-shipped (emails the customer), mark-ready (pickup orders; emails the
//   pickup details), mark-delivered, save-details (note + delivery address),
//   set-fee (payment fee %), create-manual (orderId: "new"),
//   save-fee-defaults (orderId: "settings").
import { randomUUID } from 'node:crypto';
import { OrderStatus, DeliveryMethod } from '@prisma/client';
import { defineAdminResource, AdminValidationError } from './resource.js';
import { generateOrderNumber } from '../../lib/orderNumber.js';
import { computeFeeCents, getFeeSettings } from '../../lib/fees.js';
import { sendFulfilmentEmail } from '../../lib/orderEmails.js';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const cents = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
const PAY_METHODS = ['STRIPE', 'CASH', 'BANK', 'OTHER'];

export default defineAdminResource({
  idField: 'orderId',

  get: async (prisma) => {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        customer: { select: { email: true, name: true } },
        deliveryAddress: true,
        items: { include: { product: { select: { name: true } } } },
        payment: { select: { status: true, providerPaymentId: true, amountCents: true, feeCents: true, method: true } },
      },
    });
    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, priceCents: true, batches: { select: { id: true, batchCode: true, status: true } } },
    });
    return { orders, products, feeSettings: await getFeeSettings(prisma) };
  },

  actions: {
    'mark-shipped': async (prisma, body) => {
      const trackingNumber = typeof body.trackingNumber === 'string' ? body.trackingNumber.trim() : null;
      const order = await prisma.order.update({
        where: { id: body.orderId },
        data: { status: OrderStatus.OUT_FOR_DELIVERY, shippedAt: new Date(), trackingNumber: trackingNumber || null },
      });
      // Customer email is best-effort and can be switched off (notify: false).
      const email = body.notify === false ? { sent: false, skipped: true } : await sendFulfilmentEmail(prisma, body.orderId, { kind: 'shipped', trackingNumber });
      return { order, email };
    },

    // Pickup orders: "packed" = ready to collect. The admin writes where and when.
    'mark-ready': async (prisma, body) => {
      const pickupDetails = str(body.pickupDetails, 1000);
      if (!pickupDetails) throw new AdminValidationError('Write the pickup point, day and time first.');
      const order = await prisma.order.update({ where: { id: body.orderId }, data: { status: OrderStatus.PACKED } });
      const email = body.notify === false ? { sent: false, skipped: true } : await sendFulfilmentEmail(prisma, body.orderId, { kind: 'pickup-ready', pickupDetails });
      return { order, email };
    },

    'mark-delivered': async (prisma, body) => {
      const order = await prisma.order.update({
        where: { id: body.orderId },
        data: { status: OrderStatus.DELIVERED, deliveredAt: new Date() },
      });
      return { order };
    },

    'save-details': async (prisma, body) => {
      const existing = await prisma.order.findUnique({ where: { id: body.orderId }, include: { deliveryAddress: true } });
      if (!existing) throw new AdminValidationError('Order not found.');
      const data: Record<string, unknown> = { note: str(body.note, 5000) || null };
      const a = body.address;
      if (a && (str(a.line1, 200) || str(a.suburb, 120) || str(a.postcode, 10))) {
        const fields = {
          recipientName: str(a.recipientName, 200) || 'Unknown',
          line1: str(a.line1, 200),
          line2: str(a.line2, 200) || null,
          suburb: str(a.suburb, 120),
          state: str(a.state, 10) || 'VIC',
          postcode: str(a.postcode, 10),
        };
        if (!fields.line1 || !fields.suburb || !fields.postcode) {
          throw new AdminValidationError('Address needs a street, suburb and postcode.');
        }
        if (existing.deliveryAddressId) {
          await prisma.address.update({ where: { id: existing.deliveryAddressId }, data: fields });
        } else {
          const created = await prisma.address.create({ data: { customerId: existing.customerId, ...fields } });
          data.deliveryAddressId = created.id;
        }
      }
      const order = await prisma.order.update({ where: { id: body.orderId }, data });
      return { order };
    },

    'set-fee': async (prisma, body) => {
      const percent = Number(body.percent);
      const fixedCents = cents(body.fixedCents);
      if (!(percent >= 0 && percent <= 30)) throw new AdminValidationError('Fee % must be between 0 and 30.');
      const order = await prisma.order.findUnique({ where: { id: body.orderId }, include: { payment: true } });
      if (!order?.payment) throw new AdminValidationError('This order has no payment to adjust.');
      const feeCents = computeFeeCents(order.payment.amountCents, { percent, fixedCents });
      const payment = await prisma.payment.update({ where: { orderId: body.orderId }, data: { feeCents } });
      return { payment: { ...payment, rawPayload: undefined } };
    },

    'save-fee-defaults': async (prisma, body) => {
      const percent = Number(body.percent);
      const fixedCents = cents(body.fixedCents);
      if (!(percent >= 0 && percent <= 30)) throw new AdminValidationError('Fee % must be between 0 and 30.');
      const value = { percent, fixedCents };
      await prisma.setting.upsert({ where: { key: 'fees' }, update: { value }, create: { key: 'fees', value } });
      return { feeSettings: value };
    },

    'delete-order': async (prisma, body) => {
      // Permanent. The admin screen asks for confirmation first. The customer record is kept.
      await prisma.$transaction(async (tx: any) => {
        await tx.payment.deleteMany({ where: { orderId: body.orderId } });
        await tx.orderItem.deleteMany({ where: { orderId: body.orderId } });
        await tx.order.delete({ where: { id: body.orderId } });
      });
      return { deleted: body.orderId };
    },

    'create-manual': async (prisma, body) => {
      const email = str(body.email, 320).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AdminValidationError('Enter a valid customer email.');
      const quantity = Math.floor(Number(body.quantity));
      if (!(quantity >= 1 && quantity <= 500)) throw new AdminValidationError('Quantity must be between 1 and 500.');
      const unitPriceCents = cents(body.unitPriceCents);
      const deliveryFeeCents = cents(body.deliveryFeeCents);
      const method = PAY_METHODS.includes(body.paymentMethod) ? body.paymentMethod : 'OTHER';
      const delivery = body.deliveryMethod === 'DELIVERY' ? DeliveryMethod.DELIVERY : DeliveryMethod.PICKUP;
      const name = str(body.name, 200);

      const product = await prisma.product.findUnique({ where: { id: String(body.productId) }, include: { batches: true } });
      if (!product) throw new AdminValidationError('Choose a product.');
      const batch = product.batches.find((b: any) => b.status === 'LIVE') || product.batches[0];
      if (!batch) throw new AdminValidationError('That product has no batch yet. Create one first.');

      const subtotalCents = unitPriceCents * quantity;
      const totalCents = subtotalCents + (delivery === DeliveryMethod.DELIVERY ? deliveryFeeCents : 0);
      const fees = body.feePercent === undefined || body.feePercent === '' ? await getFeeSettings(prisma) : { percent: Number(body.feePercent), fixedCents: cents(body.feeFixedCents) };
      const feeCents = method === 'STRIPE' || method === 'OTHER' || method === 'BANK' ? computeFeeCents(totalCents, fees) : 0;
      const key = `manual_${randomUUID()}`;

      const order = await prisma.$transaction(async (tx: any) => {
        const customer = await tx.customer.upsert({ where: { email }, update: { name: name || undefined }, create: { email, name: name || null } });
        let deliveryAddressId: string | null = null;
        const a = body.address || {};
        if (delivery === DeliveryMethod.DELIVERY && str(a.line1, 200)) {
          const created = await tx.address.create({
            data: {
              customerId: customer.id,
              recipientName: str(a.recipientName, 200) || name || 'Unknown',
              line1: str(a.line1, 200),
              line2: str(a.line2, 200) || null,
              suburb: str(a.suburb, 120),
              state: str(a.state, 10) || 'VIC',
              postcode: str(a.postcode, 10),
            },
          });
          deliveryAddressId = created.id;
        }
        const created = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            customerId: customer.id,
            status: OrderStatus.PAID,
            deliveryMethod: delivery,
            deliveryAddressId,
            subtotalCents,
            deliveryFeeCents: delivery === DeliveryMethod.DELIVERY ? deliveryFeeCents : 0,
            totalCents,
            note: str(body.note, 5000) || null,
            idempotencyKey: key,
            items: { create: [{ productId: product.id, batchId: batch.id, quantity, unitPriceCents, lineTotalCents: subtotalCents }] },
          },
        });
        await tx.payment.create({
          data: { orderId: created.id, providerPaymentId: key, status: 'SUCCEEDED', amountCents: totalCents, feeCents, method, currency: 'AUD' },
        });
        return created;
      });
      return { order };
    },
  },
});
