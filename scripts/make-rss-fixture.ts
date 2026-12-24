// Dev helper: trim a saved real feed to a small fixture (titles, links, dates only). Usage: tsx scripts/make-rss-fixture.ts in.xml out.xml [gtaCount] [otherCount]
import { readFileSync, writeFileSync } from 'node:fs';
import { parseRss } from '../pipeline/parse';
const [inp, out, g = '4', o = '2'] = process.argv.slice(2);
const items = parseRss(readFileSync(inp!, 'utf8'));
const isG = (t: string) => /GTA|俠盜獵車手/.test(t);
const chosen = [...items.filter((i) => isG(i.title)).slice(0, +g), ...items.filter((i) => !isG(i.title)).slice(0, +o)];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(out!, `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>fixture</title>\n${chosen.map((i) =>
  `  <item>\n    <title>${esc(i.title)}</title>\n    <link>${esc(i.link)}</link>\n    <pubDate>${i.publishedAt ? new Date(i.publishedAt).toUTCString() : ''}</pubDate>\n    <description>(trimmed)</description>\n  </item>`).join('\n')}\n</channel></rss>\n`);
console.log(`${out}: ${chosen.length} items`);
