/* 畫面流程 */
(function () {
'use strict';
const $ = i => document.getElementById(i), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = n => '<span class="ic">' + Card.svg(n) + '</span>'; $$('[data-ic]').forEach(e => { e.innerHTML = Card.svg(e.dataset.ic); });
const PKEY = 'notice-prefs-v1', DKEY = 'notice-draft-v1';
const load = (st, k, d) => { try { return JSON.parse(st.getItem(k)) || d; } catch (e) { return d; } };
const pref = Object.assign({ unit: '', emoji: false, verbatim: false, theme: 0, size: 'auto' }, load(localStorage, PKEY, {}));
const savePref = () => { try { localStorage.setItem(PKEY, JSON.stringify(pref)); } catch (e) {} };
let docs = [], cur = null, tab = 'sign', seq = 0, busy = false, out = null, cardBlob = null, cardJob = 0;
let draftT; const saveDraft = () => { clearTimeout(draftT); draftT = setTimeout(() => { try { sessionStorage.setItem(DKEY, JSON.stringify(docs.filter(d => d.state === 'ok').map(d => ({ name: d.name, text: d.text, org: d.org, ed: d.ed, card: d.card, act: d.act, ocr: d.ocr, done: d.done })))); } catch (e) {} }, 400); };

const SAMPLE = `臺東縣政府 函
地址：950218臺東市中山路276號
承辦人：科員 王小明
電話：089-322002#1234
受文者：臺東縣臺東市範例國民小學
發文日期：中華民國116年3月2日
發文字號：府教終字第1160012345號
速別：普通件
附件：實施計畫1份
主旨：檢送「116年度數位閱讀創作競賽」實施計畫1份，請貴校鼓勵師生踴躍報名參加，並核予參加人員公（差）假登記，請查照。
說明：
一、依據教育部116年2月20日臺教資(三)字第1160000001號函辦理。
二、活動資訊如下：
(一)報名日期：116年3月9日（星期一）至4月10日（星期五）。
(二)報名網址：https://example.edu.tw/reading/signup
(三)決賽時間：116年5月16日（星期六）上午9時至下午4時。
(四)決賽地點：本府大禮堂。
(五)參加對象：本縣國小三至六年級學生，每隊2至3人，並由教師1人指導。
三、請惠予參加人員公（差）假登記，課務自理。
四、檢附實施計畫1份，請協助公告周知。
正本：本縣各國民小學
副本：本府教育處`;

/* ---------- 共用 ---------- */
let toastT; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
function flash(b, t) { if (!b.dataset.l) b.dataset.l = b.innerHTML; b.textContent = t; b.classList.add('ok'); clearTimeout(b._t); b._t = setTimeout(() => { b.innerHTML = b.dataset.l; b.classList.remove('ok'); }, 1800); }
async function copyText(t, b) {
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); }
  if (ok) flash(b, '✓ 已複製'); else toast('瀏覽器不允許複製，請手動選取文字'); return ok;
}
function go(v) { const w = v === 'work' && docs.length; $('home').hidden = !!w; $('work').hidden = !w; document.body.classList.toggle('w', !!w); $('navHome').hidden = !w; $('navWork').hidden = !!w || !docs.length; scrollTo(0, 0); }
$$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));

