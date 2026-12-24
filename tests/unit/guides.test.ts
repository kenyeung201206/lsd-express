import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { checkAll } from '../../scripts/check-data';
import { importScreens } from '../../scripts/import-screens';
import { buildGuideQueue } from '../../pipeline/guide-queue';
import { parseChapters } from '../../pipeline/chapters';
import { load } from '../../src/lib/data';
import { guidesFor, shownStatus } from '../../src/lib/guides';
import type { Story } from '../../src/lib/schemas';

const FX = 'tests/fixtures/data';
const copyFx = () => { const d = mkdtempSync(join(tmpdir(), 'lsd-g-')); cpSync(FX, d, { recursive: true }); return d; };
const edit = (dir: string, key: string, fn: (rows: any[]) => void) => {
  const f = join(dir, `${key}.json`); const rows = JSON.parse(readFileSync(f, 'utf8')); fn(rows); writeFileSync(f, JSON.stringify(rows));
};
const db = () => ({ weapons: load('weapons', FX), vehicles: load('vehicles', FX), items: load('items', FX) });
const patch = (over: Partial<Story>): Story => ({
  id: 'patchpatch01', sourceId: 'x', sourceName: '測試', sourceUrl: 'https://example.com/patch', lang_orig: 'zh-Hant',
  title_orig: '測試更新', headline_zhHant: '測試更新', summary_zhHant: null, category: 'update', game: 'gta6', tags: [],
  importance: 4, confidence: 'official', publishedAt: '2026-12-10T10:00:00+08:00', firstSeenAt: '2026-12-10T10:00:00+08:00',
  relatedIds: [], skipped: false, ...over,
});

describe('guide status (§5.3)', () => {
  const g = load('guides', FX)[0]!; // targets weapons:test-pistol (測試手槍 / Test Pistol), lastVerified 2026-12-04

  it('a later patch naming a target (English or Chinese) shows the guide as 可能過時, with the patch as reason', () => {
    const en = shownStatus(g, [patch({ title_orig: 'Title Update 1.03: Test Pistol damage changed' })], db());
    expect(en.status).toBe('outdated');
    expect(en.because?.url).toBe('https://example.com/patch');
    expect(shownStatus(g, [patch({ summary_zhHant: '這次更新調整了測試手槍的傷害。' })], db()).status).toBe('outdated');
  });

  it('ignores patches before lastVerified, other categories, and names inside longer words', () => {
    expect(shownStatus(g, [patch({ title_orig: 'Test Pistol fix', publishedAt: '2026-12-03T10:00:00+08:00' })], db()).status).toBe('needs-check');
    expect(shownStatus(g, [patch({ title_orig: 'Test Pistol news', category: 'news' })], db()).status).toBe('needs-check');
    expect(shownStatus(g, [patch({ title_orig: 'Super Test Pistolero fix' })], db()).status).toBe('needs-check');
  });

  it('"verified" needs two independent sources or the owner\'s in-game check', () => {
    const dir = copyFx();
    edit(dir, 'guides', (gs) => { gs[0].status = 'verified'; });
    expect(checkAll(dir).join('\n')).toContain('"verified" needs two independent sources');
    edit(dir, 'guides', (gs) => { gs[0].sources.push({ name: '另一個來源', url: 'https://other.example.org/x' }); });
    expect(checkAll(dir)).toEqual([]);
    edit(dir, 'guides', (gs) => { gs[0].sources = gs[0].sources.slice(0, 1); gs[0].confirmedInGame = '2026-12-05'; });
    expect(checkAll(dir)).toEqual([]);
  });

  it('rejects targets that do not exist and pins that are not their step number', () => {
    const dir = copyFx();
    edit(dir, 'guides', (gs) => { gs[0].targets.push('items:nope'); gs[0].steps[1].mapPin = 5; });
    const e = checkAll(dir).join('\n');
    expect(e).toContain('target "items:nope" does not exist');
    expect(e).toContain('step 2 has mapPin 5; it must be 2');
  });

  it('database pages find their guides by target or by guideId', () => {
    const guides = load('guides', FX);
    expect(guidesFor('weapons', { id: 'test-pistol', guideId: null }, guides).map((x) => x.id)).toEqual(['test-guide']);
    expect(guidesFor('items', { id: 'test-pistol', guideId: null }, guides)).toEqual([]); // same id, other database
  });
});

