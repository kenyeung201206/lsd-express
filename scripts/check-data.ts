/**
 * Data checks (run on live data before every build, and on fixtures in unit tests).
 * Exit code 1 = a code/data-format bug. In the robot workflow this runs in safe mode: problems are recorded, the site still publishes.
 */
import { dataDir, load } from '../src/lib/data';
import { FILES, type FileKey } from '../src/lib/schemas';
import { normaliseName } from '../src/lib/text';
import { titleKey } from '../pipeline/pick';
import { sourceHosts } from '../src/lib/guides';

export function checkAll(dir = dataDir()): string[] {
  const errors: string[] = [];
  const get = <K extends FileKey>(k: K) => { try { return load(k, dir); } catch (e) { errors.push(String((e as Error).message)); return null; } };
  for (const k of Object.keys(FILES) as FileKey[]) get(k);
  if (errors.length) return errors;

  // Two stories on the same UTC+8 day must not share a Chinese title (§9).
  const seen = new Map<string, string>();
  for (const s of load('news', dir)) {
    if (!s.headline_zhHant) continue;
    const k = `${new Date(Date.parse(s.publishedAt) + 8 * 3600_000).toISOString().slice(0, 10)}|${titleKey(s.headline_zhHant)}`;
    if (seen.has(k)) errors.push(`news: same-day duplicate Chinese title "${s.headline_zhHant}" (${seen.get(k)} and ${s.id})`);
    else seen.set(k, s.id);
  }

  // One English name must not match two database entries (§9), and ids are unique.
  for (const key of ['weapons', 'vehicles', 'items'] as const) {
    const names = new Map<string, string>(); const ids = new Set<string>();
    for (const e of load(key, dir)) {
      if (ids.has(e.id)) errors.push(`${key}: duplicate id ${e.id}`);
      ids.add(e.id);
      const n = normaliseName(e.name_en);
      if (names.has(n)) errors.push(`${key}: "${e.name_en}" matches existing entry ${names.get(n)}`);
      else names.set(n, e.id);
    }
  }

  // Links between files must resolve.
  const guideIds = new Set(load('guides', dir).map((g) => g.id));
  for (const key of ['weapons', 'vehicles', 'items'] as const)
    for (const e of load(key, dir)) if (e.guideId && !guideIds.has(e.guideId)) errors.push(`${key}/${e.id}: guide "${e.guideId}" does not exist`);

  // Ratings only with a source (§4.2 "performance figures only from a source"), and inside their scale.
  for (const key of ['weapons', 'vehicles', 'items'] as const)
    for (const e of load(key, dir)) {
      if (e.stats.length && !e.statsSource) errors.push(`${key}/${e.id}: has ratings but no statsSource`);
      for (const s of e.stats) if (s.value > s.max) errors.push(`${key}/${e.id}: rating ${s.label_zh} ${s.value} is above ${s.max}`);
    }

  // A gold (special) weapon must point at a real weapon.
  const weaponIds = new Set(load('weapons', dir).map((w) => w.id));
  for (const i of load('items', dir)) {
    if (i.baseWeaponId && !weaponIds.has(i.baseWeaponId)) errors.push(`items/${i.id}: base weapon "${i.baseWeaponId}" does not exist`);
    if (i.kind === 'special-weapon' && !i.baseWeaponId) errors.push(`items/${i.id}: special weapon without baseWeaponId`);
  }

  // Guides (§5): targets exist, "verified" is earned, video timestamps have a video, screenshot keys point at real steps.
  const dbIds = { weapons: weaponIds, vehicles: new Set(load('vehicles', dir).map((v) => v.id)), items: new Set(load('items', dir).map((i) => i.id)) };
  for (const g of load('guides', dir)) {
    for (const t of g.targets) {
      const [base, id] = t.split(':') as [keyof typeof dbIds, string];
      if (!dbIds[base].has(id)) errors.push(`guide ${g.id}: target "${t}" does not exist`);
    }
    if (g.status === 'verified' && !g.confirmedInGame && sourceHosts(g).size < 2)
      errors.push(`guide ${g.id}: "verified" needs two independent sources or confirmedInGame (§5.3)`);
    if (!g.video && g.steps.some((s) => s.videoAt)) errors.push(`guide ${g.id}: step has videoAt but the guide has no video`);
    for (const s of g.screensNeeded) {
      const n = s.key === 'map' ? 0 : Number(s.key.slice(5));
      if (n > g.steps.length) errors.push(`guide ${g.id}: screenshot "${s.key}" has no step`);
    }
  }

  // Guide steps numbered 1..n, map pins point at real steps.
  for (const g of load('guides', dir)) {
    g.steps.forEach((s, i) => { if (s.n !== i + 1) errors.push(`guide ${g.id}: step ${i + 1} is numbered ${s.n}`); });
    for (const p of g.map?.pins ?? []) if (p.n > g.steps.length) errors.push(`guide ${g.id}: map pin ${p.n} has no step`);
    // A pin number is its step number (the page links pin N to step N).
    for (const s of g.steps) if (s.mapPin && s.mapPin !== s.n) errors.push(`guide ${g.id}: step ${s.n} has mapPin ${s.mapPin}; it must be ${s.n}`);
  }

  // Term names: one Chinese name per English name.
  const terms = new Map<string, string>();
  for (const t of load('term-names', dir)) {
    const n = normaliseName(t.en);
    if (terms.has(n) && terms.get(n) !== t.zh) errors.push(`term-names: "${t.en}" has two Chinese names`);
    terms.set(n, t.zh);
  }
  return errors;
}

if (process.argv[1]?.endsWith('check-data.ts')) {
  const errors = checkAll();
  if (errors.length) { console.error(`data check: ${errors.length} problem(s)\n` + errors.map((e) => ' - ' + e).join('\n')); process.exit(1); }
  console.log(`data check OK (${dataDir()})`);
}
