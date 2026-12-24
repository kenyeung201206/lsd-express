/**
 * Sources the robot may read automatically. Each one passed the robots.txt / AI-bot check in docs/SOURCES.md.
 * Anything not listed here (Rockstar, PTT, Bilibili …) is manual-link only. Do not add a source without updating SOURCES.md.
 */
export interface SourceDef {
  id: string;
  name: string;
  kind: 'rss' | 'bahamut-board' | '3dm-list';
  url: string;
  lang: 'zh-Hant' | 'zh-Hans';
  /** Default confidence for stories from this source. */
  confidence: 'official' | 'community';
  /** The source's list has no publish time: the first-seen ledger decides what is new. */
  dateless?: boolean;
}

export const SOURCES: SourceDef[] = [
  { id: '4gamers', name: '4Gamers', kind: 'rss', url: 'https://www.4gamers.com.tw/rss/latest-news', lang: 'zh-Hant', confidence: 'community' },
  { id: 'gnn', name: '巴哈姆特 GNN', kind: 'rss', url: 'https://gnn.gamer.com.tw/rss.xml', lang: 'zh-Hant', confidence: 'community' },
  { id: 'bahamut-4737', name: '巴哈姆特 俠盜獵車手系列 哈啦板', kind: 'bahamut-board', url: 'https://forum.gamer.com.tw/B.php?bsn=4737', lang: 'zh-Hant', confidence: 'community', dateless: true },
  { id: '3dm', name: '3DM', kind: '3dm-list', url: 'https://www.3dmgame.com/games/gta6/', lang: 'zh-Hans', confidence: 'community', dateless: true },
];

/** Honest identification; no browser pretending. */
export const USER_AGENT = 'lsd-express-robot/0.1 (non-commercial GTA fan site; reads public RSS/HTML pages on a ~2-hour schedule, 2 s between requests)';
export const DELAY_MS = 2000;
