# Kickoff decisions (§0.1) — 2026-12-04

| # | Topic | Choice |
|---|---|---|
| 1 | Which GTA | **GTA VI only** (user override of the recommended GTAO + GTA V) |
| 2 | Hosting & privacy | Cloudflare Pages + site password (Pages Function, signed cookie) |
| 3 | Update robot | GitHub Actions every ~2 h, **public** repository, secrets only in GitHub/Cloudflare settings |
| 4 | Keys | YouTube Data API key (owner adds it as a secret; code must still work without it) |
| 5 | Chinese | 繁體中文 default + 简体中文 auto-converted with OpenCC |
| 6 | English sources | Fact-check only (Rockstar official English pages), never shown as stories |
| 7 | Visual direction | Night-city newspaper: dark by default (夜報), neon pink/teal, rotating official screenshots |
| 8 | Reader profiles | Favourites saved per device, no accounts |

Still needed later: the site password (variable names go in `.env.example`).