/* ---------- 匯入 ---------- */
function addFiles(fs) {
  const L = [...fs], ok = L.filter(Engine.accepts);
  if (!ok.length) { if (L.length) toast('不支援這種檔案，請使用 PDF、圖片或純文字檔'); return; }
  if (ok.length < L.length) toast('已略過 ' + (L.length - ok.length) + ' 個不支援的檔案');
  for (const f of ok) docs.push({ id: ++seq, name: f.name || '貼上的圖片.png', file: f, state: 'wait', text: '', org: null, ed: {}, card: {}, act: '', p: 0, msg: '等待讀取' });
  go('work'); if (!cur) select(docs[docs.length - ok.length]); else drawQueue(); pump();
}
function addText(t, name) {
  t = (t || '').trim(); if (!t) return toast('沒有可以轉換的文字');
  const d = { id: ++seq, name: name || '貼上的公文', file: null, state: 'ok', text: t, org: null, ed: {}, card: {}, act: '' }; docs.push(d); go('work'); select(d); saveDraft();
}
async function pump() {
  if (busy) return; busy = true; let d;
  while ((d = docs.find(x => x.state === 'wait'))) {
    d.state = 'read'; d.ac = new AbortController(); drawQueue();
    try {
      const r = await Engine.read(d.file, { signal: d.ac.signal, password: askPass, progress: (m, p) => { d.msg = m; d.p = p; tick(d); } });
      if (!docs.includes(d)) continue;
      if (r.text.replace(/\s/g, '').length < 8) throw new Engine.ReadError('empty', '沒有讀到文字，可改用「貼上文字」');
      d.text = r.text; d.ocr = !!r.ocr; d.state = 'ok';
    } catch (e) { if (!docs.includes(d)) continue; d.state = 'bad'; d.msg = e instanceof Engine.ReadError ? e.message : '讀取失敗，請重試'; }
    d.ac = null; saveDraft(); drawQueue();
    if (cur === d || (cur && cur.state === 'bad' && d.state === 'ok')) select(d);
  }
  busy = false;
}
function askPass(wrong) { return new Promise(ok => { const g = $('dPass'); $('passMsg').textContent = wrong ? '密碼不正確，請再試一次。' : '請輸入開啟這份 PDF 的密碼。'; $('passIn').value = ''; g.returnValue = ''; g.onclose = () => { const v = $('passIn').value; $('passIn').value = ''; ok(g.returnValue === 'ok' ? v : null); }; g.showModal(); }); }
$$('[data-pick]').forEach(b => b.onclick = () => $('file').click());
$('file').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
$('bSample').onclick = () => addText(SAMPLE, '範例公文');
const openPaste = () => { $('pasteText').value = ''; $('dPaste').returnValue = ''; $('dPaste').showModal(); };
$('bPaste').onclick = $('bPaste2').onclick = openPaste; $('dPaste').onclose = () => { if ($('dPaste').returnValue === 'ok') addText($('pasteText').value); };
let dn = 0; const hasF = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
const dragOff = () => { dn = 0; $('over').hidden = true; $('drop').classList.remove('on'); };
addEventListener('dragenter', e => { if (hasF(e)) { e.preventDefault(); dn++; $('over').hidden = false; $('drop').classList.add('on'); } });
addEventListener('dragover', e => { if (hasF(e)) e.preventDefault(); });
addEventListener('dragleave', e => { if (hasF(e) && --dn <= 0) dragOff(); });
addEventListener('drop', e => { if (hasF(e)) { e.preventDefault(); dragOff(); addFiles(e.dataTransfer.files); } });
addEventListener('paste', e => {
  const c = e.clipboardData; if (!c || document.querySelector('dialog[open]')) return;
  if (e.target.closest && e.target.closest('input,textarea,[contenteditable]')) return;
  const f = [...c.files]; if (f.length) { e.preventDefault(); return addFiles(f); }
  const t = c.getData('text'); if (t && t.trim().length > 10) { e.preventDefault(); addText(t); }
});

/* ---------- 清單 ---------- */
function drawQueue() {
  $('queue').innerHTML = docs.map(d => {
    const sp = d.speed && /速/.test(d.speed) ? '<span class="spd' + (/最/.test(d.speed) ? '' : ' b') + '">' + esc(d.speed) + '</span>' : '';
    const m = d.state === 'ok' ? (d.done ? '已複製使用' : d.ocr ? '文字辨識完成，請核對' : '讀取完成') : d.msg;
    return '<li class="qi' + (d === cur ? ' on' : '') + (d.state === 'bad' ? ' bad' : '') + '" data-id="' + d.id + '"><button type="button" class="go"' + (d === cur ? ' aria-current="true"' : '') + '><b>' + esc(d.title || d.name) + '</b><small>' + sp + '<span class="m">' + esc(m) + '</span></small></button>' + (d.state === 'bad' && d.file ? '<button type="button" class="x re">重試</button>' : '') + '<button type="button" class="x del" aria-label="' + (d.state === 'read' ? '取消讀取 ' : '移除 ') + esc(d.name) + '">' + (d.state === 'read' ? '取消' : '移除') + '</button>' + (d.state === 'read' ? '<i style="transform:scaleX(' + (d.p || 0).toFixed(2) + ')"></i>' : '') + '</li>';
  }).join('');
  const w = docs.filter(d => d.state === 'wait' || d.state === 'read').length; $('qstat').textContent = '共 ' + docs.length + ' 份' + (w ? '，' + w + ' 份處理中' : '');
}
function tick(d) { const li = document.querySelector('.qi[data-id="' + d.id + '"]'); if (!li) return; const m = li.querySelector('.m'), i = li.querySelector('i'); if (m) m.textContent = d.msg; if (i) i.style.transform = 'scaleX(' + (d.p || 0).toFixed(2) + ')'; if (d === cur) $('waitMsg') && ($('waitMsg').textContent = d.msg); }
$('queue').onclick = e => {
  const li = e.target.closest('.qi'); if (!li) return; const d = docs.find(x => x.id === +li.dataset.id);
  if (e.target.closest('.del')) { if (d.ac) d.ac.abort(); docs = docs.filter(x => x !== d); saveDraft(); if (!docs.length) { cur = null; return go('home'); } if (cur === d) select(docs.find(x => x.state === 'ok') || docs[0]); else drawQueue(); return; }
  if (e.target.closest('.re')) { d.state = 'wait'; d.msg = '等待讀取'; d.p = 0; drawQueue(); if (cur === d) select(d); return pump(); }
  select(d);
};
$('bClear').onclick = () => { if (!confirm('要清空全部公文與修改內容嗎？')) return; docs.forEach(d => d.ac && d.ac.abort()); docs = []; cur = null; saveDraft(); go('home'); };

