// 動作示意圖：角度式人偶。姿勢 = [軀幹, 上臂1, 前臂1, 上臂2, 前臂2, 大腿1, 小腿1, 大腿2, 小腿2]
const BASE={
 st:[0,5,8,-5,2,0,0,0,0], fr:[0,10,8,10,8,4,2,4,2],
 sit:[0,10,70,5,65,90,0,88,0], sup:[-90,80,88,75,85,135,30,130,35], supf:[-90,85,90,80,88,90,90,90,90],
 pro:[90,0,0,0,0,-90,-90,-90,-90], side:[-90,-90,-90,70,90,90,90,90,90], quad:[88,0,0,3,3,0,-90,3,-90],
 wall:[20,75,95,72,92,-20,-20,-24,-24]
};
function pose(spec){const [b,mod]=spec.split(':');const p=BASE[b].slice();if(mod)mod.split(',').forEach(kv=>{const [i,v]=kv.split('=');const m={t:[0],a:[1,2,3,4],u:[1,3],f:[2,4],u1:[1],f1:[2],u2:[3],f2:[4],l:[5,7],s:[6,8],l1:[5],s1:[6],l2:[7],s2:[8]}[i];m.forEach(k=>p[k]=+v)});return p}
function joints(p,m){
 const R=Math.PI/180,fr=m.view==='f';
 const v=(o,a,len,side)=>[o[0]+Math.sin(a*R)*len*side,o[1]+Math.cos(a*R)*len];
 const hip=[0,0],t=p[0]*R,neck=[Math.sin(t)*46,-Math.cos(t)*46],head=[Math.sin(t)*62,-Math.cos(t)*62];
 const o={hip,neck,head,arms:[],legs:[]};
 for(let n=0;n<2;n++){const s=fr&&n?-1:1;
  const sh=[neck[0]+(fr?13*s:0),neck[1]+(fr?3:2)],el=v(sh,p[1+n*2],26,s),hd=v(el,p[2+n*2],24,s);o.arms.push([sh,el,hd]);
  const hp=[fr?8*s:0,0],kn=v(hp,p[5+n*2],m.sf?14:37,s),ft=v(kn,p[6+n*2],36,s);o.legs.push([hp,kn,ft])}
 let dx,dy;const an=m.an||'f';
 const all=[hip,head,...o.arms.flat(),...o.legs.flat()];
 if(an==='h'){dx=m.x||90;dy=(m.y||138)}
 else if(an==='g'){dx=(m.x||100);dy=176-Math.max(...all.map(q=>q[1]))}
 else{const f=o.legs[m.foot||0][2];dx=(m.x||(fr?108:100))-f[0];dy=176-Math.max(o.legs[0][2][1],o.legs[1][2][1])}
 const mv=q=>[q[0]+dx,q[1]+dy];
 return{hip:mv(hip),neck:mv(neck),head:mv(head),arms:o.arms.map(a=>a.map(mv)),legs:o.legs.map(a=>a.map(mv))}
}
// ── 繪圖 ──
const f1=n=>n.toFixed(1),INK='#2b3440';
const L=(a,b,c,w,ex='')=>`<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${ex}/>`;
const C=(p,r,c,ex='')=>`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${c}" ${ex}/>`;
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
// 兩端粗細不同的肢段
function seg(a,b,r1,r2,c,ex=''){const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
 return `<g fill="${c}" ${ex}><path d="M${f1(a[0]+nx*r1)} ${f1(a[1]+ny*r1)}L${f1(b[0]+nx*r2)} ${f1(b[1]+ny*r2)}L${f1(b[0]-nx*r2)} ${f1(b[1]-ny*r2)}L${f1(a[0]-nx*r1)} ${f1(a[1]-ny*r1)}Z"/>${C(a,r1,c)}${C(b,r2,c)}</g>`}
// 兩位示範者輪流出場
const WHO=[
 {skin:'#f2c29a',skin2:'#d9a57d',hair:'#b9bec6',top:'#ec6f5a',top2:'#c4533f',pant:'#34506e',pant2:'#263b53',shoe:'#fff',woman:1},
 {skin:'#e5ad80',skin2:'#c98f64',hair:'#6f747c',top:'#1f8f86',top2:'#176d66',pant:'#4a4f5c',pant2:'#353944',shoe:'#f4d35e',woman:0}];
