/**
 * Update-volume report from data/runs.json (§4.4): new items per source per day, and daytime runs (09:00–24:00 UTC+8)
 * that added fewer than 3 stories. Three such runs in a row = treat as a bug in search/selection, not "no news".
 * Usage: npm run volume [days]
 */
import { load } from '../src/lib/data';
import type { z } from 'zod';
import type { RunLog } from '../src/lib/schemas';

type Run = z.infer<typeof RunLog>;
const hourUtc8 = (iso: string) => (new Date(iso).getUTCHours() + 8) % 24;

export function volumeReport(runs: Run[], days: number, now = new Date()) {
  const since = now.getTime() - days * 86400_000;
  const recent = runs.filter((r) => Date.parse(r.at) >= since);
  const perSource: Record<string, { fresh: number; gta: number; errors: number }> = {};
  for (const r of recent) for (const [id, s] of Object.entries(r.sources)) {
    const p = (perSource[id] ??= { fresh: 0, gta: 0, errors: 0 });
    p.fresh += s.fresh; p.gta += s.gta; if (s.error) p.errors++;
  }
  const daytime = recent.filter((r) => hourUtc8(r.at) >= 9);
  let streak = 0, worstStreak = 0;
  for (const r of daytime) { streak = r.added < 3 ? streak + 1 : 0; worstStreak = Math.max(worstStreak, streak); }
  const added = recent.reduce((a, r) => a + r.added, 0);
  return { runs: recent.length, added, perDay: recent.length ? added / days : 0, perSource, lowDaytimeRuns: daytime.filter((r) => r.added < 3).length, daytimeRuns: daytime.length, worstLowStreak: worstStreak };
}

if (process.argv[1]?.endsWith('volume.ts')) {
  const days = Number(process.argv[2] ?? 7);
  const r = volumeReport(load('runs'), days);
  console.log(`last ${days} day(s): ${r.runs} runs, ${r.added} stories added (${r.perDay.toFixed(1)}/day)`);
  for (const [id, s] of Object.entries(r.perSource)) console.log(`  ${id.padEnd(14)} new GTA VI items: ${s.fresh}${s.errors ? `, failed runs: ${s.errors}` : ''}`);
  console.log(`daytime runs with < 3 new stories: ${r.lowDaytimeRuns} of ${r.daytimeRuns} (longest streak ${r.worstLowStreak})`);
  if (r.worstLowStreak >= 3) console.log('⚠ 3+ low daytime runs in a row: check sources and selection (§4.4)');
}
