/**
 * Chapters from a YouTube description (§5.2): lines like "03:12 拿鑰匙", "1:02:05 - 最終戰", "【05:40】開保險箱".
 * YouTube itself only treats a list starting at 0:00 as chapters; we accept any timestamps, in order, deduplicated.
 */
export function parseChapters(description: string): { at: string; title: string }[] {
  const out: { at: string; title: string }[] = [];
  let last = -1;
  for (const raw of description.split(/\r?\n/)) {
    const m = /^\s*[【\[(（]?\s*((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[】\])）]?\s*[-–—:：|｜]?\s*(.+?)\s*$/.exec(raw);
    if (!m) continue;
    const [, at, title] = m as unknown as [string, string, string];
    const secs = at.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
    if (secs <= last || !title) continue; // keep increasing times only
    last = secs;
    const parts = at.split(':');
    const norm = parts.length === 3 ? `${Number(parts[0])}:${parts[1]}:${parts[2]}` : `${Number(parts[0])}:${parts[1]}`;
    out.push({ at: norm, title });
  }
  return out;
}
