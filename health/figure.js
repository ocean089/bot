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
const L=(a,b,c,w)=>`<line x1="${a[0]|0}" y1="${a[1]|0}" x2="${b[0]|0}" y2="${b[1]|0}" stroke="${c}" stroke-width="${w}"/>`;
const PL=(pts,c,w)=>`<polyline points="${pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}" stroke="${c}" stroke-width="${w}"/>`;
function chair(x,y,back){return L([x-22,y],[x+18,y],'var(--mute)',6)+L([x-20,y],[x-20,176],'var(--mute)',4)+L([x+16,y],[x+16,176],'var(--mute)',4)+L([x+(back>0?18:-22),y],[x+(back>0?18:-22),y-48],'var(--mute)',5)}
function scene(m,k){
 if(m.n==='登階')m={...m,an:'h',x:100+37*k,y:103-18*k};
 const A=pose(m.a),B=pose(m.b),p=A.map((v,i)=>v+(B[i]-v)*k),j=joints(p,m),fr=m.view==='f',P=m.pr||'';
 let s=L([8,180],[192,180],'var(--line)',3);
 if(P.includes('seat'))s+=chair(m.sf?102:84,m.sf?134:146,-1);
 if(P.includes('hold'))s+=chair(fr?150:152,136,1);
 if(P.includes('wall'))s+=L([m.wx||168,20],[m.wx||168,178],'var(--mute)',6);
 if(P.includes('step'))s+=`<rect x="118" y="160" width="56" height="18" rx="3" fill="var(--mute)"/>`;
 if(P.includes('mat'))s+=L([20,179],[180,179],'var(--far)',5);
 const far=fr?'var(--main)':'var(--far)';
 s+=PL(j.arms[1],far,8)+PL(j.legs[1],far,10);
 s+=L(j.hip,j.neck,'var(--main)',fr?22:17)+PL(j.legs[0],'var(--main)',10);
 s+=`<circle cx="${j.head[0]}" cy="${j.head[1]}" r="12" fill="var(--main)"/>`;
 s+=PL(j.arms[0],'var(--main)',8);
 const h1=j.arms[0][2],h2=j.arms[1][2];
 if(P.includes('bot'))[h1,h2].forEach(h=>s+=`<rect x="${h[0]-5}" y="${h[1]-8}" width="10" height="17" rx="3" fill="var(--hot)"/>`);
 if(P.includes('band'))s+=L(h1,h2,'var(--hot)',4);
 if(P.includes('bfoot'))s+=L(h1,j.legs[0][2],'var(--hot)',4)+L(h2,j.legs[1][2],'var(--hot)',4);
 if(P.includes('bknee'))s+=L(j.legs[0][1],j.legs[1][1],'var(--hot)',5);
 if(P.includes('bank'))s+=L(j.legs[0][2],j.legs[1][2],'var(--hot)',5);
 if(P.includes('towel'))s+=L(h1,h2,'var(--hot)',7);
 if(P.includes('pad')){const a=j.legs[0][1],b=j.legs[1][1];s+=`<circle cx="${(a[0]+b[0])/2}" cy="${(a[1]+b[1])/2}" r="8" fill="var(--hot)"/>`}
 return s
}
const figSVG=(m,k=0)=>`<svg class="fig" viewBox="0 0 200 190" data-id="${m.id}" role="img" aria-label="${m.n}示意動畫">${scene(m,k)}</svg>`;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let last=0;
function tick(ts){requestAnimationFrame(tick);if(ts-last<50)return;last=ts;
 const c=(ts%3200)/3200,k=still?1:c<.4?c/.4:c<.55?1:c<.9?1-(c-.55)/.35:0,e=k*k*(3-2*k);
 document.querySelectorAll('svg.fig').forEach(el=>{const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||!r.width)return;el.innerHTML=scene(MOVES[el.dataset.id],e)})}
requestAnimationFrame(tick);
