import { z } from 'zod';

/** Games this site can cover. Only gta6 is live today; gta6-online is ready for when it exists. */
export const Game = z.enum(['gta6', 'gta6-online']);
export const Confidence = z.enum(['official', 'community', 'rumour']);
export const Lang = z.enum(['zh-Hant', 'zh-Hans', 'en']);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/, 'ISO datetime');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

export const Source = z.object({
  name: z.string().min(1),
  url: z.url(),
  note: z.string().optional(), // e.g. "影片 03:12–05:40" or post floor
});

export const Image = z.object({
  src: z.string().min(1), // path under /images/... (we never hot-link Rockstar)
  alt_zh: z.string().min(1),
  credit: z.string().min(1),
  creditUrl: z.url().optional(),
  /** Resized copies, e.g. "/images/x-640.webp 640w, /images/x-1280.webp 1280w" (made by the import scripts). */
  srcset: z.string().optional(),
});

/* ---------- 4.1 News story ---------- */
export const Story = z.object({
  id: z.string().regex(/^[0-9a-f]{12}$/),
  sourceId: z.string(),
  sourceName: z.string(),
  sourceUrl: z.url(),
  lang_orig: Lang,
  title_orig: z.string().min(1),
  headline_zhHant: z.string().nullable(), // null → hidden on Chinese pages until the writer adds it
  summary_zhHant: z.string().nullable(),
  category: z.enum(['news', 'update', 'guide', 'rumour', 'video', 'other']),
  game: Game,
  tags: z.array(z.string()).default([]),
  importance: z.number().int().min(1).max(5), // shown as wanted stars
  confidence: Confidence,
  publishedAt: isoDate,
  firstSeenAt: isoDate,
  relatedIds: z.array(z.string()).default([]),
  media: Image.optional(),
  skipped: z.boolean().default(false), // writer judged it not useful (§4.4) → never shown
});

/* ---------- 4.2 Databases ---------- */
const NameZh = z.object({ value: z.string().min(1), source: Source }).nullable(); // null → show English, listed for owner
/** A Chinese name seen in a source we can't use as-is (e.g. 简中 only). Never shown as the name; listed for the owner to confirm. */
const NameHint = z.object({ value: z.string().min(1), lang: Lang, source: Source }).nullable().default(null);
/** In-game menu ratings, only from a source (e.g. 傷害 4.2 / 10). */
export const Stat = z.object({ label_zh: z.string().min(1), value: z.number().min(0), max: z.number().positive().default(10) });

const DbBase = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name_en: z.string().min(1),
  name_zh: NameZh,
  name_hint: NameHint,
  game: Game,
  howToGet_zh: z.string().nullable(),
  notes_zh: z.string().nullable().default(null),
  guideId: z.string().nullable().default(null),
  images: z.array(Image).default([]),
  sources: z.array(Source).min(1, 'every entry needs a source'),
  lastVerified: day,
  confidence: Confidence,
  stats: z.array(Stat).default([]),
  statsSource: Source.nullable().default(null), // required when stats exist (check-data)
});

export const Weapon = DbBase.extend({
  class_zh: z.string().nullable(),
  class_en: z.string().nullable().default(null),
  price: z.string().nullable(), // as printed in-game, e.g. "$12,500"
  where_zh: z.string().nullable(),
  requirement_zh: z.string().nullable(),
  upgrades_zh: z.array(z.string()).default([]),
});

export const Vehicle = DbBase.extend({
  class_zh: z.string().nullable(),
  class_en: z.string().nullable().default(null),
  manufacturer: z.string().nullable(),
  price: z.string().nullable(),
  where_zh: z.string().nullable(),
  topSpeed: z.object({ value: z.string(), source: Source }).nullable().default(null), // only with a source
});

