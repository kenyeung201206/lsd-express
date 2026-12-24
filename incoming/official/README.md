# 官方圖片放這裡 · Put official images here

The banner on the front page rotates through the images in this folder (one every 5 seconds).
Our robot is not allowed to download from rockstargames.com (its robots.txt blocks ClaudeBot), so you save them by hand.

## Steps
1. Open Rockstar's official GTA VI page in your browser: https://www.rockstargames.com/VI
   (or a Rockstar Newswire article about GTA VI). Save 4–8 **screenshots** you like (right-click → Save image).
   - Wide, landscape images work best (they're cropped to 16:9). 1920 px wide or more if possible.
   - Only official images from Rockstar. Not fan art, not other websites' pictures.
2. Put the files in this folder (`incoming/official/`). Simple English file names are easiest, e.g. `beach.jpg`.
3. Open `credits.json` and add one entry per file:
   ```json
   "beach.jpg": { "alt_zh": "夕陽下的海灘與棕櫚樹", "creditUrl": "https://www.rockstargames.com/VI" }
   ```
   `alt_zh` = one short Chinese sentence saying what's in the picture (for screen readers).
   `creditUrl` = the page you saved it from. You can delete the `example-file-name.jpg` entry.
4. In a terminal in the project folder run `npm run banners`, then `npm run preview:worker` to look at it.

Every image shows "© Rockstar Games" with a link back to where it came from. The site stays non-commercial.
To remove an image: delete its file here, remove its `credits.json` entry, run `npm run banners` again.