const BG={暖身伸展:'#fdf0d5',大腿:'#dceefb',臀部:'#fde2ec',小腿腳踝:'#e6f4d7',核心:'#ece3fb',背部:'#d8f3ea',胸肩:'#ffe6d5',手臂握力:'#fce0de',全身:'#fff1c2',平衡防跌:'#e0ecd9',有氧心肺:'#d9f0f6'};
function leg(l,u,far){const[h,k,f]=l,pc=far?u.pant2:u.pant;
 const dx=f[0]-k[0],dy=f[1]-k[1],d=Math.hypot(dx,dy)||1,toe=[f[0]+dy/d*9,f[1]-dx/d*9],heel=[f[0]-dy/d*2,f[1]+dx/d*2];
 return seg(h,k,8.5,6,pc)+seg(k,f,6,4,pc)+L(heel,toe,INK,9.5)+L(heel,toe,u.shoe,7)}
function arm(a,u,far){const[s,e,h]=a,sk=far?u.skin2:u.skin,tc=far?u.top2:u.top;
 return seg(s,e,5,3.8,sk)+seg(e,h,3.8,2.8,sk)+seg(s,mix(s,e,.6),5.8,4.8,tc)+C(h,3.8,sk)}
function torso(j,u,fr){const{hip:h,neck:n}=j;
 if(!fr)return seg(h,n,9.5,10.5,u.top)+seg(h,mix(h,n,.14),9.8,9.6,u.pant);
 const w=mix(h,n,.45),sy=n[1]+4;
 return `<path d="M${f1(n[0]-14)} ${f1(sy)}Q${f1(n[0])} ${f1(n[1]-5)} ${f1(n[0]+14)} ${f1(sy)}L${f1(w[0]+10)} ${f1(w[1])}L${f1(h[0]+12)} ${f1(h[1])}L${f1(h[0]-12)} ${f1(h[1])}L${f1(w[0]-10)} ${f1(w[1])}Z" fill="${u.top}" stroke="${u.top}" stroke-width="3" stroke-linejoin="round"/>`+seg([h[0]-6,h[1]],[h[0]+6,h[1]],7,7,u.pant)}
function head(j,u,fr,t){const[x,y]=j.head,sm=`fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"`;
 let s=seg(j.neck,j.head,4.5,4.5,u.skin2)+`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${fr?0:t.toFixed(0)})">`;
 if(fr){if(u.woman)s+=C([0,-13],5.5,u.hair)+C([0,0],13,u.hair);
  s+=C([0,1],11.5,u.skin)+`<path d="M-11.8 0C-13-17 13-17 11.8 0C8-6 3-5-1-8C-4-5-9-4-11.8 0Z" fill="${u.hair}"/>`
  +C([-4,1],1.4,INK)+C([4,1],1.4,INK)+C([-7,5],2,'#e8837a','opacity=".5"')+C([7,5],2,'#e8837a','opacity=".5"')+`<path d="M-3.5 6.5Q0 9.5 3.5 6.5" ${sm}/>`}
 else{if(u.woman)s+=C([-11,-6],5.5,u.hair);
  s+=C([0,0],11.8,u.skin)+C([10.8,1.5],2.6,u.skin)+`<path d="M8-8C4-16-12-15-12.5-2C-13 6-9 9-6 9C-6 4-4 1-4-3C0-7 4-6 8-8Z" fill="${u.hair}"/>`
  +C([-3.5,1],2.6,u.skin2)+C([5.5,-1],1.4,INK)+C([4,4.5],2,'#e8837a','opacity=".5"')+`<path d="M5 6Q7.5 7.5 10 5.5" ${sm}/>`}
 return s+'</g>'}
