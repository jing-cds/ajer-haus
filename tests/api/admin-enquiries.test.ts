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

  it('saves a recalculated quote and rejects unknown levels', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'e1' });
    const input = { quantity: 24, scent: 'S0', label: 'L1', packaging: 'P0' };
    const ok = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'save-quote', enquiryId: 'e1', input } }), ok, { prisma: { enquiry: { update } } });
    expect(ok.statusCode).toBe(200);
    expect(update.mock.calls[0]![0].data.quote.result.totalCents).toBe(87400);

    const bad = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'save-quote', enquiryId: 'e1', input: { ...input, scent: 'S9' } } }), bad, { prisma: { enquiry: { update } } });
    expect(bad.statusCode).toBe(400);
  });

  it('ticks and unticks a stage, moving status on quote sent and accepted', async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: 'e1', status: 'NEW', stages: null });
    const update = vi.fn().mockResolvedValue({ id: 'e1' });
    const prisma = { enquiry: { findUnique, update } };
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'set-stage', enquiryId: 'e1', stage: 'quote_sent', done: true, by: 'Jing' } }), createMockRes(), { prisma });
    const data = update.mock.calls[0]![0].data;
    expect(data.status).toBe('QUOTED');
    expect(data.stages.quote_sent.by).toBe('Jing');

    findUnique.mockResolvedValue({ id: 'e1', status: 'QUOTED', stages: { quote_sent: { at: 'x', by: null } } });
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'set-stage', enquiryId: 'e1', stage: 'quote_sent', done: false } }), createMockRes(), { prisma });
    expect(update.mock.calls[1]![0].data.stages).toEqual({});

    const bad = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'set-stage', enquiryId: 'e1', stage: 'nope', done: true } }), bad, { prisma });
    expect(bad.statusCode).toBe(400);
  });

  it('creates a gifting enquiry by hand', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'e9' });
    const ok = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'create-manual', enquiryId: 'new', name: 'Acme', email: 'a@acme.com', quantity: 48 } }), ok, { prisma: { enquiry: { create } } });
    expect(ok.statusCode).toBe(200);
    const data = create.mock.calls[0]![0].data;
    expect(data.kind).toBe('quote');
    expect(data.details.find((r: string[]) => r[0] === 'Candles')[1]).toBe('48');
    const bad = createMockRes();
    await enquiriesHandler(authedReq({ method: 'POST', body: { action: 'create-manual', enquiryId: 'new', name: '', email: 'x' } }), bad, { prisma: { enquiry: { create } } });
    expect(bad.statusCode).toBe(400);
  });
});