export const Item = DbBase.extend({
  kind: z.enum(['collectible', 'hidden', 'outfit', 'limited', 'special-weapon', 'special-vehicle', 'other']),
  limited: z.object({ from: day, to: day }).nullable().default(null),
  baseWeaponId: z.string().nullable().default(null), // special-weapon: the weapons.json entry it is based on
  price: z.string().nullable().default(null),
});

/* ---------- 4.3 Guide ---------- */
export const GuideStep = z.object({
  n: z.number().int().positive(),
  text_zh: z.string().min(1),
  image: Image.optional(),
  mapPin: z.number().int().positive().optional(),
  tip: z.string().optional(),
  warning: z.string().optional(),
  videoAt: z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/).optional(),
});

/** A picture the owner should capture in-game (§5.2). key: "map" or "step-N"; `npm run screens` fills it in. */
export const ScreenNeeded = z.object({ key: z.string().regex(/^(map|step-\d+)$/), what_zh: z.string().min(1) });
/** Database entry a guide is about: "weapons:id" / "vehicles:id" / "items:id". */
export const GuideTarget = z.string().regex(/^(weapons|vehicles|items):[a-z0-9-]+$/);

export const Guide = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title_zh: z.string().min(1),
  targets: z.array(GuideTarget).default([]),
  game: Game,
  spoiler: z.boolean().default(false),
  requirements_zh: z.array(z.string()).default([]),
  reward_zh: z.string(),
  cost: z.string().nullable(),
  time_zh: z.string().nullable(),
  difficulty: z.number().int().min(1).max(5),
  steps: z.array(GuideStep).min(1),
  map: z.object({ image: Image, pins: z.array(z.object({ n: z.number().int(), x: z.number().min(0).max(100), y: z.number().min(0).max(100) })) }).optional(),
  /** Extra reference sections, e.g. the list of all endings. Facts only, in our own words. */
  extra: z.array(z.object({ title_zh: z.string().min(1), items_zh: z.array(z.string().min(1)).min(1) })).default([]),
  mistakes_zh: z.array(z.string()).default([]),
  ifMissing_zh: z.array(z.string()).default([]),
  video: z.object({ youtubeId: z.string().regex(/^[\w-]{11}$/), creator: z.string(), url: z.url() }).optional(),
  sources: z.array(Source).min(1),
  lastVerified: day,
  status: z.enum(['verified', 'needs-check', 'outdated']),
  /** Owner played it through on this day (§5.3: verified = two independent sources, or the owner confirms in-game). */
  confirmedInGame: day.nullable().default(null),
  /** What still has to be checked in-game (needs-check guides, §5.2). */
  toCheck_zh: z.array(z.string()).default([]),
  screensNeeded: z.array(ScreenNeeded).default([]),
});

/* ---------- Video (§8) ---------- */
export const Video = z.object({
  id: z.string().regex(/^[\w-]{11}$/),
  title_orig: z.string(),
  channel: z.string(),
  channelUrl: z.url(),
  publishedAt: isoDate,
  fetchedAt: isoDate, // YouTube API data must be refreshed or dropped within 30 days
  summary_zhHant: z.string().nullable(),
  guideProposed: z.boolean().default(false),
  /** The creator's own text, saved by the robot from the YouTube API (§5.2: the cloud can't load youtube.com). */
  description: z.string().default(''),
  /** Chapters parsed from the description ("03:12 拿鑰匙"); a guide step links to one with videoAt. */
  chapters: z.array(z.object({ at: z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/), title: z.string() })).default([]),
});

/* ---------- Names (§7, Rule #3) ---------- */
export const TermName = z.object({ en: z.string().min(1), zh: z.string().min(1), source: Source });

/* ---------- Banners (official images added by hand; §LEGAL) ---------- */
export const Banner = Image.extend({
  creditUrl: z.url(),
  /** Resized copies made by scripts/import-banners.ts, e.g. "/images/banners/x-640.webp 640w, …". */
  srcset: z.string().optional(),
  /** File name in incoming/official/ it came from (so re-imports replace, not duplicate). */
  original: z.string().optional(),
});

