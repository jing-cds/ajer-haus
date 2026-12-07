// src/lib/orderEmails.ts
// Customer emails sent from the admin when an order moves along: "on its way"
// for deliveries, "ready to collect" for pickups. Best-effort: a failed send is
// reported back to the admin screen but never blocks the status change.
import { sign } from './signedToken.js';
import { getSiteOrigin } from './siteOrigin.js';
import { FROM_EMAIL, REPLY_TO_EMAIL, orderShippedEmail, orderReadyForPickupEmail } from './emailTemplate.js';

const LOOKUP_TTL_SECONDS = 180 * 24 * 60 * 60;

export type FulfilmentEmail =
  | { kind: 'shipped'; trackingNumber?: string | null }
  | { kind: 'pickup-ready'; pickupDetails: string };

export async function sendFulfilmentEmail(prisma: any, orderId: string, what: FulfilmentEmail): Promise<{ sent: boolean; error?: string }> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true, deliveryAddress: true, items: { include: { product: { select: { name: true } } } } },
    });
    if (!order?.customer?.email) return { sent: false, error: 'This order has no customer email.' };
    if (!process.env.RESEND_API_KEY) return { sent: false, error: 'Email is not configured (RESEND_API_KEY).' };

    const lookupToken = sign({ kind: 'order-lookup', orderId }, LOOKUP_TTL_SECONDS);
    const lookupLink = `${getSiteOrigin()}/order/lookup?token=${encodeURIComponent(lookupToken)}`;
    const items = order.items.map((i: any) => ({ name: i.product.name, quantity: i.quantity }));
    const address = order.deliveryAddress
      ? { line1: order.deliveryAddress.line1, line2: order.deliveryAddress.line2, suburb: order.deliveryAddress.suburb, postcode: order.deliveryAddress.postcode }
      : null;

    const built =
      what.kind === 'shipped'
        ? orderShippedEmail({ orderNumber: order.orderNumber, items, trackingNumber: what.trackingNumber, deliveryAddress: address, lookupLink })
        : orderReadyForPickupEmail({ orderNumber: order.orderNumber, items, pickupDetails: what.pickupDetails, lookupLink });
    const subject = what.kind === 'shipped' ? `Your Ajer Haus order ${order.orderNumber} is on its way` : `Your Ajer Haus order ${order.orderNumber} is ready to collect`;

    const { Resend } = await import('resend');
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result: any = await resend.emails.send({ from: FROM_EMAIL, replyTo: REPLY_TO_EMAIL, to: order.customer.email, subject, html: built.html, text: built.text });
    if (result?.error) return { sent: false, error: String(result.error.message || result.error) };
    return { sent: true };
  } catch (err: any) {
    console.warn('[orderEmails] send failed:', err);
    return { sent: false, error: String(err?.message || err) };
  }
}
