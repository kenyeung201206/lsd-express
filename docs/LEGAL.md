# Legal & policy summary — 2026-12-04

Not legal advice; a working summary to enforce in code.

## Rockstar / Take-Two
- **Policy on posting copyrighted Rockstar Games material** (last updated 2025-01-10):
  https://support.rockstargames.com/articles/7bNaeoMFTV0iUDGhStTXvz
  - Allows *occasional, non-commercial* use of in-game content by fans. "Non-commercial" = no money from it, not part of
    promoting a product or service. Take-Two can ask for removal at any time.
  - → The site stays **non-commercial: no ads, no donations, no affiliate links, no merch.**
- Rockstar **trademarks and fonts** (the GTA logo, the "VI" logo, the Pricedown-style logotype) are not used as the
  site's own brand. The masthead is our own: **洛聖都快報**, in our own typography. We say "fan site, not affiliated
  with Rockstar Games or Take-Two" in the footer of every page.
- We don't imitate Rockstar's website layout.
- **Official screenshots / press images:** used with a credit line ("© Rockstar Games") and a link to where it came
  from. Because rockstargames.com blocks ClaudeBot in robots.txt, the **robot never downloads them**; the owner saves
  them by hand into `incoming/official/` with a `credits.json` entry (source URL). The build resizes them.
- Spoilers: story endings are hidden behind a 「劇透」 tap-to-reveal block (Rockstar's video policy historically targets
  spoiler content).

## Other people's work
- Forum posts and videos: we write our own Chinese summary and link the original with the author's name. No copied
  paragraphs, no copied screenshots, no video frames without permission.
- Guide pictures: official images, our own drawn maps with pins, or the owner's own screenshots (`incoming/screens/`).

## YouTube API Services
- Terms: https://developers.google.com/youtube/terms/api-services-terms-of-service and Developer Policies.
- Stored video data (titles, descriptions, stats) must be refreshed or deleted within **30 days**; the robot
  re-fetches or drops anything older.
- Embeds: `youtube-nocookie.com`, click-to-load; show the channel name and link.
- Quota: 10,000 units/day; a `search.list` call costs 100 units → budget ~60 searches/day max (≈5 per 2-hour run).

## Each source's terms
- 巴哈姆特, 4Gamers, 3DM, 游民星空: we take titles, dates and links (facts) and write our own summary; we never
  republish full articles or their images.
