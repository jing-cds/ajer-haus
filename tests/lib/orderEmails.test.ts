import { describe, it, expect, vi, beforeEach } from 'vitest';
import { orderConfirmationEmail, orderShippedEmail, orderReadyForPickupEmail } from '../../src/lib/emailTemplate';

const send = vi.fn();
vi.mock('resend', () => ({ Resend: class { emails = { send }; } }));

import { sendFulfilmentEmail } from '../../src/lib/orderEmails';

const items = [{ name: 'Strangers at the Shrine', quantity: 2, lineTotalCents: 5200 }, { name: 'Floating candles (set of 3)', quantity: 1, lineTotalCents: 1800 }];

describe('receipt (order confirmation)', () => {
  it('itemises prices, delivery and total', () => {
    const { html, text } = orderConfirmationEmail({ orderNumber: 'AH-1', totalCents: 8020, currency: 'AUD', lookupLink: 'https://x/y', items, deliveryMethodLabel: 'Delivery (Victoria)', deliveryFeeCents: 1020, deliveryAddress: { line1: '1 A St', suburb: 'Fitzroy', postcode: '3065' } });
    expect(html).toContain('$52.00 AUD');
    expect(html).toContain('$18.00 AUD');
    expect(html).toContain('Subtotal');
    expect(html).toContain('$70.00 AUD');
    expect(html).toContain('$10.20 AUD');
    expect(html).toContain('Total paid');
    expect(text).toContain('Total paid: $80.20 AUD');
    expect(html).toContain('This email is your receipt');
  });
  it('still works without line prices', () => {
    const { html } = orderConfirmationEmail({ orderNumber: 'AH-1', totalCents: 2600, currency: 'AUD', lookupLink: 'https://x', items: [{ name: 'A', quantity: 1 }], deliveryMethodLabel: 'Pickup (Melbourne CBD)', deliveryFeeCents: 0 });
    expect(html).toContain('Total: $26.00 AUD');
  });
});

describe('shipped and pickup emails', () => {
  it('shipped includes tracking', () => {
    const { html, text } = orderShippedEmail({ orderNumber: 'AH-1', items, trackingNumber: 'ABC123', lookupLink: 'https://x' });
    expect(html).toContain('ABC123');
    expect(text).toContain('ABC123');
  });
  it('pickup includes details, escaped', () => {
    const { html } = orderReadyForPickupEmail({ orderNumber: 'AH-1', items, pickupDetails: 'Flinders St <b>Fri</b>', lookupLink: 'https://x' });
    expect(html).toContain('Flinders St &lt;b&gt;Fri&lt;/b&gt;');
  });
});

describe('sendFulfilmentEmail', () => {
  const order = { orderNumber: 'AH-1', customer: { email: 'a@b.co' }, deliveryAddress: null, items: [{ quantity: 1, product: { name: 'Shrine' } }] };
  const prisma = { order: { findUnique: vi.fn().mockResolvedValue(order) } };
  beforeEach(() => { send.mockReset(); process.env.RESEND_API_KEY = 're_test'; process.env.SESSION_SECRET = 'x'.repeat(32); });

  it('sends from orders@mail with reply-to hello', async () => {
    send.mockResolvedValue({ data: { id: '1' } });
    const r = await sendFulfilmentEmail(prisma, 'id', { kind: 'pickup-ready', pickupDetails: 'Fri 5pm' });
    expect(r.sent).toBe(true);
    const arg = send.mock.calls[0][0];
    expect(arg.from).toContain('orders@mail.ajerhaus.com');
    expect(arg.replyTo).toBe('hello@ajerhaus.com');
    expect(arg.to).toBe('a@b.co');
    expect(arg.subject).toContain('ready to collect');
  });
  it('reports a Resend error instead of throwing', async () => {
    send.mockResolvedValue({ error: { message: 'domain not verified' } });
    const r = await sendFulfilmentEmail(prisma, 'id', { kind: 'shipped', trackingNumber: 'T' });
    expect(r).toEqual({ sent: false, error: 'domain not verified' });
  });
  it('does not send without an API key', async () => {
    delete process.env.RESEND_API_KEY;
    const r = await sendFulfilmentEmail(prisma, 'id', { kind: 'shipped' });
    expect(r.sent).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
