import { expect, test, type Page } from '@playwright/test';
import { E2E_PASSWORD } from '../../playwright.config';

async function login(page: Page, next = '/') {
  await page.goto(`/login/?next=${encodeURIComponent(next)}`);
  await page.getByLabel('網站密碼').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: '進入' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

/** WCAG contrast ratio of an element's text against the nearest opaque background. */
async function contrastOf(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    let bgEl: Element | null = el; let bg = [0, 0, 0];
    while (bgEl) { const c = rgb(getComputedStyle(bgEl).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) >= 0.9) { bg = c; break; } bgEl = bgEl.parentElement; }
    const fg = rgb(getComputedStyle(el).color);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    return (a! + 0.05) / (b! + 0.05);
  });
}

test.describe('password lock (Worker on Cloudflare runtime)', () => {
  test('content is locked, wrong password is refused, right one lets you in and back to where you were', async ({ page, request }) => {
    const r = await request.get('/guides/', { maxRedirects: 0 });
    expect(r.status()).toBe(303);
    expect(r.headers()['location']).toContain('/login/?next=%2Fguides%2F');
    expect((await request.get('/search-index.json', { maxRedirects: 0 })).status()).toBe(303);

    await page.goto('/login/?next=%2Fguides%2F');
    await page.getByLabel('網站密碼').fill('wrong');
    await page.getByRole('button', { name: '進入' }).click();
    await expect(page.getByText('密碼不正確')).toBeVisible();

    await login(page, '/guides/');
    await expect(page).toHaveURL(/\/guides\/$/);
    await expect(page.getByRole('heading', { name: '🎯 攻略' })).toBeVisible();
  });

  test('security headers and no open redirect', async ({ page, request }) => {
    await login(page);
    const res = await page.goto('/');
    expect(res!.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(res!.headers()['x-robots-tag']).toContain('noindex');
    const r = await request.post('/login/', { form: { password: 'x', next: '//evil.example' }, maxRedirects: 0 });
    expect(r.headers()['location']).not.toContain('evil.example');
  });
});

test.describe('reading the paper', () => {
  test.beforeEach(async ({ page }) => { await login(page); });

  test('front page: masthead, menu order (攻略 2nd), stories with labels, no sideways scroll', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('洛聖都快報').first()).toBeVisible();
    const menu = page.getByRole('navigation', { name: '分類' }).getByRole('link');
    await expect(menu.nth(0)).toHaveText('頭版');
    await expect(menu.nth(1)).toHaveText('🎯 攻略');
    await expect(page.locator('.card .c-src').first()).toBeVisible();
    await expect(page.getByText('官方', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('No Chinese headline yet')).toHaveCount(0); // §7: hidden until it has a Chinese title
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const box of await menu.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
    for (const width of [360, 320]) { // §0.2: the 360 px layout comes first
      await page.setViewportSize({ width, height: 740 });
      for (const path of ['/', '/guides/test-guide/', '/weapons/test-pistol/']) {
        await page.goto(path);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `sideways scroll at ${width}px on ${path}`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('every section opens', async ({ page }) => {
    for (const [path, h] of [['/news/', '新聞'], ['/updates/', '更新與修正'], ['/weapons/', '武器'], ['/vehicles/', '載具'], ['/items/', '特殊物品'], ['/videos/', '影片'], ['/search/', '搜尋'], ['/favorites/', '★ 我的收藏'], ['/weapons/test-pistol/', '測試手槍'], ['/weapons/test-rifle/', 'Test Rifle']] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: h })).toBeVisible();
    }
    await expect(page.getByText('中文名稱尚未確認')).toBeVisible(); // test-rifle has no confirmed Chinese name
  });

  test('guide on a phone: steps, next step, map pins, image zoom, remembers the step', async ({ page }) => {
    await page.goto('/guides/test-guide/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('如何取得');
    await expect(page.locator('.summary')).toContainText('可以得到');
    await expect(page.locator('.step')).toHaveCount(3);
    await expect(page.locator('[data-resume]')).toBeHidden(); // nothing to resume on a first visit
    const pin = page.locator('.pin').first();
    await expect(pin).toHaveAttribute('style', /left: 30%/);
    await page.locator('[data-next]').first().click();
    await expect(page).toHaveURL(/#step-2$/);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); // read to the end
    await expect(page.locator('[data-progress-text]')).toContainText('3 / 3');
    await page.locator('#step-1 img.zoomable').click();
    await expect(page.locator('dialog[data-zoom]')).toBeVisible();
    await page.getByRole('button', { name: '關閉' }).click();
    await page.goto('/guides/test-guide/');
    await expect(page.locator('[data-resume]')).toBeVisible();
  });

  test('search and favourites (saved on this device)', async ({ page }) => {
    await page.goto('/search/');
    await page.getByRole('searchbox').fill('測試手槍');
    await expect(page.locator('[data-search-results] li').first()).toContainText('測試手槍');

    await page.goto('/weapons/test-pistol/');
    await page.getByRole('button', { name: '加入收藏' }).click();
    await expect(page.getByRole('button', { name: '取消收藏' })).toBeVisible();
    await page.goto('/favorites/');
    await expect(page.locator('[data-fav-list] li')).toContainText(['測試手槍']);
  });

  test('「新」 badges appear only for stories not seen before', async ({ page }) => {
    await page.goto('/favorites/'); // a page without stories, so leaving it marks nothing as seen
    await page.evaluate(() => { localStorage.setItem('lsd:visited', 'true'); localStorage.setItem('lsd:seen', JSON.stringify(['aaaaaaaaaaa1'])); });
    await page.goto('/');
    await expect(page.locator('[data-story-id="aaaaaaaaaaa1"] [data-new]').first()).toBeHidden();
    await expect(page.locator('[data-story-id="aaaaaaaaaaa2"] [data-new]').first()).toBeVisible();
  });

  test('theme switch persists and text contrast ≥ 4.5:1 in both themes', async ({ page }) => {
    await page.goto('/news/');
    const sels = ['body', '.lede', '.card h3 a', '.card p', '.meta time', '.chip.c-src', '.chip.c-official', '.chip.c-community', '.chip.c-rumour', 'footer.site p', '.menu a.hot'];
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') await page.getByRole('button', { name: /切換/ }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      for (const s of sels) {
        if (await page.locator(s).count() === 0) continue;
        const ratio = await contrastOf(page, s);
        expect(ratio, `${theme} ${s}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('video embeds load only after a tap (youtube-nocookie)', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => { if (!r.url().startsWith('https://localhost')) external.push(r.url()); });
    await page.goto('/videos/');
    expect(external).toEqual([]);
    await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ body: 'stub' }));
    await page.getByRole('button', { name: /播放/ }).first().click();
    await expect(page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]')).toHaveCount(1);
  });
});

test.describe('rotating banner', () => {
  test.beforeEach(async ({ page }) => { await login(page); });

  test('changes every 5 s, updates the credit, dots choose a picture', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    const imgs = page.locator('[data-banner] img');
    await expect(imgs).toHaveCount(3);
    await expect(imgs.nth(0)).toHaveClass(/\bon\b/);
    await expect(page.locator('[data-banner-credit]')).toHaveText('測試圖片 1（非官方）');
    await page.clock.runFor(5100);
    await expect(imgs.nth(1)).toHaveClass(/\bon\b/);
    await expect(imgs.nth(0)).not.toHaveClass(/\bon\b/);
    await expect(page.locator('[data-banner-credit]')).toHaveText('測試圖片 2（非官方）');
    await page.getByRole('button', { name: '第 3 張' }).click();
    await expect(imgs.nth(2)).toHaveClass(/\bon\b/);
    await expect(page.getByRole('button', { name: '第 3 張' })).toHaveAttribute('aria-current', 'true');
    const tap = await page.getByRole('button', { name: '第 1 張' }).boundingBox();
    expect(tap!.height).toBeGreaterThanOrEqual(44);
  });

  test('phones get the small image; "reduce motion" stops auto-rotation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.goto('/');
    const first = page.locator('[data-banner] img').first();
    await expect(first).toHaveAttribute('srcset', /640w/);
    await page.clock.runFor(12_000);
    await expect(first).toHaveClass(/\bon\b/);
  });
});

test('spoiler summaries stay folded until tapped', async ({ page }) => {
  await login(page);
  await page.goto('/news/');
  const d = page.locator('[data-story-id="aaaaaaaaaaa3"] details.spoiler-sum');
  await expect(d).not.toHaveAttribute('open', '');
  await expect(d.getByText('測試用的劇透內容')).toBeHidden();
  await d.getByText('含劇透').click();
  await expect(d.getByText('測試用的劇透內容')).toBeVisible();
  await expect(page).toHaveURL(/\/news\/$/); // tapping the spoiler must not open the article link
});

test.describe('databases (phase 4)', () => {
  test.beforeEach(async ({ page }) => { await login(page, '/weapons/'); });

  test('weapon list: class filter, name filter, sort by price, state survives reload', async ({ page }) => {
    await page.goto('/weapons/');
    const rows = page.locator('.dblist li:not([hidden])');
    await expect(rows).toHaveCount(2);
    await page.getByRole('button', { name: /^手槍/ }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('測試手槍');
    await expect(page.locator('[data-db-shown]')).toHaveText('1');
    await page.getByRole('button', { name: /^全部/ }).click();
    await page.locator('[data-db-sort]').selectOption('price-desc');
    await expect(rows.first()).toContainText('Test Rifle'); // $1,450 before $700
    await page.locator('[data-db-sort]').selectOption('price-asc');
    await expect(rows.first()).toContainText('測試手槍');
    await page.getByRole('button', { name: /^突擊步槍/ }).click();
    await page.reload();
    await expect(rows).toHaveCount(1);
    await expect(page.getByRole('button', { name: /^突擊步槍/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('在列表中搜尋').fill('zzz');
    await expect(page.getByText('沒有符合的項目。')).toBeVisible();
  });

  test('entry page: ratings with their source; gold weapon links to its base gun; names-to-confirm list', async ({ page }) => {
    await page.goto('/weapons/test-pistol/');
    await expect(page.locator('.statlist meter')).toHaveCount(2);
    await expect(page.locator('.stats a[href="https://example.com/test-stats"]')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Test Gold Pistol' })).toBeVisible();
    await page.getByRole('link', { name: 'Test Gold Pistol' }).click();
    await expect(page.getByText('中文名稱尚未確認')).toBeVisible();
    await expect(page.getByText('测试金枪')).toHaveCount(0); // a 简中 hint never shows as the name
    await page.getByRole('link', { name: '測試手槍' }).click();
    await expect(page).toHaveURL(/\/weapons\/test-pistol\/$/);
    await page.goto('/names-todo/');
    await expect(page.getByRole('link', { name: 'Test Rifle' })).toBeVisible();
    await expect(page.getByRole('link', { name: '测试金枪' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Test Pistol' })).toHaveCount(0);
  });

  test('no sideways scroll on a 320 px phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const u of ['/weapons/', '/weapons/test-pistol/', '/names-todo/']) {
      await page.goto(u);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
  });
});

test.describe('guides (phase 5)', () => {
  test.beforeEach(async ({ page }) => { await login(page, '/guides/test-guide/'); });

  test('guide page: status, related entry, waiting picture, extra sections, video timestamp', async ({ page }) => {
    await page.goto('/guides/test-guide/');
    await expect(page.locator('.meta .chip', { hasText: '待確認' })).toBeVisible();
    await expect(page.locator('.summary a[href="/weapons/test-pistol/"]')).toBeVisible();
    await expect(page.locator('#step-2 .pic-wait')).toBeVisible();
    await expect(page.locator('#step-1 .pic-wait')).toHaveCount(0); // step 1 already has a picture
    await expect(page.getByRole('heading', { name: '測試補充資料' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '還沒確認的地方' })).toBeVisible();
    await expect(page.locator('#step-3 a[href*="t=83s"]')).toBeVisible();
    await page.goto('/weapons/test-pistol/');
    await expect(page.getByRole('link', { name: /圖文攻略：如何取得 測試手槍/ })).toHaveCount(1); // by target and guideId, listed once
  });

  test('screenshots to-do and the pin tool', async ({ page }) => {
    await page.goto('/screens-todo/');
    await expect(page.getByText('test-guide--step-2.jpg')).toBeVisible();
    await page.goto('/tools/pins/?g=test-guide');
    await expect(page.locator('[data-pins-status]')).toContainText('全部 2 個圖釘');
    await page.getByRole('button', { name: '清除全部' }).click();
    await expect(page.locator('[data-pins-status]')).toContainText('第 1 步');
    const img = page.locator('[data-pins-img]');
    const box = (await img.boundingBox())!;
    await img.click({ position: { x: box.width * 0.25, y: box.height * 0.5 } });
    await img.click({ position: { x: box.width * 0.75, y: box.height * 0.2 } });
    await img.click({ position: { x: box.width * 0.5, y: box.height * 0.5 } }); // no third step with a location: ignored
    const pins = JSON.parse(await page.locator('[data-pins-out]').inputValue());
    expect(pins.map((p: { n: number }) => p.n)).toEqual([1, 2]);
    expect(pins[0].x).toBeCloseTo(25, 0);
    expect(pins[1].y).toBeCloseTo(20, 0);
    await page.getByRole('button', { name: '↶ 撤銷最後一個' }).click();
    await expect(page.locator('[data-pins-map] .pin')).toHaveCount(1);
  });
});
