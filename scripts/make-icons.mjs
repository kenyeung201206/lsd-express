// Renders the PWA icons from our own artwork (no Rockstar marks). Run: npm run icons
import sharp from 'sharp';
const art = (pad) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#0b0a12"/>
<g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
<rect x="56" y="392" width="400" height="22" fill="#ff3ea5"/><rect x="56" y="424" width="400" height="8" fill="#19e6d4"/>
<text x="256" y="340" text-anchor="middle" font-family="Microsoft JhengHei, Noto Serif TC, PMingLiU, serif" font-weight="900" font-size="300" fill="#ffffff">洛</text>
</g></svg>`);
for (const [name, size, pad] of [['icon-180', 180, 24], ['icon-192', 192, 24], ['icon-512', 512, 24], ['icon-maskable-512', 512, 80]]) {
  await sharp(art(pad)).resize(size, size).png().toFile(`public/icons/${name}.png`);
  console.log('wrote public/icons/' + name + '.png');
}