/* ---------- 顯示一份公文 ---------- */
function select(d) {
  cur = d; const ok = d.state === 'ok'; ['info', 'factbox'].forEach(i => { $(i).hidden = !ok; }); $('srcBox').parentNode.hidden = !ok;
  $$('.view,.pfoot').forEach(v => { v.hidden = true; }); drawQueue();
  if (!ok) { const w = $('warn'); w.hidden = false; w.innerHTML = '<p id="waitMsg">' + esc(d.msg) + '</p>' + (d.state === 'bad' ? '<p>可以按「重試」，或開啟檔案後複製文字，再用「貼上文字」匯入。</p>' : ''); return; }
  $('src').value = d.text; $('unit').value = pref.unit; $('bView').hidden = !d.file || /\.txt$/i.test(d.name); $('signDo').value = d.act;
  rebuild(true);
}
const KEYS = ['signSubject', 'signDesc', 'inTitle', 'in', 'webTitle', 'web', 'line'];
function rebuild(first) {
  const d = cur; if (!d || d.state !== 'ok') return;
  out = GW.build(d.text, { org: d.org || '', unit: pref.unit, emoji: pref.emoji, verbatim: pref.verbatim });
  const D = out.D; if (first || document.activeElement !== $('org')) $('org').value = d.org || out.org; d.title = GW.unmark(out.webTitle).slice(0, 60); d.speed = D.meta.speed || '';
  $('meta').innerHTML = [['發文字號', D.meta.ref], ['發文日期', (D.meta.date || '').replace('中華民國', '')], ['速別', D.meta.speed], ['建議發布', out.scope.text]].filter(x => x[1]).map(x => '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>').join('');
  drawFacts();
  for (const k of KEYS) { const e = document.querySelector('[data-ed="' + k + '"]'); if (document.activeElement !== e) show(e, d.ed[k] != null ? d.ed[k] : out[k], d.ed[k] != null); }
  $('says').innerHTML = out.says.map((s, i) => '<button type="button" class="say" data-i="' + i + '" aria-pressed="false"><b>' + s.c + '</b><span>' + esc(s.t) + '</span>' + (s.hit ? '<em>建議</em>' : '') + '</button>').join(''); markSays();
  // 圖片
  const c = d.card; if (c.title == null) $('cTitle').value = out.lineTitle; else $('cTitle').value = c.title;
  $('cLines').value = c.lines == null ? GW.cardLines(out.facts) : c.lines; $('cFoot').value = c.foot == null ? pref.unit : c.foot;
  const us = [...new Set([...out.facts.map(f => (f.v.match(/https?:\/\/[^\s（）()，。]+/) || [])[0]), ...(D.items.map(i => i.text).join(' ').match(GW.URLRE) || []).map(u => u.replace(/[.,;)]+$/, ''))].filter(Boolean))];
  $('qrFld').hidden = !us.length; $('cQr').innerHTML = us.map(u => { const f = out.facts.find(f => f.v.includes(u)); return '<option value="' + esc(u) + '">' + esc((f ? f.k + '：' : '') + u) + '</option>'; }).join('') + '<option value="">不放 QR code</option>'; if (c.url != null) $('cQr').value = c.url; else { const pick = out.facts.find(f => /報名/.test(f.k) && /https?:/.test(f.v)); if (pick) $('cQr').value = us.find(u => pick.v.includes(u)) || us[0]; }
  drawQueue(); setTab(tab);
}
function show(e, t, plain) { e.innerHTML = plain ? esc(t) : esc(t || '').replace(/\uE000/g, '<mark>').replace(/\uE001/g, '</mark>'); }
const val = k => cur.ed[k] != null ? cur.ed[k] : GW.unmark(out[k]);
function setTab(t) {
  tab = t; $$('.tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.t === t); b.tabIndex = b.dataset.t === t ? 0 : -1; });
  if (!cur || cur.state !== 'ok') return;
  ['sign', 'in', 'web', 'line'].forEach(v => { $('v-' + v).hidden = v !== t; }); $$('.pfoot').forEach(p => { p.hidden = false; });
  status(); if (t === 'line') drawCard();
}
$$('.tabs button').forEach((b, i, A) => { b.onclick = () => setTab(b.dataset.t); b.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { const n = A[(i + k + A.length) % A.length]; n.focus(); setTab(n.dataset.t); } }; });
const OF = { sign: ['signSubject', 'signDesc'], in: ['inTitle', 'in'], web: ['webTitle', 'web'], line: ['line'] };
function status() {
  const W = [...out.warn]; if (cur.ocr) W.push('這份是掃描檔或照片，文字由本機辨識，請核對日期、電話與網址。');
  if (tab === 'web' || tab === 'line') {
    if (!out.scope.pub) W.push('建議發布範圍：' + out.scope.text + '。對外公開前請再確認。');
    const p = GW.privacy(OF[tab].map(val).join('\n') + (tab === 'line' ? '\n' + $('cLines').value : '')); if (p.length) W.push('內容含有' + p.join('、') + '，公開前請確認是否需要刪除。');
  }
  $('warn').hidden = !W.length; $('warn').innerHTML = W.map(w => '<p>' + esc(w) + '</p>').join('');
  $('bRevert').hidden = !(OF[tab].some(k => cur.ed[k] != null) || (tab === 'line' && Object.keys(cur.card).length));
}
$$('[data-ed]').forEach(e => {
  e.setAttribute('contenteditable', 'plaintext-only'); if (e.contentEditable !== 'plaintext-only') { e.contentEditable = 'true'; e.addEventListener('paste', v => { v.preventDefault(); document.execCommand('insertText', false, v.clipboardData.getData('text')); }); }
  e.spellcheck = false; e.setAttribute('role', 'textbox'); e.setAttribute('aria-multiline', 'true'); e.setAttribute('aria-label', '產製內容，可直接修改');
  e.addEventListener('input', () => { cur.ed[e.dataset.ed] = e.innerText.replace(/\n$/, ''); status(); saveDraft(); });
});
$('bRevert').onclick = () => { if (document.activeElement) document.activeElement.blur(); OF[tab].forEach(k => delete cur.ed[k]); if (tab === 'line') cur.card = {}; saveDraft(); rebuild(); toast('已還原'); };
const signAll = () => '主旨：' + val('signSubject') + '\n\n說明：\n' + val('signDesc') + '\n\n擬辦：' + (/\n/.test(cur.act) ? '\n' : '') + cur.act;
$$('[data-copy]').forEach(b => b.onclick = async () => { const k = b.dataset.copy, t = k === 'signAll' ? signAll() : k === 'signDo' ? cur.act : val(k); if (!t.trim()) return toast('目前沒有內容可以複製'); if (await copyText(t, b)) { cur.done = true; drawQueue(); saveDraft(); } });