/* ---------- Robot bookkeeping (§9) ---------- */
export const Meta = z.object({ lastUpdated: isoDate.nullable(), lastRunOk: z.boolean(), newThisRun: z.number().int() });
export const Problem = z.object({
  id: z.string(),
  firstSeen: isoDate,
  lastSeen: isoDate,
  count: z.number().int(),
  step: z.string(),
  error: z.string(),
  status: z.enum(['open', 'fixed', 'needs-owner']),
});

/**
 * First-seen ledger per source: id → ISO time first seen, or "baseline" (was already there the first time we read
 * the source; never published). Lets dateless sources (forum lists, 3DM) count only genuinely new posts.
 */
export const Seen = z.record(z.string(), z.record(z.string(), z.union([isoDate, z.literal('baseline')])));

/** One line per robot run (§4.4: measure volume before promising it). */
export const RunLog = z.object({
  at: isoDate,
  sources: z.record(z.string(), z.object({ items: z.number().int(), gta: z.number().int(), fresh: z.number().int(), error: z.string().optional() })),
  added: z.number().int(),
});

/** What the guide writer (docs/GUIDE-WRITER.md) could turn into a picture + text guide next. Never shown on the site. */
export const GuideQueueItem = z.object({
  kind: z.enum(['story', 'entry', 'video']),
  ref: z.string(), // story id, "items:id" style database ref, or YouTube id
  title: z.string(),
  url: z.string(), // source page, or our database page for entries
  why: z.string(),
  score: z.number(), // higher = do sooner
});

/** What the writer (cloud routine) should write next: stories without a Chinese summary. Never shown on the site. */
export const QueueItem = z.object({
  id: z.string(),
  sourceName: z.string(),
  sourceUrl: z.url(),
  lang_orig: Lang,
  title_orig: z.string(),
  headline_zhHant: z.string().nullable(),
  brief: z.string(), // the source's own teaser, for orientation only — never copied into a summary
  category: Story.shape.category,
  confidence: Confidence,
});

/** A write-up the writer pushes in data/writeups/*.json (§3). Applied by scripts/apply-writeups.ts. */
export const Writeup = z.object({
  id: z.string().regex(/^[0-9a-f]{12}$/),
  headline_zhHant: z.string().min(4).max(60).optional(),
  summary_zhHant: z.string().min(1).max(220).refine((s) => !/https?:\/\//.test(s), 'no links in summaries'),
  category: Story.shape.category.optional(),
  confidence: Confidence.optional(),
  importance: z.number().int().min(1).max(5).optional(),
  tags: z.array(z.string()).max(6).optional(),
  skip: z.boolean().optional(), // writer judged it useless (§4.4) → hidden
}).refine((w) => w.skip || w.summary_zhHant.length >= 10, { message: 'summary must be at least 10 characters (unless skip)', path: ['summary_zhHant'] });

export type Story = z.infer<typeof Story>;
export type Weapon = z.infer<typeof Weapon>;
export type Vehicle = z.infer<typeof Vehicle>;
export type Item = z.infer<typeof Item>;
export type Guide = z.infer<typeof Guide>;
export type Video = z.infer<typeof Video>;
export type TermName = z.infer<typeof TermName>;
export type Banner = z.infer<typeof Banner>;
export type Meta = z.infer<typeof Meta>;
export type Problem = z.infer<typeof Problem>;

export const FILES = {
  news: z.array(Story),
  weapons: z.array(Weapon),
  vehicles: z.array(Vehicle),
  items: z.array(Item),
  guides: z.array(Guide),
  videos: z.array(Video),
  'term-names': z.array(TermName),
  banners: z.array(Banner),
  meta: Meta,
  problems: z.array(Problem),
  seen: Seen,
  runs: z.array(RunLog),
  'writer-queue': z.array(QueueItem),
  'guide-queue': z.array(GuideQueueItem),
} as const;
export type FileKey = keyof typeof FILES;
