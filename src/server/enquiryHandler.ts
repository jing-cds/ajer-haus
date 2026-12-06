// Shared flow for forms that only need to reach the Ajer Haus inbox:
// rate limit -> honeypot -> validate -> save to the database -> email.
// The database row is the source of truth: if it was saved, the visitor gets a
// success even when email is down or not set up yet.
import type { z } from 'zod';
import { checkRateLimit } from '../lib/rateLimit.js';
import { formatZodError, sendJson, parseRequestBody } from '../lib/apiHelper.js';
import { FROM_EMAIL, REPLY_TO_EMAIL, enquiryEmail, customerCopyEmail } from '../lib/emailTemplate.js';
import { saveEnquiry, markEnquiryEmailed } from '../lib/enquiryStore.js';

const FAILED = 'Unable to send that. Please try again shortly, or email hello@ajerhaus.com.';

/**
 * Save first, then email. `send` performs the actual Resend call and may throw.
 * Shared by every form that ends up in the inbox (and the admin Enquiries tab).
 */
export async function deliverEnquiry(
  res: any,
  opts: {
    prefix: string;
    record: { name?: string | null; email: string; summary: string; details: [string, string][] };
    failed?: string;
    send: () => Promise<void>;
  }
): Promise<any> {
  const failed = opts.failed ?? FAILED;
  const savedId = await saveEnquiry({ kind: opts.prefix, ...opts.record });

  if (!process.env.RESEND_API_KEY) {
    if (savedId) return sendJson(res, 200, { ok: true });
    // Without email or a database the enquiry would be lost, so only local/test runs may pretend.
    if (process.env.VERCEL_ENV === 'production') return sendJson(res, 503, { error: failed });
    console.log(`[Dev/Mock] ${opts.prefix}:`, opts.record.details);
    return sendJson(res, 200, { ok: true });
  }
  try {
    await opts.send();
    if (savedId) await markEnquiryEmailed(savedId);
  } catch (err) {
    console.error(`[${opts.prefix}] Failed to send email:`, err);
    // The enquiry is safely stored and shows in the admin, so don't tell the visitor it failed.
    if (!savedId) return sendJson(res, 500, { error: failed });
  }
  return sendJson(res, 200, { ok: true });
}

export function enquiryHandler<S extends z.ZodType>(
  prefix: string,
  schema: S,
  build: (data: z.output<S>) => { subject: string; replyTo: string; rows: [string, string][]; name?: string; attachments?: { filename: string; content: string }[]; copy?: { heading: string; intro: string } }
) {
  return async function handler(req: any, res: any): Promise<any> {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }
    const rate = checkRateLimit(req, { limit: 5, windowMs: 60000, prefix });
    if (!rate.success) {
      res.setHeader('Retry-After', Math.ceil((rate.resetTime - Date.now()) / 1000).toString());
      return sendJson(res, 429, { error: 'Too many requests. Please wait a moment before trying again.' });
    }
    const raw = parseRequestBody(req);
    if (raw._gotcha) return sendJson(res, 200, { ok: true });

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      return sendJson(res, 400, { error: formatted.message, fieldErrors: formatted.fieldErrors });
    }
    const { subject, replyTo, rows, attachments, name, copy } = build(parsed.data);

    return deliverEnquiry(res, {
      prefix,
      record: { name, email: replyTo, summary: subject, details: rows },
      send: async () => {
        const { Resend } = await import('resend');
        const resend = new Resend(process.env.RESEND_API_KEY);
        const { html, text } = enquiryEmail(subject, rows);
        // Resend reports most failures in the result instead of throwing.
        const result: any = await resend.emails.send({
          from: FROM_EMAIL,
          to: process.env.CONTACT_INBOX_EMAIL || 'hello@ajerhaus.com',
          replyTo,
          subject,
          html,
          text,
          ...(attachments ? { attachments } : {}),
        });
        if (result?.error) throw result.error;
        if (copy) {
          // A copy of their response for the customer. Never fails the request.
          try {
            const c = customerCopyEmail({ heading: copy.heading, intro: copy.intro, rows });
            await resend.emails.send({ from: FROM_EMAIL, replyTo: REPLY_TO_EMAIL, to: replyTo, subject: copy.heading, html: c.html, text: c.text });
          } catch (err) {
            console.warn(`[${prefix}] Copy email to customer failed:`, err);
          }
        }
      },
    });
  };
}
