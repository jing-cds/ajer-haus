import { describe, it, expect, beforeAll, vi } from 'vitest';
import { buildAdminSessionCookie } from '../../src/lib/adminAuth.js';
import enquiriesHandler from '../../src/server/admin/enquiries.js';

function createMockRes() {
  const res: any = {
    statusCode: 200, headers: {}, body: null,
    setHeader(k: string, v: string) { res.headers[k.toLowerCase()] = v; return res; },
    status(c: number) { res.statusCode = c; return res; },
    json(d: any) { res.body = d; return res; },
  };
  return res;
}
function authedReq(rest: any) {
  const token = buildAdminSessionCookie().match(/ajerhaus_admin_session=([^;]+)/)![1];
  return { headers: { cookie: `ajerhaus_admin_session=${token}` }, ...rest };
}
beforeAll(() => { process.env.SESSION_SECRET = 'test-secret-do-not-use-in-prod'; });

describe('admin enquiries handler', () => {
  it('rejects a request with no admin session', async () => {
    const res = createMockRes();
    await enquiriesHandler({ method: 'GET', headers: {} }, res, { prisma: { enquiry: {} } });
    expect(res.statusCode).toBe(401);
  });

  it('GET lists enquiries newest first', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: 'e1' }]);
    const res = createMockRes();
    await enquiriesHandler(authedReq({ method: 'GET' }), res, { prisma: { enquiry: { findMany } } });
    expect(res.body.enquiries).toHaveLength(1);
    expect(findMany.mock.calls[0]![0].orderBy).toEqual({ createdAt: 'desc' });
  });

  it('sets a valid status and rejects an invalid one', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'e1', status: 'QUOTED' });
    const ok = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'set-status', enquiryId: 'e1', status: 'QUOTED' } }), ok, { prisma: { enquiry: { update } } });
    expect(ok.statusCode).toBe(200);
    expect(update).toHaveBeenCalledWith({ where: { id: 'e1' }, data: { status: 'QUOTED' } });

    const bad = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'set-status', enquiryId: 'e1', status: 'NOPE' } }), bad, { prisma: { enquiry: { update } } });
    expect(bad.statusCode).toBe(400);
  });

  it('saves notes, storing empty notes as null', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'e1' });
    const prisma = { enquiry: { update } };
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'save-notes', enquiryId: 'e1', notes: 'Quoted $1,200' } }), createMockRes(), { prisma });
    expect(update.mock.calls[0]![0].data).toEqual({ notes: 'Quoted $1,200' });
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'save-notes', enquiryId: 'e1', notes: 5 } }), createMockRes(), { prisma });
    expect(update.mock.calls[1]![0].data).toEqual({ notes: null });
  });
});
