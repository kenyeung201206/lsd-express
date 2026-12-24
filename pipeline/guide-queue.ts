import type { z } from 'zod';
import { load } from '../src/lib/data';
import type { GuideQueueItem } from '../src/lib/schemas';

type Item = z.infer<typeof GuideQueueItem>;

/**
 * Candidates for new picture + text guides (§5), most useful first:
 *  - 攻略 stories (category guide or tagged 攻略候選) whose source no guide uses yet;
 *  - database entries with a long, multi-step "how to get" but no guide;
 *  - guide videos the writer proposed (phase 6).
 * Pure function of the data folder; the robot writes the result to data/guide-queue.json.
 */
export function buildGuideQueue(dir?: string, max = 30): Item[] {
  const guides = load('guides', dir);
  const used = new Set(guides.flatMap((g) => g.sources.map((s) => s.url)));
  const targeted = new Set(guides.flatMap((g) => g.targets));
  const out: Item[] = [];

  for (const s of load('news', dir)) {
    if (s.skipped || !s.headline_zhHant || used.has(s.sourceUrl)) continue;
    const tagged = s.tags.includes('攻略候選');
    if (s.category !== 'guide' && !tagged) continue;
    out.push({ kind: 'story', ref: s.id, title: s.headline_zhHant, url: s.sourceUrl, why: tagged ? '寫手標記為攻略候選' : '分類為攻略', score: 50 + s.importance * 5 + (tagged ? 5 : 0) });
  }

  for (const base of ['weapons', 'vehicles', 'items'] as const) {
    for (const e of load(base, dir)) {
      const how = e.howToGet_zh ?? '';
      if (targeted.has(`${base}:${e.id}`) || e.guideId || how.length < 70) continue;
      // Long how-tos with several stages are the ones readers get stuck on.
      const stages = (how.match(/[①②③④⑤]|再|然後|之後|接著/g) ?? []).length;
      out.push({ kind: 'entry', ref: `${base}:${e.id}`, title: e.name_zh?.value ?? e.name_en, url: `/${base}/${e.id}/`, why: `取得方法有 ${stages + 1} 段以上，適合做成圖文步驟`, score: 30 + Math.min(stages, 5) * 4 + Math.min(how.length / 40, 5) });
    }
  }

  for (const v of load('videos', dir)) {
    if (!v.guideProposed) continue;
    out.push({ kind: 'video', ref: v.id, title: v.title_orig, url: `https://www.youtube.com/watch?v=${v.id}`, why: '攻略影片，可整理成圖文（§5.2）', score: 40 });
  }

  return out.sort((a, b) => b.score - a.score).slice(0, max);
}

if (process.argv[1]?.endsWith('guide-queue.ts')) {
  const { writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { dataDir } = await import('../src/lib/data');
  const q = buildGuideQueue();
  writeFileSync(join(dataDir(), 'guide-queue.json'), JSON.stringify(q, null, 2) + '\n');
  for (const i of q) console.log(`${String(Math.round(i.score)).padStart(3)}  [${i.kind}] ${i.title} — ${i.why}`);
}
