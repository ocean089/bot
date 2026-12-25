const $=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg');
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('hs_'+k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem('hs_'+k,JSON.stringify(v))}catch(e){}};
let fav=load('fav',[]),plan=load('plan',[]),logs=load('log',[]),tests=load('tests',[]),ui=load('ui',{fs:16,th:'',voice:true}),F={q:'',part:'',pos:'',lv:'',eq:'',fav:false};
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const LV=['','入門','中等','進階'],PARTS=['暖身伸展','大腿','臀部','小腿腳踝','核心','背部','胸肩','手臂握力','全身','平衡防跌','有氧心肺'];
const dose=m=>(m.t==='r'?m.q+' 下':m.q+' 秒')+(m.ps?'／每側':'');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(e._t);e._t=setTimeout(()=>e.style.display='none',2200)}
function copy(t){const fail=()=>{dlg.innerHTML=`<p>請長按全選後複製：</p><textarea rows="10" style="width:100%">${esc(t)}</textarea><div class="row"><button data-act="close">關閉</button></div>`;dlg.showModal()};
 try{navigator.clipboard.writeText(t).then(()=>toast('已複製'),fail)}catch(e){fail()}}
function applyUI(){document.documentElement.style.setProperty('--fs',ui.fs+'px');if(ui.th)document.documentElement.dataset.theme=ui.th;$('#fsb').textContent='字 '+({16:'大',19:'特大',22:'標準'}[ui.fs])}
$('#fsb').onclick=()=>{ui.fs=ui.fs===16?19:ui.fs===19?22:16;save('ui',ui);applyUI()};
$('#thb').onclick=()=>{const d=ui.th?ui.th==='dark':matchMedia('(prefers-color-scheme:dark)').matches;ui.th=d?'light':'dark';save('ui',ui);applyUI()};

