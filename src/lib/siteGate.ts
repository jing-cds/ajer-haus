/**
 * "Opening soon" gate. While SITE_PASSWORD is set, every public page shows a
 * coming-soon page with a subscribe box and a quiet password field. Delete the
 * variable at launch and the site opens to everyone.
 *
 * Pure functions on Web Crypto + Request/Response so they run in Vercel's
 * middleware runtime and in vitest alike. The wiring is in /middleware.ts.
 */

const COOKIE = 'ah_preview';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 14;
export const GATE_PATH = '/__gate';

// Stays reachable while locked: the subscribe box, Stripe's webhook (Stripe
// is not a browser), unsubscribe links, and the assets the gate page needs.
const OPEN_PREFIXES = [
  '/api/subscribe',
  '/api/stripe-webhook',
  '/api/unsubscribe',
  '/unsubscribe',
  '/_astro/',
  '/site/',
  '/favicon',
  '/logo.png',
  '/robots.txt',
];

export function isOpenPath(pathname: string): boolean {
  return OPEN_PREFIXES.some((p) => pathname.startsWith(p));
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// The cookie holds a keyed hash of the password, never the password itself,
// and stops working the moment the password changes.
async function expectedToken(password: string): Promise<string> {
  return hmacHex(password, 'ajer-haus-preview-v1');
}

function readCookie(header: string | null, name: string): string {
  if (!header) return '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

export function gatePage(opts: { wrongPassword?: boolean } = {}): Response {
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Ajer Haus · Opening soon</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;400;600&family=Bodoni+Moda:ital,wght@0,700;1,500&display=swap">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 24px;background:#F4F8F5;color:#1F1B18;font-family:'Josefin Sans',sans-serif;text-align:center;line-height:1.6}
.eyebrow{font-size:12px;letter-spacing:.34em;text-transform:uppercase;color:#C4361F;font-weight:600}
h1{font:700 clamp(40px,8vw,68px)/1.05 'Bodoni Moda',serif;margin:18px 0 16px}
h1 em{font-weight:500}
p{margin:0 0 28px;max-width:420px;font-size:16px}
form{display:flex;gap:10px;width:100%;max-width:440px}
input{flex:1;min-width:0;min-height:48px;padding:0 14px;border:1.5px solid #1F1B18;border-radius:2px;background:#fff;font:inherit;font-size:15px}
button{min-height:48px;padding:0 24px;background:#EE5340;color:#1F1B18;border:0;border-radius:2px;font:600 13px 'Josefin Sans',sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.msg{min-height:22px;margin:14px 0 0;font-size:14px}
.pw{margin-top:56px;font-size:11px;opacity:.4}
.pw summary{cursor:pointer;list-style:none;letter-spacing:.12em;text-transform:uppercase}
.pw summary::-webkit-details-marker{display:none}
.pw[open]{opacity:.85}
.pw form{margin-top:12px;max-width:260px}
.pw input{min-height:38px;font-size:13px}
.pw button{min-height:38px;padding:0 14px;font-size:11px}
.hp{position:absolute;left:-9999px}
@media(max-width:480px){form{flex-direction:column}}
</style></head><body>
<div class="eyebrow">Ajer Haus · Melbourne</div>
<h1>Opening <em>soon.</em></h1>
<p>Small-batch candles, each one a place in Melbourne. Leave your email and we’ll tell you the day the first batch is poured.</p>
<form id="sub" novalidate>
  <input type="email" name="email" placeholder="you@example.com" autocomplete="email" aria-label="Email address" required>
  <input class="hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">
  <button type="submit">Notify me</button>
</form>
<div class="msg" id="msg" role="status"></div>
<details class="pw"${opts.wrongPassword ? ' open' : ''}>
  <summary>${opts.wrongPassword ? 'Wrong password, try again' : 'Preview access'}</summary>
  <form method="post" action="${GATE_PATH}">
    <input type="password" name="password" aria-label="Password" autocomplete="current-password" required>
    <button type="submit">Enter</button>
  </form>
</details>
<script>
document.getElementById('sub').addEventListener('submit',async function(e){
  e.preventDefault();
  var f=e.target,m=document.getElementById('msg'),email=f.email.value.trim();
  if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)){m.textContent='Enter an email like name@example.com.';return}
  m.textContent='';
  try{
    var r=await fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:'coming-soon',_gotcha:f._gotcha.value})});
    if(!r.ok)throw new Error();
    m.textContent='You’re on the list, thank you.';f.reset();
  }catch(_){m.textContent='Something went wrong. Please try again.'}
});
</script>
</body></html>`;
  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
  });
}

/**
 * Returns a Response when the request should be intercepted (coming-soon page,
 * password check) or null to let it through to the real site.
 */
export async function handleGate(request: Request, password: string | undefined): Promise<Response | null> {
  if (!password) return null;
  const url = new URL(request.url);

  if (url.pathname === GATE_PATH && request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const given = String(form?.get('password') ?? '');
    if (!given || !safeEqual(await expectedToken(given), await expectedToken(password))) {
      return gatePage({ wrongPassword: true });
    }
    const secure = url.protocol === 'https:' ? '; Secure' : '';
    return new Response(null, {
      status: 303,
      headers: {
        location: '/',
        'set-cookie': `${COOKIE}=${await expectedToken(password)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}${secure}`,
        'cache-control': 'no-store',
      },
    });
  }

  if (isOpenPath(url.pathname)) return null;

  const cookie = readCookie(request.headers.get('cookie'), COOKIE);
  if (cookie && safeEqual(cookie, await expectedToken(password))) return null;

  return gatePage();
}
