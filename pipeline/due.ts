/**
 * "Due" check (§9): GitHub often delays or drops scheduled runs. Backup schedules call this first and only run the
 * robot when the paper is 100+ minutes old. Writes `due=true|false` to $GITHUB_OUTPUT.
 */
import { appendFileSync } from 'node:fs';
import { load } from '../src/lib/data';

export function isDue(lastUpdated: string | null, now: Date, minutes = 100): boolean {
  if (!lastUpdated) return true;
  return now.getTime() - Date.parse(lastUpdated) >= minutes * 60_000;
}

if (process.argv[1]?.endsWith('due.ts')) {
  const meta = load('meta');
  const force = process.env.FORCE === 'true';
  const due = force || isDue(meta.lastUpdated, new Date());
  console.log(`last update: ${meta.lastUpdated ?? 'never'} → due=${due}${force ? ' (forced)' : ''}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `due=${due}\n`);
}
