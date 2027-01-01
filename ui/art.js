// Toy league artwork. Every function returns SVG markup; nothing here knows the rules.
const NUM={QB:12,RB:28,WR1:81,WR2:11,WR3:84,WR4:17,TE1:87,TE2:89,LT:72,LG:65,C:54,RG:66,RT:78,
  EDGE1:91,EDGE2:90,DT1:97,DT2:93,DT3:95,LB1:50,LB2:52,LB3:58,CB1:21,CB2:33,CB3:25,S1:31,S2:44};
const SKIN=['#8a5533','#f0bd93','#5f3a25','#c98a5e'];
const KIT={you:['#2458e6','#173a9e','#5b88ff'],rival:['#f0522b','#b03213','#ff8a63']};
let END='RIVALS';
// whoever you're playing: their colors, and their name in the end zone
export function dress(kit,name){KIT.rival=kit;END=name.toUpperCase()}
const INK='#1b1f30';

const el=(x,y,rx,ry,f,o='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
const rc=(x,y,w,h,r,f,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
const pa=(d,f,o='')=>`<path d="${d}" fill="${f}" ${o}/>`;

// Feet at 0,0, about 82 tall. back: seen from behind.
export function figure(slot,team,back){
  const n=NUM[slot]+(team==='rival'?1:0),[m,d,l]=KIT[team],s=SKIN[n%4];let o='';
  for(const x of[-11,1])o+=rc(x,-22,10,18,4,'#fff')+rc(x,-9,10,5,2,m)+rc(x-1,-5,12,6,3,INK);
  o+=rc(-26,-45,12,22,6,m)+rc(14,-45,12,22,6,d)+rc(-25,-27,10,9,5,s)+rc(15,-27,10,9,5,s);
  o+=pa('M-20-38Q-20-50-8-50H8Q20-50 20-38L16-18Q0-13-16-18Z',m)+pa('M7-50H8Q20-50 20-38L16-18Q11-16 6-15.6Z',d);
  o+=`<text y="-24" font-size="17" fill="#fff" text-anchor="middle">${n}</text>`;
  o+=el(0,-62,22,20,m)+pa('M8-80.5Q22-76 22-62Q22-47 9-43.5Q16-62 8-80.5Z',d);
  if(back)return o+rc(-4,-82,8,38,4,'#fff')+el(-11,-71,5,7,l,'transform="rotate(28-11-71)"');
  o+=rc(-3.5,-82,7,12,3,'#fff')+pa('M-15-66Q0-73 15-66V-54Q10-44 0-44Q-10-44-15-54Z',s);
  o+=el(-6,-60,2.4,3,INK)+el(6,-60,2.4,3,INK)+pa('M-9-66L-3-64M9-66L3-64','none',`stroke="${INK}" stroke-width="2" stroke-linecap="round"`);
  return o+pa('M-17-54Q0-48 17-54M-14-48Q0-42 14-48M0-51V-44','none','stroke="#eef1f7" stroke-width="2.6" stroke-linecap="round"')+el(-13,-74,4,3,l,'transform="rotate(-35-13-74)"');
}
export const portrait=(slot,team='you')=>`<svg viewBox="-28 -84 56 86" aria-hidden="true">${figure(slot,team,false)}</svg>`;

export function coach(kind){
  const s=kind==='off'?SKIN[1]:SKIN[0],cap=KIT.you[0],hair=kind==='off'?'#d9dce6':'#2a1a12';
  return`<svg viewBox="0 0 60 60" aria-hidden="true">${el(30,30,30,30,'#ffd23c')}<g clip-path="url(#cc)">${pa('M8 62Q8 44 30 44T52 62Z',cap)+pa('M24 44L30 52L36 44Z','#fff')+(kind==='off'?'':el(30,32,18,20,hair))+el(30,31,14,15,s)+pa(kind==='off'?'M20 36Q30 30 40 36L38 41Q30 36 22 41Z':'',hair)}
  ${el(25,29,1.8,2.3,INK)+el(35,29,1.8,2.3,INK)+pa('M25 40Q30 43 35 40','none',`stroke="${INK}" stroke-width="2" stroke-linecap="round"`)}${pa('M14 24Q14 9 30 9T46 24Z',cap)+pa('M12 22H48Q50 27 45 27H15Q10 27 12 22Z',KIT.you[1])}
  ${pa('M45 30Q50 42 38 43','none',`stroke="${INK}" stroke-width="2.5" stroke-linecap="round"`)+el(46,29,4,6,INK)}</g><clipPath id="cc"><circle cx="30" cy="30" r="30"/></clipPath></svg>`;
}

// Positions in view units, eleven a side. Your team is near the camera, seen from behind; rivals face you.
const SPOT={
  off:{LT:[121,0],LG:[158,0],C:[195,0],RG:[232,0],RT:[269,0],TE1:[306,0],TE2:[84,0],WR1:[24,4],WR2:[366,4],WR3:[72,20],WR4:[318,20],QB:[195,54],RB:[244,68]},
  def:{EDGE1:[282,0],DT1:[232,0],DT3:[195,2],DT2:[158,0],EDGE2:[108,0],LB1:[264,42],LB2:[195,46],LB3:[126,42],CB3:[322,30],CB1:[364,8],CB2:[26,8],S1:[240,88],S2:[152,88]}};
const FAR={EDGE1:[108,0],DT1:[160,0],DT3:[195,0],DT2:[230,0],EDGE2:[282,0],LB1:[134,-24],LB2:[195,-26],LB3:[256,-24],CB3:[78,-14],CB1:[40,-10],CB2:[350,-10],S1:[158,-50],S2:[238,-50]};
// where the free safety goes. left and right are the offense's.
const SAFETY={near:{box:[230,48],left:[318,86],right:[72,86]},far:{box:[165,-30],left:[70,-46],right:[318,-46]}};
// In the huddle the whole squad stands in a ring, facing in. Listed far side, upper sides, lower sides, near side.
const HUDDLE={off:['LG','C','RG','TE1','LT','RT','TE2','WR4','WR1','WR3','QB','RB','WR2'],def:['CB1','S1','S2','CB2','LB1','LB3','CB3','DT3','EDGE1','DT1','LB2','DT2','EDGE2']};
const RING=[[-75,-.88],[-25,-1],[25,-1],[75,-.88],[-138,-.48],[138,-.48],[-140,.24],[140,.24],[-95,.9],[-48,1],[0,1.03],[48,1],[95,.9]];
const turned=(sd,slot)=>HUDDLE[sd].indexOf(slot)>=6; // the near side has its back to us
function huddle(team,sd,slot){
  const[x,d]=RING[HUDDLE[sd].indexOf(slot)],mine=team==='you';
  return{x:195+x*(mine?(sd==='def'?-1.12:1.12):1),y:(mine?299:181)+d*(mine?33:29),k:(mine?.62:.53)+d*.04};
}
export function place(team,sd,slot,help){
  if(help==='huddle')return huddle(team,sd,slot);
  const move=slot==='S1'&&SAFETY[team==='you'?'near':'far'][help];
  if(team==='you'){const[x,y]=move||SPOT[sd][slot];return{x,y:270+y,k:.66+y*.0016}}
  const[x,y]=sd==='def'?move||FAR[slot]:[390-SPOT.off[slot][0],-SPOT.off[slot][1]*.55];
  return{x:195+(x-195)*.94,y:204+y,k:.6+y*.0022};
}
const player=(team,sd,slot,help,home)=>{const p=place(team,sd,slot,help);
  return`<g class="p ${team}" data-s="${slot}" transform="translate(${p.x} ${p.y}) scale(${p.k.toFixed(3)})">${el(0,1,25,6,'#0b3b22','opacity=".45"')}<ellipse class="ring" cy="1" rx="31" ry="10" fill="none" stroke-width="5"/><g class="b">${figure(home,team,help==='huddle'?turned(sd,slot):team==='you')}</g></g>`};
// home: whose number and face a slot wears, after any swaps
export const players=(team,sd,slots,help,home=s=>s)=>slots.map(s=>[place(team,sd,s,help).y,player(team,sd,s,help,home(s))]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');
const heat=e=>e<35?'#ff5a3c':e<65?'#ffd23c':'#8ff0ae';
// a rating worn over the jersey number, and the line between two players in a battle
const TINT={up:['#8ff0ae','#0b3b22'],dn:['#ff9d85','#3a0d02'],even:['#fff','#1b2440']};
export function badge(team,sd,slot,help,n,tone='even',label=''){
  const p=place(team,sd,slot,help),[f,t]=TINT[tone],w=label?label.length*8+27:28;
  return`<g transform="translate(${p.x.toFixed(1)} ${(p.y-26*p.k).toFixed(1)})"><rect x="${-w/2}" y="-10" width="${w}" height="20" rx="8" fill="${f}" stroke="${INK}" stroke-width="1.500"/><text y="${label?5:6}" font-size="${label?14:17}" text-anchor="middle" fill="${t}">${label?label+' ':''}${n}</text></g>`;
}
// a red D on whoever is being double-teamed
export function doubled(team,sd,slot,help){
  const p=place(team,sd,slot,help);
  return`<g transform="translate(${(p.x+19*p.k).toFixed(1)} ${(p.y-76*p.k).toFixed(1)})"><circle r="10.500" fill="#d3200c" stroke="#fff" stroke-width="2.500"/><text y="5.500" font-size="15" text-anchor="middle" fill="#fff">D</text></g>`;
}
export function label(team,sd,slot,help,name){
  const p=place(team,sd,slot,help);
  return`<text x="${p.x}" y="${(p.y+17).toFixed(1)}" font-size="13" text-anchor="middle" fill="#fff" stroke="${INK}" stroke-width="3.500" paint-order="stroke" stroke-linejoin="round">${name}</text>`;
}
export function link(sd,you,them,help,tone){
  const a=place('you',sd,you,sd==='def'?help:''),b=place('rival',sd==='off'?'def':'off',them,sd==='off'?help:'');
  return`<path d="M${a.x} ${(a.y-46*a.k).toFixed(1)}L${b.x} ${(b.y-10).toFixed(1)}" stroke="${INK}" stroke-width="7" stroke-linecap="round" opacity=".5"/><path d="M${a.x} ${(a.y-46*a.k).toFixed(1)}L${b.x} ${(b.y-10).toFixed(1)}" stroke="${TINT[tone][0]}" stroke-width="3.500" stroke-linecap="round"/>`;
}
export function bar(team,sd,slot,energy,help){
  const p=place(team,sd,slot,help),y=p.y+(team==='rival'?6:9);
  return`<g transform="translate(${p.x} ${y}) scale(${(p.k*1.12).toFixed(2)})"><rect x="-19" y="-4" width="38" height="8" rx="4" fill="#0b1c33"/><rect x="-17" y="-2" width="${(34*energy/100).toFixed(1)}" height="4" rx="2" fill="${heat(energy)}"/></g>`;
}
// --- the field, in perspective. d is yards ahead of the line of scrimmage, which always sits at y 228.
const HORIZON=80,LINE=228,DEPTH=22,HALF=225;
const near=d=>DEPTH/(DEPTH+Math.max(d,-14));
const Y=d=>HORIZON+(LINE-HORIZON)*near(d),W=d=>HALF*near(d),f1=n=>n.toFixed(1);
const band=(a,b)=>`M${f1(195-W(a))} ${f1(Y(a))}H${f1(195+W(a))}L${f1(195+W(b))} ${f1(Y(b))}H${f1(195-W(b))}Z`;
const across=(d,t,k=1)=>{const h=t*near(d),w=W(d)*k;return`M${f1(195-w)} ${f1(Y(d)-h/2)}h${f1(2*w)}v${f1(h)}h${f1(-2*w)}Z`};
const painted=(t,d,x,size,fill,o='')=>{const n=near(d);return n<.13?'':`<text transform="translate(${f1(195+x*W(d))} ${f1(Y(d))}) scale(${f1(n*100)/100} ${f1(n*62)/100})" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${fill}" ${o}>${t}</text>`};

// ball, line and first are yards from your own goal line: 0 is your end zone, 100 is theirs.
export function field(ball,line,first){
  const at=y=>y-ball,bottom=-12.5,cut=d=>Math.max(bottom,d);let light='',lines='',hash='',o='';
  const back=at(114),base=Y(back);
  o+=rc(-400,f1(base),1190,400,0,'#23914a');
  o+=pa(band(cut(at(0)),at(100)),'#2fae5c');
  for(let y=0;y<100;y+=10)if(at(y+5)>bottom)light+=band(cut(at(y)),at(y+5));
  o+=pa(light,'#37bd66');
  if(at(0)>bottom)o+=pa(band(bottom,at(0)),KIT.you[0]);
  o+=pa(band(at(100),at(110)),KIT.rival[0]);
  for(let y=5;y<100;y+=5)if(at(y)>bottom)lines+=across(at(y),y%10?1.6:3);
  for(const y of[0,100])if(at(y)>bottom)lines+=across(at(y),6);
  lines+=across(at(110),4);
  for(const s of[-1,1])lines+=`M${f1(195+s*W(bottom))} ${f1(Y(bottom))}L${f1(195+s*W(at(110)))} ${f1(Y(at(110)))}h${f1(s*7*near(at(110)))}L${f1(195+s*(W(bottom)+7*near(bottom)))} ${f1(Y(bottom))}Z`;
  for(let y=1;y<100;y++){const d=at(y);if(y%5&&d>bottom&&d<45)for(const x of[-.24,.24]){const n=near(d);hash+=`M${f1(195+x*W(d)-5*n)} ${f1(Y(d))}h${f1(10*n)}v${f1(2*n)}h${f1(-10*n)}Z`}}
  o+=pa(lines,'#fff','opacity=".85"')+pa(hash,'#fff','opacity=".6"');
  for(let y=10;y<100;y+=10)if(at(y)>bottom+1)for(const x of[-.66,.66])o+=painted(y>50?100-y:y,at(y)+1.6,x,34,'#fff','opacity=".9"');
  o+=painted(END,at(105),0,END.length>7?54:62,'#fff',`letter-spacing="${END.length>9?4:END.length>7?8:14}"`);
  if(at(-5)>bottom)o+=painted('HOME',at(-5),0,46,'#fff','letter-spacing="14"');
  // goalposts, at the back of their end zone
  const n=near(at(110)),x=26*n*2.1,p=Y(at(110)),t=Math.max(1.6,6*n),bar=p-34*n*1.7,top=p-120*n*1.7;
  o+=pa(`M195 ${f1(p)}V${f1(bar)}M${f1(195-x)} ${f1(top)}V${f1(bar)}H${f1(195+x)}V${f1(top)}`,'none',`stroke="#ffd23c" stroke-width="${f1(t)}" stroke-linecap="round" stroke-linejoin="round"`);
  if(at(line)>bottom)o+=pa(across(at(line),5),'#5fb6ff');
  if(first<100&&first>0&&at(first)>bottom)o+=pa(across(at(first),6),'#ffd23c');
  return{markup:o,stands:`translate(195 ${f1(base)}) scale(${f1(100*(near(back)/near(90))**.62)/100}) translate(-195 -104)`};
}
// home screen: your stars under the lights
export function poster(){
  const f=field(62,-60,200),star=(slot,x,y,k,d)=>`<g transform="translate(${x} ${y}) scale(${k})">${el(0,1,27,6,'#0b3b22','opacity=".5"')}<g class="idle" style="animation-delay:${d}s">${figure(slot,'you',false)}</g></g>`;
  const beam=(x,to)=>pa(`M${x-9} 34H${x+9}L${to+80} 380H${to-80}Z`,'#fff','opacity=".09"')+rc(x-24,20,48,16,5,'#dfe9fb')+[-16,-5,6,17].map(i=>el(x+i,28,4.4,4.4,'#fffbe0')).join('');
  return rc(-400,-400,1190,900,0,'#0f2a4a')+`<g transform="${f.stands}">${stands()}</g>`+f.markup+beam(40,130)+beam(350,260)
    +star('LT',62,292,1.35,-.3)+star('EDGE1',328,292,1.35,-.9)+star('RB',112,330,1.75,-.6)+star('WR1',278,330,1.75,-1.2)+star('QB',195,372,2.35,0);
}
export function stands(){
  let seed=4;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
  let o=pa('M-300 60Q195-28 690 60V96H-300Z','#1d4470'),fans=['','',''];
  const c=['#2458e6','#f0522b','#ffd23c','#e8eefc','#7fa6d8','#365f92','#365f92'];
  for(let r=0;r<5;r++)for(let i=-34;i<78;i++)fans[(i+99)%3]+=el(i*9+(r%2)*4.5,+(34+r*12+Math.max(0,Math.abs(i-22)-24)*.3+rand()*2).toFixed(1),3.7,4.2,c[Math.floor(rand()*7)]);
  o+=fans.map((f,i)=>`<g class="fans f${i}">${f}</g>`).join('')+rc(-300,92,990,12,0,'#f7f9ff');
  for(let x=-300;x<690;x+=62)o+=rc(x,96,x%4?34:46,4,2,x%3?'#2458e6':'#f0522b');
  return o;
}

// where a play goes, as an arrow. Passes and inside runs go upfield; outside runs go around the edge.
const TURN={left:-45,middle:0,right:45,'inside left':-45,'inside right':45,'outside left':-90,'outside right':90};
export const arrow=way=>`<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${TURN[way]} 12 12)" d="M12 21.500V4M4.500 11.500L12 4L19.500 11.500"/></svg>`;
// how far a throw goes: one dot short, two medium, three long
export const dots=n=>`<span class="dots" aria-hidden="true">${[1,2,3].map(i=>`<u class="${i<=n?'on':''}"></u>`).join('')}</span>`;

// How a defensive call holds each spot. On a card, runs are at the bottom and long throws at the top; on the field, each spot is shaded where it really is.
// rows come in the offense's left to right, which is your right to left.
const HOLD=v=>v>=2.5?'held':v<=-2.5?'open':'';
export const coverage=rows=>`<span class="grid" aria-hidden="true">${[...rows].reverse().map(r=>[...r].reverse().map(v=>`<u class="${HOLD(v)}"></u>`).join('')).join('')}</span>`;
export function shade(rows){
  const Yc=[231,258,288,324,372],w=y=>225*(y-80)/148,x=(y,i)=>(195-w(y)+2*w(y)*i/3).toFixed(1);
  return rows.map((r,j)=>[...r].reverse().map((v,i)=>{const c=HOLD(v),t=Yc[j]+1.5,b=Yc[j+1]-1.5;
    return c?`<path d="M${x(t,i)} ${t}L${x(t,i+1)} ${t}L${x(b,i+1)} ${b}L${x(b,i)} ${b}Z" fill="${c==='held'?'#d5ffe0':'#ff2d12'}" opacity="${c==='held'?.5:.66}"/>`:''}).join('')).join('');
}
// a disguised call
export const mask=()=>'<svg class="mask" viewBox="0 0 24 14" aria-hidden="true"><path fill-rule="evenodd" d="M1.500 2.500Q12-1.500 22.500 2.500Q23.500 13 17 13Q13.800 13 12 9.500Q10.200 13 7 13Q.5 13 1.500 2.500ZM4.500 6.500Q7 3.800 9.500 6.800Q7 9 4.500 6.500ZM14.500 6.800Q17 3.800 19.500 6.500Q17 9 14.500 6.800Z"/></svg>';

// the trophy road
export const cup='<svg class="cup" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffd23c" d="M6 2H18V4H22V7Q22 12 17 12.500Q16 14.800 13.500 15.600V18H17V21.500H7V18H10.500V15.600Q8 14.800 7 12.500Q2 12 2 7V4H6ZM6 6.500H4.500Q4.500 9.300 6.200 10ZM18 6.500V10Q19.500 9.300 19.500 6.500Z"/></svg>';
const SHIELD=[['#37bd66','#1f7d41'],['#5b88ff','#2a52b8'],['#a45be0','#6a2f9e'],['#f0522b','#a83415'],['#ffd23c','#b78400']];
export const shield=i=>{const[a,b]=SHIELD[i];return`<svg class="shield" viewBox="0 0 40 46" aria-hidden="true"><path fill="${b}" d="M20 0L39 6V24Q39 38 20 46Q1 38 1 24V6Z"/><path fill="${a}" d="M20 4L35 9V24Q35 35 20 41.500Q5 35 5 24V9Z"/>${Array.from({length:i+1},(_,n)=>`<path fill="#fff" d="M20 ${30-n*4.6+i*2}L30 ${24-n*4.6+i*2}V${27-n*4.6+i*2}L20 ${33-n*4.6+i*2}L10 ${27-n*4.6+i*2}V${24-n*4.6+i*2}Z"/>`).join('')}</svg>`};
export const ballIcon='<svg class="spin" viewBox="0 0 48 48" aria-hidden="true"><path fill="#8b4a1f" d="M4 24Q24 2 44 24Q24 46 4 24Z"/><path d="M15 24H33M19 20V28M24 19.500V28.500M29 20V28" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/></svg>';
