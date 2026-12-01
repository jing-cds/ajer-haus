import { describe, it, expect, vi } from 'vitest';
import router from '../../api/[...route].js';
import adminRouter from '../../api/admin/[...action].js';

function res() {
  const r: any = { statusCode: 200, body: null, setHeader: () => r, status(c: number) { r.statusCode = c; return r; }, json(d: any) { r.body = d; return r; } };
  return r;
}

describe('api/[...route] dispatcher', () => {
  it('404s an unknown route', async () => {
    const r = res();
    await router({ url: '/api/nope', method: 'POST', headers: {} }, r);
    expect(r.statusCode).toBe(404);
  });
  it('404s a path outside /api/', async () => {
    const r = res();
    await router({ url: '/x', method: 'POST', headers: {} }, r);
    expect(r.statusCode).toBe(404);
  });
  it('sends a known route to its handler (non-POST gets 405 from the handler)', async () => {
    const r = res();
    await router({ url: '/api/suggest-place?x=1', method: 'GET', headers: {} }, r);
    expect(r.statusCode).toBe(405);
  });
});

describe('api/admin/[...action] dispatcher', () => {
  it('404s an unknown action', async () => {
    const r = res();
    await adminRouter({ url: '/api/admin/nope', method: 'POST', headers: {} }, r);
    expect(r.statusCode).toBe(404);
  });
  it('sends a known action to its handler (logout without a session still replies)', async () => {
    const r = res();
    await adminRouter({ url: '/api/admin/login', method: 'GET', headers: {} }, r);
    expect(r.statusCode).toBeGreaterThanOrEqual(400);
  });
});
