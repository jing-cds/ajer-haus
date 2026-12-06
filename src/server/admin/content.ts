// src/server/admin/content.ts
// GET  -> { text }   (saved overrides)
// POST -> { action: 'save', contentId: 'site', text: { key: value } }
import { defineAdminResource } from './resource.js';
import { getSiteText, sanitizeSiteText } from '../../lib/siteContent.js';

export default defineAdminResource({
  idField: 'contentId',
  get: async (prisma) => ({ text: await getSiteText(prisma) }),
  actions: {
    save: async (prisma, body) => {
      const text = sanitizeSiteText(body.text);
      await prisma.setting.upsert({ where: { key: 'siteText' }, create: { key: 'siteText', value: text }, update: { value: text } });
      return { text };
    },
  },
});
