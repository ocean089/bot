/* LINE 公告圖片：在本機用 canvas 畫出來 */
(function () {
'use strict';
const F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const THEMES = [
  { n: '藍', c: '#1f4e8c', d: '#12325f', a: '#ffd166', t: '#e8f0fa' }, { n: '綠', c: '#17694a', d: '#0b4430', a: '#ffd98a', t: '#e6f3ec' }, { n: '紅', c: '#b03328', d: '#7c1c16', a: '#ffe0a3', t: '#fceeea' },
  { n: '紫', c: '#5b3f8f', d: '#3a2466', a: '#ffc9de', t: '#f1ecf9' }, { n: '棕', c: '#8a5113', d: '#5c3307', a: '#ffe2a8', t: '#fbf1e1' }, { n: '黑', c: '#2b3540', d: '#151c23', a: '#9fe0d0', t: '#ebeff2' },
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
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 5.5H4.5c0 3 1.200 4.5 3.700 5M16 5.5h3.5c0 3-1.200 4.5-3.700 5M12 14v6M8 20h8', book: 'M12 6.5C10 5 7 4.5 3.5 4.5V18c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20', horn: 'M4 10v4h3l8 4.5v-13L7 10zM7.5 14L9 20h2.5M18 9.5c1.300 1.300 1.300 3.700 0 5',
};
const svg = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>';
const iconOf = (k, v) => /電話|洽詢|聯絡/.test(k) ? 'phone' : /https?:|網址|連結/.test(k + v) ? 'link' : /地點|會場|地址/.test(k) ? 'pin' : /日期|期限|期間|期程|截止/.test(k) ? 'cal' : /時間|時數/.test(k) ? 'clock' : /對象|人員|人數|名額|講師|主持/.test(k) ? 'people' : 'note';
const tagIcon = t => /競賽|比賽/.test(t) ? 'trophy' : /研習|課程|教學|閱讀/.test(t) ? 'book' : /會議/.test(t) ? 'people' : 'horn';
function icon(x, n, X, Y, S, col, w) { x.save(); x.translate(X, Y); x.scale(S / 24, S / 24); x.strokeStyle = col; x.lineWidth = w || 1.9; x.lineJoin = x.lineCap = 'round'; x.stroke(new Path2D(ICONS[n])); x.restore(); }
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
const ROW = 40, LAB = 34, BOLD = /日期|時間|期限|期間|截止/;
function layout(x, o, k, W) {
  const M = 44, P = M + 44, IW = 80 * k, CW = W - P * 2, f = (w, s) => w + ' ' + Math.round(s * k) + 'px ' + F, R = { M, P, IW, CW, k, f };
  x.font = f(800, 60); R.title = wrap(x, o.title, W - 68 * 2); R.lh = 60 * k * 1.36; R.head = 140 * k + R.title.length * R.lh + 36 * k;
  const L = o.lines.split('\n').map(s => s.trim()).filter(Boolean).map(s => { if (/^◆/.test(s)) return { g: s.replace(/^◆\s*/, '') }; const m = s.match(/^([^：:]{1,9})[：:]\s*(.+)$/); return m && !/^https?$/.test(m[1]) ? { l: m[1], v: m[2] } : { v: s }; });
  x.font = f(700, LAB); const lw = Math.min(W * .26, Math.max(0, ...L.filter(r => r.l).map(r => x.measureText(r.l).width)));
  let y = 0;
  for (const r of L) {
    if (r.g) { x.font = f(800, 38); r.t = wrap(x, r.g, CW - 48 * k); r.h = r.t.length * 38 * k * 1.4 + 38 * k; if (y) y += 10 * k; }
    else { r.w = r.l && BOLD.test(r.l) ? 800 : 500; r.x = IW + (r.l ? lw + 28 * k : 0); x.font = f(r.w, ROW); r.t = wrap(x, r.v, CW - r.x); x.font = f(700, LAB); r.lt = r.l ? wrap(x, r.l, lw + 2) : []; r.h = Math.max(r.t.length, r.lt.length, 1) * ROW * k * 1.45 + 32 * k; }
    r.y = y; y += r.h;
  }
  R.rows = L; R.body = y; R.qr = o.url ? 220 * Math.max(.8, k) : 0; R.foot = 104 * k; R.pad = 34 * k;
  R.total = R.head + R.pad + R.body + (o.url ? R.qr + 40 * k + 20 * k : 0) + (o.url ? 28 : 22) * k + R.foot; return R;
}
function qr(x, url, X, Y, S) {
  let q; try { q = window.qrcode(0, 'M'); q.addData(url); q.make(); } catch (e) { return false; }
  const n = q.getModuleCount(), c = S / (n + 4); rr(x, X, Y, S, S, S * .06, '#fff'); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (q.isDark(r, i)) { const a = Math.round(X + (i + 2) * c), b = Math.round(Y + (r + 2) * c); x.fillRect(a, b, Math.round(X + (i + 3) * c) - a, Math.round(Y + (r + 3) * c) - b); }
  return true;
}
function draw(cv, o) {
  const [W, H0] = SIZE[o.size] || SIZE.auto, T = THEMES[o.theme] || THEMES[0], x = cv.getContext('2d'); let R, H = H0, note = '';
  if (H0) { for (let k = 1.3; k >= .52; k -= .04) { R = layout(x, o, k, W); if (R.total <= H0) break; } if (R.total > H0) { H = Math.ceil(R.total); note = '內容較多，已自動加長。可刪減文字，或改用「長圖」。'; } }
  else { R = layout(x, o, 1, W); H = Math.max(560, Math.ceil(R.total)); }
  const { M, P, IW, CW, k, f } = R; cv.width = W; cv.height = H; x.textBaseline = 'middle';
  // 底色與標題區
  x.fillStyle = T.t; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, W, R.head); g.addColorStop(0, T.d); g.addColorStop(1, T.c); x.fillStyle = g; x.fillRect(0, 0, W, R.head + 90 * k);
  x.save(); x.beginPath(); x.rect(0, 0, W, R.head); x.clip(); x.globalAlpha = .13; icon(x, tagIcon(o.tag), W - 330 * k, -24 * k, 340 * k, '#fff', 1.5); x.restore();
  x.font = f(800, 34); rr(x, 68, 50 * k, x.measureText(o.tag).width + 56 * k, 62 * k, 31 * k, T.a); x.fillStyle = T.d; x.fillText(o.tag, 68 + 28 * k, 50 * k + 32 * k);
  x.fillStyle = '#fff'; x.font = f(800, 60); R.title.forEach((l, i) => x.fillText(l, 68, 134 * k + (i + .5) * R.lh));
  // 白色內容卡
  const by = H - R.foot; x.save(); x.shadowColor = 'rgba(15,30,50,.18)'; x.shadowBlur = 26 * k; x.shadowOffsetY = 8 * k; rr(x, M, R.head, W - M * 2, by - R.head, 30 * k, '#fff'); x.restore();
  const free = Math.max(0, H - R.total), n = R.rows.length, gap = n > 1 ? Math.min(free * .7 / (n - 1), 44 * k) : 0, y0 = R.head + R.pad + Math.max(0, (free - gap * (n - 1)) / 2), LH = ROW * k * 1.45;
  R.rows.forEach((r, i) => {
    const y = y0 + r.y + gap * i;
    if (r.g) { rr(x, P - 14 * k, y + 4 * k, CW + 28 * k, r.h - 16 * k, 14 * k, T.t); x.fillStyle = T.c; x.font = f(800, 38); r.t.forEach((l, j) => x.fillText(l, P + 12 * k, y + 15 * k + (j + .5) * 38 * k * 1.4)); return; }
    const c = y + 10 * k + LH / 2; rr(x, P - 6 * k, c - 30 * k, 60 * k, 60 * k, 18 * k, T.t); icon(x, r.l ? iconOf(r.l, r.v) : 'note', P + 6 * k, c - 18 * k, 36 * k, T.c, 2);
    x.fillStyle = T.c; x.font = f(700, LAB); r.lt.forEach((l, j) => x.fillText(l, P + IW, c + j * LH));
    x.fillStyle = '#1a2632'; x.font = f(r.w, ROW); r.t.forEach((l, j) => x.fillText(l, P + r.x, c + j * LH));
    const nx = R.rows[i + 1]; if (nx && !nx.g) { x.fillStyle = '#e3e8ed'; x.fillRect(P + IW, y + r.h - 6 * k + gap / 2, CW - IW, 2); }
  });
  if (o.url) {
    const S = R.qr, h = S + 40 * k, Y = by - h - 28 * k; rr(x, P - 16 * k, Y, CW + 32 * k, h, 22 * k, T.c);
    if (qr(x, o.url, W - P - S - 4 * k, Y + 20 * k, S)) { x.fillStyle = '#fff'; x.font = f(800, 46); x.fillText(o.urlName || '查看詳細資訊', P + 22 * k, Y + h * .4); x.fillStyle = T.a; x.font = f(700, 32); x.fillText('請掃描右側 QR code', P + 22 * k, Y + h * .4 + 60 * k); }
  }
  x.fillStyle = T.c; x.font = f(800, 34); x.textAlign = 'center'; x.fillText(o.foot || '', W / 2, by + R.foot / 2 + 4 * k); x.textAlign = 'left';
  return { note, w: W, h: H };
}
window.Card = { draw, THEMES, svg, iconOf };
})();
