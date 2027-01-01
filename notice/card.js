/* LINE 公告圖片：在本機用 canvas 畫出來 */
(function () {
'use strict';
const F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const THEMES = [
  { n: '藍', c: '#1f4e8c', d: '#12325f', a: '#ffe06b' }, { n: '綠', c: '#22624d', d: '#123d2f', a: '#ffe06b' }, { n: '紅', c: '#a92c1c', d: '#6b170c', a: '#ffdf94' },
  { n: '紫', c: '#5b3f8f', d: '#38235f', a: '#ffd3e2' }, { n: '棕', c: '#7d4a14', d: '#4b2a07', a: '#ffdc8c' }, { n: '黑', c: '#2c3a42', d: '#17222a', a: '#ffe06b' },
];
/* 線條圖示，網頁與圖片共用（24×24） */
const O = 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z';
const ICONS = {
  home: 'M3.5 11.5L12 4l8.5 7.5M6 10v10h4.5v-5.500h3V20H18V10', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', pen: 'M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4', note: 'M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.200.8 3.5 2.700 3.5 5.600',
  globe: O + 'M3 12h18M12 3c3 3 3.800 6 3.800 9s-.8 6-3.800 9c-3-3-3.800-6-3.800-9s.8-6 3.800-9z', chat: 'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5',
  cal: 'M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4', clock: O + 'M12 7v5.5l3.5 2', pin: 'M12 21c-4.5-4.700-7-8-7-11a7 7 0 0 1 14 0c0 3-2.5 6.300-7 11zM12 12.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5z',
  phone: 'M5 4h4l1.5 5-2.300 1.5a12 12 0 0 0 5.300 5.300L15 13.5l5 1.5v4c0 .6-.4 1-1 1C11 20 4 13 4 5c0-.6.4-1 1-1z', link: 'M10 14a4 4 0 0 0 6 .4l3-3a4.200 4.200 0 0 0-6-6l-1.5 1.5M14 10a4 4 0 0 0-6-.4l-3 3a4.200 4.200 0 0 0 6 6l1.5-1.5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2', folder: 'M3 6h6l2 2.5h10V19H3z', paste: 'M9 5H6v16h12V5h-3M9 3h6v4H9z', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', down: 'M12 4v11M7.5 11l4.5 4.5L16.5 11M5 20h14', share: 'M12 15V4M7.5 8L12 3.5 16.5 8M5 12v8h14v-8',
};
const svg = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>';
const iconOf = (k, v) => /電話|洽詢|聯絡/.test(k) ? 'phone' : /https?:|網址|連結/.test(k + v) ? 'link' : /地點|會場|地址/.test(k) ? 'pin' : /日期|期限|期間|期程|截止/.test(k) ? 'cal' : /時間|時數/.test(k) ? 'clock' : /對象|人員|人數|名額|講師|主持/.test(k) ? 'people' : 'note';
function rr(x, X, Y, W, H, r, col) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); x.fillStyle = col; x.fill(); }
const SIZE = { auto: [1080, 0], tall: [1080, 1440], square: [1080, 1080] };
const NOHEAD = /^[，。、；：？！」』）》〉】～%\])]/;
function wrap(x, text, max) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const tk = para.match(/[A-Za-z0-9@#&.,:\/\-_'+%?=]+|\s+|[^\s]/g) || ['']; let l = '';
    for (let t of tk) {
      if (x.measureText(l + t).width <= max || (NOHEAD.test(t) && l && x.measureText(l).width <= max)) { l += t; continue; }
      let hold = ''; const m = l.match(/[（(「『《〈【]+$/); if (m && m[0].length < l.length) { hold = m[0]; l = l.slice(0, -hold.length); }
      if (l.trim()) { out.push(l.trimEnd()); l = ''; }
      t = hold + t;
      if (/^\s+$/.test(t)) continue;
      while (x.measureText(t).width > max) { let k = t.length; while (k > 1 && x.measureText(t.slice(0, k)).width > max) k--; out.push(t.slice(0, k)); t = t.slice(k); }
      l = t;
    }
    out.push(l.trimEnd());
  }
  return out;
}
/* 版面：左欄放日曆頁或項目名稱，右欄放內容，全圖同一條對齊線 */
const M = 72, COL = 168, INK = '#1c2724', DATE = /^(?:民國)?(?:\d{2,4}[\/.年])?(\d{1,2})[\/月](\d{1,2})(?!\d)/, DUE = /期限|截止/;
const SZ = { title: 76, lab: 36, val: 42, big: 52, grp: 44 };
function layout(x, o, k, W) {
  const CW = W - M * 2, f = (w, s) => w + ' ' + Math.round(s * k) + 'px ' + F, R = { CW, k, f };
  x.font = f(900, R.ts = SZ.title); R.title = wrap(x, o.title, CW);
  // 最後一行只剩一兩個字時，略縮字級收回上一行
  if (R.title.length > 1 && R.title[R.title.length - 1].length < 3) for (let s = SZ.title - 2; s >= 60; s -= 2) { x.font = f(900, s); const t = wrap(x, o.title, CW); if (t.length < R.title.length) { R.title = t; R.ts = s; break; } }
  R.lh = R.ts * k * 1.3; R.head = 176 * k + R.title.length * R.lh + 52 * k;
  const L = o.lines.split('\n').map(s => s.trim()).filter(Boolean).map(s => { if (/^◆/.test(s)) return { g: s.replace(/^◆\s*/, '') }; const m = s.match(/^([^：:]{1,9})[：:]\s*(.+)$/); return m && !/^https?$/.test(m[1]) ? { l: m[1], v: m[2] } : { v: s }; });
  const TX = COL * k; let y = 0;
  for (const r of L) {
    if (r.g) { x.font = f(900, SZ.grp); r.t = wrap(x, r.g, CW - 32 * k); r.h = r.t.length * SZ.grp * k * 1.35 + 44 * k; if (y) y += 20 * k; }
    else {
      const d = r.l && r.v.match(DATE); if (d && +d[1] > 0 && +d[1] < 13 && +d[2] > 0 && +d[2] < 32) r.d = [+d[1], +d[2]];
      const s = r.d ? SZ.big : SZ.val; x.font = f(r.d ? 900 : 500, s); r.s = s * k; r.t = wrap(x, r.v, r.l ? CW - TX : CW);
      if (r.d) r.h = Math.max(132 * k, SZ.lab * k * 1.5 + r.t.length * r.s * 1.32) + 44 * k;
      else { x.font = f(700, SZ.lab); r.lt = r.l ? wrap(x, r.l, TX - 20 * k) : []; r.h = Math.max(r.t.length, r.lt.length) * r.s * 1.45 + 36 * k; }
    }
    r.y = y; y += r.h;
  }
  R.rows = L; R.body = y; R.qr = o.url ? 236 * Math.max(.82, k) : 0; R.band = o.url ? R.qr + 56 * k : 0; R.foot = (o.foot ? 104 : 28) * k; R.pad = 36 * k;
  R.total = R.head + R.pad * 2 + R.body + R.band + R.foot; return R;
}
function qr(x, url, X, Y, S) {
  let q; try { q = window.qrcode(0, 'M'); q.addData(url); q.make(); } catch (e) { return false; }
  const n = q.getModuleCount(), c = S / (n + 8); x.fillStyle = '#fff'; x.fillRect(X, Y, S, S); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) { const a = Math.round(X + (i + 4) * c), b = Math.round(Y + (r + 4) * c); x.fillRect(a, b, Math.round(X + (i + 5) * c) - a, Math.round(Y + (r + 5) * c) - b); }
  return true;
}
/* 日曆頁 */
function leaf(x, X, Y, k, d, col, f) {
  const w = 132 * k, h = 132 * k, b = 42 * k; rr(x, X, Y, w, h, 10 * k, col); x.fillStyle = '#fff'; x.fillRect(X + 4 * k, Y + b, w - 8 * k, h - b - 4 * k);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = f(700, 30); x.fillText(d[0] + '月', X + w / 2, Y + b / 2 + 2 * k); x.fillStyle = INK; x.font = f(900, 72); x.fillText(d[1], X + w / 2, Y + b + (h - b) / 2 + 3 * k); x.textAlign = 'left';
}
function draw(cv, o) {
  const [W, H0] = SIZE[o.size] || SIZE.auto, T = THEMES[o.theme] || THEMES[0], x = cv.getContext('2d'); let R, H = H0, note = '';
  if (H0) { for (let k = 1.3; k >= .52; k -= .04) { R = layout(x, o, k, W); if (R.total <= H0) break; } if (R.total > H0) { H = Math.ceil(R.total); note = '內容較多，已自動加長。可刪減文字，或改用「長圖」。'; } }
  else { R = layout(x, o, 1, W); H = Math.max(620, Math.ceil(R.total)); }
  const { CW, k, f } = R, TX = M + COL * k; cv.width = W; cv.height = H; x.textBaseline = 'middle';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  // 標題區
  x.fillStyle = T.c; x.fillRect(0, 0, W, R.rows.length ? R.head : H);
  x.font = f(900, 38); const tw = x.measureText(o.tag).width; x.fillStyle = T.a; x.fillRect(M, 64 * k, tw + 44 * k, 68 * k); x.fillStyle = T.d; x.fillText(o.tag, M + 22 * k, 99 * k);
  x.fillStyle = '#fff'; x.font = f(900, R.ts); R.title.forEach((l, i) => x.fillText(l, M, 166 * k + (i + .5) * R.lh));
  // 內容
  const bot = H - R.foot - R.band, free = Math.max(0, H - R.total), n = R.rows.length, gap = n > 1 ? Math.min(free * .8 / (n - 1), 56 * k) : 0, y0 = R.head + R.pad + (free - gap * (n - 1)) / 2;
  R.rows.forEach((r, i) => {
    const y = y0 + r.y + gap * i, nx = R.rows[i + 1];
    if (r.g) { const h = r.t.length * SZ.grp * k * 1.35; x.fillStyle = T.c; x.fillRect(M, y + 20 * k, 12 * k, h); x.font = f(900, SZ.grp); r.t.forEach((l, j) => x.fillText(l, M + 32 * k, y + 20 * k + (j + .5) * SZ.grp * k * 1.35)); return; }
    if (r.d) {
      const th = SZ.lab * k * 1.5 + r.t.length * r.s * 1.32, c = y + r.h / 2, a = c - th / 2; leaf(x, M, c - 66 * k, k, r.d, DUE.test(r.l) ? '#c1301c' : T.c, f);
      x.fillStyle = DUE.test(r.l) ? '#c1301c' : T.c; x.font = f(700, SZ.lab); x.fillText(r.l, TX, a + SZ.lab * k * .7); x.fillStyle = INK; x.font = f(900, SZ.big); r.t.forEach((l, j) => x.fillText(l, TX, a + SZ.lab * k * 1.5 + (j + .5) * r.s * 1.32));
    } else {
      const lh = r.s * 1.45, c = y + 18 * k + lh / 2; x.fillStyle = T.c; x.font = f(700, SZ.lab); r.lt.forEach((l, j) => x.fillText(l, M, c + j * lh)); x.fillStyle = INK; x.font = f(500, SZ.val); r.t.forEach((l, j) => x.fillText(l, r.l ? TX : M, c + j * lh));
    }
    if (nx && !nx.g) { x.fillStyle = '#d9e0e3'; x.fillRect(M, Math.round(y + r.h + gap / 2) - 1, CW, 2); }
  });
  // QR code
  if (o.url) {
    const S = R.qr; x.fillStyle = T.a; x.fillRect(0, bot, W, R.band);
    if (qr(x, o.url, W - M - S, bot + (R.band - S) / 2, S)) { const c = bot + R.band / 2; x.fillStyle = T.d; x.font = f(900, 56); x.fillText(o.urlName || '查看詳細資訊', M, c - 32 * k); x.font = f(500, 36); x.fillText('請掃描右側 QR code', M, c + 40 * k); }
  }
  x.fillStyle = T.c; x.fillRect(0, H - R.foot, W, R.foot + 1); if (o.foot) { x.fillStyle = '#fff'; x.font = f(700, 40); x.fillText(wrap(x, o.foot, CW)[0], M, H - R.foot / 2 + 2 * k); }
  return { note, w: W, h: H };
}
window.Card = { draw, THEMES, svg, iconOf };
})();
