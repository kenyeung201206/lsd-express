/**
 * The update robot: fetch → parse → GTA VI filter → first-seen ledger → dedupe → pick → write data/*.json.
 * Safe mode (§9): one broken source never blocks the others; failures go to data/problems.json and the run still publishes.
 * Usage: npm run robot   (DATA_DIR=... to write elsewhere, ROBOT_OFFLINE=dir to read saved pages instead of the web)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { FILES, type Problem, type Story } from '../src/lib/schemas';
import { dataDir, load } from '../src/lib/data';
import { parse3dmList, parseBahamutBoard, parseRss, type RawItem } from './parse';
import { isGta6, pick, toStory } from './pick';
import { DELAY_MS, SOURCES, USER_AGENT, type SourceDef } from './sources';
import { applyWriteups } from '../scripts/apply-writeups';
import { buildGuideQueue } from './guide-queue';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const KEEP_DAYS = 60;
const LEDGER_DAYS = 45;
const MAX_RUNS_LOGGED = 1000;

const fileExt = (src: SourceDef) => (src.kind === 'rss' ? 'xml' : 'html');

async function fetchText(src: SourceDef): Promise<string> {
  const offline = process.env.ROBOT_OFFLINE;
  if (offline) return readFileSync(join(offline, `${src.id}.${fileExt(src)}`), 'utf8');
  const res = await fetch(src.url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/xml, text/html;q=0.9' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${src.url}`);
  const text = await res.text();
  // A site that starts refusing often answers 200 with a challenge page: stop, don't push through (Rule #2).
  if (/Just a moment\.\.\.|cf-challenge|captcha/i.test(text.slice(0, 3000))) throw new Error(`bot check page from ${src.url}; source must be reviewed by the owner`);
  return text;
}

export function parseSource(src: SourceDef, text: string): RawItem[] {
  switch (src.kind) {
    case 'rss': return parseRss(text);
    case 'bahamut-board': return parseBahamutBoard(text, new URL(src.url).searchParams.get('bsn') ?? '');
    case '3dm-list': return parse3dmList(text);
  }
}

function recordProblem(problems: Problem[], step: string, err: unknown, nowIso: string) {
  const error = String(err instanceof Error ? err.message : err).split('\n').slice(0, 5).join('\n');
  const id = `${step}:${error.slice(0, 60)}`;
  const p = problems.find((x) => x.id === id && x.status !== 'fixed');
  if (p) { p.lastSeen = nowIso; p.count++; }
  else problems.push({ id, firstSeen: nowIso, lastSeen: nowIso, count: 1, step, error, status: 'open' });
}

function write(dir: string, key: keyof typeof FILES, value: unknown) {
  const parsed = FILES[key].parse(value); // never write data that wouldn't validate
  writeFileSync(join(dir, `${key}.json`), JSON.stringify(parsed, null, 2) + '\n');
}

/** Items older than ~a month by their URL month (dateless lists) are not news any more. */
function tooOldByMonth(item: RawItem, now: Date): boolean {
  if (!item.month) return false;
  const y = Number(item.month.slice(0, 4)), m = Number(item.month.slice(4, 6));
  return (now.getUTCFullYear() * 12 + now.getUTCMonth() + 1) - (y * 12 + m) > 1;
}

