import { COOKIE_NAME, SESSION_DAYS, isPublicPath, makeToken, passwordMatches, readCookie, safeNext, tokenValid } from './auth';

export interface Env {
  ASSETS: Fetcher;
  SITE_PASSWORD?: string;
  SESSION_SECRET?: string;
}

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: https://i.ytimg.com",
  "frame-src https://www.youtube-nocookie.com",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function withSecurityHeaders(res: Response): Response {
  const r = new Response(res.body, res);
  r.headers.set('Content-Security-Policy', CSP);
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  r.headers.set('X-Robots-Tag', 'noindex, nofollow'); // private for now
  return r;
}

function redirect(location: string, extraHeaders: Record<string, string> = {}): Response {
  return new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store', ...extraHeaders } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // Fail closed: no secrets configured → nobody gets in.
    if (!env.SITE_PASSWORD || !env.SESSION_SECRET) {
      return new Response('Site lock is not configured (SITE_PASSWORD / SESSION_SECRET missing).', { status: 503 });
    }

    if (path === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
    }

    if ((path === '/login' || path === '/login/') && request.method === 'POST') {
      const form = await request.formData();
      const typed = String(form.get('password') ?? '');
      const next = safeNext(String(form.get('next') ?? '/'));
      if (await passwordMatches(typed, env.SITE_PASSWORD, env.SESSION_SECRET)) {
        const token = await makeToken(env.SESSION_SECRET, Date.now());
        return redirect(next, {
          'Set-Cookie': `${COOKIE_NAME}=${token}; Max-Age=${SESSION_DAYS * 86400}; Path=/; HttpOnly; Secure; SameSite=Lax`,
        });
      }
      await new Promise((r) => setTimeout(r, 600)); // slow down guessing
      return redirect(`/login/?error=1&next=${encodeURIComponent(next)}`);
    }

    if (path === '/logout/' || path === '/logout') {
      return redirect('/login/', { 'Set-Cookie': `${COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax` });
    }

    if (!isPublicPath(path)) {
      const ok = await tokenValid(readCookie(request.headers.get('Cookie'), COOKIE_NAME), env.SESSION_SECRET, Date.now());
      if (!ok) return redirect(`/login/?next=${encodeURIComponent(path + url.search)}`);
    }

    const res = await env.ASSETS.fetch(request);
    const out = withSecurityHeaders(res);
    if (!isPublicPath(path)) out.headers.set('Cache-Control', 'private, no-cache');
    return out;
  },
} satisfies ExportedHandler<Env>;
