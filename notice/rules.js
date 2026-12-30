/* 公文解析與改寫規則。純文字處理，不連網、不碰畫面。 */
(function (root) {
'use strict';
const MS = '\uE000', ME = '\uE001';
const mk = s => s ? MS + s + ME : '';
const unmark = s => (s || '').replace(/[\uE000\uE001]/g, '');

/* ---------- 文字正規化 ---------- */
// PDF 常把字存成外觀相同的「部首字」，搜尋、貼上會變成亂碼，先還原
const RAD = { '⺠': '民', '⺟': '母', '⻑': '長', '⻓': '長', '⻄': '西', '⻝': '食', '⻘': '青', '⻣': '骨', '⻤': '鬼', '⻩': '黃', '⻆': '角', '⻅': '見', '⻔': '門', '⻢': '馬', '⻜': '飛', '⻁': '虎', '⻋': '車', '⻚': '頁', '⻛': '風', '⻥': '魚', '⻦': '鳥', '⻬': '齊', '⻮': '齒', '⻯': '龍', '⻱': '龜', '⻲': '龜', '⻨': '麥', '⺝': '月', '⺫': '目', '⺬': '示', '⺒': '巳', '⻰': '龍', '⺪': '疋', '⻂': '衣', '⺼': '肉' };
function fixGlyphs(s) {
  return s.replace(/[\u2E80-\u2EF3]/g, c => RAD[c] || c)
    .replace(/[\u2F00-\u2FD5\uF900-\uFAFF]/g, c => c.normalize('NFKC'))
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, '').replace(/\u00A0/g, ' ');
}
const CJ = '\\u3400-\\u9fff', PU = '，。、；：？！「」『』（）《》〈〉【】～－—';
const reGap1 = new RegExp('([' + CJ + PU + '])[ \\t\\u3000]+(?=[' + CJ + PU + '])', 'g');
const reGap2 = new RegExp('([' + PU + '])[ \\t\\u3000]+', 'g');
const reGap3 = new RegExp('[ \\t\\u3000]+(?=[' + PU + '])', 'g');
const tidy = s => s.replace(reGap1, '$1').replace(reGap2, '$1').replace(reGap3, '')
  .replace(/(https?:\/\/\S*[?&=]) (?=[\w])/g, '$1').replace(/：：+/g, '：').replace(/「「/g, '「').trim();

/* ---------- 雜訊：收文章、裝訂線、頁碼、檔號 ---------- */
const NOISE = [
  /[■□▇█▉▊▋▌▍▎▏]{2,}/, /^第\s*\d+\s*頁\s*[，,、／\/]?\s*共\s*\d+\s*頁$/, /^檔\s*號\s*[:：]/, /^保\s*存\s*年\s*限\s*[:：]/,
  /^\d{1,3}$/, /^\*?1\d{8,10}\*?$/, /^[\s.．·‧•・∙…⋯︰︙:：\-－_|｜裝訂線]+$/, /^(?:校對|監印|發文)[:：]\S{0,8}$/,
];
const isNoise = l => !l || NOISE.some(r => r.test(l));

/* ---------- 編號 ---------- */
const CN = '一二三四五六七八九十';
function cn(s) { const i = s.indexOf('十'); if (i < 0) return CN.indexOf(s) + 1; return (i ? CN.indexOf(s[0]) + 1 : 1) * 10 + (s[i + 1] ? CN.indexOf(s[i + 1]) + 1 : 0); }
const toCn = n => n <= 10 ? CN[n - 1] : n < 20 ? '十' + CN[n - 11] : CN[Math.floor(n / 10) - 1] + '十' + (n % 10 ? CN[n % 10 - 1] : '');
const half = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
function numOf(l) {
  let m;
  if (m = l.match(/^([一二三四五六七八九十]{1,3})\s*、\s*/)) return { lv: 1, n: cn(m[1]), len: m[0].length };
  if (m = l.match(/^[（(]\s*([一二三四五六七八九十]{1,3})\s*[）)]\s*[、.]?\s*/)) return { lv: 2, n: cn(m[1]), len: m[0].length };
  if (m = l.match(/^([0-9０-９]{1,2})\s*[、.．]\s*(?![0-9０-９])/)) return { lv: 3, n: +half(m[1]), len: m[0].length };
  if (m = l.match(/^[（(]\s*([0-9０-９]{1,2})\s*[）)]\s*/)) return { lv: 4, n: +half(m[1]), len: m[0].length };
  return null;
}
const label = (lv, n) => lv === 1 ? toCn(n) + '、' : lv === 2 ? '（' + toCn(n) + '）' : lv === 3 ? n + '、' : lv === 4 ? '（' + n + '）' : '';

function join(a, b) {
  if (!a) return b;
  if (/https?:\/\/[^\s\u3000-\u9fff，。；）]*$/.test(a) && /^[\w\-.\/?=&%#~+]/.test(b)) return a + b;
  if (/[A-Za-z,]$/.test(a) && /^[A-Za-z]/.test(b)) return a + ' ' + b;
  return a + b;
}

/* ---------- 解析 ---------- */
const KEYS = { 受文者: 'to', 發文日期: 'date', 發文字號: 'ref', 速別: 'speed', 密等及解密條件或保密期限: 'secret', 密等: 'secret', 附件: 'att', 承辦人: 'who', 聯絡人: 'who', 承辦單位: 'dept', 電話: 'tel', 聯絡電話: 'tel', 傳真: 'fax', 電子信箱: 'mail', 電子郵件: 'mail', 地址: 'addr', 機關地址: 'addr', 開會時間: 'mTime', 開會地點: 'mPlace', 主持人: 'mHost', 出席者: 'mWho', 列席者: 'mWho2', 聯絡人及電話: 'who' };
const SEC = /^(主旨|說明|辦法|擬辦|公告事項|依據|開會事由|備註)\s*[：:]\s*(.*)$/;

function preSplit(raw) { // 從網頁或通訊軟體貼來的公文常擠成一行
  return raw.replace(/\r\n?/g, '\n')
    .replace(/([。；;）)」\s])\s*(主旨|說明|辦法|公告事項|正本|副本)\s*[：:]/g, '$1\n$2：')
    .replace(/([。；：:])[ \u3000]*(?=[一二三四五六七八九十]{1,3}、|[（(][一二三四五六七八九十]{1,3}[）)]|[0-9０-９]{1,2}、)/g, '$1\n');
}

function parse(raw) {
  const lines = preSplit(fixGlyphs(raw || '')).split('\n').map(l => l.replace(/^[\s\u3000]+|[\s\u3000]+$/g, ''))
    .filter((l, i, A) => l && !(isNoise(l) && !(/^\d{1,2}$/.test(l) && /\d\s*[：:~～\-－]$/.test(A[i - 1] || '')))); // 「16：」換行後的「00」不是頁碼
  const D = { org: '', kind: '', meta: {}, secs: [], loose: [] };
  let cur = null, last = '';
  for (const l0 of lines) {
    const l = l0.replace(/^(主|說|辦|正|副|附)[ \u3000]+(旨|明|法|本|件)(?=\s*[：:])/, '$1$2');
    const s = l.match(SEC);
    if (s) { cur = { name: s[1] === '開會事由' ? '主旨' : s[1], lines: s[2] ? [s[2].replace(/^[：:]\s*/, '')] : [] }; D.secs.push(cur); last = ''; continue; }
    if (/^(正本|副本)\s*[：:]/.test(l)) { if (D.secs.length) break; continue; }
    if (/批核意見紀錄|欄位批核紀錄/.test(l)) { D.memo = true; break; }
    if (cur && cur.name === '主旨' && /開會/.test(D.kind) && /^(開會時間|開會地點|主持人|聯絡人及電話|出席者|列席者)\s*[：:]/.test(l)) cur = null;
    if (!cur) {
      const f = l.match(/^([^：:]{2,16})[：:]\s*(.*)$/), k = f && KEYS[f[1].replace(/[\s\u3000]/g, '')];
      if (k) { D.meta[k] = D.meta[k] || f[2].trim(); last = k; continue; }
      const h = l.match(/^(.{2,40}?)[ \u3000]*(書函|開會通知單|函|公告|令|通知|便簽|簽)$/);
      if (h && !D.org) { D.org = h[1].replace(/[\s\u3000]/g, ''); D.kind = h[2]; last = ''; continue; }
      if (last === 'att' || last === 'to' || last === 'mPlace' || last === 'mWho' || last === 'mWho2') { D.meta[last] += l; continue; }
      D.loose.push(l); continue;
    }
    cur.lines.push(l);
  }
  if (!D.secs.length && D.loose.length) D.secs.push({ name: '', lines: D.loose });
  for (const s of D.secs) {
    s.items = []; const no = [0, 0, 0, 0, 0]; let it = null;
    for (const l of s.lines) {
      const m = numOf(l);
      // 編號要接得上才算新項目；「臺教資(三)字第…」換行後開頭的（三）不是編號
      const ok = m && (m.n === 1 || m.n === no[m.lv] + 1 || (m.n > no[m.lv] && (!it || /[。：；:]$/.test(it.text)))) && !/^字第/.test(l.slice(m.len));
      if (ok && s.name !== '主旨') { no[m.lv] = m.n; for (let i = m.lv + 1; i < 5; i++) no[i] = 0; it = { lv: m.lv, text: l.slice(m.len) }; s.items.push(it); }
      else if (!it) { it = { lv: 0, text: l }; s.items.push(it); }
      else it.text = join(it.text, l);
    }
    s.items.forEach(i => { i.text = tidy(i.text); });
  }
  D.subject = (D.secs.find(s => s.name === '主旨') || { items: [] }).items.map(i => i.text).join('');
  D.items = D.secs.filter(s => s.name !== '主旨').flatMap(s => s.items.map(i => ({ ...i, sec: s.name })));
  if (!D.subject && D.items.length) { D.noSubject = true; D.subject = D.items[0].text.split(/[。；]/)[0]; }
  if (/開會/.test(D.kind)) D.items = [['開會時間', D.meta.mTime], ['開會地點', D.meta.mPlace], ['主持人', D.meta.mHost]].filter(x => x[1]).map((x, i) => ({ lv: 1, text: x[0] + '：' + tidy(x[1]), sec: '說明' })).concat(D.items);
  if (/^(便簽|簽)$/.test(D.kind)) D.memo = true;
  D.school = schoolOf(D.meta.to || '');
  return D;
}

/* ---------- 單位名稱 ---------- */
const SCH = /(大學|學院|專科學校|附設實驗國民小學|國民中小學|國民小學|國民中學|高級中等學校|高級中學|中學|小學|高中|國中|國小|高職|幼兒園|學校)$/;
function schoolOf(t) { const m = t.replace(/\s/g, '').match(/^(.{2,30}?(?:國民小學|國民中小學|國民中學|高級中等學校|高級中學|附設實驗國民小學|大學|國小|國中|高中|幼兒園))/); return m ? m[1] : ''; }
function shortOrg(n) {
  if (!n) return '';
  let s = n;
  if (/(國民|高級中|幼兒園|小學|中學)/.test(s) && !/大學/.test(s)) s = s.replace(/^.{2}[縣市]立?(?=.{3,})/, '').replace(/^.{2,3}[鄉鎮市區](?=.{2,}(國民|小學|中學|幼兒園))/, '');
  return s.replace(/國民中小學$/, '國中小').replace(/國民小學$/, '國小').replace(/國民中學$/, '國中').replace(/高級中等學校$|高級中學$/, '高中').replace(/^國立(?=.+大學)/, '');
}
function selfWords(org) {
  if (!org) return [];
  if (SCH.test(org)) return ['校'];
  for (const [r, w] of [[/政府$/, ['府']], [/委員會$/, ['會']], [/公所$/, ['所']], [/中心$/, ['中心']], [/公司$/, ['公司']], [/分署$/, ['分署', '署']], [/基金會$/, ['會', '基金會']], [/[學協公工商]會$/, ['會', '學會', '協會']]]) if (r.test(org)) return w;
  return [org.slice(-1)];
}
const NOT_SELF = { 校: '定訂區', 會: '計議期', 部: '分份', 局: '部面', 所: '有以得', 處: '理置分', 署: '名' };

/* ---------- 語句判斷 ---------- */
const LEAVE = /公\s*[（(]?\s*差?\s*[）)]?\s*假|公假|課務|派代|排代|代課|補休|差旅費/;
const ASK = /(?:敬請|惠請|懇請|務請|會請|煩請|請|敬邀|惠予|惠允)/;
const clauses = t => { const o = []; let d = 0, b = ''; for (const c of t) { if ('「『（('.includes(c)) d++; else if ('」』）)'.includes(c)) d = Math.max(0, d - 1); if (!d && '，,；;。'.includes(c)) { o.push({ t: b, p: c }); b = ''; } else b += c; } if (b) o.push({ t: b, p: '' }); return o; };
const TAGS = [
  [/敦聘|敦請|聘請|借重|(?:敬邀|邀請)(?:貴[校屬]|所屬).{2,12}(?:老師|教師|主任|組長|校長)/, '人員邀聘'], [/敘獎|獎懲|記功|嘉獎/, '敘獎事項'], [/採購|核定.{0,40}經費|核撥|核結/, '經費採購'], [/調查|填報|填覆|填復|回覆表/, '調查填報'],
  [/招生|入學|特殊選才|甄試|報考/, '招生資訊'], [/獎學金|獎助學金|助學|補助.{0,8}申請/, '獎助學金'], [/研習|工作坊|講座|增能|培訓|共識會議|教育訓練|觀課|觀議課|公開授課|認證|成果交流/, '研習活動'],
  [/競賽|比賽|徵件|徵文|徵選|爭霸賽|科展|科學展覽會|選拔|大賽/, '競賽活動'], [/說明會/, '活動資訊'], [/營隊|夏令營|冬令營|育樂營/, '營隊活動'], [/展覽|展示會|科技展|資訊月|展演|音樂會|演出|博覽/, '展覽展演'],
  [/防疫|傳染|流感|腸病毒|登革熱|衛生|健康/, '健康宣導'], [/安全|防災|地震|詐騙|交通|資安/, '安全宣導'], [/會議/, '會議通知'],
];
const tagOf = t => (TAGS.find(([r]) => r.test(t)) || [0, '行政公告'])[1];
const INTERNAL = ['人員邀聘', '敘獎事項', '經費採購', '調查填報', '會議通知'];

/* ---------- 改寫 ---------- */
const OUR = '\uE010'; // 先占位，避免我們的「本校」被當成來文單位
function maker(D, org) {
  const words = selfWords(org), sh = shortOrg(org), county = (org.match(/^(.{2}[縣市])/) || [])[1], mine = (D.school.match(/^(.{2}[縣市])/) || [])[1];
  let seen = 0;
  const name = full => { if (full) return org; return seen++ ? sh : org; };
  function swap(t, o) {
    o = o || {};
    if (org) for (const w of words) t = t.replace(new RegExp('(知?)本' + w + '(?![' + (NOT_SELF[w] || '\\uFFFF') + '])', 'g'), (m, k) => k ? m : mk(o.short ? sh : name(o.full)));
    if (county && mine && county !== mine) t = t.replace(/本[縣市](?!場)/g, () => mk(county));
    t = t.replace(/貴屬/g, () => mk('本校')).replace(/貴(?:單位|機關|校|園)(?:所屬)?/g, () => mk('本校')).replace(/臺端|台端/g, () => mk('您'));
    return t.split(OUR).join('本校');
  }
  return { swap, sh };
}

/* 主旨拆成：主體、請求（鼓勵報名、派員…）、公假 */
function splitSubject(s) {
  const R = { main: [], act: '', who: '', leave: '', due: '', send: false, fwd: false };
  for (const c of clauses(s)) {
    const t = c.t.trim(); if (!t) continue;
    if (/查照|鑒核|核示|照辦|備查|辦理見復/.test(t) && t.length < 16) continue;
    if (/^(?:並)?詳如(?:說明|附件)|^如說明|公誼|為荷$|依說明.{0,6}辦理$/.test(t)) { if (LEAVE.test(t)) R.leave = t; continue; }
    if (R.main.length && LEAVE.test(t) && (ASK.test(t) || /核予|准予|同意|自理|登記/.test(t))) { R.leave += (R.leave ? '，' : '') + t; continue; }
    if (R.main.length && /俞允|惠允|准允|同意/.test(t)) { if (LEAVE.test(t)) R.leave = t; continue; }
    if (R.main.length && /(?:請|鼓勵|歡迎|敬邀).{0,40}(?:公告|轉知|周知|週知|宣導|鼓勵|踴躍|參加|參與|報名|派員|推薦|投稿|申請|轉達)|^鼓勵/.test(t) && !/於.*前/.test(t)) {
      if (!R.act) { R.act = t; } else R.act += '，' + t; continue;
    }
    if (R.main.length && /^(?:並|且)?(?:請)?於.{4,24}前/.test(t)) { R.due = t.replace(/^(?:並|且)?請?/, '請'); continue; }
    if (R.main.length && /^請.{0,20}(?:本權責|辦理敘獎|協助|配合)/.test(t) && !/\d/.test(t)) continue;
    R.main.push(t);
  }
  let m = R.main.join('，') || s.replace(/[，,]?(?:請查照|至[纫紉絍]公誼).*$/, '');
  m = m.replace(/^(?:有關|為)?請?貴校派員參加/, () => { R.act = '派員參加'; return ''; });
  R.main = m.replace(/^(?:茲|謹|為)?(?:隨函|隨文)?(?:檢送|檢附|函送|檢陳)/, () => { R.send = true; return ''; }).replace(/^(?:函轉|轉知|轉陳)/, () => { R.fwd = true; return ''; })
    .replace(/^(?:茲|謹)(?=敦|聘|邀)/, '').replace(/^有關/, '').replace(/[，,、]+$/, '')
    .replace(/[ ]*(?:[0-9０-９一乙]{1,2}份)(?=$|，)/g, '').replace(/(?:一|乙)案$/, '').trim();
  const w = (R.act.match(/師生|教師|同仁|教職員工?|學生|家長|學校/) || [])[0]; R.who = w || '';
  return R;
}
function welcome(R, pub) {
  if (!R.act) return '';
  const a = R.act;
  if (/派員/.test(a)) return pub ? '' : '請相關人員依規定參加';
  const verb = /投稿/.test(a) ? '投稿' : /推薦/.test(a) ? '推薦報名' : /報名/.test(a) ? '報名參加' : /申請/.test(a) ? '提出申請' : /參[加與訪觀]/.test(a) ? '參加' : '';
  if (!verb) return '';
  return '歡迎' + (R.who && R.who !== '學校' ? R.who : '') + '踴躍' + verb;
}
/* 敦聘貴校某老師擔任… → 本校某老師受聘擔任… */
function invite(m, school) {
  m = m.replace(/(敦聘|敦請|聘請|敬邀|邀請)[臺台]端/, '$1貴校教師');
  for (const n of [school, shortOrg(school)]) if (n) m = m.replace(new RegExp('((?:敦聘|敦請|聘請|敬邀|邀請)\\s*)' + n), '$1');
  return m.replace(/^(?:為.{4,40}?，)?(?:特|擬|茲|敬)*(敦聘|敦請|聘請|敬邀|邀請)\s*(?:貴校|貴屬)?(?!所屬)(.{0,40}?(?:老師|教師|主任|組長|校長))，?(?:為|擔任)/, (x, v, p) => mk(OUR) + p + mk(/聘|敦/.test(v) ? '受聘擔任' : '受邀擔任'));
}
function leaveText(t) {
  let o = '參加人員得依規定辦理' + (/差/.test(t) ? '公（差）假' : '公假') + '登記';
  if (/課務自理|自理/.test(t)) o += '，課務自理'; else if (/排代|派代|課務/.test(t)) o += '並辦理課務排代';
  if (/補休/.test(t)) o += '，補休依規定辦理';
  return o;
}
const ORGLIKE = /(?:大學|政府|教育部|署|局|中心|學會|協會|公會|基金會|公司|國小|國中|小學|中學|高中|本[府校署局部會]|辦公室).{0,24}(?:辦理|舉辦|主辦|委託|訂於|推動|執行|敦聘|推派|薦派)/;

function buildSubject(D, org, M) {
  const R = splitSubject(D.subject), inv = /敦聘|敦請|聘請|(?:敬邀|邀請)貴[校屬]?.{2,30}?(?:老師|教師|主任|組長|校長)/.test(R.main);
  let core = inv ? invite(R.main, D.school) : R.main;
  core = core.replace(/(?:敬邀|邀請)(?:貴校|貴屬)?所屬(?:教師)?/, () => mk('邀請' + OUR)).replace(/敬邀/g, () => mk('邀請'));
  return { R, inv, core: M.swap(core, { short: false }) };
}
function head(core, org, R, inv) { // 標題與首句：需要時補上來文單位，並拿掉冗詞
  core = core.replace(/^((?:\uE000\uE001)*)為(?=辦理|調查|調整)/, '$1').replace(/^參加(?=.{2,30}辦理)/, '')
    .replace(/(?:擬|訂|定)於(?:\d{2,3}年)?\d{1,2}月\d{1,2}日[^「，]{0,24}，?\s*(?=辦理|舉辦)/, '');
  const p = unmark(core), sh = shortOrg(org);
  if (org && /^邀請/.test(p)) return mk(org) + core.replace(new RegExp('\uE000?' + org + '\uE001?'), () => mk(SCH.test(org) ? '該校' : '該單位'));
  if (!org || p.includes(org) || p.includes(sh)) return core;

  if (inv || ORGLIKE.test(p) || /^(?:本[校縣市]|參|核定|調整|調查|辦理|推動|請)/.test(p)) return core;
  return mk(org) + core;
}

/* ---------- 日期 ---------- */
function shortDate(s) {
  let t = half(s).replace(/中華民國/g, '').replace(/(\d{2,4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/g, (m, y, a, b) => y + '/' + +a + '/' + +b).replace(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/g, (m, a, b) => +a + '/' + +b)
    .replace(/[（(]\s*(?:星期|週|周)?([一二三四五六日天])\s*[）)]/g, '（$1）').replace(/(\d{1,2})：(\d{2})/g, '$1:$2');
  let pm = false, prev = 0;
  t = t.replace(/(上午|下午|中午|晚上|早上)?\s*(\d{1,2})(?:(?:時|點)(?:(\d{1,2})分)?|:(\d{2}))/g, (m, ap, h, a, b) => { h = +h; if (/下午|晚上/.test(ap || '')) pm = true; else if (ap) pm = false; if (h < 12 && pm && (ap || h < prev)) h += 12; prev = h; return (ap ? ' ' : '') + String(h).padStart(2, '0') + ':' + (a || b || '00').padStart(2, '0'); });
  return t.replace(/\s*(?:起至|至|到|~|～|－|–|—)\s*(?=\d)/g, '～').replace(/(\d{2}:\d{2})\s*-\s*(?=\d)/g, '$1～').replace(/([）\d])(?=\d{2}:\d{2})/g, (m, c) => c === '）' ? '） ' : c).replace(/，\s*(?=\d{2}:\d{2})/g, ' ').replace(/([）\d])止(?=。?$)/, '$1').replace(/\s{2,}/g, ' ').trim();
}
function parseWhen(s, y0) {
  const t = shortDate(s), m = t.match(/(?:(\d{2,4})\/)?(\d{1,2})\/(\d{1,2})/); if (!m) return null;
  let y = +(m[1] || y0 || 0); if (!y) return null; if (y < 1000) y += 1911;
  const h = t.slice(m.index + m[0].length).match(/^[^\d]{0,6}(\d{2}):(\d{2})(?:\s*～\s*(\d{2}):(\d{2}))?/);
  const e = t.slice(m.index + m[0].length).match(/^(?:（.）)?～(?:(\d{1,2})\/)?(\d{1,2})(?![\d:])/);
  return { y, m: +m[2], d: +m[3], e: e ? { m: +(e[1] || m[2]), d: +e[2] } : null, a: h ? [+h[1], +h[2]] : null, b: h && h[3] ? [+h[3], +h[4]] : null };
}

/* ---------- 重點摘要 ---------- */
const URLRE = /https?:\/\/[A-Za-z0-9\-._~:\/?#\[\]@!$&'*+,;=%]+/g;
const TEL = /(?:[（(]0\d{1,3}[）)]|0\d{1,3})\s?-?\s?\d{3,4}\s?-?\s?\d{3,4}(?:[（(]專線[）)])?(?:\s?(?:#|＃|轉|分機)\s?\d{1,6})?/;
const FK = [[/截止|期限/, '截止時間'], [/時間|日期|期程|期間/, ''], [/地點|會場/, ''], [/對象|資格/, ''], [/講師|講座(?!時間|地點|主題)|專家|授課教師/, ''], [/主題|課程名稱|活動名稱|領域/, ''], [/網址|連結|表單|官網/, ''], [/代碼|代號|編號/, ''], [/費用|獎勵|獎金|名額|時數/, ''], [/報名方式|辦理方式|形式/, '']];
function facts(D, M) {
  const F = [], add = (k, v, g, raw, ix) => { v = v.replace(/[。；;，]+$/, '').trim(); if (v && !F.some(f => f.v === v && f.g === g)) F.push({ k, v, g: g || '', raw: raw || v, ix: ix === undefined ? 999 : ix }); };
  const y0 = ((D.meta.date || '').match(/(\d{2,3})\s*年/) || [])[1];
  const st = [], G = []; const all = D.items.map(i => i.text).join('\n');
  const subj = D.subject;
  D.items.forEach((it, ix) => {
    st.length = Math.max(0, Math.min(st.length, it.lv ? it.lv - 1 : 0));
    const t = it.text, kids = D.items[ix + 1] && D.items[ix + 1].lv > it.lv;
    st[it.lv ? it.lv - 1 : 0] = kids && it.lv > 1 ? t.replace(/[：:。].*$/, '').slice(0, 40) : '';
    const g = st.slice(1, Math.max(1, (it.lv || 1) - 1)).filter(Boolean).pop() || ''; G[ix] = g;
    const m = t.match(/^([^：:，。；]{1,26}?)\s*[：:]\s*([\s\S]+)$/);
    if (m && !/https?$/.test(m[1]) && !kids) {
      const f = (m[1].length < 15 && FK.find(([r]) => r.test(m[1]))) || /^(?:\d{2,3}年)?\d{1,2}月\d{1,2}日/.test(half(m[2]));
      if (f) {
        const k = m[1].replace(/^(?:旨揭|本次|公開)/, '').replace(/[（(].*$/, ''), isT = f === true || /時間|日期|期程|期間|截止|期限/.test(m[1]);
        const v = M.swap(m[2], { short: true }); // 超長敘述只取第一句
        const one = v.length > 70 || f === true ? v.split(/[。；]/)[0] : v;
        add(k, isT ? shortDate(unmark(one)) : unmark(one), g, m[2], ix);
      }
    }
    for (const c of t.split(/[。；]/)) {
      const d = half(c).match(/((?:\d{2,3}年)?\d{1,2}月\d{1,2}日(?:[（(][^）)]{1,4}[）)])?(?:\s*(?:上午|下午)?\d{1,2}(?:時|點|:\d{2})(?:\d{1,2}分)?)?)\s*前/);
      if (d && !/依據|公布|公告於/.test(c)) { const a = (c.slice(c.indexOf('前')).match(/報名|填報|填覆|填復|回覆|繳交|繳件|申請|送件|送府|上傳|投稿|寄至|寄送/) || c.match(/報名|填報|申請|繳交/) || [])[0]; if (a) add(({ 寄至: '寄送', 送府: '送件' }[a] || a) + '期限', shortDate(d[1]) + ' 前', g, d[1], ix); }
    }
  });
  const ds = half(subj).match(/((?:\d{2,3}年)?\d{1,2}月\d{1,2}日(?:[（(][^）)]{1,4}[）)])?)\s*前/); if (ds && !F.some(f => /期限/.test(f.k))) add('辦理期限', shortDate(ds[1]) + ' 前', '', ds[1]);
  if (!F.some(f => /時間|日期|期間|期程/.test(f.k))) { const m = half(subj + '\n' + D.items.filter(i => !/^依/.test(i.text)).map(i => i.text).join('\n')).match(/(?:訂於|定於|於)((?:\d{2,3}年)?\d{1,2}月\d{1,2}日(?:[（(][^）)]{1,4}[）)])?(?:\s*(?:至|~|～|-)\s*(?:\d{1,2}月)?\d{1,2}日(?:[（(][^）)]{1,4}[）)])?)?)(?!\s*前)/); if (m) F.unshift({ k: '活動日期', v: shortDate(m[1]), g: '', raw: m[1] }); }
  D.items.forEach((it, ix) => { let m; URLRE.lastIndex = 0; while ((m = URLRE.exec(it.text))) { const u = m[0].replace(/[.,;)]+$/, ''); if (F.some(f => f.v.includes(u))) continue; const p = it.text.slice(Math.max(0, m.index - 16), m.index).match(/((?:報名|活動|課程|會議|相關|計畫|填報|下載)?(?:網址|連結|表單|網站|官網))[^\u4e00-\u9fff]*$/); add(p ? p[1] : '相關網址', u, G[ix], '', ix); } });
  const tl = all.replace(/[A-Za-z第]\d+號?/g, ' ').replace(/\d{9,}/g, m => /^0\d{8,9}$/.test(m) ? m : ' ').match(TEL), hasC = F.some(f => /聯絡|電話|洽/.test(f.k));
  if (!hasC) { if (tl) add('洽詢電話', tl[0].replace(/\s/g, '')); else if (D.meta.tel) add('洽詢電話', M.sh + ' ' + (D.meta.tel.match(TEL) || [D.meta.tel])[0]); }
  F.sort((a, b) => a.ix - b.ix);
  F.forEach(f => { const w = /時間|日期|期限|期間|截止|^/.test(f.k) && !/https?:|對象|講師|地點|電話/.test(f.k + f.raw) && parseWhen(f.raw, y0); if (w) f.when = w; });
  // 同名欄位分屬不同場次時才保留場次名稱
  const gs = [...new Set(F.map(f => f.g).filter(Boolean))]; if (gs.length < 2) F.forEach(f => { f.g = ''; });
  // 日期與時間各自一行時，合起來才能排進行事曆
  const dd = F.find(f => f.when && !f.when.a), tt = F.find(f => /時間/.test(f.k) && !f.when && /\d{2}:\d{2}/.test(f.v)); if (dd && tt && dd.g === tt.g) { const h = tt.v.match(/(\d{2}):(\d{2})(?:\s*～\s*(\d{2}):(\d{2}))?/); dd.when.a = [+h[1], +h[2]]; if (h[3]) dd.when.b = [+h[3], +h[4]]; }
  return F.slice(0, 24);
}

/* ---------- 附件名稱 ---------- */
const attName = v => (v || '').replace(/[（(][^（）()]*\.(?:pdf|docx?|odt|xlsx?|ods|pptx?|odp|jpe?g|png|zip)[^（）()]*[）)]/gi, '').replace(/\S+\.(?:pdf|docx?|odt|xlsx?|ods|pptx?|odp|jpe?g|png|zip)/gi, '').split(/[、；;]/).map(s => s.trim()).filter(s => s && !/^(?:如|見|隨文|無|主旨|說明)/.test(s) && /[\u4e00-\u9fff]/.test(s)).join('、');

/* ---------- 說明段 ---------- */
const BASIS = /^(?:依|依據|奉|復|案依)[^。]{4,140}(?:函|令|書函|通知單?|計畫|辦法|要點|規定|契約書)[」』]?(?:[（(].{0,8}[）)])?(?:續|規定)?(?:辦|辦理)[。.]?(?:[（(].{0,8}[）)])?$/;
function bodyItems(D, M, mode) {
  const refers = /說明[一二三四五六七八九十]/.test(D.subject + D.items.map(i => i.text).join('')), out = [], cnt = [0, 0, 0, 0, 0];
  let skip = 0;
  D.items.forEach((it, ix) => {
    if (skip && it.lv > skip) return; skip = 0;
    const kids = D.items[ix + 1] && D.items[ix + 1].lv > it.lv; let t = it.text;
    if (mode === 'web' && !refers) {
      if (BASIS.test(t) && !kids) return;
      if (/代課費|差旅費|代課鐘點/.test(t) && !kids) return;
      if (LEAVE.test(t)) { // 公假、代課屬校內行政，不對外
        const keep = t.split('。').map(s => clauses(s).filter(c => !(LEAVE.test(c.t))).map(c => c.t + c.p).join('').replace(/[，,；]$/, '')).filter(s => s.replace(/[\s，]/g, '').length > 3).join('。');
        if (!keep && !kids) return; if (keep) t = keep + (/[。：]$/.test(keep) ? '' : '。');
      }
      t = t.replace(/^(?:檢送|檢附|隨函檢附)/, () => mk('附上')).replace(/[，,]?\s*(?:敬請|惠請|請)(?:貴校|貴單位|貴機關)?(?:惠予|協助)?(?:協助)?(?:公告|轉知|宣導|周知|週知)(?:周知|週知)?(?=。|$)/g, '');
      t = t.replace(/(?:敬請|惠請|請)(?:貴校|貴單位)?(?:惠予)?(?:協助)?(?:公告|轉知|宣導)?(?:並|及)?鼓勵(?:所屬|貴屬|貴校)?(師生|教師|學生|同仁)?/g, (m, w) => mk('歡迎' + (w || '')));
    } else if (mode === 'in') {
      if (LEAVE.test(t) && ASK.test(t) && !/支應|差旅費/.test(t) && !kids) t = t.split('。').map(s => { const cs = clauses(s), hit = cs.filter(c => LEAVE.test(c.t) || /^(?:並|惟)?課務/.test(c.t)); if (!hit.length) return s; const rest = cs.filter(c => !hit.includes(c)).map(c => c.t).join('，'); return (rest ? rest + '，' : '') + mk(leaveText(s)); }).join('。');
      t = t.replace(/^(?:檢送|檢附|隨函檢附)/, () => mk('附上'));
    }
    if (!t.trim()) return;
    t = M.swap(t);
    if (it.lv) { cnt[it.lv]++; for (let i = it.lv + 1; i < 5; i++) cnt[i] = 0; }
    out.push({ lv: it.lv, no: it.lv ? label(it.lv, cnt[it.lv]) : '', text: t });
  });
  if (out.filter(o => o.lv === 1).length === 1 && out.length === 1) out[0].no = '';
  return out;
}
const lay = its => its.map(i => '\u3000\u3000'.repeat(Math.max(0, i.lv - 1)) + i.no + i.text).join('\n');

/* ---------- 四種產出 ---------- */
function build(raw, opt) {
  opt = opt || {};
  const D = parse(raw), org = (opt.org || D.org || '').trim(), unit = (opt.unit || '').trim();
  const tag = /開會/.test(D.kind) ? '會議通知' : tagOf(D.subject), O = { D, org, tag };
  // 簽辦
  {
    const M = maker(D, org), { R, inv, core } = buildSubject(D, org, M), p = unmark(core), has = org && (p.includes(org) || p.includes(shortOrg(org)));
    let s = core.replace(/[，,]$/, '');
    if (/^邀請/.test(p)) s = mk(org) + s.replace(new RegExp('\uE000?' + org + '\uE001?'), () => mk(SCH.test(org) ? '該校' : '該單位'));
    else if (/受[聘邀]擔任/.test(p) && org) s = mk(org + '函請') + s.replace(/\uE000受聘擔任\uE001|\uE000受邀擔任\uE001/, mk('擔任'));
    else if (org && !has) s = mk(org + (R.fwd ? '函轉' : R.send ? '函送' : ORGLIKE.test(p) ? '函轉' : '函知')) + s;
    else if (R.send && org && p.startsWith(org) && !/^.{0,40}(?:辦理|委託|推派)/.test(p)) s = s.replace(ME, '函送' + ME);
    const end = /(?:事宜|事項|案)$/.test(p) ? '' : '一案';
    O.signSubject = mk('有關') + s + mk(end + '，簽請核示。');
    const ref = (D.meta.date || '').replace(/中華民國|\s/g, '') + (D.meta.ref || '').replace(/\s/g, '');
    if (opt.verbatim) { const c = [0, 0, 0, 0, 0]; O.signDesc = lay(D.items.map(i => { if (i.lv) { c[i.lv]++; for (let k = i.lv + 1; k < 5; k++) c[k] = 0; } return { lv: i.lv, no: i.lv ? label(i.lv, c[i.lv]) : '', text: i.text }; })); }
    else {
      const its = bodyItems(D, M, 'sign'); let n = 0; const list = [];
      if (org && ref) list.push({ lv: 1, no: '', text: mk('依據' + org + ref + (/函|通知單/.test(D.kind) ? D.kind : '函') + '辦理。') });
      its.forEach(i => { list.push(i.lv ? i : { ...i, lv: 1 }); });
      list.forEach(i => { if (i.lv === 1) i.no = toCn(++n) + '、'; });
      O.signDesc = lay(list);
    }
    O.says = says(D, R, tag, O);
  }
  // 校內轉知
  {
    const M = maker(D, org), { R, inv, core } = buildSubject(D, org, M);
    let s = head(core, org, R, inv).replace(/[，,]$/, ''); const w = welcome(R, false), lv = R.leave && !inv ? leaveText(R.leave) : '';
    O.inTitle = title(tag, s, w);
    s = (inv ? '' : mk('轉知')) + s + (w ? '，' + mk(w) : '') + (R.due ? '，' + M.swap(R.due) : '') + (lv ? '，' + mk(lv) : '') + '。';
    const its = bodyItems(D, M, 'in'), a = attName(D.meta.att);
    O.in = '【主旨】' + s + (its.length ? '\n\n【說明】\n' + lay(its) : '') + (a ? '\n\n【附件】' + a : '') + (unit ? '\n\n' + unit + ' 敬啟' : '');
  }
  // 官網
  {
    const M = maker(D, org), { R, inv, core } = buildSubject(D, org, M);
    const s = head(core, org, R, inv).replace(/[，,]$/, ''), w = welcome(R, true);
    O.webTitle = title(tag, s, w);
    const its = bodyItems(D, M, 'web'), a = attName(D.meta.att);
    O.web = s + (w ? '，' + mk(w) : '') + '。' + (its.length ? '\n\n' + mk('相關資訊') + '\n' + lay(its) : '') + (a ? '\n\n' + mk('附件') + '\n' + a : '') + (unit ? '\n\n' + mk('公告單位') + '\n' + unit : '');
  }
  // LINE
  {
    const M = maker(D, org); O.facts = facts(D, M);
    O.lineTitle = unmark(O.webTitle).replace(/^【[^】]+】/, '');
    O.line = lineText(tag, O.lineTitle, O.facts, unit, opt.emoji);
  }
  O.scope = scope(D, tag); O.warn = warns(D, org);
  return O;
}
function title(tag, s, w) { return '【' + tag + '】' + s.replace(/。$/, '') + (w ? '，' + w : ''); }
const EMO = [[/截止|期限/, '⏰'], [/時間|日期|期間|期程/, '📅'], [/地點|會場/, '📍'], [/對象|資格|名額/, '👥'], [/網址|連結|表單|官網|網站/, '🔗'], [/電話|聯絡|洽詢/, '☎️'], [/講師|專家|教師/, '🎤']];
function lineFacts(F) { // LINE 要短：過多場次時收斂
  const gs = [...new Set(F.map(f => f.g))]; let more = 0, L = F.filter(f => !/編號|代號/.test(f.k) || gs.length < 3);
  if (gs.length > 5) { more = gs.length - 4; const keep = gs.slice(0, 4); L = L.filter(f => keep.includes(f.g) || !f.g); }
  return { L, more };
}
function lineText(tag, t, F, unit, emoji) {
  const { L, more } = lineFacts(F); let g = '', o = (emoji ? '📢 ' : '') + '【' + tag + '】\n' + t + '\n';
  for (const f of L) { if (f.g !== g) { g = f.g; o += '\n' + (g ? '◆ ' + g + '\n' : '◆ 其他資訊\n'); } else if (f === L[0]) o += '\n'; o += (emoji ? (EMO.find(([r]) => r.test(f.k)) || [0, '▪️'])[1] + ' ' : '▪ ') + f.k + '：' + f.v + '\n'; }
  if (more) o += '\n另有 ' + more + ' 個場次，請見原公文。\n';
  return o.trimEnd() + (unit ? '\n\n' + unit : '');
}
function cardLines(F) {
  const { L } = lineFacts(F); let g = ''; const o = [];
  for (const f of L) { if (/網址|連結|表單|官網|網站/.test(f.k) && /^https?:/.test(f.v)) continue; if (f.g !== g) { o.push('◆ ' + (f.g || '其他資訊')); g = f.g; } o.push(f.k + '：' + f.v.replace(/[，,]?(?:請至|請上|請填寫線上表單，網址[：:]|網址[：:]|會議室連結[：:]|報名連結[：:]|連結[：:])?\s*https?:\/\/[\w\-.~:\/?#@!$&'*+=%]+(?:填寫[^，。]*)?/g, '（請掃描 QR code）')); }
  return o.slice(0, 14).join('\n');
}
function says(D, R, tag, O) {
  const all = D.subject + D.items.map(i => i.text).join(''), A = [];
  const p = (c, t, hit) => A.push({ c, t, hit: !!hit });
  const lv = LEAVE.test(all), self = /課務自理/.test(all), pub = scope(D, tag).pub;
  p('公假', '擬請准予參加人員公（差）假登記' + (self ? '，課務自理。' : '，敬會人事單位。'), lv);
  p('課務', '敬會教學組協助課務排代事宜。', lv && !self);
  p('公告', '擬公告於學校網站，並轉知師生周知。', pub);
  p('轉知', '擬轉知相關教師，鼓勵踴躍參加。', !pub && /研習|工作坊|競賽|比賽/.test(all));
  p('填報', '擬由承辦人依限填報。', tag === '調查填報' || /依限|填報|填覆/.test(all));
  p('經費', '所需經費擬由相關計畫項下支應，敬會主計單位。', /經費|差旅費|採購/.test(D.subject) || /支應/.test(all));
  p('敘獎', '擬依規定辦理敘獎，敬會人事單位。', tag === '敘獎事項');
  p('會辦', '敬會○○處協助辦理。', false);
  p('存查', '文陳閱後存查。', true);
  return A.sort((a, b) => b.hit - a.hit || 0);
}
function scope(D, tag) {
  const t = D.subject;
  if (D.meta.secret && !/^(?:普通|無)?$/.test(D.meta.secret.replace(/\s/g, ''))) return { pub: false, text: '本件標示密等，請勿對外發布' };
  if (INTERNAL.includes(tag)) return { pub: false, text: '簽辦、校內轉知（內容屬校內行政，不建議對外公告）' };
  if (/學生|師生|家長|親子/.test(t) || ['招生資訊', '競賽活動', '獎助學金', '營隊活動', '展覽展演', '健康宣導', '安全宣導'].includes(tag)) return { pub: true, text: '簽辦、校內轉知、學校網站、LINE 群組' };
  return { pub: false, text: '簽辦、校內轉知、教師 LINE 群組' };
}
function warns(D, org) {
  const W = [], all = D.subject + '\n' + D.items.map(i => i.text).join('\n');
  if (D.meta.secret && !/^(?:普通|無)?$/.test(D.meta.secret.replace(/\s/g, ''))) W.push('來文標示密等「' + D.meta.secret + '」，請勿公開。');
  if (!org) W.push('沒有抓到來文單位，請在左側填寫，「本校、本府」才會換成正確名稱。');
  if (D.memo) W.push('這份看起來是校內簽呈或批核紀錄，不是外來公文，產出僅供參考。');
  else if (D.noSubject) W.push('沒有找到「主旨」，這可能不是一般公文，請核對內容。');
  return W;
}
/* 公開前的個資檢查：對已產出的文字執行 */
function privacy(t) {
  const W = [];
  if (/[A-Z][12]\d{8}(?!\d)/.test(t)) W.push('身分證字號');
  if (/09\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/.test(t)) W.push('手機號碼');
  if (/[A-Za-z0-9._%+-]+@(?:gmail|yahoo|hotmail|outlook|icloud)\.[a-z.]+/i.test(t)) W.push('私人電子信箱');
  const n = [...new Set((t.match(/(?:學生|同學|生)[：:]?\s*[\u4e00-\u9fff]{2,3}(?=[、，。）)]|同學)/g) || []))].filter(x => !/學生(?:踴躍|參加|報名|自主|家長|學習|作品|團隊)/.test(x) && /[：:]/.test(x)); if (n.length) W.push('疑似學生姓名');
  return W;
}
root.GW = { MS, ME, unmark, parse, build, lineText, cardLines, privacy, parseWhen, shortDate, shortOrg, fixGlyphs, tidy, URLRE };
})(typeof window !== 'undefined' ? window : globalThis);
