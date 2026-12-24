// Dev helper: trim a saved Bahamut board page to a small fixture (2 pinned + 7 normal rows, usernames removed).
// Usage: tsx scripts/make-board-fixture.ts saved.html tests/fixtures/rss/bahamut-4737.html
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out] = process.argv.slice(2);
const rows = readFileSync(inp!, 'utf8').split('<tr class="b-list__row ').slice(1).map((r) => '<tr class="b-list__row ' + r.split('</tr>')[0] + '</tr>');
const sticky = rows.filter((r) => r.includes("b-list__row--sticky")).slice(0, 4);
const normal = rows.filter((r) => !r.includes('b-list__row--sticky')).slice(0, 7);
writeFileSync(out!, ('<table>' + [...sticky, ...normal].join('\n') + '</table>\n')
  .replace(/home\.gamer\.com\.tw\/[\w.-]+/g, 'home.gamer.com.tw/testuser').replace(/data-thumbnail="[^"]*"/g, 'data-thumbnail=""'));
console.log(`${out}: ${sticky.length} pinned + ${normal.length} normal rows`);
