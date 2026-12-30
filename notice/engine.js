/* 檔案讀取引擎。
   重點：每份檔案各自開一個背景執行緒（Worker），讀完或逾時就整個關掉，
   所以再大的、壞掉的 PDF 都不會讓畫面卡住，也不會拖累下一份。 */
(function () {
'use strict';
const abs = p => new URL(p, document.baseURI).href;
const MAX_MB = 200, MAX_PAGES = 12, OCR_PAGES = 4, IDLE = 30000;
class ReadError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

const once = {};
const script = u => once[u] || (once[u] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete once[u]; s.remove(); no(new ReadError('lib', '讀取元件沒有載入，請檢查網路後重試')); }; document.head.appendChild(s); }));

let workerUrl = '';
/* 用 blob 啟動 Worker，讓它繼承本頁「不准連到外站」的安全規則 */
function spawn() {
  if (!workerUrl) workerUrl = URL.createObjectURL(new Blob(['importScripts(' + JSON.stringify(abs('vendor/pdf.worker.min.js')) + ');'], { type: 'text/javascript' }));
  return new Worker(workerUrl);
}

/* 開啟一份 PDF；回傳 {doc, close, touch, guard} */
async function open(file, o) {
  o = o || {};
  if (file.size > MAX_MB * 1048576) throw new ReadError('big', '檔案超過 ' + MAX_MB + ' MB，請先拆分');
  await script(abs('vendor/pdf.min.js'));
  const lib = window.pdfjsLib, w = spawn(), pw = new lib.PDFWorker({ port: w });
  let fail, timer, task, closed = false, waiting = false;
  const broken = new Promise((_, no) => { fail = no; }); broken.catch(() => {});
  const touch = () => { clearTimeout(timer); if (!closed && !waiting) timer = setTimeout(() => fail(new ReadError('slow', '讀取逾時，已自動略過')), IDLE); };
  const close = () => { if (closed) return; closed = true; clearTimeout(timer); if (o.signal) o.signal.removeEventListener('abort', stop); try { task && task.destroy().catch(() => {}); } catch (e) {} setTimeout(() => { try { pw.destroy(); } catch (e) {} w.terminate(); }, 50); };
  const stop = () => fail(new ReadError('stop', '已取消'));
  if (o.signal) { if (o.signal.aborted) stop(); o.signal.addEventListener('abort', stop); }
  w.addEventListener('error', () => fail(new ReadError('lib', '讀取元件發生錯誤')));
  const guard = p => { touch(); return Promise.race([p, broken]).then(v => { touch(); return v; }); };
  try {
    const head = new Uint8Array(await guard(file.slice(0, 1024).arrayBuffer()));
    if (!String.fromCharCode.apply(null, head).includes('%PDF')) throw new ReadError('bad', '這不是有效的 PDF 檔');
    const data = new Uint8Array(await guard(file.arrayBuffer()));
    task = lib.getDocument({ data, worker: pw, isEvalSupported: false, cMapUrl: abs('vendor/cmaps/'), cMapPacked: true, standardFontDataUrl: abs('vendor/fonts/') });
    task.onPassword = (cb, why) => {
      if (!o.password) return fail(new ReadError('lock', '檔案有密碼保護'));
      waiting = true; clearTimeout(timer);
      o.password(why === 2).then(p => { waiting = false; if (p == null) fail(new ReadError('lock', '檔案有密碼保護')); else { touch(); cb(p); } });
    };
    const doc = await guard(task.promise);
    return { doc, close, guard };
  } catch (e) {
    close();
    if (e instanceof ReadError) throw e;
    throw new ReadError('bad', '檔案損毀，無法讀取');
  }
}

