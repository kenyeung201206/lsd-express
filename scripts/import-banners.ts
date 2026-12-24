/**
 * Import official images you saved by hand into the rotating banner.
 *
 *   1. Save images (jpg/png/webp) into incoming/official/
 *   2. Edit incoming/official/credits.json (where each image came from + a Chinese description)
 *   3. npm run banners
 *
 * Makes 640/1280/1920 px WebP copies in public/images/banners/ (phones download the small one) and rewrites data/banners.json.
 * The robot never downloads Rockstar images: rockstargames.com blocks ClaudeBot (docs/SOURCES.md).
 * Env (tests): BANNER_IN, BANNER_OUT, BANNER_DATA override the folders.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { Banner } from '../src/lib/schemas';

const WIDTHS = [640, 1280, 1920];
const EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const Credits = z.object({
  default: z.object({ credit: z.string().min(1), creditUrl: z.url() }),
  files: z.record(z.string(), z.object({ alt_zh: z.string().min(1), credit: z.string().optional(), creditUrl: z.url().optional() })).default({}),
});

export async function importBanners(inDir: string, outDir: string, dataFile: string, urlBase = '/images/banners') {
  const credits = Credits.parse(JSON.parse(readFileSync(join(inDir, 'credits.json'), 'utf8')));
  const files = readdirSync(inDir).filter((f) => EXT.has(extname(f).toLowerCase())).sort();
  mkdirSync(outDir, { recursive: true });
  const banners: z.infer<typeof Banner>[] = [];
  const warnings: string[] = [];

  for (const file of files) {
    const meta = credits.files[file];
    if (!meta) warnings.push(`${file}: no entry in credits.json → generic Chinese description used; please add one`);
    const slug = basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'banner';
    const img = sharp(join(inDir, file));
    const { width = 0 } = await img.metadata();
    if (width < 1280) warnings.push(`${file}: only ${width}px wide — will look soft on big screens (1920px+ recommended)`);
    const made: string[] = [];
    for (const w of WIDTHS) {
      if (w > width && w !== WIDTHS[0]) continue; // never upscale (except the smallest size)
      const name = `${slug}-${w}.webp`;
      await sharp(join(inDir, file)).rotate().resize({ width: w, height: Math.round((w * 9) / 16), fit: 'cover', position: 'attention' })
        .webp({ quality: 78 }).toFile(join(outDir, name));
      made.push(`${urlBase}/${name} ${w}w`);
    }
    banners.push(Banner.parse({
      src: made[made.length - 1]!.split(' ')[0],
      srcset: made.join(', '),
      alt_zh: meta?.alt_zh ?? '《俠盜獵車手》官方遊戲截圖',
      credit: meta?.credit ?? credits.default.credit,
      creditUrl: meta?.creditUrl ?? credits.default.creditUrl,
      original: file,
    }));
  }
  writeFileSync(dataFile, JSON.stringify(banners, null, 2) + '\n');
  return { count: banners.length, warnings };
}

if (process.argv[1]?.endsWith('import-banners.ts')) {
  const inDir = process.env.BANNER_IN ?? 'incoming/official';
  if (!existsSync(join(inDir, 'credits.json'))) { console.error(`missing ${inDir}/credits.json`); process.exit(1); }
  importBanners(inDir, process.env.BANNER_OUT ?? 'public/images/banners', process.env.BANNER_DATA ?? 'data/banners.json', process.env.BANNER_URL ?? '/images/banners')
    .then(({ count, warnings }) => {
      for (const w of warnings) console.warn('⚠ ' + w);
      console.log(`imported ${count} banner image(s) → ${process.env.BANNER_DATA ?? 'data/banners.json'}`);
    })
    .catch((e) => { console.error(e); process.exit(1); });
}
