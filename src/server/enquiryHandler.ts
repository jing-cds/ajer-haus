// Shared flow for forms that only need to reach the Ajer Haus inbox:
// rate limit -> honeypot -> validate -> email. Nothing is stored.
import type { z } from 'zod';
import { checkRateLimit } from '../lib/rateLimit.js';
import { formatZodError, sendJson, parseRequestBody } from '../lib/apiHelper.js';
import { FROM_EMAIL, enquiryEmail } from '../lib/emailTemplate.js';

const FAILED = 'Unable to send that. Please try again shortly, or email hello@ajerhaus.com.';

export function enquiryHandler<S extends z.ZodType>(
  prefix: string,
  schema: S,
  build: (data: z.output<S>) => { subject: string; replyTo: string; rows: [string, string][]; attachments?: { filename: string; content: string }[] }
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
    const { subject, replyTo, rows, attachments } = build(parsed.data);

    if (!process.env.RESEND_API_KEY) {
      // Without email set up the enquiry would be lost, so only local/test runs may pretend.
      if (process.env.VERCEL_ENV === 'production') return sendJson(res, 503, { error: FAILED });
      console.log(`[Dev/Mock] ${prefix}:`, rows);
      return sendJson(res, 200, { ok: true });
    }
    try {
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
    } catch (err) {
      console.error(`[${prefix}] Failed to send email:`, err);
      return sendJson(res, 500, { error: FAILED });
    }
    return sendJson(res, 200, { ok: true });
  };
}
