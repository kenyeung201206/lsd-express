/** Formatting and name helpers shared by the site and the robot. All times shown in UTC+8 (§0.5 Rule #4). */

const TZ = 'Asia/Taipei';

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

export function fmtLongDate(d: Date): string {
  return new Intl.DateTimeFormat('zh-TW', { timeZone: TZ, year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(d);
}

export const CONFIDENCE_ZH = { official: '官方', community: '社群', rumour: '傳聞 / 未證實' } as const;
export const LANG_ZH = { 'zh-Hant': '中文來源', 'zh-Hans': '中文來源（簡）', en: '英文來源' } as const;

/**
 * Normalise an English item name for matching (§9): ignore accents, case, punctuation and company endings.
 * "Pegassi S.R.O. Zentorno" and "pegassi zentorno" → "pegassi zentorno".
 */
export function normaliseName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(s\.?\s?r\.?\s?o|s\.?\s?a|ltd|inc|llc|corp(oration)?|co)\b\.?/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Stable 12-hex id from a link (§4.1). FNV-1a 64-bit, no crypto needed. */
export function stableId(link: string): string {
  let h = 0xcbf29ce484222325n;
  const url = link.trim().replace(/#.*$/, '').replace(/[?&](utm_[^=&]+|fbclid)=[^&]*/g, '');
  for (const ch of new TextEncoder().encode(url)) {
    h ^= BigInt(ch);
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0').slice(0, 12);
}

/** Calendar day in UTC+8 (YYYY-MM-DD). */
export const dayUtc8 = (iso: string) => new Date(Date.parse(iso) + 8 * 3600_000).toISOString().slice(0, 10);

export const ITEM_KIND_ZH: Record<string, string> = {
  collectible: '收集品', hidden: '隱藏物品', outfit: '服裝', limited: '限時',
  'special-weapon': '金色武器', 'special-vehicle': '特殊載具', other: '其他',
};
