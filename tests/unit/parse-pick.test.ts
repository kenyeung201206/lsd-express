import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBahamutBoard, parseRss } from '../../pipeline/parse';
import { classify, isGta6, pick, toStory } from '../../pipeline/pick';
import { SOURCES } from '../../pipeline/sources';
import type { Story } from '../../src/lib/schemas';

const fx = (f: string) => readFileSync(`tests/fixtures/rss/${f}`, 'utf8');
const [g4, gnn, board] = SOURCES;
const NOW = '2026-12-04T05:00:00.000Z';

describe('parsers (real samples)', () => {
  it('reads 4Gamers RSS', () => {
    const items = parseRss(fx('4gamers.xml'));
    expect(items.length).toBeGreaterThan(0);
    for (const i of items) { expect(i.link).toMatch(/^https:\/\/www\.4gamers\.com\.tw\//); expect(i.publishedAt).not.toBeNull(); }
  });
  it('reads GNN RSS', () => {
    expect(parseRss(fx('gnn.xml')).length).toBeGreaterThan(0);
  });
  it('reads the Bahamut board (pinned rows included)', () => {
    const items = parseBahamutBoard(fx('bahamut-4737.html'), '4737');
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((i) => i.title.startsWith('【重要】'))).toBe(true);
    for (const i of items) expect(i.link).toMatch(/^https:\/\/forum\.gamer\.com\.tw\/C\.php\?bsn=4737&snA=\d+$/);
  });
});

describe('GTA VI filter', () => {
  it('keeps GTA6 news and drops other games', () => {
    const items = parseRss(fx('4gamers.xml'));
    const kept = items.filter((i) => isGta6(i, g4!)).map((i) => i.title);
    expect(kept.every((t) => /GTA\s*6|GTA6|俠盜獵車手/.test(t))).toBe(true);
    expect(kept.some((t) => t.includes('GTA5'))).toBe(false);
    expect(parseRss(fx('gnn.xml')).filter((i) => isGta6(i, gnn!)).length).toBe(0); // GNN sample has no GTA story
  });
  it('board: keeps 攻略/情報 posts, drops GTA5 Online ones', () => {
    const kept = parseBahamutBoard(fx('bahamut-4737.html'), '4737').filter((i) => isGta6(i, board!)).map((i) => i.title);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.some((t) => /GTA5/i.test(t))).toBe(false);
    expect(kept.some((t) => /^【(公告|重要|閒聊|問題)】/.test(t))).toBe(false);
    expect(kept.some((t) => t.includes('互動地圖'))).toBe(true); // pinned 攻略 kept
  });
  it('classifies', () => {
    expect(classify('【攻略】如何取得某台車').category).toBe('guide');
    expect(classify('GTA6 1.03 更新檔修正多項問題').category).toBe('update');
    expect(classify('爆料：線上模式明年推出').confidence).toBe('rumour');
  });
});

describe('pick (§4.4)', () => {
  const mk = (n: number, title: string, at = NOW): Story => toStory({ title, link: `https://example.com/${n}`, publishedAt: at, brief: '' }, g4!, NOW);
  it('drops known ids, same-day duplicate titles and old items; caps at 6; guides first', () => {
    const existing = [mk(1, '已經有的新聞')];
    const cands = [
      mk(1, '已經有的新聞'), mk(2, '【攻略】如何取得 A'), mk(3, '《GTA6》一般新聞'), mk(4, '《GTA6》一般新聞！'),
      mk(5, '很舊的新聞', '2026-10-01T00:00:00.000Z'), ...Array.from({ length: 8 }, (_, i) => mk(10 + i, `新聞 ${i}`)),
    ];
    const out = pick(cands, existing, NOW);
    expect(out.length).toBe(6);
    expect(out[0]!.title_orig).toBe('【攻略】如何取得 A');
    const titles = out.map((s) => s.title_orig);
    expect(titles).not.toContain('已經有的新聞');
    expect(titles).not.toContain('很舊的新聞');
    expect(titles.filter((t) => t.startsWith('《GTA6》一般新聞')).length).toBeLessThanOrEqual(1);
  });
});

describe('classify regressions', () => {
  it('a news story mentioning 指南 is not a guide', () => {
    expect(classify('PETA推出《GTA6》療癒玩法指南 化身動保組織抗議').category).toBe('news');
  });
});

describe('forum filter regressions', () => {
  it('drops board posts whose teaser shows GTA Online content', () => {
    const board = SOURCES.find((s) => s.id === 'bahamut-4737')!;
    const it1 = { title: '【心得】自由模式隨機事件整理', link: 'https://forum.gamer.com.tw/C.php?bsn=4737&snA=1', publishedAt: null, brief: '取得洛聖都和布雷恩郡各處的包裹', author: 'x' };
    expect(isGta6(it1, board)).toBe(false);
    const it2 = { title: '【攻略】雷歐奈達收集品整理', link: 'https://forum.gamer.com.tw/C.php?bsn=4737&snA=2', publishedAt: null, brief: '罪惡市與周邊的收集品', author: 'x' };
    expect(isGta6(it2, board)).toBe(true);
  });
});

describe('older-game markers', () => {
  const board = SOURCES.find((s) => s.id === 'bahamut-4737')!;
  const post = (title: string, brief = '') => ({ title, link: 'https://forum.gamer.com.tw/C.php?bsn=4737&snA=9', publishedAt: null, brief });
  it('recognises spaced and unspaced older-game names, not GTA VI', () => {
    expect(isGta6(post('【心得】GTA 5 房產比較'), board)).toBe(false);
    expect(isGta6(post('【心得】GTA Online 新手'), board)).toBe(false);
    expect(isGta6(post('【攻略】俠盜獵車手 V 金錢'), board)).toBe(false);
    expect(isGta6(post('【攻略】罪惡市海灘收集品'), board)).toBe(true);
    expect(isGta6(post('【情報】GTA VI 更新'), board)).toBe(true);
  });
});