/* 依座標把零散的字排回一行一行，並去掉左側裝訂線 */
const DOTS = /^[\s.．·‧•・∙…⋯︰︙:：\-－_|｜裝訂線]+$/;
function toLines(items, view) {
  const W = view[2] - view[0], rows = [];
  for (const it of items) {
    const s = it.str; if (!s || !s.trim()) continue;
    const m = it.transform, x = m[4] - view[0], y = m[5], h = Math.hypot(m[2], m[3]) || it.height || 10;
    if (Math.abs(m[1]) > Math.abs(m[0]) + .01) continue;              // 直排的浮水印、側邊章
    if (x < W * .13 && s.trim().length <= 2 && DOTS.test(s)) continue; // 裝訂線
    if (/^\d{1,3}$/.test(s.trim()) && (x > W * .92 || x + (it.width || 0) < W * .07)) continue; // 印在邊界的收文頁碼
    let r = null; for (let i = rows.length - 1; i >= 0 && i > rows.length - 40; i--) if (Math.abs(rows[i].y - y) <= Math.max(2, Math.min(rows[i].h, h) * .45)) { r = rows[i]; break; }
    if (!r) rows.push(r = { y, h, p: [] });
    r.p.push({ x, s, w: it.width || 0 });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => {
    r.p.sort((a, b) => a.x - b.x); let o = '', end = null;
    for (const p of r.p) { if (end !== null && p.x - end > r.h * .8 && !/\s$/.test(o)) o += ' '; o += p.s; end = p.x + p.w; }
    return o.trim();
  }).filter(Boolean);
}

const good = t => { const s = t.replace(/\s/g, ''), c = (s.match(/[\u3400-\u9fff]/g) || []).length, bad = (s.match(/[\uFFFD\uE000-\uF8FF\u0000-\u0008]/g) || []).length; return c >= 25 && bad < c * .3; };

async function readPdf(file, o) {
  const S = await open(file, o), n = Math.min(S.doc.numPages, MAX_PAGES), out = [];
  try {
    for (let i = 1; i <= n; i++) {
      o.progress && o.progress('讀取第 ' + i + '／' + n + ' 頁', i / n);
      const pg = await S.guard(S.doc.getPage(i)), tc = await S.guard(pg.getTextContent());
      out.push(toLines(tc.items, pg.view).join('\n')); pg.cleanup();
      const sofar = out.join('\n');
      if (/^主\s*旨\s*[：:]/m.test(sofar) && /^正\s*本\s*[：:]/m.test(sofar)) break; // 公文到「正本」就結束，後面是附件
    }
    const text = out.join('\n');
    if (good(text)) return { text, pages: S.doc.numPages };
    // 沒有文字層：掃描檔，改用文字辨識
    const k = Math.min(S.doc.numPages, OCR_PAGES), res = [];
    for (let i = 1; i <= k; i++) {
      const cv = await render(S, i, 2000);
      res.push(await ocr(cv, (m, p) => o.progress && o.progress('文字辨識 第 ' + i + '／' + k + ' 頁' + m, (i - 1 + p) / k), o.signal, S));
      cv.width = cv.height = 0;
      if (/正本[：:]/.test(res.join(''))) break;
    }
    return { text: res.join('\n'), pages: S.doc.numPages, ocr: true };
  } finally { S.close(); }
}
async function render(S, i, width) {
  const pg = await S.guard(S.doc.getPage(i)), v0 = pg.getViewport({ scale: 1 }), k = Math.min(width / v0.width, Math.sqrt(6e6 / (v0.width * v0.height))), v = pg.getViewport({ scale: k });
  const cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
  await S.guard(pg.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: v }).promise); pg.cleanup();
  return cv;
}

