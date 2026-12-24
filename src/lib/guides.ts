import type { Guide, Story } from './schemas';
import { load } from './data';
import { normaliseName } from './text';

export type GuideStatus = Guide['status'];
export interface ShownStatus { status: GuideStatus; because?: { headline: string; url: string; at: string } }

type Named = { id: string; name_en: string; name_zh: { value: string } | null };

/** Names a patch note could use for a guide's targets (English + confirmed Chinese). */
function targetNames(g: Guide, db: Record<'weapons' | 'vehicles' | 'items', Named[]>): string[] {
  const out: string[] = [];
  for (const t of g.targets) {
    const [base, id] = t.split(':') as ['weapons' | 'vehicles' | 'items', string];
    const e = db[base].find((x) => x.id === id);
    if (!e) continue;
    out.push(e.name_en);
    if (e.name_zh) out.push(e.name_zh.value);
  }
  return out;
}

const mentions = (text: string, name: string) =>
  /[a-z]/i.test(name) ? ` ${normaliseName(text)} `.includes(` ${normaliseName(name)} `) : text.includes(name);

/**
 * §5.3: a patch story ("update") published after the guide's lastVerified that names one of its targets marks the
 * guide 「可能過時」 until someone re-checks it (bumps lastVerified). Computed at build time, never stored.
 */
export function shownStatus(g: Guide, news: Story[], db: Record<'weapons' | 'vehicles' | 'items', Named[]>): ShownStatus {
  if (g.status === 'outdated') return { status: 'outdated' };
  const names = targetNames(g, db);
  if (!names.length) return { status: g.status };
  const since = Date.parse(`${g.lastVerified}T23:59:59+08:00`);
  const hit = news
    .filter((s) => s.category === 'update' && !s.skipped && Date.parse(s.publishedAt) > since)
    .find((s) => names.some((n) => mentions(`${s.headline_zhHant ?? ''} ${s.title_orig} ${s.summary_zhHant ?? ''}`, n)));
  return hit ? { status: 'outdated', because: { headline: hit.headline_zhHant ?? hit.title_orig, url: hit.sourceUrl, at: hit.publishedAt } } : { status: g.status };
}

/** Everything a page needs (cached per data folder for the build). */
const cache = new Map<string, ReturnType<typeof makeContext>>();
export function guideContext(dir?: string) {
  const key = dir ?? process.env.DATA_DIR ?? 'data';
  if (!cache.has(key)) cache.set(key, makeContext(dir));
  return cache.get(key)!;
}
function makeContext(dir?: string) {
  const db = { weapons: load('weapons', dir), vehicles: load('vehicles', dir), items: load('items', dir) };
  const news = load('news', dir);
  return { db, news, status: (g: Guide) => shownStatus(g, news, db) };
}

/** Guides about one database entry: listed by the guide's targets, or by the entry's own guideId. */
export function guidesFor(base: 'weapons' | 'vehicles' | 'items', entry: { id: string; guideId: string | null }, guides: Guide[]): Guide[] {
  return guides.filter((g) => g.targets.includes(`${base}:${entry.id}`) || g.id === entry.guideId);
}

/** Hosts of a guide's sources; §5.3 "verified" needs two independent ones (or the owner's in-game check). */
export const sourceHosts = (g: Guide) => new Set(g.sources.map((s) => new URL(s.url).hostname.replace(/^(www|m|wap)\./, '')));

export const STATUS_ZH: Record<GuideStatus, { short: string; long: string; chip: string }> = {
  verified: { short: '已驗證', long: '已驗證（兩個獨立來源一致，或站長已在遊戲內確認）', chip: 'c-official' },
  'needs-check': { short: '待確認', long: '待確認：只有一個來源，尚未在遊戲內驗證', chip: 'c-community' },
  outdated: { short: '可能過時', long: '可能過時：最近的更新提到相關內容，等待重新確認', chip: 'c-rumour' },
};
