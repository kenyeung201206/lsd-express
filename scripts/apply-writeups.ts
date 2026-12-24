/**
 * Merge the writer's Chinese write-ups (data/writeups/*.json, each an array of Writeup) into data/news.json.
 * Idempotent: applying the same file twice changes nothing. A bad entry is reported and skipped, never blocks the rest.
 * Usage: npm run writeups
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, load } from '../src/lib/data';
import { FILES, Writeup } from '../src/lib/schemas';
import { titleKey } from '../pipeline/pick';
import { dayUtc8 } from '../src/lib/text';

export function applyWriteups(dir = dataDir()): { applied: number; problems: string[] } {
  const wdir = join(dir, 'writeups');
  const problems: string[] = [];
  if (!existsSync(wdir)) return { applied: 0, problems };
  const news = load('news', dir);
  const byId = new Map(news.map((s) => [s.id, s]));
  const start = new Map(news.map((s) => [s.id, JSON.stringify(s)]));

  for (const file of readdirSync(wdir).filter((f) => f.endsWith('.json')).sort()) {
    let entries: unknown[];
    try { entries = JSON.parse(readFileSync(join(wdir, file), 'utf8')); if (!Array.isArray(entries)) throw new Error('not an array'); }
    catch (e) { problems.push(`${file}: ${(e as Error).message}`); continue; }
    for (const [i, raw] of entries.entries()) {
      const r = Writeup.safeParse(raw);
      if (!r.success) { problems.push(`${file}[${i}]: ${r.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ')}`); continue; }
      const w = r.data;
      const s = byId.get(w.id);
      if (!s) continue; // story aged out or not fetched yet: fine, nothing to do
      if (w.headline_zhHant) {
        // §9: two stories on the same day must not share a Chinese title.
        const day = dayUtc8(s.publishedAt);
        const clash = news.find((o) => o.id !== s.id && dayUtc8(o.publishedAt) === day && o.headline_zhHant && titleKey(o.headline_zhHant) === titleKey(w.headline_zhHant!));
        if (clash) problems.push(`${file}[${i}]: headline already used by ${clash.id} that day — kept the old headline`);
        else s.headline_zhHant = w.headline_zhHant;
      }
      s.summary_zhHant = w.summary_zhHant;
      if (w.category) s.category = w.category;
      if (w.confidence) s.confidence = w.confidence;
      if (w.importance) s.importance = w.importance;
      if (w.tags) s.tags = w.tags;
      if (w.skip !== undefined) s.skipped = w.skip;
    }
  }
  writeFileSync(join(dir, 'news.json'), JSON.stringify(FILES.news.parse(news), null, 2) + '\n');
  // Count stories whose final state changed (later write-ups for the same story override earlier ones).
  const applied = news.filter((s) => start.get(s.id) !== JSON.stringify(s)).length;
  return { applied, problems };
}

if (process.argv[1]?.endsWith('apply-writeups.ts')) {
  const { applied, problems } = applyWriteups();
  for (const p of problems) console.warn('⚠ ' + p);
  console.log(`applied ${applied} write-up(s)`);
}
