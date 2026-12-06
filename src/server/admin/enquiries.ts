// src/server/admin/enquiries.ts
// GET  -> list enquiries (quotes, messages, place suggestions), newest first.
// POST -> { action: 'set-status', enquiryId, status } or
//         { action: 'save-notes', enquiryId, notes }
import { defineAdminResource, AdminValidationError } from './resource.js';
import { calculateQuote, GIFTING_STAGE_KEYS } from '../../lib/giftingQuote.js';
import { getGiftingRates, sanitizeRates } from '../../lib/giftingRates.js';
import { getTiers, sanitizeTiers } from '../../lib/siteTiers.js';

export const ENQUIRY_STATUSES = ['NEW', 'IN_PROGRESS', 'QUOTED', 'WON', 'CLOSED', 'CANCELLED'];

export default defineAdminResource({
  idField: 'enquiryId',

  get: async (prisma) => {
    const enquiries = await prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
    return { enquiries, rates: await getGiftingRates(prisma), tiers: await getTiers(prisma) };
  },

  actions: {
    'set-status': async (prisma, body) => {
      if (!ENQUIRY_STATUSES.includes(body.status)) {
        throw new AdminValidationError(`status must be one of ${ENQUIRY_STATUSES.join(', ')}`);
      }
      const enquiry = await prisma.enquiry.update({ where: { id: body.enquiryId }, data: { status: body.status } });
      return { enquiry };
    },

    'create-manual': async (prisma, body) => {
      const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
      const email = str(body.email, 320).toLowerCase();
      const name = str(body.name, 200);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AdminValidationError('Enter a valid email.');
      if (!name) throw new AdminValidationError('Enter a name or business.');
      const quantity = Math.max(0, Math.floor(Number(body.quantity) || 0));
      const details = [
        ['Name', name],
        ['Email', email],
        ['Candles', String(quantity || 'To confirm')],
        ['Occasion', str(body.occasion, 200) || 'Not given'],
        ['Needed by', str(body.neededBy, 100) || 'Not given'],
        ['Notes', str(body.notes, 2000) || 'None'],
        ['Source', 'Added by hand in admin'],
      ];
      const enquiry = await prisma.enquiry.create({
        data: { kind: 'quote', status: 'IN_PROGRESS', name, email, summary: `Gifting quote: ${name}`.slice(0, 300), details, emailSent: true },
      });
      return { enquiry };
    },

    'save-quote': async (prisma, body) => {
      const input = body.input || {};
      let result;
      try {
        result = calculateQuote(
          {
          quantity: Number(input.quantity),
          scent: String(input.scent),
          label: String(input.label),
          packaging: String(input.packaging),
          packagingUnitCostCents: Number(input.packagingUnitCostCents) || 0,
          extraUnitCostCents: Number(input.extraUnitCostCents) || 0,
          discountPercent: Number(input.discountPercent) || 0,
          },
          await getGiftingRates(prisma),
        );
      } catch (err: any) {
        throw new AdminValidationError(err.message);
      }
      const quote = { input, result, savedAt: new Date().toISOString() };
      const enquiry = await prisma.enquiry.update({ where: { id: body.enquiryId }, data: { quote } });
      return { enquiry };
    },

    'save-rates': async (prisma, body) => {
      const value = sanitizeRates(body.rates);
      await prisma.setting.upsert({ where: { key: 'giftingRates' }, update: { value }, create: { key: 'giftingRates', value } });
      return { rates: value };
    },

    'save-tiers': async (prisma, body) => {
      const value = sanitizeTiers(body.tiers);
      await prisma.setting.upsert({ where: { key: 'giftingTiers' }, update: { value }, create: { key: 'giftingTiers', value } });
      return { tiers: value };
    },

    'delete-enquiry': async (prisma, body) => {
      await prisma.enquiry.delete({ where: { id: body.enquiryId } });
      return { deleted: body.enquiryId };
    },

    'set-stage': async (prisma, body) => {
      if (!GIFTING_STAGE_KEYS.includes(body.stage)) {
        throw new AdminValidationError(`stage must be one of ${GIFTING_STAGE_KEYS.join(', ')}`);
      }
      const current = await prisma.enquiry.findUnique({ where: { id: body.enquiryId } });
      if (!current) throw new AdminValidationError('Enquiry not found.');
      const stages: Record<string, unknown> = { ...((current.stages as Record<string, unknown>) || {}) };
      if (body.done) {
        const by = typeof body.by === 'string' ? body.by.trim().slice(0, 60) : '';
        stages[body.stage] = { at: new Date().toISOString(), by: by || null };
      } else {
        delete stages[body.stage];
      }
      const data: Record<string, unknown> = { stages };
      if (body.done && body.stage === 'quote_sent' && ['NEW', 'IN_PROGRESS'].includes(current.status)) data.status = 'QUOTED';
      if (body.done && body.stage === 'accepted') data.status = 'WON';
      const enquiry = await prisma.enquiry.update({ where: { id: body.enquiryId }, data });
      return { enquiry };
    },

    'save-notes': async (prisma, body) => {
      const notes = typeof body.notes === 'string' ? body.notes.slice(0, 5000) : '';
      const enquiry = await prisma.enquiry.update({ where: { id: body.enquiryId }, data: { notes: notes || null } });
      return { enquiry };
    },
  },
});
