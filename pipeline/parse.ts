import { XMLParser } from 'fast-xml-parser';

export interface RawItem {
  title: string;
  link: string;
  publishedAt: string | null; // ISO; null → use first-seen time
  brief: string;
  author?: string;
  /** YYYYMM from the URL when the list has no date; used to drop old items. */
  month?: string;
}

const decode = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const stripTags = (s: string) => decode(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

export function parseRss(xml: string): RawItem[] {
  const doc = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true }).parse(xml);
  const items = doc?.rss?.channel?.item ?? [];
  return (Array.isArray(items) ? items : [items]).map((it: any) => {
    const d = it.pubDate ? new Date(String(it.pubDate)) : null;
    return {
      title: stripTags(String(it.title ?? '')),
      link: String(it.link ?? '').trim(),
      publishedAt: d && !Number.isNaN(d.getTime()) ? d.toISOString() : null,
      brief: stripTags(String(it.description ?? '')).slice(0, 300),
    };
  }).filter((x: RawItem) => x.title && /^https?:\/\//.test(x.link));
}

/**
 * Bahamut board list (B.php). Pinned rows are kept (moderators pin the best 攻略); 【重要】/【公告】 are dropped later by
 * the tag filter in pick.ts. The list has no post date, so publishedAt is null (first-seen time is used).
 */
export function parseBahamutBoard(html: string, bsn: string): RawItem[] {
  const out: RawItem[] = [];
  const rows = html.split(/<tr class="b-list__row /).slice(1);
  for (const row of rows) {
    const t = /class="b-list__main__title[^"]*">([^<]+)</.exec(row);
    const sn = new RegExp(`C\\.php\\?bsn=${bsn}&(?:amp;)?snA=(\\d+)`).exec(row);
    if (!t || !sn) continue;
    const brief = /class="b-list__brief">([^<]*)</.exec(row);
    const author = /home\.gamer\.com\.tw\/([\w.-]+)/.exec(row);
    out.push({
      title: decode(t[1]!).trim(),
      link: `https://forum.gamer.com.tw/C.php?bsn=${bsn}&snA=${sn[1]}`,
      publishedAt: null,
      brief: brief ? decode(brief[1]!).trim() : '',
      author: author?.[1],
    });
  }
  return out;
}

/**
 * 3DM game page list (e.g. https://www.3dmgame.com/games/gta6/). Article links carry the month in the URL
 * (/news/202612/123.html); the list has no time, so publishedAt is null and the first-seen ledger decides "new".
 */
export function parse3dmList(html: string): RawItem[] {
  const out = new Map<string, RawItem>();
  const re = /<a href="(https:\/\/www\.3dmgame\.com\/(?:news|gl|original)\/(\d{6})\/\d+\.html)"[^>]*>([^<]{6,120})<\/a>/g;
  for (const m of html.matchAll(re)) {
    const [, link, month, title] = m;
    if (out.has(link!)) continue;
    out.set(link!, { title: decode(title!).trim(), link: link!, publishedAt: null, brief: '', month: month! });
  }
  return [...out.values()];
}
