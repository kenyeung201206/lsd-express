import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parse3dmList } from '../../pipeline/parse';
import { isGta6, toStory } from '../../pipeline/pick';
import { toSimplified, toTraditional } from '../../pipeline/opencc';
import { runRobot } from '../../pipeline/run';
import { SOURCES } from '../../pipeline/sources';
import { applyWriteups } from '../../scripts/apply-writeups';
import { volumeReport } from '../../scripts/volume';
import { load } from '../../src/lib/data';

const FIX = 'tests/fixtures/rss';
const src3dm = SOURCES.find((s) => s.id === '3dm')!;

function freshDataDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'lsd-data-'));
  cpSync('tests/fixtures/data', dir, { recursive: true });
  writeFileSync(join(dir, 'news.json'), '[]');
  for (const f of ['seen.json']) writeFileSync(join(dir, f), '{}');
  for (const f of ['runs.json', 'writer-queue.json', 'problems.json']) writeFileSync(join(dir, f), '[]');
  return dir;
}
const oldEnv = { ...process.env };
afterEach(() => { process.env = { ...oldEnv }; });

describe('3DM + OpenCC', () => {
  it('parses the 3DM GTA6 list (real sample) with URL months', () => {
    const items = parse3dmList(readFileSync(`${FIX}/3dm.html`, 'utf8'));
    expect(items.length).toBe(10);
    expect(items[0]!.month).toMatch(/^2026(11|12)$/);
    expect(items.filter((i) => isGta6(i, src3dm)).length).toBe(9); // drops the non-GTA6 test row
  });
  it('converts Simplified titles to Taiwan Traditional and classifies on the converted text', () => {
    expect(toTraditional('视频软件信息')).toBe('影片軟體資訊');
    expect(toSimplified('影片軟體資訊')).toBe('视频软件信息');
    const s = toStory({ title: '《GTA6》曾考虑三主角 玩家声称找到疑似角色贴图', link: 'https://www.3dmgame.com/news/202612/1.html', publishedAt: null, brief: '' }, src3dm, '2026-12-04T06:00:00.000Z');
    expect(s.headline_zhHant).toBe('《GTA6》曾考慮三主角 玩家聲稱找到疑似角色貼圖');
    expect(s.lang_orig).toBe('zh-Hans');
    expect(s.confidence).toBe('rumour');
  });
});

describe('robot run (offline, temp data dir)', () => {
  it('first read of a dateless source is a baseline; later only genuinely new posts are published', async () => {
    const dir = freshDataDir();
    process.env.DATA_DIR = dir;
    process.env.ROBOT_OFFLINE = FIX;
    const r1 = await runRobot(new Date('2026-12-04T06:00:00Z'));
    expect(r1.failures).toBe(0);
    expect(r1.added.every((s) => s.sourceId !== '3dm' && s.sourceId !== 'bahamut-4737')).toBe(true);
    expect(r1.added.length).toBeGreaterThan(0); // 4Gamers RSS has dates, so it publishes right away
    const seen = load('seen', dir);
    expect(Object.values(seen['3dm']!).every((v) => v === 'baseline')).toBe(true);
    expect(Object.keys(seen['3dm']!).length).toBe(8); // 9 GTA6 rows minus the >1-month-old one

    // Second run: 3DM shows one new post.
    const off2 = mkdtempSync(join(tmpdir(), 'lsd-off-'));
    cpSync(FIX, off2, { recursive: true });
    const html = readFileSync(join(off2, '3dm.html'), 'utf8').replace('<div class="videolis">',
      '<div class="videolis"><a href="https://www.3dmgame.com/news/202612/3999001.html" target="_blank" class="bt">《GTA6》1.04版本更新内容一览 修复多项问题</a>');
    writeFileSync(join(off2, '3dm.html'), html);
    process.env.ROBOT_OFFLINE = off2;
    const r2 = await runRobot(new Date('2026-12-04T08:17:00Z'));
    const new3dm = r2.added.filter((s) => s.sourceId === '3dm');
    expect(new3dm.map((s) => s.headline_zhHant)).toEqual(['《GTA6》1.04版本更新內容一覽 修復多項問題']);
    expect(new3dm[0]!.category).toBe('update');
    expect(new3dm[0]!.publishedAt).toBe('2026-12-04T08:17:00.000Z');

    // Bookkeeping files.
    const runs = load('runs', dir);
    expect(runs.length).toBe(2);
    expect(runs[1]!.sources['3dm']!.fresh).toBe(1);
    const queue = load('writer-queue', dir);
    expect(queue.length).toBeGreaterThan(0);
    expect(queue.every((q) => !load('news', dir).find((s) => s.id === q.id)?.summary_zhHant)).toBe(true);
    expect(load('meta', dir).newThisRun).toBe(r2.added.length);
  });

  it('records a broken source as a problem and still publishes the others (safe mode)', async () => {
    const dir = freshDataDir();
    process.env.DATA_DIR = dir;
    const off = mkdtempSync(join(tmpdir(), 'lsd-off-'));
    cpSync(FIX, off, { recursive: true });
    writeFileSync(join(off, 'gnn.xml'), '<html>Just a moment...</html>');
    process.env.ROBOT_OFFLINE = off;
    const r = await runRobot(new Date('2026-12-04T06:00:00Z'));
    expect(r.failures).toBe(1);
    expect(r.added.length).toBeGreaterThan(0);
    expect(load('problems', dir).some((p) => p.step === 'fetch:gnn')).toBe(true);
    expect(load('meta', dir).lastRunOk).toBe(false);
  });
});

