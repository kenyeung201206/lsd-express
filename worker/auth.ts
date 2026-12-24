// Signed-cookie session for the site password. Runs on Cloudflare Workers (WebCrypto) and in Node tests.

export const COOKIE_NAME = 'lsd_session';
export const SESSION_DAYS = 30;

const enc = new TextEncoder();

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
  let s = '';
  for (const b of sig) s += b.toString(16).padStart(2, '0');
  return s;
}

/** Constant-time string compare (equal length strings of hex). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Compare a typed password with the real one without leaking timing: compare their HMACs. */
export async function passwordMatches(typed: string, real: string, secret: string): Promise<boolean> {
  const [a, b] = await Promise.all([hmac(secret, 'pw:' + typed), hmac(secret, 'pw:' + real)]);
  return safeEqual(a, b);
}

export async function makeToken(secret: string, nowMs: number): Promise<string> {
  const exp = Math.floor(nowMs / 1000) + SESSION_DAYS * 86400;
  return `${exp}.${await hmac(secret, 'session:' + exp)}`;
}

export async function tokenValid(token: string | undefined, secret: string, nowMs: number): Promise<boolean> {
  if (!token) return false;
  const m = /^(\d{9,12})\.([0-9a-f]{64})$/.exec(token);
  if (!m) return false;
  const exp = Number(m[1]);
  if (exp * 1000 < nowMs) return false;
  return safeEqual(m[2]!, await hmac(secret, 'session:' + exp));
}

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return undefined;
}

/** Only same-site relative paths; blocks `//evil.com` and `/\evil.com` open redirects. */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  return next;
}

/** Paths readable without logging in (login page itself + what a phone needs to install the app). */
export function isPublicPath(path: string): boolean {
  return (
    path === '/login/' || path === '/login' ||
    path === '/manifest.webmanifest' || path === '/favicon.svg' ||
    path.startsWith('/icons/') || path === '/css/login.css' || path === '/js/login.js'
  );
}
