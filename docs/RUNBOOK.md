# Runbook — 洛聖都快報

## Run it locally
| What | Command |
|---|---|
| Site + password lock on Cloudflare's runtime (password: `local-test-pass`, a local test value) | `npm run preview:worker` → http://localhost:8787 |
| Quick site preview without the lock | `npm run dev` |
| Robot once (reads 4Gamers, 巴哈 GNN, 巴哈 board; 2 s between sites) | `npm run robot` |
| Checks before every push | `npm run check` · `npm test` · `npm run check:data` |
| Browser tests (builds must use fixtures) | `DATA_DIR=tests/fixtures/data npx astro build` then `npm run test:e2e` (`E2E_ALL=1` adds iPhone/WebKit; needs `npx playwright install webkit`) |
| Apply the writer's write-ups (data/writeups/*.json, see docs/WRITER.md) | `npm run writeups` |
| Update-volume report (§4.4) | `npm run volume` (or `npm run volume 1` for today) |
| After changing category rules | `npx tsx scripts/reclassify.ts` |
| Add official banner images (see `incoming/official/README.md`) | `npm run banners` |
| Preview with the labelled TEST data (test banners, test guide) | `npm run preview:fixtures` → http://localhost:8789 |

`DATA_DIR=tests/fixtures/data` builds the site from clearly-labelled **test data** (測試) instead of `data/`.

## Folders
`pipeline/` robot · `src/` site · `worker/` password lock (Cloudflare Worker, replaces the brief's `functions/`) ·
`data/` live content · `scripts/` checks/tools · `tests/unit` + `tests/e2e` + `tests/fixtures` · `docs/`.
`incoming/official/` official Rockstar images you save by hand · `incoming/screens/` your own in-game screenshots for guides.

## Going live (owner steps — not done yet)
1. Create a **public** GitHub repo and push (commits must use your `…@users.noreply.github.com` address).
2. Cloudflare: create an API token (Workers edit) → GitHub repo secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
3. Worker secrets (you type them; never in files or chat): `npx wrangler secret put SITE_PASSWORD`, `npx wrangler secret put SESSION_SECRET` (a long random string).
4. Optional: GitHub secret `YOUTUBE_API_KEY` (video section, phase 6).
5. Run the `update` workflow once by hand (Actions → update → Run workflow) and check the Worker URL.

## How the robot stays reliable (§9)
- Schedules at :17 every 2 h, backups at :47 and on odd hours; every run first checks "due" (paper 100+ min old).
- A failed run retries once after 60 s; failures are recorded in `data/problems.json` and committed.
- Safe mode: one broken source doesn't stop the others; a data-check problem is recorded but the site still publishes.
- To kick the robot from outside (self-repair fallback): push a change to `.github/trigger`.

## Guides: your part (phase 5)
- **Screenshots:** /screens-todo/ lists every picture the guides still need, with the exact file name. Take it in-game,
  save it as e.g. `incoming/screens/presidents-bunkers--step-6.jpg`, then run `npm run screens`
  (`npm run screens -- --list` only shows what's missing). Your original files are left where they are; the copies are
  resized and their photo info is removed.
- **Map pins:** after importing a `<guide-id>--map` screenshot, open `/tools/pins/?g=<guide-id>`, click the spots it asks
  for, press 複製 and paste the result into that guide's `"map": { "pins": … }` in `data/guides.json`.
- **Confirm a guide:** after following it in-game, set `"confirmedInGame": "YYYY-MM-DD"` and `"status": "verified"`.
  Otherwise a guide is 已驗證 only with two independent sources (the data check enforces this).
- **Names:** /names-todo/ lists names waiting for an official 繁中 name; add them to `data/term-names.json` with a source.
- **New guides:** docs/GUIDE-WRITER.md (candidates in `data/guide-queue.json`, refreshed by every robot run).

## Not built yet (later phases)
The cloud writer routines themselves (need the GitHub repo; instructions are ready in docs/WRITER.md and
docs/GUIDE-WRITER.md), self-repair routine + daily watchdog email, YouTube videos (phase 6: the robot will save
descriptions and chapters for the video → guide workflow), 简体中文 (OpenCC), service worker/offline.
