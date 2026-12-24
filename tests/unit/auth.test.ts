import { describe, expect, it } from 'vitest';
import { isPublicPath, makeToken, passwordMatches, readCookie, safeNext, tokenValid } from '../../worker/auth';

const SECRET = 'fake-test-secret-not-real';
const NOW = Date.parse('2026-12-04T00:00:00Z');

describe('password lock', () => {
  it('accepts the right password and rejects others', async () => {
    expect(await passwordMatches('fake-pass', 'fake-pass', SECRET)).toBe(true);
    expect(await passwordMatches('fake-pas', 'fake-pass', SECRET)).toBe(false);
    expect(await passwordMatches('', 'fake-pass', SECRET)).toBe(false);
  });
  it('issues tokens that verify, expire after 30 days, and resist tampering', async () => {
    const t = await makeToken(SECRET, NOW);
    expect(await tokenValid(t, SECRET, NOW)).toBe(true);
    expect(await tokenValid(t, SECRET, NOW + 29 * 86400_000)).toBe(true);
    expect(await tokenValid(t, SECRET, NOW + 31 * 86400_000)).toBe(false);
    expect(await tokenValid(t, 'other-secret', NOW)).toBe(false);
    const [exp, sig] = t.split('.');
    expect(await tokenValid(`${Number(exp) + 999999}.${sig}`, SECRET, NOW)).toBe(false);
    expect(await tokenValid(undefined, SECRET, NOW)).toBe(false);
    expect(await tokenValid('garbage', SECRET, NOW)).toBe(false);
  });
  it('reads cookies and blocks open redirects', () => {
    expect(readCookie('a=1; lsd_session=x.y; b=2', 'lsd_session')).toBe('x.y');
    expect(readCookie(null, 'lsd_session')).toBeUndefined();
    expect(safeNext('/guides/')).toBe('/guides/');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('/\\evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });
  it('keeps content behind the lock', () => {
    expect(isPublicPath('/login/')).toBe(true);
    expect(isPublicPath('/manifest.webmanifest')).toBe(true);
    expect(isPublicPath('/')).toBe(false);
    expect(isPublicPath('/search-index.json')).toBe(false);
    expect(isPublicPath('/guides/x/')).toBe(false);
  });
});
