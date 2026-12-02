// Vercel Routing Middleware — runs before every request. All logic lives in
// src/lib/siteGate.ts; it does nothing unless SITE_PASSWORD is set.
import { next } from '@vercel/functions/middleware';
import { handleGate } from './src/lib/siteGate.js';

export default async function middleware(request: Request): Promise<Response> {
  return (await handleGate(request, process.env.SITE_PASSWORD)) ?? next();
}

export const config = { matcher: '/((?!_vercel).*)' };
