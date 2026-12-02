import { describe, it, expect } from 'vitest';
import { handleGate, isOpenPath, GATE_PATH } from '../../src/lib/siteGate.js';

const req = (path: string, init: RequestInit = {}) => new Request(`https://ajerhaus.com${path}`, init);
const login = (password: string) => {
  const body = new URLSearchParams({ password });
  return req(GATE_PATH, { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
};

describe('siteGate', () => {
  it('does nothing when SITE_PASSWORD is not set', async () => {
    expect(await handleGate(req('/'), undefined)).toBeNull();
    expect(await handleGate(req('/'), '')).toBeNull();
  });

  it('shows the noindex coming-soon page with a subscribe box when locked', async () => {
    const res = (await handleGate(req('/'), 'secret'))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    const html = await res.text();
    expect(html).toContain('Opening');
    expect(html).toContain('/api/subscribe');
    expect(html).toContain('Preview access');
  });

  it('keeps subscribe, Stripe webhook and assets reachable', async () => {
    for (const p of ['/api/subscribe', '/api/stripe-webhook', '/unsubscribe', '/_astro/x.js', '/site/a.png', '/robots.txt']) {
      expect(isOpenPath(p)).toBe(true);
      expect(await handleGate(req(p), 'secret')).toBeNull();
    }
    expect(isOpenPath('/admin')).toBe(false);
    expect(isOpenPath('/api/create-checkout-session')).toBe(false);
  });

  it('rejects a wrong password and re-shows the page', async () => {
    const res = (await handleGate(login('nope'), 'secret'))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(await res.text()).toContain('Wrong password');
  });

  it('accepts the right password, sets a cookie that is not the password, and lets it through', async () => {
    const res = (await handleGate(login('secret'), 'secret'))!;
    expect(res.status).toBe(303);
    const setCookie = res.headers.get('set-cookie')!;
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).not.toContain('secret');
    const cookie = setCookie.split(';')[0]!;
    expect(await handleGate(req('/', { headers: { cookie } }), 'secret')).toBeNull();
  });

  it('invalidates old cookies when the password changes, and rejects forged ones', async () => {
    const res = (await handleGate(login('secret'), 'secret'))!;
    const cookie = res.headers.get('set-cookie')!.split(';')[0]!;
    expect(await handleGate(req('/', { headers: { cookie } }), 'new-password')).not.toBeNull();
    expect(await handleGate(req('/', { headers: { cookie: 'ah_preview=abc' } }), 'secret')).not.toBeNull();
  });

  it('treats a malformed login post as a wrong password', async () => {
    const res = (await handleGate(req(GATE_PATH, { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain' } }), 'secret'))!;
    expect(res.status).toBe(200);
  });
});