/* 擬辦 */
const acts = () => cur.act.split('\n').map(s => s.replace(/^[一二三四五六七八九十]+、/, '').trim()).filter(Boolean);
function setActs(L) { cur.act = L.length > 1 ? L.map((s, i) => '一二三四五六七八九十'[i] + '、' + s).join('\n') : (L[0] || ''); $('signDo').value = cur.act; markSays(); saveDraft(); }
function markSays() { const L = acts(); $$('.say').forEach(b => b.setAttribute('aria-pressed', L.includes(out.says[+b.dataset.i].t))); }
$('says').onclick = e => { const b = e.target.closest('.say'); if (!b) return; const t = out.says[+b.dataset.i].t, L = acts(); setActs(L.includes(t) ? L.filter(x => x !== t) : L.length < 10 ? [...L, t] : L); };
$('signDo').oninput = e => { cur.act = e.target.value; markSays(); saveDraft(); };

/* 重點與行事曆 */
const p2 = n => String(n).padStart(2, '0');
function calUrl(f) {
  const w = f.when, ymd = d => d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()), dl = /期限|截止/.test(f.k); let a;
  if (w.a && !w.e) { const s = new Date(w.y, w.m - 1, w.d, w.a[0], w.a[1]), e = w.b ? new Date(w.y, w.m - 1, w.d, w.b[0], w.b[1]) : new Date(+s + 36e5), t = d => ymd(d) + 'T' + p2(d.getHours()) + p2(d.getMinutes()) + '00'; a = t(s) + '/' + t(e > s ? e : new Date(+s + 36e5)); }
  else { const s = new Date(w.y, w.m - 1, w.d), e = w.e ? new Date(w.e.m < w.m ? w.y + 1 : w.y, w.e.m - 1, w.e.d + 1) : new Date(w.y, w.m - 1, w.d + 1); a = ymd(s) + '/' + ymd(e); }
  const pl = out.facts.find(x => /地點|會場/.test(x.k) && x.g === f.g) || out.facts.find(x => /地點|會場/.test(x.k));
  const q = new URLSearchParams({ action: 'TEMPLATE', text: (dl ? '【' + f.k + '】' : '') + (f.g ? f.g + '｜' : '') + out.lineTitle.replace(/，歡迎.*$/, ''), dates: a, ctz: 'Asia/Taipei' }); if (pl && !dl) q.set('location', pl.v); return 'https://calendar.google.com/calendar/render?' + q;
}
function drawFacts() {
  let g = ''; $('facts').innerHTML = out.facts.map(f => { let h = ''; if (f.g !== g) { g = f.g; if (g) h = '<div class="g">' + esc(g) + '</div>'; } return h + '<div>' + (f.when ? '<span class="leaf" aria-hidden="true"><i>' + f.when.m + '月</i>' + f.when.d + '</span>' : ic(Card.iconOf(f.k, f.v))) + '<dt>' + esc(f.k) + '</dt><dd>' + esc(f.v).replace(/https?:\/\/[^\s（）()，。]+/g, u => '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>') + (f.when ? '<br><a class="cal" href="' + esc(calUrl(f)) + '" target="_blank" rel="noopener noreferrer">' + ic('cal') + '加入 Google 行事曆</a>' : '') + '</dd></div>'; }).join('') || '<p class="hint">沒有找到日期、地點或網址。</p>';
  $('calNote').hidden = !out.facts.some(f => f.when);
}

