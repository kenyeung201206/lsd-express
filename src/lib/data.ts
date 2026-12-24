import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FILES, type FileKey } from './schemas';
import { normaliseName } from './text';
import type { z } from 'zod';

/** DATA_DIR lets tests and previews build against frozen fixtures instead of live robot data. */
export function dataDir(): string {
  return resolve(process.env.DATA_DIR ?? 'data');
}

export function load<K extends FileKey>(key: K, dir = dataDir()): z.infer<(typeof FILES)[K]> {
  const raw = JSON.parse(readFileSync(join(dir, `${key}.json`), 'utf8'));
  const parsed = FILES[key].safeParse(raw);
  if (!parsed.success) {
    throw new Error(`data/${key}.json is invalid:\n${parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')}`);
  }
  const data = parsed.data as z.infer<(typeof FILES)[K]>;
  return (DB_KEYS.has(key) ? withTermNames(data as DbEntry[], dir) : data) as z.infer<(typeof FILES)[K]>;
}

type DbEntry = { name_en: string; name_zh: { value: string; source: { name: string; url: string; note?: string } } | null };
const DB_KEYS = new Set<FileKey>(['weapons', 'vehicles', 'items']);

/**
 * §9: an entry without a Chinese name takes the confirmed one from term-names.json (matched ignoring
 * accents, case, punctuation and company endings). Names already in the entry always win.
 */
export function withTermNames<T extends DbEntry>(entries: T[], dir = dataDir()): T[] {
  const terms = new Map(load('term-names', dir).map((t) => [normaliseName(t.en), t]));
  if (!terms.size) return entries;
  return entries.map((e) => {
    if (e.name_zh) return e;
    const t = terms.get(normaliseName(e.name_en));
    return t ? { ...e, name_zh: { value: t.zh, source: t.source } } : e;
  });
}

/** Stories readable on Chinese pages: only those that already have a Chinese headline (§7). */
export function visibleStories(dir = dataDir()) {
  return load('news', dir)
    .filter((s) => s.headline_zhHant && !s.skipped)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
