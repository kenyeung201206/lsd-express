// Re-apply the robot's category/importance rules to saved stories after the rules change. Usage: tsx scripts/reclassify.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { classify } from '../pipeline/pick';
import { dataDir } from '../src/lib/data';
import { FILES } from '../src/lib/schemas';

const file = join(dataDir(), 'news.json');
const news = FILES.news.parse(JSON.parse(readFileSync(file, 'utf8')));
let changed = 0;
for (const s of news) {
  const c = classify(s.headline_zhHant ?? s.title_orig);
  if (s.category !== c.category || s.importance !== c.importance) { s.category = c.category; s.importance = c.importance; changed++; }
  if (c.confidence) s.confidence = c.confidence;
}
writeFileSync(file, JSON.stringify(FILES.news.parse(news), null, 2) + '\n');
console.log(`reclassified ${changed} of ${news.length} stories`);
