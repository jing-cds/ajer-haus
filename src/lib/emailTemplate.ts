// src/lib/emailTemplate.ts
// Small branded HTML shell for the two emails Ajer Haus actually sends via
// Resend (order confirmation, notify-me signup ack). Unstitch's equivalent
// (~/Unstitch/src/lib/emailTemplate.ts) is ~800 lines covering many more
// email types (broadcasts, gift acknowledgements, admin custom sends) this
// site doesn't have yet, this is deliberately much smaller, not a trimmed
// copy of that file.

// Automated sends come from the mail subdomain; replies go to the main inbox.
export const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'Ajer Haus <orders@mail.ajerhaus.com>';
export const REPLY_TO_EMAIL = process.env.REPLY_TO_EMAIL || 'hello@ajerhaus.com';

const INK = '#1F1B18';
const PAPER = '#FFFEFB';
const ACCENT = '#EE5340';
const DEEP = '#C4361F';
const MUTED = '#5C564E';
const BG = '#F4F8F5';
const SAGE = '#CFE6DC';
const SITE_URL = (process.env.SITE_URL || 'https://www.ajerhaus.com').replace(/\/$/, '');
const SERIF = "'Bodoni Moda', 'Bodoni 72', Didot, Georgia, 'Times New Roman', serif";
const SANS = "'Josefin Sans', 'Avenir Next', Avenir, 'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Minimal HTML-escaping for values interpolated into markup below. */
export function esc(value: unknown): string {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c)
  );
}

