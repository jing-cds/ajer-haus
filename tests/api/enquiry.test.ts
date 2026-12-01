import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { limiter } from '../../src/lib/rateLimit.js';

const mockSend = vi.fn();
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: (...args: any[]) => mockSend(...args) };
  },
}));

import quote from '../../src/server/quote.js';
import suggest from '../../src/server/suggest-place.js';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    setHeader: () => res,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(data: any) {
      res.body = data;
      return res;
    },
  };
  return res;
}
let ip = 0;
const req = (body: any) => ({ method: 'POST', headers: { 'x-forwarded-for': `10.9.0.${++ip}` }, body });
const good = {
  name: 'Sam', email: 'sam@example.com', phone: '', tier: '01', addons: ['card'], occasion: 'Wedding',
  quantity: 48, neededBy: '2027-06-01', logoStatus: 'upload', logo: { filename: 'logo.png', content: 'aGVsbG8=' }, notes: '<b>hi</b>',
};
async function run(handler: any, body: any) {
  const res = createMockRes();
  await handler(req(body), res);
  return res;
}

describe('enquiry forms', () => {
  beforeEach(() => {
    limiter.reset();
    mockSend.mockReset().mockResolvedValue({ data: { id: 'x' }, error: null });
    vi.stubEnv('RESEND_API_KEY', 're_test_mock');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('emails a quote with the logo attached and escapes what was typed', async () => {
    const res = await run(quote, good);
    expect(res.statusCode).toBe(200);
    const mail = mockSend.mock.calls[0][0];
    expect(mail.replyTo).toBe('sam@example.com');
    expect(mail.attachments).toEqual([good.logo]);
    expect(mail.html).toContain('&lt;b&gt;hi&lt;/b&gt;');
  });

  it.each([
    [{ quantity: 50 }, 'lots of 24'],
    [{ tier: '03', quantity: 48 }, 'starts at 96'],
    [{ logo: undefined }, 'logo is missing'],
    [{ logo: { filename: 'virus.exe', content: 'aGVsbG8=' } }, 'PNG'],
  ])('rejects %o', async (change, message) => {
    const res = await run(quote, { ...good, ...change });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toContain(message);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('allows any group size for a Scent Story and sends no logo', async () => {
    const res = await run(quote, { ...good, tier: 'story', quantity: 7 });
    expect(res.statusCode).toBe(200);
    expect(mockSend.mock.calls[0][0].attachments).toBeUndefined();
  });

  it('reports an email failure instead of claiming success', async () => {
    mockSend.mockResolvedValue({ data: null, error: { message: 'nope' } });
    const res = await run(suggest, { place: 'Brunswick Baths', email: 'sam@example.com' });
    expect(res.statusCode).toBe(500);
  });

  it('refuses in production when email is not set up', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    const res = await run(suggest, { place: 'Brunswick Baths', email: 'sam@example.com' });
    expect(res.statusCode).toBe(503);
  });

  it('ignores bots that fill the hidden field', async () => {
    const res = await run(suggest, { place: 'x', email: 'a@b.co', _gotcha: 'bot' });
    expect(res.statusCode).toBe(200);
    expect(mockSend).not.toHaveBeenCalled();
  });
});
