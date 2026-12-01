import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sendJson, parseRequestBody } from '../../src/lib/apiHelper.js';
import { getSiteOrigin } from '../../src/lib/siteOrigin.js';
import { loadDotEnv } from '../../src/lib/loadDotEnv.js';

describe('sendJson', () => {
  it('uses status().json() when the response has them', () => {
    const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
    sendJson(res, 201, { a: 1 });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ a: 1 });
  });
  it('falls back to a plain Node response', () => {
    const res: any = { setHeader: vi.fn(), end: vi.fn() };
    sendJson(res, 400, { error: 'x' });
    expect(res.statusCode).toBe(400);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/json');
    expect(res.end).toHaveBeenCalledWith('{"error":"x"}');
  });
});

describe('parseRequestBody', () => {
  it('parses a JSON string body', () => expect(parseRequestBody({ body: '{"a":1}' })).toEqual({ a: 1 }));
  it('returns {} for a broken JSON string', () => expect(parseRequestBody({ body: '{oops' })).toEqual({}));
  it('returns {} for no body and passes objects through', () => {
    expect(parseRequestBody({})).toEqual({});
    expect(parseRequestBody({ body: { b: 2 } })).toEqual({ b: 2 });
  });
});

describe('getSiteOrigin', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('prefers PUBLIC_SITE_URL, without a trailing slash', () => {
    vi.stubEnv('PUBLIC_SITE_URL', 'https://preview.example.com/');
    expect(getSiteOrigin({ headers: { origin: 'https://other.example' } })).toBe('https://preview.example.com');
  });
  it('then the request Origin header', () => {
    vi.stubEnv('PUBLIC_SITE_URL', '');
    expect(getSiteOrigin({ headers: { origin: 'http://localhost:4321/' } })).toBe('http://localhost:4321');
  });
  it('then the live site', () => {
    vi.stubEnv('PUBLIC_SITE_URL', '');
    expect(getSiteOrigin()).toBe('https://www.ajerhaus.com');
  });
});

describe('loadDotEnv', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ah-env-'));
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.AH_TEST_A; delete process.env.AH_TEST_B; delete process.env.AH_TEST_C; delete process.env.AH_TEST_KEEP;
  });
  it('reads .env files, strips quotes, skips comments and never overrides real variables', () => {
    fs.writeFileSync(path.join(dir, '.env'), '# comment\nAH_TEST_A="quoted"\nAH_TEST_B=\'single\'\nAH_TEST_KEEP=from-file\n\nnot a line\n');
    fs.writeFileSync(path.join(dir, '.env.local'), 'AH_TEST_C=plain\r\n');
    process.env.AH_TEST_KEEP = 'from-environment';
    vi.spyOn(process, 'cwd').mockReturnValue(dir);
    loadDotEnv();
    expect(process.env.AH_TEST_A).toBe('quoted');
    expect(process.env.AH_TEST_B).toBe('single');
    expect(process.env.AH_TEST_C).toBe('plain');
    expect(process.env.AH_TEST_KEEP).toBe('from-environment');
  });
});
