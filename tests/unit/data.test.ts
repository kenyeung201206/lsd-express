import { describe, expect, it } from 'vitest';
import { checkAll } from '../../scripts/check-data';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { load, visibleStories } from '../../src/lib/data';
import { fmtDateTime, normaliseName, stableId } from '../../src/lib/text';
import { isDue } from '../../pipeline/due';

const FX = 'tests/fixtures/data';

describe('data (frozen fixtures, never live data)', () => {
  it('fixtures pass every data check', () => {
    expect(checkAll(FX)).toEqual([]);
  });
  it('hides stories without a Chinese headline (§7)', () => {
    const v = visibleStories(FX);
    expect(v.every((s) => s.headline_zhHant)).toBe(true);
    expect(v.find((s) => s.id === 'aaaaaaaaaaa4')).toBeUndefined();
  });
});

describe('databases (phase 4)', () => {
  const copyFx = () => {
    const dir = mkdtempSync(join(tmpdir(), 'lsd-db-'));
    cpSync(FX, dir, { recursive: true });
    return dir;
  };
  const edit = (dir: string, key: string, fn: (rows: any[]) => void) => {
    const f = join(dir, `${key}.json`);
    const rows = JSON.parse(readFileSync(f, 'utf8'));
    fn(rows);
    writeFileSync(f, JSON.stringify(rows));
  };

  it('a missing Chinese name is filled from term-names.json, matched loosely (§9)', () => {
    const dir = copyFx();
    edit(dir, 'term-names', (t) => t.push({ en: 'TEST-rifle', zh: '測試步槍', source: { name: '測試來源', url: 'https://example.com/t' } }));
    const rifle = load('weapons', dir).find((w) => w.id === 'test-rifle')!;
    expect(rifle.name_zh?.value).toBe('測試步槍');
    expect(rifle.name_zh?.source.url).toBe('https://example.com/t');
  });

  it('a name already in the entry wins over term-names.json', () => {
    const dir = copyFx();
    edit(dir, 'term-names', (t) => { t[0].zh = '別的名字'; });
    expect(load('weapons', dir).find((w) => w.id === 'test-pistol')!.name_zh?.value).toBe('測試手槍');
  });

  it('a 简中 hint is never used as the name', () => {
    const gold = load('items', FX).find((i) => i.id === 'test-gold-pistol')!;
    expect(gold.name_hint?.value).toBe('测试金枪');
    expect(gold.name_zh).toBeNull();
  });

  it('rejects ratings without a source and gold weapons without a real base weapon', () => {
    const dir = copyFx();
    edit(dir, 'weapons', (w) => { w[0].statsSource = null; w[1].stats = [{ label_zh: '傷害', value: 12, max: 10 }]; });
    edit(dir, 'items', (i) => { i.find((x) => x.id === 'test-gold-pistol').baseWeaponId = 'no-such-gun'; });
    const errors = checkAll(dir).join('\n');
    expect(errors).toContain('test-pistol: has ratings but no statsSource');
    expect(errors).toContain('test-rifle: rating 傷害 12 is above 10');
    expect(errors).toContain('base weapon "no-such-gun" does not exist');
  });

  it('live data: every entry has a source and no Chinese name without one', () => {
    for (const key of ['weapons', 'vehicles', 'items'] as const)
      for (const e of load(key, 'data')) {
        expect(e.sources.length).toBeGreaterThan(0);
        if (e.name_zh) expect(e.name_zh.source.url).toMatch(/^https:\/\//);
      }
  });
});

describe('helpers', () => {
  it('shows times in UTC+8', () => {
    expect(fmtDateTime('2026-12-03T17:30:00Z')).toBe('12/04 01:30');
  });
  it('matches names ignoring accents, case, punctuation, company endings (§9)', () => {
    expect(normaliseName('Pégassi S.R.O. Zentorno')).toBe(normaliseName('pegassi zentorno'));
    expect(normaliseName('Vapid Ltd. Dominator')).toBe('vapid dominator');
    expect(normaliseName('Coil Corporation Voltic')).toBe('coil voltic');
  });
  it('gives stable 12-hex ids and ignores tracking params', () => {
    const a = stableId('https://example.com/a?id=1');
    expect(a).toMatch(/^[0-9a-f]{12}$/);
    expect(stableId('https://example.com/a?id=1&utm_source=x')).toBe(a);
    expect(stableId('https://example.com/b')).not.toBe(a);
  });
  it('due check: 100+ minutes old', () => {
    const now = new Date('2026-12-04T05:00:00Z');
    expect(isDue(null, now)).toBe(true);
    expect(isDue('2026-12-04T03:30:00Z', now)).toBe(false);
    expect(isDue('2026-12-04T03:19:00Z', now)).toBe(true);
  });
});
