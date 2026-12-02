// src/server/admin/enquiries.ts
// GET  -> list enquiries (quotes, messages, place suggestions), newest first.
// POST -> { action: 'set-status', enquiryId, status } or
//         { action: 'save-notes', enquiryId, notes }
import { defineAdminResource, AdminValidationError } from './resource.js';

export const ENQUIRY_STATUSES = ['NEW', 'IN_PROGRESS', 'QUOTED', 'WON', 'CLOSED'];

export default defineAdminResource({
  idField: 'enquiryId',

  get: async (prisma) => {
    const enquiries = await prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
    return { enquiries };
  },

  actions: {
    'set-status': async (prisma, body) => {
      if (!ENQUIRY_STATUSES.includes(body.status)) {
        throw new AdminValidationError(`status must be one of ${ENQUIRY_STATUSES.join(', ')}`);
      }
      const enquiry = await prisma.enquiry.update({ where: { id: body.enquiryId }, data: { status: body.status } });
      return { enquiry };
    },

    'save-notes': async (prisma, body) => {
      const notes = typeof body.notes === 'string' ? body.notes.slice(0, 5000) : '';
      const enquiry = await prisma.enquiry.update({ where: { id: body.enquiryId }, data: { notes: notes || null } });
      return { enquiry };
    },
  },
});