// 主要訓練部位（橘色光暈）
function glow(m,j,k){const M=m.mus,fr=m.view==='f',h=j.hip,n=j.neck,o=`opacity="${(.45+.35*k).toFixed(2)}"`,C1='#ff7a00';let s='';
 const lg=(a,b,r)=>seg(mix(a,b,.2),mix(a,b,.8),r,r*.8,C1);
 const legs=fr?j.legs:[j.legs[0]],arms=fr?j.arms:[j.arms[0]];
 if(/股四頭|腿後|內收|^腿|、腿|髖屈/.test(M))legs.forEach(l=>s+=lg(l[0],l[1],4.5));
 if(/小腿|脛|足踝|比目/.test(M))legs.forEach(l=>s+=lg(l[1],l[2],3.5));
 if(/臀|髖外|髖周/.test(M))s+=C(mix(h,n,.04),7,C1);
 if(/腹|核心|腰/.test(M))s+=seg(mix(h,n,.22),mix(h,n,.5),5.5,5.5,C1);
 if(/背|斜方|菱形|豎脊|胸椎/.test(M))s+=seg(mix(h,n,.45),mix(h,n,.82),5,6,C1);
 if(/胸大|胸、|^胸/.test(M))s+=C(mix(h,n,.72),6.5,C1);
 if(/三角|肩/.test(M))arms.forEach(a=>s+=C(mix(a[0],a[1],.12),5.5,C1));
 if(/二頭|三頭/.test(M))arms.forEach(a=>s+=lg(a[0],a[1],3.6));
 if(/前臂|握力/.test(M))arms.forEach(a=>s+=lg(a[1],a[2],3));
 return s?`<g ${o}>${s}</g>`:''}
function chair(x,y,back,w=20){const wood='#b7793f',dk='#8a5728',bx=x+(back>0?w-2:-w+2);
 return L([x-w+3,y+2],[x-w,176],dk,4.5)+L([x+w-3,y+2],[x+w,176],dk,4.5)+L([x-w+3,y+20],[x+w-3,y+20],dk,2.5)
 +L([bx,y],[bx+back*3,y-48],wood,5)+L([bx+back*3,y-48],[bx+back*3-back*6,y-48],wood,6)+`<rect x="${x-w}" y="${y-3}" width="${w*2}" height="8" rx="3" fill="${wood}" stroke="${dk}"/>`}
function arrow(m){if(m._ar!==undefined)return m._ar;
 const a=joints(pose(m.a),m),b=joints(pose(m.b),m),pts=j=>[j.arms[0][2],j.arms[1][2],j.legs[0][2],j.legs[1][2],j.head,j.hip];
 const P=pts(a),Q=pts(b);let best=0,d=0;P.forEach((p,i)=>{const v=Math.hypot(Q[i][0]-p[0],Q[i][1]-p[1]);if(v>d+1){d=v;best=i}});
 if(d<16)return m._ar='';
 const p=P[best],q=Q[best],dx=(q[0]-p[0])/d,dy=(q[1]-p[1])/d;let nx=-dy,ny=dx;
 const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2;if((mx-b.hip[0])*nx+(my-b.hip[1])*ny<0){nx=-nx;ny=-ny}
 const cl=(v,hi)=>Math.max(8,Math.min(hi,v)),s=[cl(p[0]+nx*11,192),cl(p[1]+ny*11,172)],e=[cl(q[0]+nx*11,192),cl(q[1]+ny*11,172)],c=[cl(mx+nx*22,194),cl(my+ny*22,174)];
 const ux=e[0]-c[0],uy=e[1]-c[1],ud=Math.hypot(ux,uy)||1,ax=ux/ud,ay=uy/ud;
 return m._ar=`<g opacity=".75"><path d="M${f1(s[0])} ${f1(s[1])}Q${f1(c[0])} ${f1(c[1])} ${f1(e[0])} ${f1(e[1])}" fill="none" stroke="#e8590c" stroke-width="2.4" stroke-dasharray="4 4" stroke-linecap="round"/><path d="M${f1(e[0]+ax*5)} ${f1(e[1]+ay*5)}L${f1(e[0]-ax*4-ay*5)} ${f1(e[1]-ay*4+ax*5)}L${f1(e[0]-ax*4+ay*5)} ${f1(e[1]-ay*4-ax*5)}Z" fill="#e8590c"/></g>`}
