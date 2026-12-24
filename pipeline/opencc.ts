import * as OpenCC from 'opencc-js';

/** 简体 → 繁體 with Taiwan phrases (视频→影片, 软件→軟體). Used for Simplified-Chinese sources. */
export const toTraditional: (s: string) => string = OpenCC.Converter({ from: 'cn', to: 'twp' });
/** 繁體 (Taiwan) → 简体 for the 简中 pages (§7, later phase). */
export const toSimplified: (s: string) => string = OpenCC.Converter({ from: 'twp', to: 'cn' });
