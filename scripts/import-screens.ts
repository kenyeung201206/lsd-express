/**
 * Add the owner's own in-game screenshots to guides (§5.2: we never take frames from other people's videos).
 *
 *   1. Take the screenshot in-game (PS5: Create button; Xbox: Share button) and copy it to the PC.
 *   2. Name it  <guide-id>--step-3.jpg   (picture for step 3)
 *           or  <guide-id>--map.png      (map picture; then place the pins with /tools/pins/)
 *      and put it in incoming/screens/. `npm run screens -- --list` shows which pictures each guide still needs.
 *   3. npm run screens
 *
 * Makes 640/1280 px WebP copies in public/images/guides/<guide-id>/ (no upscaling; photo metadata such as the
 * console's account name is not copied), attaches them to the step / map in data/guides.json and removes that line
 * from the guide's "screenshots needed" list. Running it again replaces the pictures. Your original files stay put.
 * Env (tests): SCREENS_IN, SCREENS_OUT, SCREENS_URL, DATA_DIR.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { FILES, Image } from '../src/lib/schemas';

const WIDTHS = [640, 1280];
const EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const NAME = /^([a-z0-9-]+)--(map|step-(\d+))$/i;
export const CREDIT = '本站站長遊戲內截圖';

type Guides = z.infer<typeof FILES.guides>;

export interface ScreensResult { imported: string[]; warnings: string[]; stillNeeded: string[] }

export async function importScreens(inDir: string, outDir: string, guidesFile: string, urlBase = '/images/guides', listOnly = false): Promise<ScreensResult> {
  const guides: Guides = FILES.guides.parse(JSON.parse(readFileSync(guidesFile, 'utf8')));
  const files = !listOnly && existsSync(inDir) ? readdirSync(inDir).filter((f) => EXT.has(extname(f).toLowerCase())).sort() : [];
  const imported: string[] = [];
  const warnings: string[] = [];

  for (const file of files) {
    const m = NAME.exec(file.slice(0, -extname(file).length));
    if (!m) { warnings.push(`${file}: name must be <guide-id>--step-N or <guide-id>--map (e.g. bunker--step-2.jpg); skipped`); continue; }
    const [, gid, key, stepNo] = m as unknown as [string, string, string, string | undefined];
    const g = guides.find((x) => x.id === gid!.toLowerCase());
    if (!g) { warnings.push(`${file}: no guide with id "${gid}"; skipped`); continue; }
    const k = key!.toLowerCase();
    const step = stepNo ? g.steps.find((s) => s.n === Number(stepNo)) : undefined;
    if (stepNo && !step) { warnings.push(`${file}: guide "${g.id}" has no step ${stepNo}; skipped`); continue; }

    const src = join(inDir, file);
    const { width = 0 } = await sharp(src).metadata();
    if (width < 1280) warnings.push(`${file}: only ${width}px wide — may look soft (1280px+ recommended)`);
    const dir = join(outDir, g.id);
    mkdirSync(dir, { recursive: true });
    const made: string[] = [];
    for (const w of WIDTHS) {
      if (w > width && w !== WIDTHS[0]) continue; // never upscale (except the smallest size)
      const name = `${k}-${w}.webp`;
      await sharp(src).rotate().resize({ width: Math.min(w, width || w), withoutEnlargement: true }).webp({ quality: 80 }).toFile(join(dir, name));
      made.push(`${urlBase}/${g.id}/${name} ${w}w`);
    }
    const need = g.screensNeeded.find((s) => s.key === k);
    const image = Image.parse({
      src: made[made.length - 1]!.split(' ')[0],
      srcset: made.join(', '),
      alt_zh: need?.what_zh ?? (k === 'map' ? `${g.title_zh}：地圖` : `${g.title_zh}：第 ${stepNo} 步畫面`),
      credit: CREDIT,
    });
    if (k === 'map') g.map = { image, pins: g.map?.pins ?? [] }; // keep pins already placed
    else step!.image = image;
    g.screensNeeded = g.screensNeeded.filter((s) => s.key !== k);
    imported.push(`${g.id} ${k}`);
  }

  if (imported.length) writeFileSync(guidesFile, JSON.stringify(guides, null, 2) + '\n');
  const stillNeeded = guides.flatMap((g) => g.screensNeeded.map((s) => `${g.id}--${s.key}：${s.what_zh}`));
  for (const g of guides) if (g.map && !g.map.pins.length) warnings.push(`${g.id}: map has no pins yet → open /tools/pins/?g=${g.id}`);
  return { imported, warnings, stillNeeded };
}

if (process.argv[1]?.endsWith('import-screens.ts')) {
  const dataDir = process.env.DATA_DIR ?? 'data';
  const run = importScreens(process.env.SCREENS_IN ?? 'incoming/screens', process.env.SCREENS_OUT ?? 'public/images/guides', join(dataDir, 'guides.json'), process.env.SCREENS_URL ?? '/images/guides', process.argv.includes('--list'));
  run.then(({ imported, warnings, stillNeeded }) => {
    if (!process.argv.includes('--list')) {
      for (const w of warnings) console.warn('⚠ ' + w);
      console.log(`imported ${imported.length} screenshot(s)${imported.length ? ': ' + imported.join(', ') : ''}`);
    }
    console.log(stillNeeded.length ? `\nStill needed (save as incoming/screens/<name>.jpg):\n${stillNeeded.map((s) => '  ' + s).join('\n')}` : '\nNo screenshots needed right now.');
  }).catch((e) => { console.error(e); process.exit(1); });
}