export async function runRobot(now = new Date()): Promise<{ added: Story[]; failures: number }> {
  const dir = dataDir();
  const nowIso = now.toISOString();
  const existing = load('news', dir);
  const problems = load('problems', dir);
  const seen = load('seen', dir);
  const runs = load('runs', dir);
  const briefs = new Map<string, string>();
  const candidates: Story[] = [];
  const runLog: z.infer<typeof FILES.runs>[number] = { at: nowIso, sources: {}, added: 0 };
  let failures = 0;

  for (const [i, src] of SOURCES.entries()) {
    if (i > 0 && !process.env.ROBOT_OFFLINE) await sleep(DELAY_MS);
    try {
      const items = parseSource(src, await fetchText(src));
      if (items.length === 0) throw new Error(`parsed 0 items from ${src.url} (page layout changed?)`);
      const mine = items.filter((it) => isGta6(it, src) && !tooOldByMonth(it, now));
      const ledger = (seen[src.id] ??= {});
      const firstRead = Object.keys(ledger).length === 0;
      let fresh = 0;
      for (const it of mine) {
        const story0 = toStory(it, src, nowIso);
        const first = ledger[story0.id];
        if (first === undefined) ledger[story0.id] = firstRead && src.dateless ? 'baseline' : nowIso;
        const firstSeen = ledger[story0.id]!;
        if (firstSeen === 'baseline') continue; // was already there the first time we read this dateless source
        fresh++;
        candidates.push(first === undefined ? story0 : toStory(it, src, nowIso, firstSeen));
        if (it.brief) briefs.set(story0.id, it.brief);
      }
      runLog.sources[src.id] = { items: items.length, gta: mine.length, fresh };
      console.log(`${src.id}: ${items.length} items, ${mine.length} about GTA VI${firstRead && src.dateless ? ' (first read: recorded as baseline, nothing published)' : ''}`);
    } catch (err) {
      failures++;
      const msg = err instanceof Error ? err.message : String(err);
      runLog.sources[src.id] = { items: 0, gta: 0, fresh: 0, error: msg.slice(0, 200) };
      console.error(`${src.id}: FAILED — ${msg}`);
      recordProblem(problems, `fetch:${src.id}`, err, nowIso);
    }
  }

  const added = pick(candidates, existing, nowIso);
  runLog.added = added.length;
  const cutoff = now.getTime() - KEEP_DAYS * 86400_000;
  let news = [...added, ...existing].filter((s) => Date.parse(s.publishedAt) >= cutoff).slice(0, 1000);

  // Prune the ledger (but never drop baseline marks of items still listed).
  const ledgerCut = now.getTime() - LEDGER_DAYS * 86400_000;
  for (const led of Object.values(seen)) for (const [id, t] of Object.entries(led)) if (t !== 'baseline' && Date.parse(t) < ledgerCut) delete led[id];

  write(dir, 'news', news);
  // Write-ups pushed by the writer since the last run.
  const applied = applyWriteups(dir);
  if (applied.applied) console.log(`applied ${applied.applied} write-up(s)`);
  for (const p of applied.problems) recordProblem(problems, 'writeups', p, nowIso);
  news = load('news', dir);

  // Writer queue: visible stories that still need a Chinese summary, newest first.
  const queue = news.filter((s) => !s.summary_zhHant && !s.skipped).slice(0, 40).map((s) => ({
    id: s.id, sourceName: s.sourceName, sourceUrl: s.sourceUrl, lang_orig: s.lang_orig, title_orig: s.title_orig,
    headline_zhHant: s.headline_zhHant, brief: briefs.get(s.id) ?? '', category: s.category, confidence: s.confidence,
  }));

  write(dir, 'writer-queue', queue);
  write(dir, 'guide-queue', buildGuideQueue(dir));
  write(dir, 'seen', seen);
  write(dir, 'runs', [...runs, runLog].slice(-MAX_RUNS_LOGGED));
  write(dir, 'problems', problems);
  write(dir, 'meta', { lastUpdated: nowIso, lastRunOk: failures === 0, newThisRun: added.length });
  console.log(`added ${added.length} new stories (${failures} source failures); writer queue: ${queue.length}`);
  for (const s of added) console.log(`  + [${s.category}] ${s.headline_zhHant ?? s.title_orig}`);
  return { added, failures };
}

if (process.argv[1]?.endsWith('run.ts')) {
  runRobot().then(({ failures }) => { if (failures === SOURCES.length) process.exit(1); }).catch((e) => { console.error(e); process.exit(1); });
}
