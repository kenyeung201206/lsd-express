import { load, visibleStories } from '../lib/data';

/** One small index for search + favourites (client-side). */
export function GET() {
  const rows: { k: string; t: string; s: string; u: string; x: string }[] = [];
  for (const s of visibleStories()) rows.push({ k: `news:${s.id}`, t: s.headline_zhHant!, s: '新聞', u: s.sourceUrl, x: `${s.title_orig} ${s.tags.join(' ')} ${s.summary_zhHant ?? ''}` });
  for (const g of load('guides')) rows.push({ k: `guide:${g.id}`, t: g.title_zh, s: '攻略', u: `/guides/${g.id}/`, x: `${g.reward_zh} ${g.steps.map((x) => x.text_zh).join(' ')}` });
  for (const [base, label] of [['weapons', '武器'], ['vehicles', '載具'], ['items', '特殊物品']] as const)
    for (const e of load(base)) rows.push({ k: `${base}:${e.id}`, t: e.name_zh?.value ?? e.name_en, s: label, u: `/${base}/${e.id}/`, x: `${e.name_en} ${e.howToGet_zh ?? ''}` });
  for (const v of load('videos')) if (v.summary_zhHant) rows.push({ k: `video:${v.id}`, t: v.title_orig, s: '影片', u: `/videos/#v-${v.id}`, x: v.summary_zhHant });
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
}
