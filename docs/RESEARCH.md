# Research — 2026-12-04 (UTC+8)

## 2.1 Game state
- **GTA VI released on 2026-11-19** for **PS5 and Xbox Series X|S**. Delays: 2025 window → 2026-05-26 → 2026-11-19.
  [Rockstar Newswire](https://www.rockstargames.com/newswire/article/ak3ak31a49a221/grand-theft-auto-vi-is-now-set-to-launch-november-19-2026),
  [Xbox store](https://www.xbox.com/en-US/games/grand-theft-auto-vi),
  [zh.wikipedia](https://zh.wikipedia.org/zh-tw/%E4%BF%A0%E7%9B%9C%E7%8D%B5%E8%BB%8A%E6%89%8BVI)
- **PC:** not announced by Rockstar. Media expect early 2027 → label 「傳聞 / 未證實」.
- **Chinese:** 繁體中文 and 简体中文 **subtitles/UI**, English voice only.
  [gtaboom](https://www.gtaboom.com/gta-6-is-getting-13-languages-at-launch-5ced),
  [IT之家: 简中官网上线](https://www.ithome.com/0/851/129.htm)
  → official in-game Chinese names exist, so `term-names.json` can use them (needs the owner's in-game confirmation or
  a Chinese source that shows them).
- **Online mode:** no date, name or window from Rockstar. Reports point at 2027 (Bloomberg); a "May 1, 2027" leak is
  unconfirmed. [Vice](https://www.vice.com/en/article/how-long-will-gta-6-online-take-to-come-out/),
  [GameRant](https://gamerant.com/gta-6-future-updates-release-december-7-2026)
- **Updates so far:** single-player patches 2026-11-23 and 2026-11-30 (both Mondays); Rockstar hasn't announced a
  schedule.

### What this changes in the brief (because decision 1 = GTA VI only)
- **每週更新** has no GTA VI weekly event yet. It becomes **「更新與修正」**: patch notes and changes, with a banner that
  switches to weekly events when GTA VI Online appears.
- Story **game** field: only `gta6` for now (schema keeps `gta6-online` ready).
- 武器 / 載具 / 特殊物品 are story-mode data: price in-game money, where to buy, mission unlocks, collectibles. Lots of
  spoilers, so a 劇透 toggle is needed.

## 2.2 Sources
Full table in [SOURCES.md](SOURCES.md). Summary:
- **Usable automatically:** 4Gamers RSS (≈3 GTA stories/day), 巴哈 GNN RSS (low and bursty), 巴哈 GTA board bsn=4737
  (very active; 【攻略】 posts incl. a 繁中 interactive map and 130-mission walkthrough), 3DM, 游民星空, 遊戲基地
  (to measure), YouTube API.
- **Manual only:** Rockstar (blocks ClaudeBot), PTT (blocks Anthropic agents), Bilibili.
- **Rejected:** 灰機wiki (bot challenge), NGA (no answer / login).
- **Supply estimate:** ~3–6 news candidates per day plus forum guides and videos. That's enough for **3–6 useful items
  per 2-hour run during the day**, but not every run overnight. Proposal: aim for 3–6 per run 09:00–24:00 UTC+8; at night
  the robot runs but may add nothing, which is not treated as a bug.

## 2.3 Tech
- **Astro + TypeScript + Zod** for a static site: fine.
- **Cloudflare:** Pages is still supported, but Cloudflare now recommends **Workers with static assets** for new
  projects and puts new features there. [Cloudflare docs](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/),
  [Cloudflare blog](https://blog.cloudflare.com/pages-and-workers-are-converging-into-one-experience/)
  **Recommendation:** keep your choice (decision 2 = password lock, signed cookie), but deploy as a **Worker with static
  assets + `run_worker_first`** for the lock. Same price and the same password design, plus it's the future-proof path.
  Tests run on Cloudflare's runtime with `wrangler dev`. (Pages would also work.)
- **GitHub Actions** in a public repo: free minutes. Schedule at :17 and :47 on odd hours plus a "due" check (§9).
- **OpenCC** (`opencc-js`, tw → cn) for 简中 after the build.

## 2.4 Legal
See [LEGAL.md](LEGAL.md): non-commercial, own brand, credited official images added by hand, YouTube 30-day data rule.
