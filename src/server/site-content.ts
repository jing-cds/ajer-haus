// GET /api/site-content: editable public content (gifting tier cards). Cached briefly.
import { sendJson } from '../lib/apiHelper.js';
import defaultPrisma from '../lib/prisma.js';
import { getTiers } from '../lib/siteTiers.js';
import { getSiteText } from '../lib/siteContent.js';

export default async function siteContent(req: any, res: any, deps: { prisma?: any } = {}) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const prisma = deps.prisma ?? defaultPrisma;
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  return sendJson(res, 200, { tiers: await getTiers(prisma), text: await getSiteText(prisma) });
}
