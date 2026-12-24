// 洛聖都快報 client: theme, 「新」 badges, favourites, search, guide progress, image zoom, click-to-load video.
// Everything is stored on this device only (localStorage). No third-party requests until the reader taps a video.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('lsd:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('lsd:' + k, JSON.stringify(v)); } catch {} },
  };

  /* ---- theme ---- */
  const root = document.documentElement;
  const tBtn = $('[data-theme-toggle]');
  const paintToggle = () => { if (tBtn) tBtn.textContent = root.dataset.theme === 'light' ? '☀ 日報' : '☾ 夜報'; };
  paintToggle();
  tBtn?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('lsd:theme', root.dataset.theme); } catch {}
    paintToggle();
  });

  /* ---- today's date (page may be cached for hours) ---- */
  const today = $('[data-today]');
  if (today) today.textContent = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date()) + '・台港時間';

  /* ---- 「新」 badges: remember seen ids, not times (§9) ---- */
  // Only stories that actually scrolled into view on this page count as seen; merge with what other pages/tabs saved.
  const seen = new Set(store.get('seen', []));
  const firstVisit = seen.size === 0 && !store.get('visited', false);
  const pageSeen = new Set();
  const storyEls = $$('[data-story-id]');
  if (!firstVisit) {
    for (const el of storyEls) {
      if (!seen.has(el.dataset.storyId)) { const b = $('[data-new]', el); if (b) b.hidden = false; }
    }
  }
  if (storyEls.length) {
    const seenIo = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { pageSeen.add(en.target.dataset.storyId); seenIo.unobserve(en.target); }
    }, { threshold: 0.5 });
    storyEls.forEach((el) => seenIo.observe(el));
  }
  const markSeen = () => {
    const all = new Set([...store.get('seen', []), ...pageSeen]);
    store.set('seen', [...all].slice(-3000));
    store.set('visited', true);
  };
  addEventListener('pagehide', markSeen);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') markSeen(); });

  /* ---- favourites ---- */
  let favs = store.get('favs', []);
  const paintFav = (btn) => {
    const on = favs.includes(btn.dataset.fav);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? '取消收藏' : '加入收藏');
    btn.textContent = btn.textContent.replace(/^[☆★]/, on ? '★' : '☆');
  };
  $$('[data-fav]').forEach((btn) => {
    paintFav(btn);
    btn.addEventListener('click', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const k = btn.dataset.fav;
      favs = favs.includes(k) ? favs.filter((x) => x !== k) : [...favs, k];
      store.set('favs', favs);
      $$(`[data-fav="${CSS.escape(k)}"]`).forEach(paintFav);
    });
  });

  /* ---- search index (search + favourites pages) ---- */
  let indexP;
  const index = () => (indexP ??= fetch('/search-index.json', { credentials: 'same-origin' }).then((r) => r.json()));
  const row = (r) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = r.u;
    if (/^https?:/.test(r.u)) { a.target = '_blank'; a.rel = 'noopener'; }
    const t = document.createElement('strong'); t.textContent = r.t;
    const s = document.createElement('span'); s.className = 'en'; s.textContent = r.s;
    a.append(t, s); li.append(a); return li;
  };

  const q = $('[data-search]');
  if (q) {
    const out = $('[data-search-results]'); const count = $('[data-search-count]');
    const run = async () => {
      const term = q.value.trim().toLowerCase();
      out.replaceChildren();
      if (!term) { count.textContent = ''; return; }
      const words = term.split(/\s+/);
      const hits = (await index()).filter((r) => { const hay = (r.t + ' ' + r.x + ' ' + r.s).toLowerCase(); return words.every((w) => hay.includes(w)); });
      count.textContent = hits.length ? `找到 ${hits.length} 筆` : '找不到符合的結果';
      out.append(...hits.slice(0, 100).map(row));
    };
    q.addEventListener('input', run);
    const pre = new URLSearchParams(location.search).get('q'); if (pre) { q.value = pre; run(); }
  }

  const favList = $('[data-fav-list]');
  if (favList) {
    index().then((rows) => {
      const byKey = new Map(rows.map((r) => [r.k, r]));
      const mine = favs.map((k) => byKey.get(k)).filter(Boolean);
      favList.append(...mine.map(row));
      $('[data-fav-empty]').hidden = mine.length > 0;
    });
  }

  /* ---- guide: map pins, remember step, next-step ---- */
  $$('.pin').forEach((p) => { p.style.left = p.dataset.pinX + '%'; p.style.top = p.dataset.pinY + '%'; });
  const guide = $('[data-guide]');
  if (guide) {
    const key = 'step:' + guide.dataset.guide;
    const steps = $$('[data-step]');
    const text = $('[data-progress-text]'); const resume = $('[data-resume]');
    const saved = store.get(key, 0);
    if (saved > 1 && $('#step-' + saved)) {
      resume.hidden = false; resume.textContent = `回到第 ${saved} 步`;
      resume.addEventListener('click', () => { $('#step-' + saved).scrollIntoView({ behavior: 'smooth' }); resume.hidden = true; });
    }
    // Current step = last step whose top passed the middle of the screen; at the bottom of the page it's the last step
    // (on desktop the last, short step can never reach the middle).
    let ticking = false;
    const update = () => {
      ticking = false;
      const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      let cur = steps[0];
      for (const s of steps) if (s.getBoundingClientRect().top < innerHeight * 0.5) cur = s;
      if (atEnd && steps[steps.length - 1].getBoundingClientRect().top < innerHeight) cur = steps[steps.length - 1];
      const n = Number(cur.dataset.step);
      text.textContent = `第 ${n} / ${steps.length} 步`;
      if (n > 1) store.set(key, n);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('hashchange', () => requestAnimationFrame(update));
    update();
  }

  /* ---- tap image → full screen ---- */
  const dlg = $('[data-zoom]');
  document.addEventListener('click', (ev) => {
    const img = ev.target.closest?.('img.zoomable');
    if (!img || !dlg) return;
    const big = $('img', dlg); big.src = img.currentSrc || img.src; big.alt = img.alt;
    dlg.showModal();
  });
  dlg?.addEventListener('click', (ev) => { if (ev.target === dlg || ev.target.tagName === 'IMG') dlg.close(); });

  /* ---- click-to-load YouTube (no third-party request before the tap) ---- */
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-yt]');
    if (!b) return;
    const id = b.dataset.yt;
    if (!/^[\w-]{11}$/.test(id)) return;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    f.title = 'YouTube 影片'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    b.replaceWith(f);
  });

  /* ---- banner rotation (official images, when the owner has added some) ---- */
  // Changes every few seconds (data-interval), tap a dot or swipe to choose, pauses while the tab is hidden or the
  // reader is touching/pointing at it. With "reduce motion" it never changes by itself (dots and swipe still work).
  const banner = $('[data-banner]');
  const imgs = $$('[data-banner] img');
  const credit = $('[data-banner-credit]');
  const dots = $$('[data-dot]');
  if (banner && imgs.length > 1) {
    const every = Number(banner.dataset.interval) || 5000;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0, timer = 0, held = false;
    const show = (n) => {
      imgs[i].classList.remove('on'); imgs[i].setAttribute('aria-hidden', 'true');
      i = (n + imgs.length) % imgs.length;
      imgs[i].classList.add('on'); imgs[i].removeAttribute('aria-hidden');
      if (credit) { credit.textContent = imgs[i].dataset.credit; credit.href = imgs[i].dataset.creditUrl; }
      dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
      const next = imgs[(i + 1) % imgs.length]; if (next.loading === 'lazy') next.loading = 'eager'; // fetch the next one early
    };
    const start = () => { clearInterval(timer); if (!still && !held && document.visibilityState === 'visible') timer = setInterval(() => show(i + 1), every); };
    const hold = (v) => { held = v; v ? clearInterval(timer) : start(); };
    dots.forEach((d) => d.addEventListener('click', () => { show(Number(d.dataset.dot)); start(); }));
    banner.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(true); });
    banner.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hold(false); });
    let x0 = null;
    banner.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; hold(true); }, { passive: true });
    banner.addEventListener('touchend', (e) => {
      const dx = x0 == null ? 0 : e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
      hold(false);
    }, { passive: true });
    document.addEventListener('visibilitychange', start);
    start();
  }
  /* ---- database lists: class filter, name filter, sort (state kept in the URL hash so Back works) ---- */
  const db = $('[data-db]');
  if (db) {
    const list = $('.dblist', db);
    const rows = $$('li', list);
    const btns = $$('[data-db-class]', db);
    const find = $('[data-db-find]', db);
    const sort = $('[data-db-sort]', db);
    const shown = $('[data-db-shown]', db);
    const none = $('[data-db-none]', db);
    let cls = '';
    const num = (li, k) => (li.dataset[k] === '' ? null : Number(li.dataset[k]));
    const apply = () => {
      const q = find.value.trim().toLowerCase();
      let n = 0;
      for (const li of rows) {
        const ok = (!cls || li.dataset.class === cls) && (!q || li.dataset.name.includes(q));
        li.hidden = !ok; if (ok) n++;
      }
      shown.textContent = String(n);
      none.hidden = n > 0;
      const how = sort.value;
      const key = (li) => how === 'stat' ? num(li, 'stat') : how.startsWith('price') ? num(li, 'price') : null;
      const sorted = [...rows].sort((a, b) => {
        if (how === 'name') return num(a, 'order') - num(b, 'order');
        const x = key(a), y = key(b);
        if (x == null && y == null) return num(a, 'order') - num(b, 'order');
        if (x == null) return 1; if (y == null) return -1; // entries without the value go last
        return how === 'price-asc' ? x - y : y - x;
      });
      list.append(...sorted);
      btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dbClass === cls)));
      const h = new URLSearchParams(); if (cls) h.set('c', cls); if (how !== 'name') h.set('s', how);
      history.replaceState(null, '', h.toString() ? '#' + h.toString() : location.pathname + location.search);
    };
    const h = new URLSearchParams(location.hash.slice(1));
    if (btns.some((b) => b.dataset.dbClass === h.get('c'))) cls = h.get('c');
    if ([...sort.options].some((o) => o.value === h.get('s'))) sort.value = h.get('s');
    btns.forEach((b) => b.addEventListener('click', () => { cls = b.dataset.dbClass; apply(); }));
    find.addEventListener('input', apply);
    sort.addEventListener('change', apply);
    apply();
  }
})();