const card=m=>`<div class="card">${figSVG(m).replace('<svg ',`<svg data-act="open" tabindex="0" `)}<div><h3>${m.n}</h3><p class="mute">${m.mus}</p><span class="tag">${m.pos}</span><span class="tag">${LV[m.lv]}</span><span class="tag">${dose(m)}</span></div><div class="row"><button data-act="fav" data-i="${m.id}" aria-label="收藏">${fav.includes(m.id)?'★':'☆'}</button><button data-act="open" data-i="${m.id}">做法</button><button data-act="add" data-i="${m.id}" class="${plan.includes(m.id)?'on':''}">${plan.includes(m.id)?'✓':'＋'}</button></div></div>`;
function openMove(i){const m=MOVES[i];dlg.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">${m.n}</h2><button data-act="close">關閉 ✕</button></div>${figSVG(m)}<p class="mute">橘色光暈＝主要訓練部位　虛線箭頭＝動作方向</p><p><span class="tag">${m.part}</span><span class="tag">${m.pos}</span><span class="tag">${LV[m.lv]}</span><span class="tag">${m.eq.join('、')}</span></p><p><b>練到：</b>${m.mus}</p><ol>${m.how.map(x=>`<li>${x}</li>`).join('')}</ol><p><b>建議：</b>${dose(m)}，2–3 組，組間休息 30–60 秒</p><p><b>太難時：</b>${m.easy}<br><b>太簡單時：</b>${m.hard}</p><div class="box warn"><b>注意：</b>${m.care}</div><div class="row"><button class="p" data-act="one" data-i="${m.id}">▶ 跟著做</button><button data-act="add" data-i="${m.id}">加入／移出選單</button><a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(m.n+' 教學')}">找示範影片</a></div>`;if(!dlg.open)dlg.showModal()}

// ── 排課 ──
const pick=(pool,n)=>pool.map(m=>[Math.random(),m]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1].id);
function generate(o){
 const ok=m=>(!o.seat||m.pos==='坐')&&(o.floor||m.pos!=='地板')&&m.lv<=o.lv&&![...o.av].some(c=>m.av.includes(c))&&m.eq.every(e=>e==='徒手'||e==='椅子'||e==='牆面'||o.eq.includes(e));
 const P=MOVES.filter(ok),by=(...p)=>P.filter(m=>p.includes(m.part));
 const n=o.min<=10?4:o.min<=20?7:11;
 const goals={均衡:[['大腿','臀部'],['背部','胸肩'],['核心'],['大腿','小腿腳踝'],['手臂握力'],['臀部','全身']],防跌:[['平衡防跌'],['大腿','臀部'],['平衡防跌'],['小腿腳踝'],['核心']],下肢:[['大腿'],['臀部'],['小腿腳踝']],上半身:[['背部'],['胸肩'],['手臂握力'],['核心']],活力:[['有氧心肺'],['大腿','臀部'],['有氧心肺'],['背部','胸肩']]}[o.goal];
 const out=pick(by('暖身伸展').filter(m=>m.t!=='s'||m.q>=60),1).concat(pick(by('暖身伸展'),1));
 for(let i=0,g=0;i<n&&g<60;g++){const c=by(...goals[g%goals.length]).filter(m=>!out.includes(m.id));if(c.length){out.push(...pick(c,1));i++}}
 out.push(...pick(by('暖身伸展').filter(m=>m.n.includes('伸展')&&!out.includes(m.id)),2));
 return [...new Set(out)];
}
const PRESETS=[['坐著也能練 10 分鐘',['肩膀繞環','坐姿踏步加擺臂','坐到站','坐姿伸膝','坐姿踮腳','毛巾划船','毛巾合掌推','坐姿大腿後側伸展']],['防跌穩穩站',['原地踏步暖身','坐到站','扶椅踮腳','坐姿勾腳尖','扶椅側抬腿','前後站姿平衡','單腳站','腳跟接腳尖走','扶牆小腿伸展']],['肌少症預防全身課',['原地踏步暖身','扶椅深蹲','推牆','彈力帶坐姿划船','橋式','二頭彎舉','提水瓶走路','鳥狗式','胸口擴展伸展']],['久坐族辦公解僵',['肩膀繞環','坐姿轉體伸展','胸口擴展伸展','滑臂下拉','坐到站','扶椅踮腳','坐姿大腿後側伸展']],['超慢跑＋肌力',['手臂前後擺動','超慢跑','寬站深蹲','超慢跑','推牆','超慢跑','扶椅後抬腿','扶牆小腿伸展']]];
const ids=ns=>ns.map(n=>MOVES.find(m=>m.n===n)?.id).filter(x=>x!=null);
const WEEKS=[['第 1–2 週｜適應','每週 2 天，每個動作 1–2 組，感覺「有點吃力」即可'],['第 3–4 週｜穩定','每週 2–3 天，做滿 2 組'],['第 5–8 週｜加量','每週 2–3 天，2–3 組；輕鬆做完就用「太簡單時」的做法'],['第 9–12 週｜加強','3 組；起身推出可稍快、放下放慢；再做一次自我檢測比較']];
const estimate=()=>Math.round(plan.reduce((a,i)=>{const m=MOVES[i],n=m.part==='暖身伸展'?1:ui.sets||2;return a+n*((m.t==='s'?m.q:m.q*4)*(m.ps?2:1)+30)},0)/60);
const planText=()=>`【我的居家運動選單】\n`+plan.map((i,n)=>{const m=MOVES[i];return `${n+1}. ${m.n}　${dose(m)}\n　 ${m.how.join('→')}\n　 注意：${m.care}`}).join('\n')+`\n\n每週 2–3 天。胸痛、頭暈、喘不過氣請立刻停下並就醫。`;

// ── 畫面 ──
const V={
home(){const w=weekStats();return `<h1>每天一點力氣，<br>站得穩、走得久</h1><p>${MOVES.length} 個會動的動作、一鍵排課、有聲跟練，還能測體能、記進步。一張椅子就能開始。</p>
<div class="stats"><div class="box"><b>${w.days}</b>本週訓練天數<br><span class="mute">肌力建議 ≥2</span></div><div class="box"><b>${w.min}</b>本週分鐘</div><div class="box"><b>${streak()}</b>連續天數</div></div>
<h2>直接開始</h2><div class="grid">${PRESETS.map((p,i)=>`<div class="box"><h3>${p[0]}</h3><p class="mute">${p[1].length} 個動作</p><div class="row"><button class="p" data-act="preset" data-i="${i}">▶ 開始</button><button data-act="usepre" data-i="${i}">看選單</button></div></div>`).join('')}</div>
<div class="box warn"><b>開始前 30 秒安全檢查：</b>最近有胸痛、頭暈昏倒、剛開刀或骨折、血壓控制不穩、醫師交代限制活動，請先問醫師或物理治療師。</div>
<h2>依部位找動作</h2><div class="row">${PARTS.map(p=>`<button data-act="part" data-v="${p}">${p} ${MOVES.filter(m=>m.part===p).length}</button>`).join('')}</div>`},
moves(){const sel=(k,l,o)=>`<select id="f_${k}" data-f="${k}" aria-label="${l}"><option value="">${l}：全部</option>${o.map(([v,t])=>`<option value="${v}" ${F[k]==v?'selected':''}>${t}</option>`).join('')}</select>`;
 return `<h1>動作圖鑑</h1><input id="q" type="search" placeholder="搜尋：深蹲、握力、臀肌…" value="${esc(F.q)}" style="width:100%">
<div class="row">${sel('part','部位',PARTS.map(x=>[x,x]))}${sel('pos','姿勢',['坐','站','地板'].map(x=>[x,x]))}${sel('lv','難度',[1,2,3].map(x=>[x,LV[x]]))}${sel('eq','器材',['徒手','椅子','牆面','水瓶','彈力帶','毛巾','台階'].map(x=>[x,x]))}<button data-act="onlyfav" class="${F.fav?'on':''}">★ 收藏</button><button data-act="reset">重設</button></div><p class="mute" id="cnt"></p><div class="grid" id="list"></div>`},
plan(){return `<h1>排課與選單</h1><div class="box"><h3>幫我排一課</h3><div class="row"><select id="g_goal" aria-label="目標">${['均衡','防跌','下肢','上半身','活力'].map(x=>`<option>${x}</option>`)}</select><select id="g_min" aria-label="時間"><option value="10">約 10 分</option><option value="20" selected>約 20 分</option><option value="30">約 30 分</option></select><select id="g_lv" aria-label="程度"><option value="1">入門</option><option value="2" selected>中等</option><option value="3">進階</option></select></div>
<div class="row">器材：${['水瓶','彈力帶','毛巾','台階'].map(x=>`<label><input type="checkbox" class="g_eq" value="${x}" ${x==='水瓶'||x==='毛巾'?'checked':''}>${x}</label>`).join(' ')}</div><div class="row">避開：<label><input type="checkbox" class="g_av" value="k">膝不適</label><label><input type="checkbox" class="g_av" value="b">腰不適</label><label><input type="checkbox" class="g_av" value="s">肩不適</label><label><input type="checkbox" id="g_floor">可下地板</label><label><input type="checkbox" id="g_seat">只坐著做</label></div><button class="p" data-act="gen">產生選單</button><p class="mute">「避開」只是粗略過濾，疼痛原因不明請先就醫。</p></div>
<h2>我的選單（${plan.length}）</h2>${plan.length?plan.map((i,n)=>`<div class="box row" style="margin:6px 0;padding:8px 12px"><span style="flex:1;min-width:150px"><b>${n+1}. ${MOVES[i].n}</b><br><span class="mute">${MOVES[i].part}｜${dose(MOVES[i])}</span></span><button data-act="up" data-i="${n}" aria-label="上移">↑</button><button data-act="open" data-i="${i}">看</button><button data-act="del" data-i="${n}" aria-label="移除">✕</button></div>`).join('')+`<div class="row">組數<select id="sets">${[1,2,3].map(n=>`<option ${n===(ui.sets||2)?'selected':''}>${n}</option>`).join('')}</select>休息<select id="rest"><option value="15">15 秒</option><option value="30" selected>30 秒</option><option value="60">60 秒</option></select><button class="p" data-act="run">▶ 開始跟練</button></div><p class="mute">以 ${ui.sets||2} 組、休息 30 秒估算，約 ${estimate()} 分鐘。</p><div class="row"><button data-act="ctext">複製文字（傳 LINE）</button><button data-act="clink">複製選單代碼</button><button data-act="clear">清空</button></div>`:'<p class="mute">還沒有動作。用上面自動排課，或到圖鑑按「＋」。</p>'}
<div class="row"><input id="code" placeholder="貼上別人給的選單代碼" style="flex:1"><button data-act="imp">匯入</button></div>
<h2>12 週進階路線</h2>${WEEKS.map(w=>`<div class="box"><h3>${w[0]}</h3><p>${w[1]}</p></div>`).join('')}`},
test(){const rec=tests.slice().reverse().slice(0,12);return `<h1>體能自我檢測</h1><p class="mute">這是篩檢與追蹤進步用，不能診斷疾病。旁邊要有人或穩固扶物。</p>
<div class="box"><h3>基本資料</h3><div class="row"><select id="sex" aria-label="性別"><option value="m">男</option><option value="f">女</option></select><input id="age" type="number" min="20" max="110" placeholder="年齡" style="width:6em"></div></div>
<div class="box"><h3>① 30 秒坐站（腿力）</h3><p>椅高約 43 公分、雙手抱胸，30 秒內完全站起幾次。</p><div class="big" id="t30">30</div><div class="row"><button data-act="go30">開始計時</button><input id="n30" type="number" min="0" placeholder="次數" style="width:7em"><button class="p" data-act="s30">記錄</button></div></div>
<div class="box"><h3>② 五次坐站（秒）</h3><div class="big" id="sw">0.0</div><div class="row"><button data-act="sw">開始／停止</button><button class="p" data-act="s5">記錄</button></div></div>
<div class="box"><h3>③ 腳跟接腳尖站立（秒）</h3><p>前腳跟碰後腳尖，能撐幾秒。</p><div class="row"><input id="bal" type="number" min="0" placeholder="秒" style="width:7em"><button class="p" data-act="sbal">記錄</button></div></div>
<div class="box"><h3>④ 小腿圍（公分）</h3><p>坐姿、量小腿最粗處。</p><div class="row"><input id="calf" type="number" min="15" step="0.1" placeholder="公分" style="width:7em"><button class="p" data-act="scalf">記錄</button></div></div>
<div class="box" id="res" hidden></div>
<h2>紀錄</h2>${rec.length?rec.map(t=>`<div class="box" style="padding:8px 12px">${t.d}｜${t.k} <b>${t.v}</b><br><span class="mute">${t.r}</span></div>`).join(''):'<p class="mute">尚無紀錄。</p>'}
<p class="mute">判讀依據：30 秒坐站用美國 CDC STEADI（60–94 歲）；五次坐站 ≥12 秒、小腿圍男 &lt;34／女 &lt;33 公分用亞洲肌少症工作小組 AWGS 2019；前後站姿未滿 10 秒為 CDC 跌倒風險指標。</p>`},
log(){const now=new Date(),y=now.getFullYear(),mo=now.getMonth(),set=new Set(logs.map(l=>l.d));let c='日一二三四五六'.split('').map(x=>`<b>${x}</b>`).join('')+'<span></span>'.repeat(new Date(y,mo,1).getDay());for(let d=1;d<=new Date(y,mo+1,0).getDate();d++)c+=`<i class="${set.has(day(new Date(y,mo,d)))?'d':''}">${d}</i>`;const w=weekStats();
 return `<h1>訓練紀錄</h1><div class="box"><h3>${y} 年 ${mo+1} 月</h3><div class="cal">${c}</div></div><div class="box">本週肌力天數 ${w.days}／2<progress max="2" value="${w.days}"></progress>本週運動分鐘 ${w.min}／150（中等強度建議量，含走路等有氧）<progress max="150" value="${w.min}"></progress></div>
<div class="box"><h3>手動記一筆</h3><div class="row"><input id="lm" type="number" min="1" placeholder="分鐘" style="width:6em"><input id="ln" placeholder="做了什麼，例：快走" style="flex:1"><button class="p" data-act="addlog">記錄</button></div></div>
${logs.slice().reverse().slice(0,30).map(l=>`<div class="box" style="padding:8px 12px">${l.d}｜${esc(l.n)}｜${l.m} 分${l.e?'｜感覺：'+l.e:''}</div>`).join('')}
<h2>備份</h2><p class="mute">紀錄只存在這台裝置的瀏覽器。換手機前請複製備份。</p><div class="row"><button data-act="bak">複製備份</button></div><textarea id="res_in" rows="2" style="width:100%" placeholder="貼上備份內容"></textarea><button data-act="restore">還原</button>`},
learn(){const d=(t,b)=>`<details class="box"><summary><b>${t}</b></summary>${b}</details>`,ck=(k,a)=>a.map((x,i)=>`<label class="ck"><input type="checkbox" data-ck="${k}${i}" ${load('ck',{})[k+i]?'checked':''}>${x}</label>`).join('');
 return `<h1>居家訓練知識</h1>`+d('每週要動多少？','<ul><li>肌力：每週至少 2 天，練到主要肌群。</li><li>有氧：中等強度每週 150–300 分鐘。</li><li>65 歲以上：再加平衡與多元訓練，每週至少 3 天。</li><li>做不到建議量也沒關係，有動就比沒動好。</li></ul><p class="mute">世界衛生組織 2020 身體活動指引。</p>')
+d('怎麼知道強度剛好？','<ul><li>0–10 分自覺用力程度，肌力訓練約 5–7 分。</li><li>最後 2–3 下明顯吃力，但姿勢不跑掉。</li><li>出力時吐氣、放回時吸氣。</li><li>肌肉痠 1–2 天常見；關節痛、刺痛、腫脹就停。</li></ul>')
+d('立刻停止的警訊','<ul><li>胸痛、胸悶、心悸</li><li>頭暈、眼前發黑、冒冷汗</li><li>不正常的喘</li><li>突然的關節劇痛或單側無力、說話不清</li></ul><p><b>胸痛、單側無力或說話不清請撥打 119。</b></p>')
+d('蛋白質怎麼吃',`<p>健康長者常見建議為每公斤體重每天約 1.0–1.2 公克，分散在三餐。</p><div class="row"><input id="kg" type="number" min="25" max="200" placeholder="體重 kg" style="width:8em"><b id="pro"></b></div><p class="mute">腎臟病、肝病等請照醫師或營養師指示，不要自行增加。</p>`)
+d('居家防跌檢查表',ck('h',['走道沒有電線、雜物','地毯固定或移除','浴室有止滑墊與扶手','夜間從床到廁所有燈','樓梯有扶手','常用物品不用爬高就拿得到','拖鞋合腳、底部止滑','起床先坐一下再站']))
+d('訓練前的環境準備',ck('e',['椅子穩固無輪、靠牆放','地面乾燥、空間夠','旁邊放一杯水','穿合腳的鞋','身體狀況今天 OK']))
+d('彈力帶與水瓶怎麼選','<ul><li>600 毫升水瓶裝滿約 0.6 公斤；2 公升約 2 公斤。</li><li>彈力帶先選阻力最輕的，能順暢做 12 下再升級。</li><li>每次使用前檢查有沒有裂痕。</li></ul>')
+d('帶課老師小提醒','<ul><li>先示範一次，再邊數邊做。</li><li>給坐姿替代版，讓每個人都能參與。</li><li>用說話測試抓強度。</li><li>用「選單代碼」或複製文字發給學員。</li></ul>')
+`<p class="mute">本站為一般衛教，不能取代醫師或治療師的個別評估。插圖為示意，實際角度依個人活動度調整。</p>`}
};
const TABS=[['home','首頁'],['moves','動作'],['plan','排課'],['test','檢測'],['log','紀錄'],['learn','知識']];
const cur=()=>{const h=location.hash.slice(1);return V[h]?h:'home'};
function render(){const c=cur();$('#nav').innerHTML=TABS.map(([k,t])=>`<a href="#${k}" class="${k===c?'on':''}">${t}${k==='plan'&&plan.length?' '+plan.length:''}</a>`).join('');app.innerHTML=V[c]();if(c==='moves')list()}
function list(){const q=F.q.trim();const r=MOVES.filter(m=>(!q||(m.n+m.mus+m.part+m.eq+m.how).includes(q))&&(!F.part||m.part===F.part)&&(!F.pos||m.pos===F.pos)&&(!F.lv||m.lv==F.lv)&&(!F.eq||m.eq.includes(F.eq))&&(!F.fav||fav.includes(m.id)));$('#list').innerHTML=r.map(card).join('');$('#cnt').textContent=r.length?`共 ${r.length} 個動作`:'沒有符合的動作，按「重設」再試。'}
function weekStats(){const s=new Date();s.setDate(s.getDate()-(s.getDay()+6)%7);const k=day(s),w=logs.filter(l=>l.d>=k);return{days:new Set(w.filter(l=>l.s).map(l=>l.d)).size,min:w.reduce((a,l)=>a+l.m,0)}}
function streak(){const set=new Set(logs.map(l=>l.d)),d=new Date();if(!set.has(day(d)))d.setDate(d.getDate()-1);let n=0;while(set.has(day(d))){n++;d.setDate(d.getDate()-1)}return n}

// ── 跟練播放器 ──
let P=null,ac;
function beep(f=880){try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=.15;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.15)}catch(e){}}
function say(t){if(!ui.voice)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='zh-TW';speechSynthesis.speak(u)}catch(e){}}
function run(list,sets=2,rest=30,name='自訂選單'){if(!list.length)return;const steps=[];list.forEach((i,n)=>{const m=MOVES[i],ns=m.part==='暖身伸展'?1:sets;for(let s=1;s<=ns;s++){(m.ps?['右側','左側']:['']).forEach(side=>{steps.push({m,s,ns,side,sec:m.t==='s'?m.q:m.q*4});});if(!(n===list.length-1&&s===ns))steps.push({rest:true,sec:s<ns?rest:Math.min(rest,20),next:MOVES[s<ns?i:list[n+1]]})}});
 clearInterval(P?.iv);P={steps,i:0,left:0,pause:false,name,done:0};stepStart();P.iv=setInterval(onSec,1000);if(!dlg.open)dlg.showModal();try{navigator.wakeLock?.request('screen').catch(()=>{})}catch(e){}}
function stepStart(){const s=P.steps[P.i];P.left=s.sec;const m=s.rest?s.next:s.m;
 dlg.innerHTML=`<div class="row" style="justify-content:space-between"><span class="mute">${P.i+1}／${P.steps.length}</span><button data-act="voice">語音 ${ui.voice?'開':'關'}</button><button data-act="close">結束 ✕</button></div><progress max="${P.steps.length}" value="${P.i}"></progress><div id="stage">${figSVG(m)}</div><h2>${s.rest?'休息一下｜下一個：'+m.n:m.n+' '+s.side}</h2><p>${s.rest?m.how[0]:`第 ${s.s}／${s.ns} 組｜${m.t==='r'?`目標 ${m.q} 下（每下約 4 秒）`:'持續 '+m.q+' 秒'}<br>${m.how.join(' → ')}`}</p><div class="big" id="left" style="text-align:center">${P.left}</div><div class="row" style="justify-content:center"><button data-act="prev">⏮ 上一步</button><button class="p" data-act="pause">${P.pause?'繼續':'暫停'}</button><button data-act="next">下一步 ⏭</button></div>`;
 say(s.rest?`休息，下一個，${m.n}`:`${m.n}，${s.side}，${m.t==='r'?m.q+'下':m.q+'秒'}。${m.how[0]}`);beep(s.rest?520:880)}
function onSec(){if(!P||P.pause)return;P.left--;P.done++;const e=$('#left');if(e)e.textContent=P.left;const s=P.steps[P.i];if(!s.rest&&s.m.t==='r'){const used=s.sec-P.left;if(used%4===0&&P.left>0)beep(660)}if(P.left<=3&&P.left>0){beep(440)}if(P.left<=0)go(1)}
function go(d){P.i=Math.max(0,P.i+d);if(P.i>=P.steps.length)return finish();stepStart()}
function finish(){clearInterval(P.iv);const min=Math.max(1,Math.round(P.done/60)),name=P.name;P=null;say('完成了，做得很好');dlg.innerHTML=`<h2>完成！約 ${min} 分鐘 🎉</h2><p>今天的感覺如何？</p><div class="row">${['輕鬆','剛好','很累','有地方痛'].map(x=>`<button data-act="feel" data-v="${x}" data-m="${min}" data-n="${esc(name)}">${x}</button>`).join('')}</div>`}
dlg.addEventListener('close',()=>{if(P){clearInterval(P.iv);if(P.done>=60){logs.push({d:day(),m:Math.round(P.done/60),n:P.name+'（部分完成）',s:1});save('log',logs)}P=null}try{speechSynthesis.cancel()}catch(e){}render()});

// ── 事件 ──
let swT=null,swS=0,cd=null;
function record(k,v,r){tests.push({d:day(),k,v,r});save('tests',tests);render();const e=$('#res');e.hidden=false;e.innerHTML=`<b>${k}：${v}</b><p>${r}</p>`;e.scrollIntoView({block:'center'})}
const ACT={
 close:()=>dlg.close(),open:(d,el)=>openMove(d.i??el.dataset.id),
 fav:d=>{const i=+d.i;fav=fav.includes(i)?fav.filter(x=>x!==i):[...fav,i];save('fav',fav);cur()==='moves'&&list()},
 add:d=>{const i=+d.i;const had=plan.includes(i);plan=had?plan.filter(x=>x!==i):[...plan,i];save('plan',plan);toast(had?'已移出選單':'已加入選單');if(!dlg.open)render()},
 one:d=>run([+d.i],2,30,MOVES[d.i].n),part:d=>{F={q:'',part:d.v,pos:'',lv:'',eq:'',fav:false};location.hash='moves'},
 preset:d=>+d.i?run(ids(PRESETS[d.i][1]),2,30,PRESETS[d.i][0]):run(ids(PRESETS[0][1]),1,20,PRESETS[0][0]),usepre:d=>{plan=ids(PRESETS[d.i][1]);save('plan',plan);location.hash='plan'},
 onlyfav:()=>{F.fav=!F.fav;render()},reset:()=>{F={q:'',part:'',pos:'',lv:'',eq:'',fav:false};render()},
 gen:()=>{const all=s=>[...document.querySelectorAll(s+':checked')].map(e=>e.value);plan=generate({goal:$('#g_goal').value,min:+$('#g_min').value,lv:+$('#g_lv').value,eq:all('.g_eq'),av:all('.g_av').join(''),floor:$('#g_floor').checked,seat:$('#g_seat').checked});save('plan',plan);ui.sets=$('#g_min').value==='10'?1:2;save('ui',ui);const g=['g_goal','g_min','g_lv'].map(i=>[i,$('#'+i).value]);render();g.forEach(([i,v])=>$('#'+i).value=v);toast('已排好 '+plan.length+' 個動作')},
 up:d=>{const i=+d.i;if(i){[plan[i-1],plan[i]]=[plan[i],plan[i-1]];save('plan',plan);render()}},del:d=>{plan.splice(+d.i,1);save('plan',plan);render()},clear:()=>{plan=[];save('plan',plan);render()},
 run:()=>run(plan,+$('#sets').value,+$('#rest').value),
 ctext:()=>copy(planText()),clink:()=>copy('plan-'+plan.join('-')),
 imp:()=>{const m=$('#code').value.match(/plan-([\d-]+)/);if(!m)return toast('代碼格式是 plan-數字');plan=m[1].split('-').map(Number).filter(i=>MOVES[i]);save('plan',plan);render()},
 voice:(d,el)=>{ui.voice=!ui.voice;save('ui',ui);el.textContent='語音 '+(ui.voice?'開':'關');if(!ui.voice)try{speechSynthesis.cancel()}catch(e){}},
 pause:(d,el)=>{P.pause=!P.pause;el.textContent=P.pause?'繼續':'暫停'},next:()=>go(1),prev:()=>go(-1),
 feel:d=>{logs.push({d:day(),m:+d.m,n:d.n,e:d.v,s:1});save('log',logs);dlg.close();toast(d.v==='有地方痛'?'已記錄。下次減量，持續疼痛請就醫':'已記錄')},
 go30:()=>{clearInterval(cd);let n=30;beep();say('開始');cd=setInterval(()=>{const e=$('#t30');if(!e)return clearInterval(cd);e.textContent=--n;if(n<=0){clearInterval(cd);beep(440);say('時間到')}},1000)},
 s30:()=>{const v=$('#n30').value,n=+v,a=+$('#age').value,s=$('#sex').value;if(v==='')return toast('請輸入次數');const T={m:[14,12,12,11,10,8,7],f:[12,11,10,10,9,8,4]};const r=a>=60&&a<=94?(n<T[s][Math.floor((a-60)/5)]?'低於同年齡平均，跌倒風險較高。建議諮詢專業人員，並規律練坐到站。':'達到同年齡水準，繼續保持。'):'此年齡沒有對照值（需 60–94 歲），可當作自己的進步紀錄。';record('30 秒坐站',n+' 次',r)},
 sw:()=>{if(swT){clearInterval(swT);swT=null}else{const t0=performance.now();swS=0;swT=setInterval(()=>{const e=$('#sw');if(!e){clearInterval(swT);swT=null;return}swS=(performance.now()-t0)/1000;e.textContent=swS.toFixed(1)},100)}},
 s5:()=>{if(swT||!swS)return toast('請先計時並停止');record('五次坐站',swS.toFixed(1)+' 秒',swS>=12?'達 12 秒以上，屬下肢功能偏低指標，建議進一步評估。':'少於 12 秒，未達偏低指標。')},
 sbal:()=>{const v=$('#bal').value;if(v==='')return toast('請輸入秒數');record('前後站姿',v+' 秒',+v<10?'未滿 10 秒，跌倒風險較高，練平衡時要有人陪。':'達 10 秒以上。')},
 scalf:()=>{const v=+$('#calf').value;if(!v)return toast('請輸入公分');const c=$('#sex').value==='m'?34:33;record('小腿圍',v+' 公分',v<c?`低於 ${c} 公分，建議到醫療院所做肌少症評估。`:'未低於篩檢切點。')},
 addlog:()=>{const m=+$('#lm').value;if(!(m>0))return toast('請輸入分鐘');logs.push({d:day(),m,n:$('#ln').value||'自主運動',s:0});save('log',logs);render()},
 bak:()=>copy(JSON.stringify({fav,plan,logs,tests})),
 restore:()=>{try{const o=JSON.parse($('#res_in').value);if(!Array.isArray(o.logs))throw 0;fav=o.fav||[];plan=(o.plan||[]).filter(i=>MOVES[i]);logs=o.logs.map(l=>({d:esc(l.d),m:+l.m||0,n:String(l.n),e:l.e?esc(l.e):'',s:l.s?1:0}));tests=(o.tests||[]).map(t=>({d:esc(t.d),k:esc(t.k),v:esc(t.v),r:esc(t.r)}));save('fav',fav);save('plan',plan);save('log',logs);save('tests',tests);render();toast('已還原')}catch(e){toast('備份內容無法讀取，請整段貼上')}}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el)ACT[el.dataset.act]?.(el.dataset,el)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('svg[data-act]'))openMove(e.target.dataset.id)});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='sets'){ui.sets=+t.value;save('ui',ui);render();return}if(t.id==='q'){F.q=t.value;list()}else if(t.dataset.f){F[t.dataset.f]=t.value;list()}else if(t.dataset.ck){const c=load('ck',{});c[t.dataset.ck]=t.checked;save('ck',c)}else if(t.id==='kg'){const k=+t.value;$('#pro').textContent=k>=25?`每天約 ${Math.round(k)}–${Math.round(k*1.2)} 公克`:''}});
addEventListener('hashchange',()=>{if(dlg.open)dlg.close();const m=location.hash.match(/^#plan-([\d-]+)/);if(m){plan=m[1].split('-').map(Number).filter(i=>MOVES[i]);save('plan',plan);location.hash='plan';return}render();scrollTo(0,0)});
applyUI();
if(/^#plan-/.test(location.hash))dispatchEvent(new Event('hashchange'));else render();