describe('screenshots drop folder (§5.2)', () => {
  it('attaches step and map pictures, makes small copies, keeps pins, ticks off the to-do list', async () => {
    const dir = copyFx();
    const inDir = join(dir, 'in'); const outDir = join(dir, 'out'); mkdirSync(inDir);
    const png = (w: number) => sharp({ create: { width: w, height: Math.round(w * 9 / 16), channels: 3, background: '#335' } }).png().toBuffer();
    writeFileSync(join(inDir, 'test-guide--step-2.png'), await png(1600));
    writeFileSync(join(inDir, 'test-guide--map.jpg'), await sharp(await png(800)).jpeg().toBuffer());
    writeFileSync(join(inDir, 'random-name.png'), await png(100));
    writeFileSync(join(inDir, 'test-guide--step-9.png'), await png(100));

    const r = await importScreens(inDir, outDir, join(dir, 'guides.json'), '/images/guides');
    expect(r.imported.sort()).toEqual(['test-guide map', 'test-guide step-2']);
    expect(r.warnings.join('\n')).toMatch(/random-name\.png: name must be/);
    expect(r.warnings.join('\n')).toMatch(/has no step 9/);
    expect(r.warnings.join('\n')).toMatch(/test-guide--map\.jpg: only 800px wide/);

    const g = load('guides', dir)[0]!;
    expect(g.steps[1]!.image).toMatchObject({ src: '/images/guides/test-guide/step-2-1280.webp', credit: '本站站長遊戲內截圖', alt_zh: '測試：建築物入口' });
    expect(g.steps[1]!.image!.srcset).toContain('step-2-640.webp 640w');
    expect(g.map!.image.src).toBe('/images/guides/test-guide/map-640.webp'); // 800px: never upscaled to 1280
    expect(g.map!.pins).toHaveLength(2); // pins placed earlier are kept
    expect(g.screensNeeded).toEqual([]);
    expect(existsSync(join(outDir, 'test-guide', 'step-2-1280.webp'))).toBe(true);
    expect((await sharp(join(outDir, 'test-guide', 'step-2-1280.webp')).metadata()).width).toBe(1280);
    expect(checkAll(dir)).toEqual([]);
  });

  it('--list only reports, never writes', async () => {
    const dir = copyFx();
    const before = readFileSync(join(dir, 'guides.json'), 'utf8');
    const r = await importScreens(join(dir, 'none'), join(dir, 'out'), join(dir, 'guides.json'), '/x', true);
    expect(r.stillNeeded).toEqual(['test-guide--step-2：測試：建築物入口']);
    expect(readFileSync(join(dir, 'guides.json'), 'utf8')).toBe(before);
  });
});

describe('guide queue and video chapters', () => {
  it('queues 攻略 stories not used by a guide, and long how-tos without a guide', () => {
    const dir = copyFx();
    edit(dir, 'news', (n) => { const s = n.find((x: any) => x.headline_zhHant && !x.skipped); s.tags = ['攻略候選']; s.sourceUrl = 'https://example.com/new-guide'; });
    edit(dir, 'items', (i) => { i[0].howToGet_zh = '先到測試地點拿鑰匙，然後去另一個地方開門，接著再回來找人，之後才會拿到東西，全程大約需要半小時的遊戲時間，途中還要躲開巡邏的警衛並記得存檔，最後回到起點交給委託人。'; i[0].guideId = null; });
    const q = buildGuideQueue(dir);
    expect(q.some((x) => x.kind === 'story' && x.url === 'https://example.com/new-guide')).toBe(true);
    expect(q.some((x) => x.kind === 'entry' && x.ref === 'items:test-figure')).toBe(true);
    expect(q.some((x) => x.ref === 'weapons:test-pistol')).toBe(false); // already has a guide
  });

  it('reads chapters from a description', () => {
    expect(parseChapters('介紹\n00:00 開頭\n03:12 拿鑰匙\n【05:40】開保險箱\n1:02:05 - 最終戰\n02:00 倒退的時間不算\n網址 https://x')).toEqual([
      { at: '0:00', title: '開頭' }, { at: '3:12', title: '拿鑰匙' }, { at: '5:40', title: '開保險箱' }, { at: '1:02:05', title: '最終戰' },
    ]);
  });
});
