import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { limiter } from '../../src/lib/rateLimit.js';

const mockSend = vi.fn();
vi.mock('resend', () => ({ Resend: class { emails = { send: (...a: any[]) => mockSend(...a) }; } }));

const create = vi.fn();
const update = vi.fn();
vi.mock('../../src/lib/prisma.js', () => ({ default: { enquiry: { create: (...a: any[]) => create(...a), update: (...a: any[]) => update(...a) } } }));

import contact from '../../src/server/contact.js';
import suggest from '../../src/server/suggest-place.js';

function createMockRes() {
  const res: any = { statusCode: 200, body: null, setHeader: () => res, status(c: number) { res.statusCode = c; return res; }, json(d: any) { res.body = d; return res; } };
  return res;
}
let ip = 0;
const run = async (handler: any, body: any) => {
  const res = createMockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': `10.7.0.${++ip}` }, body }, res);
  return res;
};
const msg = { name: 'Jo', email: 'jo@example.com', topic: 'Gifting', message: 'Hello there' };

describe('enquiries are stored before they are emailed', () => {
  beforeEach(() => {
    limiter.reset();
    mockSend.mockReset().mockResolvedValue({ data: { id: 'x' }, error: null });
    create.mockReset().mockResolvedValue({ id: 'enq-1' });
    update.mockReset().mockResolvedValue({});
    vi.stubEnv('RESEND_API_KEY', 're_test_mock');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('saves a contact message, emails it, and marks it emailed', async () => {
    const res = await run(contact, msg);
    expect(res.statusCode).toBe(200);
    expect(create.mock.calls[0]![0].data).toMatchObject({ kind: 'contact', email: 'jo@example.com' });
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({ where: { id: 'enq-1' }, data: { emailSent: true } });
  });

  it('still succeeds when the email fails, because the enquiry is saved', async () => {
    mockSend.mockResolvedValue({ data: null, error: { message: 'nope' } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await run(suggest, { place: 'Brunswick Baths', email: 'jo@example.com' });
    expect(res.statusCode).toBe(200);
    expect(update).not.toHaveBeenCalled();
  });

  it('succeeds with no Resend key when the enquiry was saved, even in production', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    const res = await run(contact, msg);
    expect(res.statusCode).toBe(200);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('fails honestly when neither the database nor email worked', async () => {
    create.mockRejectedValue(new Error('db down'));
    mockSend.mockRejectedValue(new Error('mail down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await run(contact, msg)).statusCode).toBe(500);
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect((await run(contact, msg)).statusCode).toBe(503);
  });
});
