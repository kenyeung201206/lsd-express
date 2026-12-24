// Makes 3 obviously-fake test images (labelled 測試) for banner tests. Usage: node scripts/make-test-banners.mjs <dir>
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
const dir = process.argv[2];
const colors = [['#ff3ea5', '#3b0f4f'], ['#19e6d4', '#0c2a40'], ['#ffb347', '#5a1b2a']];
const files = {};
for (const [i, [a, b]] of colors.entries()) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><text x="800" y="500" font-size="160" text-anchor="middle" fill="#fff" font-family="Microsoft JhengHei, sans-serif" font-weight="900">測試圖 ${i + 1}</text></svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toFile(`${dir}/test-${i + 1}.jpg`);
  files[`test-${i + 1}.jpg`] = { alt_zh: `測試用橫幅圖片 ${i + 1}（非遊戲畫面）`, credit: `測試圖片 ${i + 1}（非官方）` };
}
writeFileSync(`${dir}/credits.json`, JSON.stringify({ default: { credit: '測試', creditUrl: 'https://example.com/test-credit' }, files }, null, 2));
console.log('made 3 test images in ' + dir);
