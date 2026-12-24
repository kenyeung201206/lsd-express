// Owner tool (/tools/pins/): click the map in step order to place numbered pins; copy the JSON into data/guides.json.
(() => {
  'use strict';
  const root = document.querySelector('[data-pins-tool]');
  if (!root) return;
  const sel = root.querySelector('[data-pins-guide]');
  const box = root.querySelector('[data-pins-map]');
  const img = root.querySelector('[data-pins-img]');
  const out = root.querySelector('[data-pins-out]');
  const status = root.querySelector('[data-pins-status]');
  let pins = [];
  const opt = () => sel.selectedOptions[0];
  // Pin numbers are step numbers: only steps marked with mapPin get one, in step order.
  const wanted = () => { try { return JSON.parse(opt().dataset.steps || '[]'); } catch { return []; } };
  const todo = () => wanted().filter((n) => !pins.some((p) => p.n === n));
  const draw = () => {
    box.querySelectorAll('.pin').forEach((p) => p.remove());
    for (const p of pins) {
      const el = document.createElement('span');
      el.className = 'pin';
      el.style.left = p.x + '%'; el.style.top = p.y + '%';
      const n = document.createElement('span'); n.textContent = String(p.n); el.append(n);
      box.append(el);
    }
    out.value = JSON.stringify(pins);
    const next = todo()[0];
    status.textContent = next ? `下一下：第 ${next} 步的位置（還有 ${todo().length} 個）` : `全部 ${pins.length} 個圖釘都放好了，可以複製。`;
  };
  const load = () => {
    img.src = opt().dataset.src;
    try { pins = JSON.parse(opt().dataset.pins || '[]'); } catch { pins = []; }
    draw();
  };
  const params = new URLSearchParams(location.search);
  if (params.get('g') && [...sel.options].some((o) => o.value === params.get('g'))) sel.value = params.get('g');
  sel.addEventListener('change', load);
  img.addEventListener('click', (e) => {
    const r = img.getBoundingClientRect();
    const r1 = (v) => Math.round(v * 10) / 10;
    const n = todo()[0];
    if (!n) return;
    pins.push({ n, x: r1(((e.clientX - r.left) / r.width) * 100), y: r1(((e.clientY - r.top) / r.height) * 100) });
    draw();
  });
  root.querySelector('[data-pins-undo]').addEventListener('click', () => { pins.pop(); draw(); });
  root.querySelector('[data-pins-clear]').addEventListener('click', () => { pins = []; draw(); });
  root.querySelector('[data-pins-copy]').addEventListener('click', async () => {
    out.select();
    try { await navigator.clipboard.writeText(out.value); status.textContent = '已複製，貼到 data/guides.json 的 map.pins。'; } catch { status.textContent = '請手動複製下方文字。'; }
  });
  load();
})();
