# Sources — checked 2026-12-04 (UTC+8)

Robot sources live in `pipeline/sources.ts`. Measure volume any time with `npm run volume`.

Decision values: **use** (robot reads it automatically) · **manual** (link only, a human opens it) · **reject**.
Robot rules: one request per 2 s per site, identify honestly, stop and report if a site starts refusing.

## Used

| Source | URL | Access | robots.txt / AI-bot rules | Lang | Volume measured | Decision |
|---|---|---|---|---|---|---|
| 4Gamers (TW) | https://www.4gamers.com.tw/rss/latest-news | RSS (50 items, full metadata) | `*` allowed except `/news/t/`; no AI-bot blocks | 繁中 | 6 GTA items in ~2 days (Dec 2–4) ≈ 3/day | **use** (main news source) |
| 巴哈姆特 GNN | https://gnn.gamer.com.tw/rss.xml | RSS (30 items ≈ 17 h window) | only `/counter.php*` disallowed; no AI-bot blocks | 繁中 | 0 GTA items in the current window → low, bursty | **use** (filter on GTA / 俠盜獵車手) |
| 巴哈姆特 俠盜獵車手系列 哈啦板 | https://forum.gamer.com.tw/B.php?bsn=4737 | HTML board list (bsn=4737), then post pages `C.php` | `/Bo.php`, `/embed.php` disallowed; no AI-bot blocks | 繁中 | Page 1 active, many 【攻略】/【情報】/【心得】 GTA6 posts | **use** for 攻略/情報 posts only, credit authors, never copy text or pictures |
| 3DM GTA6 頁 | https://www.3dmgame.com/games/gta6/ | HTML list (no times; first-seen ledger, baseline on first read) | only system folders disallowed | 简中 → OpenCC 繁中 (Taiwan) | 22 items listed, 20 about GTA VI (Nov 30–Dec 4) | **use** (since 2026-12-04) |
| 游民星空 GTA6 專區 | https://www.gamersky.com/z/gta6/ | HTML | only `newsai` blocked | 简中 | 126 links, almost all guide pages (作弊码大全, 金色武器大全…), ~1 news link | **use for 攻略 sources (phase 5)**, not for news |
| OP.GG GTA 6 資料庫 | https://op.gg/zh-tw/gta6/weapons , /vehicles | HTML (繁中 pages; data embedded in the page) | `User-agent: *` allowed, no AI-bot blocks (checked 2026-12-04) | 繁中 UI, item names in English | 67 weapon pages + 1 vehicle list read on 2026-12-04, 2 s apart, all HTTP 200 | **use for databases (phase 4)**: class, price, shops, menu ratings, English names. Its `*` = "single source, unconfirmed" → we label those 未證實. Look-alike real cars are OP.GG's guess, shown as such. Never copy its text or screenshots. |
| 游民星空 金色武器大全 | https://www.gamersky.com/handbook/202612/2259725.shtml (130 pages) | HTML | only `newsai` blocked | 简中 | 35 pages read on 2026-12-04 (pistols ES9/K17/Nipper/Kalinga, Moreland 850, 556, KZ-59) | **use for 特殊物品 (gold weapons)**: how to get, rewritten in our own words. Its 简中 names are kept only as hints for the owner (`name_hint`), never shown as the name. The other ~95 pages can be added later. |
| 巴哈 Thrax 心得 | https://forum.gamer.com.tw/C.php?bsn=4737&snA=118232 | HTML post | see board row above | 繁中 | 1 post | used for the Thrax how-to (community, glitch that may be patched), credited |
| 遊戲基地 Gamebase | https://news.gamebase.com.tw | HTML (Vue page; `kw=` search is ignored) | only old sub-sites disallowed | 繁中 | 1 GTA item among 20 latest | **not used yet**: too little GTA news for the effort; re-check monthly |
| YouTube Data API v3 | Chinese queries: 俠盜獵車手6, GTA6 攻略, 侠盗猎车手6 … | Official API, key in secret `YOUTUBE_API_KEY` | API terms apply (see LEGAL.md) | 中 | can't measure until the key exists | **use** when the key is added; fixtures until then |

## Manual link only

| Source | Why |
|---|---|
| Rockstar Newswire / rockstargames.com | robots.txt **blocks ClaudeBot** (also GPTBot, CCBot…). Per brief Rule #2, no automatic reading. Owner opens pages to fact-check and downloads official press images by hand into `incoming/official/`. |
| PTT | robots.txt blocks ClaudeBot, anthropic-ai, Claude-Web. |
| oplay.cc GTA6 互動地圖／圖鑑 (https://oplay.cc/gta6) | robots.txt blocks ClaudeBot and anthropic-ai (checked 2026-12-04). Link for readers only; never a data source for our databases. (One page was fetched by mistake in the same request loop as robots.txt; the copy was deleted unused.) |
| Bilibili | Brief: search/API blocks bots (checked Nov 2026). Manual links only. |
| support.rockstargames.com (service status) | No response to the robot (timed out twice). Link to it; the status badge is off until it can be read properly. |

## Rejected

| Source | Why |
|---|---|
| GTA 灰機wiki (gta.huijiwiki.com) | Cloudflare "Just a moment…" bot challenge (HTTP 403). We never get around a bot check. |
| NGA (bbs.nga.cn / ngabbs.com) | bbs.nga.cn did not answer; ngabbs.com has no robots.txt (404) and needs a login for most boards. Re-check later. |
| wikily.gg, gtaboom, progressbar.gg and other English/aggregator trackers | Not Chinese sources; at most used by a human to find the original source. |