function scene(m,k){
 const base=m;if(m.n==='登階')m={...m,an:'h',x:100+37*k,y:103-18*k};
 const A=pose(m.a),B=pose(m.b),p=A.map((v,i)=>v+(B[i]-v)*k),j=joints(p,m),fr=m.view==='f',P=m.pr||'',u=WHO[m.id%2];
 let s=`<rect x="-20" y="-20" width="240" height="230" fill="${BG[m.part]}"/><circle cx="100" cy="90" r="76" fill="#fff" opacity=".45"/><rect x="-20" y="178" width="240" height="30" fill="#000" opacity=".07"/>`;
 const xs=[j.hip,j.head,j.legs[0][2],j.legs[1][2]].map(q=>q[0]),x0=Math.min(...xs),x1=Math.max(...xs);
 s+=`<ellipse cx="${f1((x0+x1)/2)}" cy="180" rx="${f1((x1-x0)/2+18)}" ry="4" fill="#000" opacity=".13"/>`;
 if(P.includes('wall')){const x=m.wx||168,d=x>100?0:-16;s+=`<rect x="${x+d}" y="12" width="16" height="168" rx="2" fill="#cdb9a5"/>`;for(let y=34;y<176;y+=22)s+=L([x+d,y],[x+d+16,y],'#b59e87',1)}
 if(P.includes('step'))s+=`<rect x="116" y="164" width="60" height="16" rx="3" fill="#8d99a6"/><rect x="114" y="160" width="64" height="7" rx="3" fill="#b9c3cd"/>`;
 if(P.includes('mat'))s+=`<rect x="10" y="176" width="180" height="7" rx="3.5" fill="#7c6fd0"/>`;
 if(P.includes('seat'))s+=chair(m.sf?100:84,m.sf?136:148,-1,m.sf?24:20);
 if(P.includes('hold'))s+=chair(fr?150:154,136,1,18);
 s+=arm(j.arms[1],u,!fr)+leg(j.legs[1],u,!fr)+torso(j,u,fr)+leg(j.legs[0],u,false)+head(j,u,fr,p[0]*.8+(Math.abs(p[0])>60?p[0]*.2:0))+arm(j.arms[0],u,false)+glow(m,j,k);
 const h1=j.arms[0][2],h2=j.arms[1][2],RB='#e5383b';
 if(P.includes('bot'))[h1,h2].forEach(h=>s+=`<g transform="translate(${f1(h[0])} ${f1(h[1])})"><rect x="-5.5" y="-10" width="11" height="20" rx="4" fill="#8fd3f4" stroke="#2577a8" stroke-width="1.2"/><rect x="-3" y="-14" width="6" height="4" rx="1" fill="#2577a8"/><rect x="-5.5" y="-3" width="11" height="6" fill="#fff" opacity=".85"/></g>`+C(h,3,u.skin));
 if(P.includes('band'))s+=L(h1,h2,RB,4);
 if(P.includes('bfoot'))s+=L(h1,j.legs[0][2],RB,3.5)+L(h2,j.legs[1][2],RB,3.5);
 if(P.includes('bknee'))s+=L(j.legs[0][1],j.legs[1][1],RB,5);
 if(P.includes('bank'))s+=L(j.legs[0][2],j.legs[1][2],RB,5);
 if(P.includes('towel'))s+=L(h1,h2,'#3a86c8',8)+L(h1,h2,'#fff',2,'stroke-dasharray="3 5"')+C(h1,3.5,u.skin)+C(h2,3.5,u.skin);
 if(P.includes('pad'))s+=C(mix(j.legs[0][1],j.legs[1][1],.5),8,'#3a86c8');
 return s+arrow(base)
}
const figSVG=(m,k=0)=>`<svg class="fig" viewBox="0 0 200 190" data-id="${m.id}" role="img" aria-label="${m.n}示意動畫">${scene(m,k)}</svg>`;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let last=0;
function tick(ts){requestAnimationFrame(tick);if(ts-last<50)return;last=ts;
 const c=(ts%3200)/3200,k=still?1:c<.4?c/.4:c<.55?1:c<.9?1-(c-.55)/.35:0,e=k*k*(3-2*k);
 document.querySelectorAll('svg.fig').forEach(el=>{const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||!r.width)return;el.innerHTML=scene(MOVES[el.dataset.id],e)})}
requestAnimationFrame(tick);
