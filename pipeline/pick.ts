import type { Story } from '../src/lib/schemas';
import { stableId } from '../src/lib/text';
import { toTraditional } from './opencc';
import type { RawItem } from './parse';
import type { SourceDef } from './sources';

/** GTA VI only (decision 1). */
const GTA6 = /GTA\s*(VI|6|Ⅵ)|俠盜獵車手\s*(VI|6|Ⅵ)|侠盗猎车手\s*(VI|6|Ⅵ)|GTA6/i;
/** Older games: a forum post that names one of these without naming VI is not ours. */
// Place names / features of GTA V & GTA Online (GTA VI is set in Leonida / 罪惡市, so Vice City itself is not "older").
const OLDER = /GTA\s*(V|5|IV|4|Online|OL)\b|GTA5|GTAOL|俠盜獵車手\s*(V|5)\b|聖安地列斯|三部曲|洛聖都|布雷恩郡|佩里克島|\bCEO\b|摩托幫/i;
/** Forum: only these post types carry facts; 閒聊/問題 are chit-chat (§4.4). */
const FORUM_TAGS = /^【(攻略|情報|心得)】/;

export function isGta6(item: RawItem, source: SourceDef): boolean {
  const text = `${item.title} ${item.brief}`;
  if (GTA6.test(item.title)) return true;
  if (source.kind === 'bahamut-board') {
    // The board is the GTA series board; since VI launched most new 【攻略】/【情報】 are about VI, but skip ones naming older games.
    return FORUM_TAGS.test(item.title) && !OLDER.test(text);
  }
  return GTA6.test(text) && !OLDER.test(item.title);
}

export function classify(title: string): { category: Story['category']; importance: number; confidence?: Story['confidence'] } {
  if (/(傳聞|爆料|洩漏|疑似|據傳|未證實|leak)/i.test(title)) return { category: 'rumour', importance: 2, confidence: 'rumour' };
  if (/(更新檔|修正|修復|patch|版本更新|更新內容|Title Update)/i.test(title)) return { category: 'update', importance: 4 };
  if (/(攻略|教學|取得方法|怎麼|如何)/.test(title)) return { category: 'guide', importance: 4 };
  if (/(官方|Rockstar\s*(宣布|公布|確認)|公告)/i.test(title)) return { category: 'news', importance: 4, confidence: 'official' };
  return { category: 'news', importance: 3 };
}

/** Normalise a title for same-day duplicate detection (§9). */
export const titleKey = (t: string) => t.replace(/[【】《》「」『』（）()\[\]\s!！?？,，.。:：、~～\-—|｜]/g, '').toLowerCase();

/**
 * firstSeenIso comes from the first-seen ledger (run.ts); dateless sources use it as the publish time.
 * Simplified-Chinese titles are converted to 繁體 (Taiwan wording) with OpenCC — mechanical, never hand-written (§7).
 */
export function toStory(item: RawItem, source: SourceDef, nowIso: string, firstSeenIso = nowIso): Story {
  const headline = source.lang === 'zh-Hant' ? item.title : toTraditional(item.title);
  const c = classify(headline);
  return {
    id: stableId(item.link),
    sourceId: source.id,
    sourceName: source.name,
    sourceUrl: item.link,
    lang_orig: source.lang,
    title_orig: item.title,
    headline_zhHant: headline, // the writer routine may rewrite it in our own words
    summary_zhHant: null, // written later in our own words (never copied)
    category: c.category,
    game: 'gta6',
    tags: [],
    importance: c.importance,
    confidence: c.confidence ?? source.confidence,
    publishedAt: item.publishedAt ?? firstSeenIso,
    firstSeenAt: firstSeenIso,
    relatedIds: [],
    skipped: false,
  };
}

export const MAX_PER_RUN = 6;
const CATEGORY_RANK: Record<Story['category'], number> = { guide: 0, update: 1, news: 2, rumour: 3, video: 4, other: 5 };

/**
 * Choose what to publish this run (§4.4): drop known/duplicate/old items, then most useful first
 * (guides and updates before chit-chat), at most MAX_PER_RUN.
 */
export function pick(candidates: Story[], existing: Story[], nowIso: string, maxAgeDays = 7): Story[] {
  const known = new Set(existing.map((s) => s.id));
  const day = (iso: string) => new Date(Date.parse(iso) + 8 * 3600_000).toISOString().slice(0, 10); // UTC+8 day
  const titles = new Set(existing.map((s) => `${day(s.publishedAt)}|${titleKey(s.title_orig)}`));
  const minTime = Date.parse(nowIso) - maxAgeDays * 86400_000;
  const fresh: Story[] = [];
  for (const s of candidates) {
    if (known.has(s.id) || Date.parse(s.publishedAt) < minTime) continue;
    const tk = `${day(s.publishedAt)}|${titleKey(s.title_orig)}`;
    if (titles.has(tk)) continue;
    known.add(s.id); titles.add(tk);
    fresh.push(s);
  }
  return fresh
    .sort((a, b) => CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] || b.importance - a.importance || b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, MAX_PER_RUN);
}
