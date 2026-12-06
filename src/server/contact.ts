// src/server/contact.ts
// The "Say hello." modal's message form. Saved to the Enquiry table (admin
// Enquiries tab) and relayed to the Ajer Haus inbox via Resend.
import { ContactSchema } from '../lib/schemas/contact.js';
import { checkRateLimit } from '../lib/rateLimit.js';
import { formatZodError, sendJson, parseRequestBody } from '../lib/apiHelper.js';
import { FROM_EMAIL, REPLY_TO_EMAIL, contactMessageEmail, customerCopyEmail } from '../lib/emailTemplate.js';
import { deliverEnquiry } from './enquiryHandler.js';

const CONTACT_INBOX = process.env.CONTACT_INBOX_EMAIL || 'hello@ajerhaus.com';

export default async function handler(req: any, res: any): Promise<any> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const rateResult = checkRateLimit(req, { limit: 5, windowMs: 60000, prefix: 'contact' });
  if (!rateResult.success) {
    res.setHeader('Retry-After', Math.ceil((rateResult.resetTime - Date.now()) / 1000).toString());
    return sendJson(res, 429, { error: 'Too many requests. Please wait a moment before trying again.' });
  }

  const rawBody = parseRequestBody(req);
  if (rawBody._gotcha) {
    // Honeypot tripped, pretend success so the bot doesn't learn anything.
    return sendJson(res, 200, { ok: true });
  }

  const parseResult = ContactSchema.safeParse(rawBody);
  if (!parseResult.success) {
    const formatted = formatZodError(parseResult.error);
    return sendJson(res, 400, { error: formatted.message, fieldErrors: formatted.fieldErrors });
  }

  const { name, email, topic, message } = parseResult.data;

  return deliverEnquiry(res, {
    prefix: 'contact',
    failed: 'Unable to send your message. Please try again shortly, or email hello@ajerhaus.com directly.',
    record: {
      name,
      email,
      summary: `Contact: ${topic}, ${name}`.replace(/[\r\n]+/g, ' '),
      details: [['Name', name], ['Email', email], ['Topic', topic], ['Message', message]],
    },
    send: async () => {
      const { Resend } = await import('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { html, text } = contactMessageEmail({ name, email, topic, message });
      await resend.emails.send({
        from: FROM_EMAIL,
        to: CONTACT_INBOX,
        replyTo: email,
        subject: `Contact: ${topic}, ${name}`,
        html,
        text,
      });
      try {
        const c = customerCopyEmail({ heading: 'We got your message', intro: 'Thank you. We reply within 2 to 3 business days. Here is a copy of what you sent us.', rows: [['Name', name], ['Topic', topic], ['Message', message]] });
        await resend.emails.send({ from: FROM_EMAIL, replyTo: REPLY_TO_EMAIL, to: email, subject: 'We got your message', html: c.html, text: c.text });
      } catch (err) {
        console.warn('[contact] Copy email to customer failed:', err);
      }
    },
  });
}
