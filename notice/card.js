/* LINE 公告圖片：在本機用 canvas 畫出來 */
(function () {
'use strict';
const F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const THEMES = [
  { n: '藍', c: '#1f4e8c', t: '#eaf1f9' }, { n: '綠', c: '#1d6b45', t: '#e9f4ee' }, { n: '紅', c: '#a32d23', t: '#fbeeec' },
  { n: '紫', c: '#5b3f8f', t: '#f1edf8' }, { n: '棕', c: '#7a4a12', t: '#fbf2e4' }, { n: '黑', c: '#2b3540', t: '#eef1f4' },
];
const SIZE = { auto: [1080, 0], tall: [1080, 1440], square: [1080, 1080] };
const NOHEAD = /^[，。、；：？！」』）》〉】～%\])]/;
function wrap(x, text, max) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const tk = para.match(/[A-Za-z0-9@#&.,:\/\-_'+%?=]+|\s+|[^\s]/g) || ['']; let l = '';
    for (let t of tk) {
      if (x.measureText(l + t).width <= max || (NOHEAD.test(t) && l && x.measureText(l).width <= max)) { l += t; continue; }
      if (l.trim()) { out.push(l.trimEnd()); l = ''; }
      if (/^\s+$/.test(t)) continue;
      while (x.measureText(t).width > max) { let k = t.length; while (k > 1 && x.measureText(t.slice(0, k)).width > max) k--; out.push(t.slice(0, k)); t = t.slice(k); }
      l = t;
    }
    out.push(l.trimEnd());
  }
  return out;
}
function layout(x, o, k, W) {
  const P = 68, f = (w, s) => w + ' ' + Math.round(s * k) + 'px ' + F, R = { P, k, f, rows: [] };
  x.font = f(800, 58); R.title = wrap(x, o.title, W - P * 2); R.lh = 58 * k * 1.38;
  R.head = 56 * k + 44 * k + 30 * k + R.title.length * R.lh + 46 * k;
  const L = o.lines.split('\n').map(s => s.trim()).filter(Boolean).map(s => { if (/^◆/.test(s)) return { g: s.replace(/^◆\s*/, '') }; const m = s.match(/^([^：:]{1,9})[：:]\s*(.+)$/); return m && !/^https?$/.test(m[1]) ? { l: m[1], v: m[2] } : { v: s }; });
  x.font = f(700, 34); const lw = Math.min(W * .3, Math.max(0, ...L.filter(r => r.l).map(r => x.measureText(r.l).width)));
  let y = 0;
  for (const r of L) {
    if (r.g) { x.font = f(800, 38); r.t = wrap(x, r.g, W - P * 2 - 30 * k); r.h = r.t.length * 38 * k * 1.4 + 20 * k; if (y) y += 14 * k; }
    else { x.font = f(500, 40); r.x = r.l ? lw + 30 * k : 0; r.t = wrap(x, r.v, W - P * 2 - r.x); x.font = f(700, 34); r.lt = r.l ? wrap(x, r.l, lw + 2) : []; r.h = Math.max(r.t.length * 40 * k * 1.45, r.lt.length * 34 * k * 1.45) + 26 * k; }
    r.y = y; y += r.h;
  }
  R.rows = L; R.body = y; R.qr = o.url ? 250 * Math.max(.72, k) : 0; R.foot = (o.url ? R.qr + 70 * k : 0) + 96 * k;
  R.total = R.head + 40 * k + R.body + 20 * k + R.foot; return R;
}
function qr(x, url, X, Y, S) {
  let q; try { q = window.qrcode(0, 'M'); q.addData(url); q.make(); } catch (e) { return false; }
  const n = q.getModuleCount(), c = S / (n + 4); x.fillStyle = '#fff'; x.fillRect(X, Y, S, S); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) { const a = Math.round(X + (i + 2) * c), b = Math.round(Y + (r + 2) * c); x.fillRect(a, b, Math.round(X + (i + 3) * c) - a, Math.round(Y + (r + 3) * c) - b); }
  return true;
}
function draw(cv, o) {
  const [W, H0] = SIZE[o.size] || SIZE.auto, T = THEMES[o.theme] || THEMES[0], x = cv.getContext('2d'); let R, H = H0, note = '';
  if (H0) { for (let k = 1.3; k >= .52; k -= .04) { R = layout(x, o, k, W); if (R.total <= H0) break; } if (R.total > H0) { H = Math.ceil(R.total); note = '內容較多，已自動加長。可刪減文字，或改用「長圖」。'; } }
  else { R = layout(x, o, 1, W); H = Math.max(860, Math.ceil(R.total)); }
  const { P, k, f } = R; cv.width = W; cv.height = H; x.textBaseline = 'middle';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = T.c; x.fillRect(0, 0, W, R.head);
  x.font = f(700, 34); const tw = x.measureText(o.tag).width; x.fillStyle = '#fff'; x.fillRect(P, 56 * k, tw + 44 * k, 56 * k); x.fillStyle = T.c; x.fillText(o.tag, P + 22 * k, 56 * k + 29 * k);
  x.fillStyle = '#fff'; x.font = f(800, 58); R.title.forEach((l, i) => x.fillText(l, P, 130 * k + 6 * k + (i + .5) * R.lh));
  const free = Math.max(0, H - R.total), y0 = R.head + 40 * k + Math.min(free * .3, 60 * k), n = R.rows.length, gap = H0 && n > 1 ? Math.min(free * .5 / (n - 1), 36 * k) : 0;
  R.rows.forEach((r, i) => {
    const y = y0 + r.y + gap * i;
    if (r.g) { x.fillStyle = T.t; x.fillRect(P, y, W - P * 2, r.h - 8 * k); x.fillStyle = T.c; x.font = f(800, 38); r.t.forEach((l, j) => x.fillText(l, P + 16 * k, y + 6 * k + (j + .5) * 38 * k * 1.4)); return; }
    x.fillStyle = T.c; x.font = f(700, 34); r.lt.forEach((l, j) => x.fillText(l, P, y + (j + .5) * 40 * k * 1.45));
    x.fillStyle = '#1a2632'; x.font = f(500, 40); r.t.forEach((l, j) => x.fillText(l, P + r.x, y + (j + .5) * 40 * k * 1.45));
    const nx = R.rows[i + 1]; if (nx && !nx.g) { x.fillStyle = '#dde4ea'; x.fillRect(P, y + r.h - 12 * k + gap / 2, W - P * 2, 2); }
  });
  const fy = H - 96 * k;
  if (o.url) { const S = R.qr, Y = fy - S - 30 * k; x.fillStyle = T.t; x.fillRect(P, Y - 16 * k, W - P * 2, S + 32 * k); if (qr(x, o.url, W - P - S - 16 * k, Y, S)) { x.fillStyle = T.c; x.font = f(800, 40); x.fillText('掃描 QR code', P + 30 * k, Y + S * .36); x.fillStyle = '#34424f'; x.font = f(500, 32); x.fillText(o.urlName || '查看詳細資訊', P + 30 * k, Y + S * .36 + 56 * k); } }
  x.fillStyle = T.c; x.fillRect(0, H - 14 * k, W, 14 * k); x.fillStyle = '#4f5f6e'; x.font = f(700, 32); x.fillText(o.foot || '', P, fy + 42 * k);
  return { note, w: W, h: H };
}
window.Card = { draw, THEMES };
})();