function wrap(heading: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${BG};font-family:${SANS};color:${INK};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:${PAPER};border:1.5px solid ${INK};">
      <tr><td style="padding:26px 32px 18px;border-bottom:1.5px solid ${INK};background:${SAGE};">
        <a href="${SITE_URL}" style="text-decoration:none;"><img src="${SITE_URL}/logo.png" alt="Ajer Haus" height="34" style="display:block;height:34px;border:0;" /></a>
      </td></tr>
      <tr><td style="padding:30px 32px 6px;">
        <h1 style="margin:0;font-family:${SERIF};font-size:30px;line-height:1.15;font-weight:700;color:${INK};">${esc(heading)}</h1>
        <div style="width:48px;height:3px;background:${ACCENT};margin-top:16px;"></div>
      </td></tr>
      <tr><td style="padding:18px 32px 30px;font-size:15px;line-height:1.65;color:${INK};">${bodyHtml}</td></tr>
      <tr><td style="padding:18px 32px;background:${INK};text-align:center;">
        <p style="margin:0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#F4F8F5;">Ajer Haus · Melbourne</p>
        <p style="margin:6px 0 0;font-size:12px;color:#CFE6DC;">Questions? Just reply, or write to hello@ajerhaus.com</p>
      </td></tr>
    </table>
  </td></tr></table>
</body>
</html>`;
}

const rowsHtml = (rows: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;border-top:1px solid #D9D4CC;">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid #D9D4CC;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:${MUTED};vertical-align:top;width:34%;">${esc(k)}</td><td style="padding:9px 0;border-bottom:1px solid #D9D4CC;white-space:pre-wrap;">${esc(v)}</td></tr>`
    )
    .join('')}</table>`;

/** A copy of what the customer submitted, sent to them after a form. */
export function customerCopyEmail({
  heading,
  intro,
  rows,
}: {
  heading: string;
  intro: string;
  rows: [string, string][];
}): { html: string; text: string } {
  const bodyHtml = `<p style="margin:0 0 6px;">${esc(intro)}</p><p style="margin:14px 0 0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:${DEEP};font-weight:700;">Your response</p>${rowsHtml(rows)}<p style="margin:16px 0 0;color:${MUTED};">Need to change something? Reply to this email and it goes straight to us.</p>`;
  const text = [intro, '', 'Your response:', ...rows.map(([k, v]) => `${k}: ${v}`), '', 'Need to change something? Reply to this email.'].join('\n');
  return { html: wrap(heading, bodyHtml), text };
}

export function orderConfirmationEmail({
  orderNumber,
  totalCents,
  currency,
  lookupLink,
  items,
  deliveryMethodLabel,
  deliveryFeeCents,
  deliveryAddress,
}: {
  orderNumber: string;
  totalCents: number;
  currency: string;
  lookupLink: string;
  items: Array<{ name: string; quantity: number }>;
  deliveryMethodLabel: string;
  deliveryFeeCents: number;
  deliveryAddress?: { line1: string; line2?: string | null; suburb: string; postcode: string } | null;
}): { html: string; text: string } {
  const money = (cents: number) => `$${(cents / 100).toFixed(2)} ${currency}`;
  const itemsHtml = items.map((i) => `<li>${esc(i.quantity)} × ${esc(i.name)}</li>`).join('');
  const addressHtml = deliveryAddress
    ? `<p style="margin:12px 0 0;color:${MUTED};">${esc(deliveryAddress.line1)}${deliveryAddress.line2 ? ', ' + esc(deliveryAddress.line2) : ''}, ${esc(deliveryAddress.suburb)} ${esc(deliveryAddress.postcode)}</p>`
    : '';

  const bodyHtml = `
    <p>Thank you, your pre-order <strong>${esc(orderNumber)}</strong> is confirmed.</p>
    <ul style="padding-left:18px;margin:14px 0;">${itemsHtml}</ul>
    <p>${esc(deliveryMethodLabel)}${deliveryFeeCents ? ` · ${money(deliveryFeeCents)}` : ' · Free'}</p>
    ${addressHtml}
    <p style="margin-top:16px;"><strong>Total: ${money(totalCents)}</strong></p>
    <p style="margin-top:20px;"><a href="${esc(lookupLink)}" style="display:inline-block;padding:12px 22px;background:${ACCENT};border:1.5px solid ${INK};color:${INK};text-decoration:none;font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:12px;">Track your order</a></p>
    <p style="margin-top:20px;color:${MUTED};">We'll email you again when it ships.</p>
  `;

  const text = [
    `Your pre-order ${orderNumber} is confirmed.`,
    ...items.map((i) => `${i.quantity} x ${i.name}`),
    `${deliveryMethodLabel}${deliveryFeeCents ? ` - ${money(deliveryFeeCents)}` : ' - Free'}`,
    `Total: ${money(totalCents)}`,
    `Track your order: ${lookupLink}`,
  ].join('\n');

  return { html: wrap(`Order ${orderNumber} confirmed`, bodyHtml), text };
}

export function notifyMeConfirmationEmail({ productName }: { productName: string }): { html: string; text: string } {
  const bodyHtml = `<p>You're on the list. We'll email you the moment <strong>${esc(productName)}</strong> is poured and ready to pre-order.</p>`;
  const text = `You're on the list - we'll email you the moment ${productName} is poured and ready to pre-order.`;
  return { html: wrap("You're on the list", bodyHtml), text };
}

/** Internal notification for forms that are a simple list of answers (gifting quote, place suggestion). */
export function enquiryEmail(heading: string, rows: [string, string][]): { html: string; text: string } {
  const bodyHtml = rowsHtml(rows);
  return { html: wrap(heading, bodyHtml), text: rows.map(([k, v]) => `${k}: ${v}`).join('\n') };
}

/** Internal notification to the Ajer Haus inbox for a "Say hello." contact form submission. */
export function contactMessageEmail({
  name,
  email,
  topic,
  message,
}: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): { html: string; text: string } {
  const bodyHtml = `
    <p><strong>${esc(name)}</strong> (${esc(email)}), ${esc(topic)}</p>
    <p style="white-space:pre-wrap;">${esc(message)}</p>
  `;
  const text = `${name} (${email}) - ${topic}\n\n${message}`;
  return { html: wrap('New contact message', bodyHtml), text };
}