/* 欄位 */
let rt; const later = () => { clearTimeout(rt); rt = setTimeout(() => { rebuild(); saveDraft(); }, 250); };
$('org').oninput = e => { cur.org = e.target.value.trim(); later(); }; $('unit').oninput = e => { pref.unit = e.target.value.trim(); savePref(); later(); };
$('src').oninput = e => { cur.text = e.target.value; later(); };
$('emoji').checked = pref.emoji; $('emoji').onchange = e => { pref.emoji = e.target.checked; savePref(); delete cur.ed.line; rebuild(); };
$('verbatim').checked = pref.verbatim; $('verbatim').onchange = e => { pref.verbatim = e.target.checked; savePref(); delete cur.ed.signDesc; rebuild(); };

/* ---------- LINE 圖片 ---------- */
$('cTheme').innerHTML = Card.THEMES.map((t, i) => '<button type="button" data-v="' + i + '" style="background:' + t.c + '" aria-label="' + t.n + '色"></button>').join('');
function marks() { $$('#cTheme button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === pref.theme)); $$('#cSize button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === pref.size)); }
$('cTheme').onclick = e => { const b = e.target.closest('button'); if (b) { pref.theme = +b.dataset.v; savePref(); drawCard(); } };
$('cSize').onclick = e => { const b = e.target.closest('button'); if (b) { pref.size = b.dataset.v; savePref(); drawCard(); } };
let ct; const cardLater = () => { clearTimeout(ct); ct = setTimeout(() => { drawCard(); status(); saveDraft(); }, 200); };
[['cTitle', 'title'], ['cLines', 'lines'], ['cFoot', 'foot'], ['cQr', 'url']].forEach(([i, k]) => { $(i).addEventListener(i === 'cQr' ? 'change' : 'input', e => { cur.card[k] = e.target.value; cardBlob = null; cardLater(); }); });
const cv = document.createElement('canvas'); let ready = Promise.resolve(null);
function drawCard() {
  marks(); clearTimeout(ct); const u = $('qrFld').hidden ? '' : $('cQr').value, f = out.facts.find(x => u && x.v.includes(u)), id = ++cardJob;
  const r = Card.draw(cv, { tag: out.tag, title: $('cTitle').value.trim(), lines: $('cLines').value, foot: $('cFoot').value.trim(), url: u, urlName: f && /報名/.test(f.k) ? '前往線上報名' : f && /會議|課程/.test(f.k) ? '進入線上課程或會議' : '查看詳細資訊', theme: pref.theme, size: pref.size });
  $('cardNote').hidden = !r.note; $('cardNote').textContent = r.note;
  ready = new Promise(ok => cv.toBlob(b => { if (id === cardJob) { cardBlob = b; const o = $('cardImg').src; $('cardImg').src = URL.createObjectURL(b); if (o.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(o), 1000); } ok(b); }, 'image/png')); return ready;
}
const fname = () => '公告_' + ($('cTitle').value.replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '').slice(0, 24) || '圖片') + '.png';
const fresh = () => cardBlob ? Promise.resolve(cardBlob) : drawCard();
$('cCopy').onclick = async e => { const b = e.currentTarget; try { if (!window.ClipboardItem || !navigator.clipboard.write) throw 0; await navigator.clipboard.write([new ClipboardItem({ 'image/png': fresh() })]); flash(b, '✓ 已複製圖片'); cur.done = true; drawQueue(); } catch (x) { toast('這個瀏覽器不能複製圖片，請改用「下載圖片」'); } };
$('cSave').onclick = async e => { const b = e.currentTarget, a = document.createElement('a'); a.href = URL.createObjectURL(await fresh()); a.download = fname(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); flash(b, '✓ 已下載'); };
let canShare = false; try { canShare = matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.png', { type: 'image/png' })] }); } catch (e) {}
if (canShare) { $('cShare').hidden = false; $('cShare').classList.add('main'); $('cCopy').classList.remove('main'); $('cHow').textContent = '按「分享到 LINE」後，選擇 LINE 與要傳送的群組。'; }
$('cShare').onclick = async () => { try { const b = cardBlob || await fresh(); await navigator.share({ files: [new File([b], fname(), { type: 'image/png' })] }); } catch (e) { if (e && e.name !== 'AbortError') toast('無法分享，請改用「下載圖片」'); } };

/* ---------- 檢視原檔 ---------- */
let V = null; const vEnd = () => { if (V) { V.S && V.S.close(); if (V.u) URL.revokeObjectURL(V.u); V = null; } $('vCv').width = 0; };
$('bView').onclick = async () => {
  vEnd(); const my = V = { n: 1, N: 1 }, img = /^image\//.test(cur.file.type) || /\.(jpe?g|png|webp)$/i.test(cur.name); $('vImg').hidden = !img; $('vCv').hidden = img; $('vPrev').hidden = $('vNext').hidden = img; $('vNo').textContent = img ? '' : '開啟中'; $('dView').showModal();
  if (img) { V.u = URL.createObjectURL(cur.file); $('vImg').src = V.u; return; }
  try { const S = await Engine.open(cur.file, { password: askPass }); if (V !== my) return S.close(); V.S = S; V.N = S.doc.numPages; await vPage(); } catch (e) { $('vNo').textContent = e.message || '無法開啟'; }
};
async function vPage() { const my = V; if (!my || !my.S || my.b) return; my.b = true; $('vNo').textContent = '第 ' + my.n + '／' + my.N + ' 頁'; $('vPrev').disabled = my.n < 2; $('vNext').disabled = my.n >= my.N; try { const c = await Engine.render(my.S, my.n, 1500); if (V === my) { const t = $('vCv'); t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0); } } catch (e) { if (V === my) $('vNo').textContent = '這一頁無法顯示'; } my.b = false; }
$('vPrev').onclick = () => { if (V && !V.b && V.n > 1) { V.n--; vPage(); } }; $('vNext').onclick = () => { if (V && !V.b && V.n < V.N) { V.n++; vPage(); } };
$('vClose').onclick = () => $('dView').close(); $('dView').onclose = vEnd;
$('bHelp').onclick = () => { $('dHelp').showModal(); $('dHelp').scrollTop = 0; }; $('hClose').onclick = () => $('dHelp').close();

/* ---------- 首頁範例：同一份來文，切換看五種樣子 ---------- */
(() => {
  const o = GW.build(SAMPLE, { org: '', unit: '範例國小教務處', emoji: false, verbatim: false }), mk = t => esc(t).replace(/\uE000/g, '<mark>').replace(/\uE001/g, '</mark>');
  const g = k => (SAMPLE.match(new RegExp(k + '：(.*)')) || [])[1], bl = '<div class="bl" aria-hidden="true"><i>裝</i><i>訂</i><i>線</i></div>', sec = (k, t) => '<p class="hg"><b>' + k + '：</b>' + t + '</p>';
  const list = t => t.split('\n').map(l => '<p class="' + (/^[\s\u3000]*[（(]/.test(l) ? 'l2' : 'l1') + '">' + mk(l.trim()) + '</p>').join('');
  const P = {
    src: [bl + '<h2>臺東縣政府　函</h2><div class="mt"><p>發文日期：' + g('發文日期') + '</p><p>發文字號：' + g('發文字號') + '</p><p>速別：' + g('速別') + '</p></div>' + sec('主旨', g('主旨')) + '<p><b>說明：</b></p>' + list(SAMPLE.split('說明：\n')[1].split('\n正本')[0].replace(/^\(([一二三四五])\)/gm, '（$1）')), '機關來函原文。點上方標籤，看它變成什麼。'],
    sign: [bl + '<h2>簽</h2>' + sec('主旨', mk(o.signSubject)) + '<p><b>說明：</b></p>' + list(o.signDesc) + sec('擬辦', esc((o.says.find(s => s.hit) || o.says[0]).t)), '呈核用。主旨、說明改寫完成，擬辦提供建議用語。'],
    in: ['<h2 class="lt">' + mk(o.inTitle) + '</h2>' + list(o.in), '給同仁。改為本校立場，保留公假與課務資訊。'],
    web: ['<h2 class="lt">' + mk(o.webTitle) + '</h2>' + list(o.web), '給學生與家長。刪去校內行政事項，標題與內文分開複製。'],
    line: ['<canvas role="img" aria-label="LINE 公告圖片範例"></canvas>', '給群組。圖片可直接貼上或分享，另附重點條列文字。'],
  };
  $('dp').innerHTML = Object.keys(P).map(k => '<div class="pn bind-' + k + '" data-p="' + k + '" role="tabpanel">' + P[k][0] + '</div>').join('');
  Card.draw($('dp').querySelector('canvas'), { tag: o.tag, title: o.lineTitle, lines: GW.cardLines(o.facts), foot: '範例國小教務處', url: 'https://example.edu.tw/reading/signup', urlName: '前往線上報名', theme: 0, size: 'auto' });
  const B = $$('#demo [data-d]'), show = k => { B.forEach(b => { const s = b.dataset.d === k; b.setAttribute('aria-selected', s); b.tabIndex = s ? 0 : -1; }); $$('#dp .pn').forEach(p => p.classList.toggle('on', p.dataset.p === k)); $('dn').textContent = P[k][1]; };
  let auto = 0; const stop = () => clearTimeout(auto);
  B.forEach((b, i) => { b.onclick = () => { stop(); show(b.dataset.d); }; b.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { stop(); const n = B[(i + k + B.length) % B.length]; n.focus(); show(n.dataset.d); } }; });
  show('src'); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) auto = setTimeout(() => show('sign'), 2200);
})();

/* ---------- 啟動 ---------- */
if (/\bLine\//i.test(navigator.userAgent)) $('inapp').hidden = false;
marks(); const old = load(sessionStorage, DKEY, []);
if (old.length) { docs = old.map(d => Object.assign({ id: ++seq, file: null, state: 'ok', ed: {}, card: {}, act: '' }, d)); go('work'); select(docs[0]); } else go('home');
addEventListener('beforeunload', e => { if (docs.some(d => d.state === 'read' || d.state === 'wait')) e.preventDefault(); });
})();