describe('write-ups', () => {
  it('applies summaries, rejects bad entries, refuses a same-day duplicate headline, and is idempotent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lsd-w-'));
    cpSync('tests/fixtures/data', dir, { recursive: true });
    mkdirSync(join(dir, 'writeups'), { recursive: true });
    writeFileSync(join(dir, 'writeups', '2026-12-04-1400.json'), JSON.stringify([
      { id: 'aaaaaaaaaaa2', summary_zhHant: '測試摘要：玩家整理的心得重點，兩三句話。', importance: 4, tags: ['測試'] },
      { id: 'aaaaaaaaaaa3', summary_zhHant: '短', headline_zhHant: 'x' },                        // too short → problem
      { id: 'aaaaaaaaaaa4', summary_zhHant: '含連結 https://example.com 的摘要不可以', },           // link → problem
      { id: 'aaaaaaaaaaa1', summary_zhHant: '另一則測試摘要，內容足夠長。', headline_zhHant: '【測試】玩家整理的社群心得' }, // clashes? different day → ok
      { id: 'aaaaaaaaaaa2', summary_zhHant: '無實用內容（測試）', skip: true },
      { id: 'ffffffffffff', summary_zhHant: '已經不存在的故事，應該被忽略。' },
    ]));
    const r1 = applyWriteups(dir);
    expect(r1.problems.length).toBe(2);
    const news = load('news', dir);
    const s2 = news.find((s) => s.id === 'aaaaaaaaaaa2')!;
    expect(s2.summary_zhHant).toBe('無實用內容（測試）');
    expect(s2.skipped).toBe(true);
    expect(s2.tags).toEqual(['測試']);
    expect(news.find((s) => s.id === 'aaaaaaaaaaa1')!.headline_zhHant).toBe('【測試】玩家整理的社群心得');
    const r2 = applyWriteups(dir);
    expect(r2.applied).toBe(0);
  });

  it('keeps the old headline when the new one repeats another story of the same day', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lsd-w-'));
    cpSync('tests/fixtures/data', dir, { recursive: true });
    const news = JSON.parse(readFileSync(join(dir, 'news.json'), 'utf8'));
    news[1].publishedAt = news[0].publishedAt; // same day as story 1
    writeFileSync(join(dir, 'news.json'), JSON.stringify(news));
    mkdirSync(join(dir, 'writeups'), { recursive: true });
    writeFileSync(join(dir, 'writeups', 'a.json'), JSON.stringify([{ id: news[1].id, summary_zhHant: '測試摘要內容足夠長的一句話。', headline_zhHant: news[0].headline_zhHant }]));
    const r = applyWriteups(dir);
    expect(r.problems[0]).toContain('headline already used');
    expect(load('news', dir).find((s) => s.id === news[1].id)!.headline_zhHant).toBe(news[1].headline_zhHant);
  });
});

describe('volume report (§4.4)', () => {
  it('counts per source and flags 3 low daytime runs in a row', () => {
    const mk = (at: string, added: number) => ({ at, added, sources: { '4gamers': { items: 50, gta: 3, fresh: added } } });
    const runs = [mk('2026-12-04T01:17:00Z', 1), mk('2026-12-04T03:17:00Z', 2), mk('2026-12-04T05:17:00Z', 0), mk('2026-12-04T07:17:00Z', 5), mk('2026-12-03T18:17:00Z', 0)];
    const r = volumeReport(runs, 2, new Date('2026-12-04T08:00:00Z'));
    expect(r.runs).toBe(5);
    expect(r.perSource['4gamers']!.fresh).toBe(8);
    expect(r.worstLowStreak).toBe(3); // 09:17, 11:17, 13:17 UTC+8; the 02:17 night run doesn't count
  });
});