/* ---------- 掃描檔、照片：本機文字辨識 ---------- */
let tess = null, tick = null, idle = null;
async function ocr(img, prog, signal, S) {
  clearTimeout(idle); tick = prog;
  prog('，準備辨識元件（首次約 6 MB）', 0);
  let t, stop; const dead = new Promise((_, no) => { stop = () => no(new ReadError('stop', '已取消')); t = setTimeout(() => no(new ReadError('slow', '辨識逾時，已自動略過')), 150000); if (signal) { signal.aborted && stop(); signal.addEventListener('abort', stop); } }); dead.catch(() => {});
  const beat = S && setInterval(() => S.guard(Promise.resolve()).catch(() => {}), 10000);
  try {
    await script(abs('vendor/ocr/tesseract.min.js'));
    if (!tess) tess = window.Tesseract.createWorker('chi_tra', 1, { workerPath: abs('vendor/ocr/worker.min.js'), corePath: abs('vendor/ocr'), langPath: abs('vendor/ocr'), gzip: true, logger: m => { if (tick && m.status === 'recognizing text') tick('', m.progress); }, errorHandler: () => {} }).then(async w => { await w.setParameters({ preserve_interword_spaces: '0', user_defined_dpi: '240' }); return w; });
    const w = await Promise.race([tess, dead]), r = await Promise.race([w.recognize(img), dead]);
    idle = setTimeout(freeOcr, 45000);
    return tidyOcr(r.data.text.split('\n').map(l => l.replace(/([^\x00-\x7f])\s+(?=[^\x00-\x7f])/g, '$1').replace(/([^\x00-\x7f])\s+(?=[\w(])/g, '$1').replace(/([\w)])\s+(?=[^\x00-\x7f])/g, '$1').trim()).filter(Boolean));
  } catch (e) { freeOcr(); throw e instanceof ReadError ? e : new ReadError('lib', '文字辨識元件無法使用'); }
  finally { clearTimeout(t); clearInterval(beat); signal && signal.removeEventListener('abort', stop); }
}
/* 辨識結果常見雜訊：行首的裝訂線殘點、半形標點、拆開的網址 */
function tidyOcr(L) {
  const C = '[\\u3400-\\u9fff（）「」『』，。、；：]', f = (s, a, b) => s.replace(new RegExp(a, 'g'), b);
  return L.map(l => {
    l = l.replace(/^[\s.。,，:：;；'‘’`"“”、|｜_~\-]+/, '').replace(/^.{0,2}?(主旨|說明|附件|正本|副本|受文者|發文日期|發文字號|速別)\s*[:：]\s*/, '$1：');
    l = l.replace(/([\w])\s*\.\s+(?=[a-z])/gi, '$1.').replace(/([A-Za-z0-9_])\s+(?=[_.@\/])/g, '$1');
    l = f(l, '(' + C + ')\\s*:\\s*', '$1：'); l = f(l, '(' + C + ')\\s*,\\s*', '$1，'); l = f(l, '(' + C + ')\\s*;\\s*', '$1；');
    l = l.replace(/\(\s*([^()]*?)\s*\)/g, (m, a) => /[\u3400-\u9fff]/.test(a) ? '（' + a + '）' : '(' + a + ')').replace(/^（([一二三四五六七八九十])\s*[)）]/, '（$1）');
    return l.trim();
  }).filter(l => (l.match(/[\u3400-\u9fff]/g) || []).length > 1 || /\d{2,}|https?:|@/.test(l)).join('\n');
}
function freeOcr() { const t = tess; tess = null; if (t) t.then(w => w.terminate()).catch(() => {}); }

async function readImage(file, o) {
  let bmp; const url = URL.createObjectURL(file);
  try { bmp = new Image(); bmp.src = url; await bmp.decode(); } catch (e) { URL.revokeObjectURL(url); throw new ReadError('bad', '圖片無法開啟'); }
  const k = Math.min(1, 2400 / Math.max(bmp.naturalWidth, bmp.naturalHeight)), cv = document.createElement('canvas');
  cv.width = Math.round(bmp.naturalWidth * k); cv.height = Math.round(bmp.naturalHeight * k);
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(bmp, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  const text = await ocr(cv, (m, p) => o.progress && o.progress('文字辨識' + m, p), o.signal); cv.width = cv.height = 0;
  return { text, pages: 1, ocr: true };
}

async function read(file, o) {
  const n = file.name || '', ty = file.type || '';
  if (/\.txt$/i.test(n) || ty === 'text/plain') {
    const b = await file.arrayBuffer(); let t;
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('big5').decode(b); }
    return { text: t, pages: 1 };
  }
  if (/^image\//.test(ty) || /\.(jpe?g|png|webp)$/i.test(n)) return readImage(file, o);
  return readPdf(file, o);
}
const accepts = f => /\.(pdf|txt|jpe?g|png|webp)$/i.test(f.name || '') || /pdf|text\/plain|image\/(jpeg|png|webp)/.test(f.type || '');
window.Engine = { read, open, render, accepts, ReadError };
})();
