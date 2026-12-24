import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { importBanners } from '../../scripts/import-banners';
import { Banner } from '../../src/lib/schemas';

describe('import-banners', () => {
  it('makes phone/desktop sizes without upscaling, keeps credits, warns about missing descriptions', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'banners-'));
    const inDir = join(dir, 'in'); const outDir = join(dir, 'out'); const data = join(dir, 'banners.json');
    (await import('node:fs')).mkdirSync(inDir);
    await sharp({ create: { width: 2400, height: 1350, channels: 3, background: '#ff3ea5' } }).jpeg().toFile(join(inDir, 'Big Shot.jpg'));
    await sharp({ create: { width: 1000, height: 600, channels: 3, background: '#19e6d4' } }).png().toFile(join(inDir, 'small.png'));
    writeFileSync(join(inDir, 'credits.json'), JSON.stringify({
      default: { credit: '© Test', creditUrl: 'https://example.com/default' },
      files: { 'Big Shot.jpg': { alt_zh: '測試大圖', creditUrl: 'https://example.com/big' } },
    }));
    const r = await importBanners(inDir, outDir, data);
    expect(r.count).toBe(2);
    expect(r.warnings.some((w) => w.includes('small.png') && w.includes('credits.json'))).toBe(true);
    expect(readdirSync(outDir).sort()).toEqual(['big-shot-1280.webp', 'big-shot-1920.webp', 'big-shot-640.webp', 'small-640.webp']);
    const out = JSON.parse(readFileSync(data, 'utf8')).map((b: unknown) => Banner.parse(b));
    expect(out[0]).toMatchObject({ alt_zh: '測試大圖', credit: '© Test', creditUrl: 'https://example.com/big', src: '/images/banners/big-shot-1920.webp' });
    expect(out[0].srcset).toContain('640w');
    const meta = await sharp(join(outDir, 'big-shot-640.webp')).metadata();
    expect([meta.width, meta.height]).toEqual([640, 360]); // cropped to 16:9
  });
});
