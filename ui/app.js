// Draws the match and plays back its events. All rules live in src/.
import * as Art from './art.js';
import {STATS,USES,group,archetype,SPOT_NAME,lineupOf,applyLineup,swap,tally} from '../src/players.js';
import {OFF,DEF,FORMS,effective,coachOdds,PLAY_CLOCK,AUDIBLE_COST,flagRisk,DOUBLED} from '../src/rules.js';
import {trimBook,createTeams,target,NAME,COACH,PLAYS,playById,defaultBook,FAVORITES,SLOTS,SUBS,POSITION} from '../src/teams.js';
import {LEAGUES,LEANS,START,leagueAt,settle as climb,opponent} from '../src/league.js';
import {createMatch,side,rivalSide,unit,rivalUnit,player,plays,canKick,canTrick,kickType,lineUp,snapBall,trickPlay,kick,askCoach,autoDecide,battles,coverage,guards,numbers,lookOf,audible,canAudible,currentPlay,audibles,clockExpired,quarter,isOvertime,ASKS} from '../src/match.js';

import {tutorialMatch,stage} from '../src/tutorial.js';
import {teach} from './tutorial.js';

const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const low=t=>NAME[t].toLowerCase(),last=n=>n.split(' ').pop();
const ONE={RUN:'a run',SHORT:'a short pass',MIDDLE:'a medium pass',LONG:'a long pass',ZONE:'zone coverage',BLITZ:'a blitz',ZBLITZ:'a zone blitz',MAN:'man coverage'};
const MANY={RUN:'runs',SHORT:'short passes',MIDDLE:'medium passes',LONG:'long passes'};
const BAR={RUN:'Run',SHORT:'Short',MIDDLE:'Medium',LONG:'Long',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Z-blitz',MAN:'Man'};
const ord=n=>['','1st','2nd','3rd','4th'][n],spot=y=>y===50?'midfield':y<50?`own ${y}`:`opp ${100-y}`;
// where the ball is on the field, from your side of it
const place=m=>{const y=m.yourBall?m.yard:100-m.yard;return y===50?'50':y<50?`OWN ${y}`:`OPP ${100-y}`};
// M is the live match. V is what the screen shows: during playback it stays at the moment before the snap.
const saved=()=>{try{const b=JSON.parse(localStorage.getItem('gridiron-playbook'));if(['off','def'].every(k=>Array.isArray(b[k])&&b[k].every(id=>playById(id)?.side===k)))return{off:trimBook(b.off),def:trimBook(b.def)}}catch{}return defaultBook()};
const load=(k,d)=>{try{return{...d,...JSON.parse(localStorage.getItem(k))}}catch{return d}},store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const saveBook=()=>{try{localStorage.setItem('gridiron-playbook',JSON.stringify(M.book))}catch{}};
// your roster, in the lineup you last chose
const LINEUP='gridiron-lineup',CAREER='gridiron-stats';
function myTeams(shift){const t=createTeams(shift),l=load(LINEUP,{});for(const k of['off','def'])applyLineup(t.u[k].men,l[k]);return t}
let M=createMatch({teams:myTeams(),book:saved(),...load('gridiron-coaches',{oc:75,dc:75})}),V=M,started=false,busy=false,run=0,hurry=null,autoTimer=0,clock=PLAY_CLOCK,held=false,tossing=false,picking=false,clash=null,lastPlay='',lesson=null,walking=false,deciding=false;

$('svg').innerHTML='<rect x="-400" y="-400" width="1190" height="800" fill="#0f2a4a"/><g id="stands">'+Art.stands()+'</g><g id="turf"></g><g id="shade"></g><g id="far"></g><g id="farbars"></g><g id="links"></g><g id="near"></g><g id="bars"></g><g id="marks"></g>';
const onField=(sd,name)=>{const f=FORMS[sd][name];return SLOTS[sd].filter(s=>SUBS.includes(s)?s===f.in:s!==f.out)};

// --- drawing
// where each side's free safety stands: [yours, theirs]
const huddled=()=>V.step==='call'&&!(busy&&V!==M)&&!V.over;
const helps=()=>{if(huddled())return['huddle',V.yourBall||deciding?'huddle':''];if(deciding&&V.yourBall)return['','huddle'];const h=lookOf(V).help;return V.yourBall?['',h]:[V.step==='set'?h:'deep','']};
const squad11=(mineTeam)=>{const sd=mineTeam?side(V):rivalSide(V),h=helps()[mineTeam?0:1];return h==='huddle'?SLOTS[sd]:onField(sd,mineTeam?V.formation:V.rivalFormation)};
// Ratings on jerseys. Before a call: every rival, soft spots in green and stars in red. After: your matchups.
const tone=n=>n>=3?'up':n<=-3?'dn':'even';
function scoutThem(){
  const[a,b]=helps(),all=(team,u,sd,h)=>squad11(team==='you').map(s=>{const p=player(u,s),n=Math.round(effective(p)),k=team==='you'?(n>=88?'up':n<=76?'dn':'even'):n<=76?'up':n>=90?'dn':'even';return Art.badge(team,sd,s,h,n,k,h==='huddle'?p.pos.replace('EDGE','E'):'')}).join('');
  $('links').innerHTML=$('shade').innerHTML='';$('marks').innerHTML=all('rival',rivalUnit(V),rivalSide(V),b)+all('you',unit(V),side(V),a);
}
const shadeField=()=>{$('shade').innerHTML=!V.yourBall&&V.step==='set'?Art.shade(guards(V,currentPlay(V))):''};
function showBattles(legs){
  const[a,b]=helps();
  $('links').innerHTML=legs.map(l=>Art.link(side(V),l.you.slot,l.them.slot,a||b,tone(l.edge))).join('');
  $('marks').innerHTML=legs.map(l=>Art.badge('you',side(V),l.you.slot,a,l.you.n,tone(l.edge))+Art.badge('rival',rivalSide(V),l.them.slot,b,l.them.n,tone(l.edge))).join('')
    // name the players the ball can go to, and mark a double wherever it is
    +(V.yourBall?legs.filter(l=>l.kind==='catch'||l.kind==='carry').map(l=>Art.label('you','off',l.you.slot,a,last(l.you.name))).join(''):'')
    +(doubledSlot()?Art.doubled(V.yourBall?'you':'rival','off',doubledSlot(),''):'');
}
const hideMarks=()=>{$('links').innerHTML=$('marks').innerHTML=$('shade').innerHTML=''};
// On defense you don't know their play, so you see how your call covers everyone who can hurt you.
const threats=()=>{const c=currentPlay(V);return[...battles(V,{type:'MIDDLE',key:onField('off',V.rivalFormation).filter(k=>/^(WR|TE)/.test(k))},c),...battles(V,{type:'RUN',key:['RB']},c)]};
let stamp='';
// Players jog from where they were to where they belong. Subs come from the sideline and leave to it.
const JOG=600,was={};
const at=e=>e.getAttribute('transform').match(/-?[\d.]+/g).map(Number),post=(e,[x,y,k])=>e.setAttribute('transform',`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})`);
function put(id,sd,markup){
  const g=$(id),old=new Map([...g.children].map(e=>[e.dataset.s,e])),jog=was[id]===sd&&old.size&&!calm&&!document.hidden,edge=x=>x<195?-45:435;
  was[id]=sd;g.innerHTML=markup;const token=g.token={};if(!jog)return;
  const moves=[...g.children].map((e,i)=>{const to=at(e),o=old.get(e.dataset.s);old.delete(e.dataset.s);return{e,to,from:o?at(o):[edge(to[0]),to[1],to[2]],i}});
  for(const e of old.values()){const from=at(e);g.append(e);moves.push({e,from,to:[edge(from[0]),from[1],from[2]],off:true,i:moves.length})}
  if(moves.every(m=>m.from.every((v,i)=>Math.abs(v-m.to[i])<.5)))return;
  for(const k of['shade','links','marks','bars','farbars']){const el=$(k);el.classList.remove('hush');void el.getBoundingClientRect();el.classList.add('hush')}
  const t0=performance.now(),step=now=>{
    if(g.token!==token)return;const t=Math.min(1,Math.max(0,(now-t0)/JOG)),q=t*t*(3-2*t);
    for(const{e,from,to,off,i}of moves){
      if(t===1){off?e.remove():post(e,to);continue}
      const far=Math.hypot(to[0]-from[0],to[1]-from[1]),hop=far>6?Math.abs(Math.sin(t*Math.PI*4+i))*4*(1-t*t):0;
      post(e,[from[0]+(to[0]-from[0])*q,from[1]+(to[1]-from[1])*q-hop,from[2]+(to[2]-from[2])*q]);
    }
    if(t<1)requestAnimationFrame(step)};
  step(t0);
}
function drawTeams(){
  const [a,b]=helps(),id=[side(V),V.formation,V.rivalFormation,a,b].join();if(id===stamp)return;stamp=id;
  put('far',rivalSide(V),Art.players('rival',rivalSide(V),squad11(false),b,s=>player(rivalUnit(V),s).home));put('near',side(V),Art.players('you',side(V),squad11(true),a,s=>player(unit(V),s).home));
}
// a bar appears only when it matters: a tiring player, or one of the key players on this play
function drawBars(mine=[],theirs=[]){
  const draw=(team,u,sd,f,key)=>squad11(team==='you').map(s=>player(u,s)).filter(p=>p.energy<65||key.includes(p.slot)).map(p=>Art.bar(team,sd,p.slot,p.energy,helps()[team==='you'?0:1])).join('');
  $('bars').innerHTML=draw('you',unit(V),side(V),V.formation,mine);
  $('farbars').innerHTML=draw('rival',rivalUnit(V),rivalSide(V),V.rivalFormation,theirs);
}
const mark=(team,slots,cls)=>document.querySelectorAll('.p.'+team).forEach(e=>e.classList.toggle(cls,slots.includes(e.dataset.s)));
const clear=(...c)=>document.querySelectorAll('.p').forEach(e=>e.classList.remove(...c));
function drawBall(yard=V.yard){
  const x=y=>(V.yourBall?y:100-y)+'%';
  $('ball').style.left=x(Math.max(0,yard));$('line').style.left=x(Math.min(100,V.yard+V.dist));
  // the camera follows the ball; the lines stay where they were on the field until the next snap
  const you=y=>V.yourBall?y:100-y;
  moveTo(you(Math.max(0,Math.min(100,yard))),you(V.yard),you(V.yard+V.dist));
}
let cam=35,lineAt=35,firstAt=45,panning=0;
function paint(){const f=Art.field(cam,lineAt,firstAt);$('turf').innerHTML=f.markup;$('stands').setAttribute('transform',f.stands)}
function moveTo(to,l,f){
  cancelAnimationFrame(panning);lineAt=l;firstAt=f;const from=cam,gap=Math.abs(to-from);
  if(gap<.05||calm||document.hidden){cam=to;return paint()}
  const ms=Math.min(1100,350+gap*18),t0=performance.now();
  const step=now=>{const t=Math.min(1,Math.max(0,(now-t0)/ms));cam=from+(to-from)*(1-(1-t)**3);paint();if(t<1)panning=requestAnimationFrame(step)};
  panning=requestAnimationFrame(step);
}
const PLAIN={Stacked:'Tough to run inside',Base:'Balanced defense',Nickel:'Tough to pass on'};
const where=h=>({deep:'safety deep',box:'safety up front'})[h]??`doubling ${last(player(M.teams.u.off,h==='left'?'WR1':'WR2').name)}`;
// who a play is designed for, and the spot it attacks: an arrow, plus dots for how far a throw goes
const DEPTH={SHORT:1,MIDDLE:2,LONG:3},spotOf=p=>p.way?`<span class="aim">${Art.arrow(p.way)}${DEPTH[p.type]?Art.dots(DEPTH[p.type]):''}</span>`:'';
const doubledSlot=()=>V.step==='set'&&!(!V.yourBall&&currentPlay(V).fake&&!V.revealed)?DOUBLED[lookOf(V).help]:null; // on the offense, whoever has it
const DBL='<i class="dbl">D</i>';
function goes(p,plain=false){
  if(p.side==='def'){const him=h=>last(player(M.teams.r.off,DOUBLED[h]).name),at=h=>h==='deep'?'deep':h==='box'?'front':`on ${him(h)}`;
    return p.fake?`Looks ${at(p.fake)}, goes ${at(p.help)}`:p.help==='deep'?'Safety deep':p.help==='box'?'Safety front':`Doubles ${him(p.help)}`}
  const k=target(p),name=last(player(M.teams.u.off,k).name);if(plain)return`${p.type==='RUN'?'by':'to'} ${name}, ${p.way}`;
  return`<span class="to">${name}${V.yourBall&&k===doubledSlot()?DBL:''}</span>`;
}
function draw(){
  $('you').textContent=V.you;$('rival').textContent=V.rival;
  if(started){
    $('down').textContent=V.over?'Final':`${ord(V.down)} and ${V.yard+V.dist>=100?'goal':V.dist}`;
    $('drive').textContent=V.over?(V.quarters.length>4?'After overtime':'After four quarters'):`${isOvertime(V)?'OT':`Q${quarter(V)}`}, ${place(V)}`;
    // like a TV scoreboard: a football sits by the team that has it
    const has=V.over||tossing?null:V.yourBall;$('youball').classList.toggle('on',has===true);$('rivalball').classList.toggle('on',has===false);
    if(tossing){$('down').textContent='Coin toss';$('drive').textContent='Winner gets the ball first'}
    const lately=V.seen[rivalSide(V)].map(x=>FORMS.def[x]?x:BAR[x]).join(', ');
    $('look').innerHTML=V.over||tossing?'':deciding?`<b class="d">${V.yourBall?'Defense':'Offense'} is deciding</b>${V.yourBall?'Your clock is stopped':lately?`Last calls: ${lately}`:'They line up first'}`:V.yourBall?(huddled()?`<b class="d">Huddle</b>${lately?`They showed ${lately}`:'Pick a play'}`:`<b class="d">${V.rivalFormation}, ${where(lookOf(V).help)}</b>${PLAIN[V.rivalFormation]}${{left:', right side open',right:', left side open'}[lookOf(V).help]??''}`):`<b class="d">${V.rivalFormation} offense</b>${lately?`They ran ${lately}`.replace('They ran','Last calls:'):''}`;
  }
  $('help').hidden=V.over;
  drawTeams();drawBars();if(!started||tossing||V.over||(busy&&!walking)||(walking&&V.step==='set'))hideMarks();else if(V.step==='call')scoutThem();
  drawBall();drawMain();drawBar();drawClock();
}
const card=(p,u,off)=>{const legs=p.key.map(k=>player(u,k));
  return`<button class="play ${V.advice?.id===p.id?'tip':''}" data-play="${p.id}" style="--t:var(--${p.type})" ${off?'disabled':''} aria-label="${p.name}, ${NAME[p.type]} ${goes(p,true)}, from ${p.formation}. ${legs.map(x=>`${POSITION[x.pos]} ${Math.round(x.energy)} percent energy`).join(', ')}"><b class="d">${p.name}</b><span>${p.side==='def'?`${BAR[p.type]}${p.fake?Art.mask():''}<br>${p.formation}`:`${p.formation}<br><em>${goes(p)}</em>`}</span>${p.side==='def'?Art.coverage(guards(V,p)):spotOf(p)+energyLegs(legs)}</button>`};
const nm=(p,offense)=>last(p.name)+(offense&&p.slot===doubledSlot()?DBL:'');
const rows=(legs,type)=>`<div class="legs3">${legs.map(l=>`<div class="${tone(l.edge)}"><span>${nm(l.you,V.yourBall)}</span><b class="d">${l.you.n}</b><small>${reason(l,type)}</small><b class="d">${l.them.n}</b><span>${nm(l.them,!V.yourBall)}</span></div>`).join('')}</div>`;
// at the line: your call and every battle it sets up
function linePanel(){
  const p=currentPlay(V),[us,them]=V.yourBall?numbers(p.formation,lookOf(V)):numbers(V.rivalFormation,p),f=V.yourBall?[us,'blockers',them,'defenders']:[them,'defenders',us,'blockers'];
  return`<div class="line"><div class="call mine"><b class="d">${p.name}</b>${spotOf(p)}<span>${NAME[p.type]}, ${p.formation}${p.side==='def'?`<br>${goes(p)}`:''}</span></div>${deciding?'<p>Your matchups show once they line up.</p>':rows(V.yourBall?battles(V):threats(),V.yourBall?null:p.type)+(V.yourBall&&p.type!=='RUN'?'':`<p>Up front: ${f[0]} ${f[1]} against ${f[2]} ${f[3]}</p>`)}</div>`;
}
function drawMain(){
  const el=$('main');el.className='';
  if(tossing){el.innerHTML=['Heads','Tails'].map(c=>`<button class="big call d" data-call="${c}" ${tossing==='ask'?'':'disabled'}>${c}</button>`).join('');return}
  if(!started||clash)return;
  if(V.over){
    el.innerHTML=`<button class="big d again" id="go">Play again</button><button class="big d leave" id="leave">Home</button>${gained?gainCard():''}${boxScore()}<ul class="facts">${[[V.stats.yards,'yards gained'],[V.stats.mismatches,'mismatches found']].map(([a,b])=>`<li><span class="d">${a}</span>${b}</li>`).join('')}</ul>`;return;
  }
  if(picking){
    const u=unit(V);el.innerHTML=audibles(V).map(p=>card(p,u,false)).join('')+'<button class="keep" data-keep>Keep the play</button>';return;
  }
  if(V.step==='set'&&(!busy||walking)){el.innerHTML=linePanel();return}
  const off=busy||V.auto[side(V)],u=unit(V);
  if(off)el.className='wait';
  el.innerHTML=plays(V).map(p=>card(p,u,off)).join('')
   +Array.from({length:FAVORITES-V.book[side(V)].length},()=>`<button class="play empty" data-all ${off?'disabled':''} aria-label="Add a favorite">+</button>`).join('');
}
// Your call against theirs, the three battles that decided it, and where the snap landed.
const reason=(l,type)=>{if(!l.why)return'';const g=l.why.good;return{job:'Mismatch',fooled:'Fooled',cover:g===V.yourBall?'Light coverage':'Extra coverage',lane:g===V.yourBall?'Open lane':'Clogged up',front:g?'Extra man':'Outnumbered',help:g===V.yourBall?'No safety help':'Safety helps',call:`${BAR[type]} ${g===V.yourBall?'backfires':'works'}`,key:g?'Ready for it':'Waiting for it'}[l.why.reason]};
function clashPanel(e){
  const card=(who,name,type,form)=>`<div class="call ${who}"><small>${who==='mine'?'You':foe()}</small><b class="d">${name}</b><span>${NAME[type]}, ${form}</span></div>`,d=V.yourBall?e.rivalType:e.playType;
  return`<div class="clash"><div class="vs">${card('mine',e.play,e.playType,e.formations[0])}${card('yours late',e.rivalPlay,e.rivalType,e.formations[1])}</div>
  ${rows(e.legs,d).replace('legs3','legs3 late')}
  <div class="odds late"><div class="track"><i style="width:${(e.chance*100).toFixed(1)}%"></i><u></u></div><span>${Math.round(e.chance*100)}% to win the snap</span></div>
  <div class="result d"></div></div>`;
}
const outcome=(t,k)=>{const r=document.querySelector('.result');if(r){r.textContent=t;r.className='result d on '+(k?'up':'dn')}};
function boxScore(){
  const row=(name,i,total)=>`<tr><th>${name}</th>${V.quarters.map(q=>`<td>${q[i]}</td>`).join('')}<td class="d">${total}</td></tr>`;
  return`<table class="box"><tr><th></th>${V.quarters.map((_,i)=>`<th>${i<4?'Q'+(i+1):'OT'}</th>`).join('')}<th>Final</th></tr>${row('You',0,V.you)}${row(foe(),1,V.rival)}</table>`;
}
const energyLegs=l=>`<span class="legs">${l.map(x=>`<u style="--e:${Math.max(8,x.energy)}%;--c:${x.energy<35?'#ff5a3c':x.energy<65?'#ffd23c':'#8ff0ae'}"></u>`).join('')}</span>`;
// --- play clock: runs only while you are deciding
const ticking=()=>started&&!lesson&&(!busy||(walking&&!deciding&&V.step==='set'))&&!held&&!V.over&&!V.auto[side(V)]&&!($('sheet').open&&!browsing)&&!document.hidden;
function drawClock(){
  const live=started&&!tossing&&!V.over&&!V.auto[side(V)],el=$('clock'),low=clock<=5;
  el.hidden=!live;el.textContent=Math.ceil(clock);el.style.setProperty('--p',clock/PLAY_CLOCK*100+'%');el.classList.toggle('low',low&&ticking());
  $('all').hidden=!live||busy||V.step==='set';
  const a=$('audible');if(a){const risky=flagRisk(clock-AUDIBLE_COST)>0;a.classList.toggle('risky',risky);a.lastChild.textContent=V.audibled?'Used':clock<=AUDIBLE_COST&&V.yourBall?'Too late':risky?'Risks a flag':`Costs ${AUDIBLE_COST} sec`}
  const k=$('kick');k.hidden=!live||busy||picking||!canKick(V);k.innerHTML=kickType(V)==='PUNT'?'<span class="d">Punt</span>':`<span class="d">Kick</span>${117-V.yard} yards`;
  const s=$('sheetclock');if(s)s.textContent=Math.ceil(clock);
}
let before=performance.now();
setInterval(()=>{
  const now=performance.now(),dt=Math.min(.25,(now-before)/1000);before=now;
  if(!ticking())return;
  clock=Math.max(0,clock-dt);
  if(clock<=0)picking=false;
  if(clock<=0){drawClock();held=true;closeSheet();return play(()=>clockExpired(M))}
  drawClock();
},100);

function drawBar(){
  if(!started||V.over||tossing){$('bar').innerHTML='';return}
  const a=V.auto[side(V)],full=V.momentum>=100,asks=V.asks[side(V)],who=V.yourBall?'OC':'DC';
  const set=V.step==='set'&&(!busy||walking)&&!a&&!picking;
  $('bar').innerHTML=set?`<button id="audible" ${!busy&&canAudible(V)&&audibles(V).length?'':'disabled'}><span class="d">Audible</span>Costs ${AUDIBLE_COST} sec</button><button id="snap" class="d" ${busy?'disabled':''}>${V.yourBall?'Snap':'Ready'}</button>`:picking?'<div></div>':(full?`<button id="trick" class="d" ${busy||a||!canTrick(V)?'disabled':''}>${V.yourBall?'Trick play!':'All-out blitz!'}</button>`:`<div id="mo">Momentum<div><i style="width:${V.momentum}%"></i></div></div>`)+`
  <button id="ask" ${busy||a||V.advice||!asks?'disabled':''} aria-label="Ask your ${who}, ${asks} left">Ask ${who}<span class="pips">${Array.from({length:ASKS},(_,i)=>`<i class="${i<asks?'on':''}"></i>`).join('')}</span></button>`;
  if(!picking)$('bar').innerHTML+=`
  <button id="auto" class="${a?'on':''}" role="switch" aria-checked="${a}" aria-label="Auto ${V.yourBall?'offense':'defense'}">Auto<span class="sw"></span></button>`;
}

// --- pacing
const watching=()=>V.auto[side(V)]; // auto plays run a little faster than yours
const pause=ms=>new Promise(r=>{const t=setTimeout(done,watching()?ms*.75:ms);function done(){clearTimeout(t);hurry=null;r()}hurry=done});
function say(t,face=false){$('talk').innerHTML=(face?Art.coach(side(V)):'')+'<span></span>';$('talk').lastChild.textContent=t}
function pop(t,mood=''){const p=$('pop');p.textContent=t;p.className='d';void p.offsetWidth;p.className='d on '+mood}
function celebrate(win){
  $('svg').classList.add('cheer');
  if(win&&!calm)$('confetti').innerHTML=Array.from({length:44},()=>`<i style="left:${Math.random()*100}%;background:${['#ffd23c','#2458e6','#fff','#5b88ff'][Math.floor(Math.random()*4)]};animation-delay:${(Math.random()*.7).toFixed(2)}s"></i>`).join('');
}
const settle=()=>{$('svg').classList.remove('cheer');$('confetti').innerHTML='';if(calm)$('pop').className='d';clear('key','lunge','down','joy')};

const HOW={TD:'Touchdown!',FG:"It's good!",SAFETY:'Safety!',DEFENSIVE_TD:'Taken back!'};
let mine=[],theirs=[];
const SHOW={
  async CALL(e){const id=run;mine=e.slots;theirs=e.rivalSlots;clash=e;hideMarks();mark('you',mine,'key');
    const el=$('main'),show=q=>el.querySelectorAll(q).forEach(x=>x.classList.remove('late'));el.className='';el.innerHTML=clashPanel(e);
    say(V.yourBall?(e.disguised?'Their safety moves!':'What did they call?'):e.disguised?'Your safety moves!':'What are they running?');await pause(500);if(id!==run)return;
    if(e.disguised){V.revealed=true;drawTeams();mark('you',mine,'key')}
    show('.call');mark('rival',theirs,'key');say(`${V.yourBall?"They're in":'They call'} ${ONE[e.rivalType]}!`);await pause(600);if(id!==run)return;
    show('.legs3');showBattles(e.legs);say(e.numbers?`${V.yourBall?`${e.numbers[0]} blockers against ${e.numbers[1]} up front.`:`${e.numbers[1]} up front against ${e.numbers[0]} blockers.`}`:'Here are the matchups.');
    if(Math.abs(e.edge)>=4)pop(e.edge>0?'Mismatch!':'Bad spot',e.edge>0?'good':'bad');await pause(1000);if(id!==run)return;
    show('.odds');await pause(250);if(id!==run)return;
    el.querySelector('.track u').style.left=`${Math.max(2,Math.min(98,e.roll*100))}%`;await pause(800)},
  async DELAY(e){settle();drawBall(e.yard);pop('Delay of game','bad');say(`Too slow. ${e.yards} yards back, same down.`);await pause(1300)},
  async FLAG(e){settle();hideMarks();drawBall(e.yard);const bad=V.yourBall;pop('Flag!','bad');say(`${e.kind}, rushing to get set. ${e.yards} yards ${bad?'back':'to the '+foe()}.`);await pause(1700)},
  async RUSHED(e){pop('Too slow!','bad');say(`The clock runs out. Your coach rushes in ${e.play}.`);await pause(1000)},
  async TRICK(e){mine=e.slots;theirs=[];mark('you',mine,'key');pop(e.play+'!','good');say(V.yourBall?'Nobody saw this coming...':'Everyone is coming after the quarterback!');await pause(1200)},
  async GAIN(e){
    hideMarks();mark('you',mine,'lunge');mark('rival',theirs,'lunge');await pause(230);
    clear('lunge');mark(e.youWon?'rival':'you',e.youWon?theirs:mine,'down');drawBall(e.yard);
    const n=e.yards,text=e.incomplete?'Incomplete':n>0?`${n} yard${n>1?'s':''}`:n===0?'No gain':`Loss of ${-n}`;
    outcome(`${e.youWon?'You win':'They win'}: ${text.toLowerCase()}`,e.youWon);
    if(lesson?.result){const f=lesson.result;lesson.result=null;await f()}
    const key=clash&&[...clash.legs].sort((a,b)=>e.youWon?b.edge-a.edge:a.edge-b.edge)[0];
    if(key){const w=e.youWon?key.you:key.them,l=e.youWon?key.them:key.you,by=e.youWon?key.edge:-key.edge;lastPlay=`${clash.play}: ${text.toLowerCase()}. ${by>0?`${last(w.name)} beat ${last(l.name)}.`:`${last(w.name)} won it against the odds.`}`}
    pop(e.incomplete?'Incomplete':n>0?`+${n}`:n===0?'No gain':`${n}`,e.youWon?'good':'bad');
    say(e.incomplete?'The pass falls incomplete.':n>=20?`${e.runner} breaks free for ${n} yards!`:n>0?`${e.runner} picks up ${n}.`:n===0?`${e.stopper} stuffs it.`:`${e.stopper} drops the play for a loss of ${-n}.`);
    await pause(clash?1500:1000)},
  async FIRST_DOWN(){say('First down!');await pause(400)},
  async DOWNS(){pop('Stopped!');say('Turnover on downs.');await pause(1000)},
  async TURNOVER(e){hideMarks();outcome(e.kind==='INT'?'Intercepted!':'Fumble!',e.yoursNow);pop(e.kind==='INT'?'Picked off!':'Fumble!',e.yoursNow?'good':'bad');say(e.returned?`${e.by} takes it all the way back!`:e.kind==='INT'?`${e.by} intercepts it.`:`${e.by} falls on the ball.`);await pause(1300)},
  async FIELD_GOAL(e){clash=null;settle();say(`${e.by==='you'?'You line':`The ${foe()} line`} up a ${e.distance}-yard field goal...`);await pause(1100);if(!e.good){pop('No good!',e.by==='you'?'bad':'good');say('It drifts wide.');await pause(1000)}},
  async PUNT(e){settle();say(e.by==='you'?'You punt it away.':`The ${foe()} punt it away.`);await pause(900)},
  async SCORE(e){const you=e.by==='you';clear('down','key');document.querySelectorAll('.p.'+e.by).forEach(x=>x.classList.add('joy'));celebrate(you);
    $('you').textContent=e.you;$('rival').textContent=e.rival;pop(HOW[e.how],you?'good':'bad');say(`${e.points} points for ${you?'you':'the '+foe()}.`);await pause(1800)},
  async NEW_DRIVE(e){V=M;deciding=!e.yourBall;clash=null;lastPlay='';settle();draw();if(e.firstOvertime){pop('Overtime!');say('All tied up. Overtime starts at midfield.');await pause(1200)}
    else if(e.halftime){pop('Halftime');say(`${V.you} to ${V.rival} at the half. Everyone gets a rest.`);await pause(1700)}
    else if(e.quarter){pop(`${ord(e.quarter)} quarter`);await pause(900)}
    say(e.yourBall?`Your ball at ${spot(e.yard)}. Offense, take the field!`:`Time to defend. The ${foe()} start at ${spot(100-e.yard)}.`);await pause(1000)},
  async FINAL(e){V=M;deciding=false;clash=null;settle();draw();if(e.win)document.querySelectorAll('.p.you').forEach(x=>x.classList.add('joy'));celebrate(e.win);pop(gained?.promoted!=null?`${LEAGUES[gained.promoted].name}!`:e.win?'You win!':'You lose',e.win?'good':'bad');say(e.win?`You beat the ${foe()} ${V.you} to ${V.rival}.`:`The ${foe()} beat you ${V.rival} to ${V.you}.`)}
};
async function play(act){
  clearTimeout(autoTimer);const id=++run;walking=deciding=false;clash=null;V=structuredClone(M);const events=act();keep();if(M.over&&!lesson)record();if(!lesson)store(CAREER,tally(load(CAREER,{}),events)); // saved before it plays out, so closing the app can't undo a snap
  if(events.some(e=>e.type==='RUSHED')){V.formation=M.formation;V.rivalFormation=M.rivalFormation;V.play=M.play;V.step='set'}
  busy=true;picking=false;drawTeams();drawMain();drawBar();drawClock();
  for(const e of events){await SHOW[e.type](e);if(id!==run)return}
  V=M;busy=false;clash=null;clock=PLAY_CLOCK;if(V.over){drawMain();drawBar();drawClock();return}
  if(lesson){lesson.played?.();return}
  nextSnap(id);
}
const halt=()=>{walking=deciding=false};
// On defense the rivals break their huddle first, and your clock starts once you can see them.
async function nextSnap(id){
  if(!M.yourBall){
    walking=deciding=busy=true;keep();settle();draw();say('They huddle up.');await pause(JOG+300);if(id!==run)return;
    deciding=false;draw();say(`They line up in ${M.rivalFormation}.`);await pause(JOG+50);if(id!==run)return;
    walking=busy=false;
  }
  settle();draw();ready();
}
// You picked a play: your players jog out. A defense then takes a moment to answer, with your clock stopped. False if something else took over.
async function walkOut(note){
  const id=++run;clearTimeout(autoTimer);walking=busy=true;deciding=M.yourBall;V=M;settle();draw();keep();const key=()=>mark('you',currentPlay(M).key,'key');key();
  say(note??(M.yourBall?"The defense is deciding how to line up.":'Your defense gets set.'),!!note);
  if(deciding){await pause(JOG+600);if(id!==run)return false;deciding=false;draw();key();if(!note)say(`They line up in ${M.rivalFormation}.`)}
  await pause(JOG+50);if(id!==run)return false;
  walking=busy=false;draw();return true;
}
// Picking a play commits you. The other side lines up, and only then do you see the battles.
async function callIt(id){
  if(busy)return;const e=lineUp(M,id)[0];if(!e)return;
  closeSheet();if(!await walkOut())return;if(M.auto[side(M)])return ready();
  preview();if(e.fooled){pop('They bit!','good');say('Their quarterback believed your fake and changed the play.')}
  else if(e.theirAudible){pop('They audible!','bad');say('Their quarterback saw your look and changed the play.')}
}
function preview(lead=''){
  const p=currentPlay(M);mark('you',p.key,'key');
  if(!M.yourBall){
    const c=coverage(M,p),bad=c.at(-1);showBattles(threats());shadeField();
    return say(`${lead}Stops ${MANY[c[0][0]]}. Weak against ${MANY[bad[0]]}.`);
  }
  const legs=battles(M);showBattles(legs);const l=[...legs].sort((a,b)=>b.edge-a.edge),top=l[0],low=l.at(-1);
  say(lead+(top.edge>=3?`${last(top.you.name)} beats ${last(top.them.name)}. `:'No clear edge. ')+(low.edge<=-3?`${last(low.you.name)} can't handle ${last(low.them.name)}.`:''));
}
const snapNow=()=>{if(!busy&&M.step==='set')play(()=>snapBall(M))};
// Audible: pick another play for the same players. The clock keeps running, and the change itself costs 5 seconds.
function pickAudible(){
  if(busy||picking||!canAudible(M)||!audibles(M).length)return;
  picking=true;drawMain();drawBar();drawClock();say(`Change to what? Your ${M.formation} players stay on.`);
}
function changeIt(id){
  const left=clock-AUDIBLE_COST;let e;
  picking=false;
  if(left<=0&&M.yourBall){play(()=>audible(M,id,left));return}
  e=audible(M,id,left)[0];if(!e)return;clock=Math.max(0,left);V=M;settle();draw();keep();
  if(clock<=0)return snapNow();
  preview(e.shifted?'Their safety moves! ':e.risk?'Rushing to get set! ':'');if(e.shifted)pop('They adjust!','bad');
}
function speak(){const a=M.advice;say(a.because?`${last(a.because.you.name)} can win against ${last(a.because.them.name)}. Try ${a.name}.`:`Expect ${ONE[a.expects]}. Try ${a.name}.`,true)}
// Phones close apps in the background, so the match is saved after every decision.
const SAVE='gridiron-match';
const keep=()=>{if(lesson)return;try{M.over?localStorage.removeItem(SAVE):localStorage.setItem(SAVE,JSON.stringify(M))}catch{}};
const kept=()=>{try{const m=JSON.parse(localStorage.getItem(SAVE));return m?.version===M.version&&!m.over?m:null}catch{return null}};
// your turn, or the coordinator's
function ready(){
  keep();
  if(M.auto[side(M)])return M.step==='set'?snapNow():coachPlays();
  if(M.step==='set'&&!held)return preview();
  if(held)return say('The clock is stopped. Tap anything when you are ready.');
  say(canKick(M)?'Kick or go?':canTrick(M)?`Momentum is yours. ${M.yourBall?'Trick play':'All-out blitz'}?`:lastPlay||(M.yourBall?'Pick a play. Green ratings are in your favor.':`The ${foe()} line up in ${M.rivalFormation}. Pick a call.`));
}
async function coachPlays(){
  const d=autoDecide(M);
  if(d.act==='kick')return play(()=>kick(M));
  if(d.act==='trick')return play(()=>trickPlay(M));
  lineUp(M,d.id);const note=`Coach ${last(COACH[side(M)])} calls ${playById(d.id).name}.`;
  if(!await walkOut(note))return;const id=run;if(!M.auto[side(M)])return preview();
  preview();say(note,true);autoTimer=setTimeout(()=>{if(id===run&&!busy)play(()=>snapBall(M))},calm?450:1350);
}
function start(){
  const rival=M.foe;
  clearTimeout(autoTimer);++run;halt();busy=true;started=true;tossing='ask';M=createMatch({foe:rival,teams:myTeams(rival?.shift),oc:M.oc,dc:M.dc,auto:M.auto,book:M.book,first:true});V=M;settle();
  $('pop').className='d';$('coin').className='d';$('coin').textContent='?';draw();say('Call it in the air.');
}
async function toss(call){
  if(tossing!=='ask')return;const id=++run,won=Math.random()<.5,face=won?call:call==='Heads'?'Tails':'Heads';
  tossing='air';drawMain();document.querySelectorAll('[data-call]').forEach(b=>b.classList.toggle('not',b.dataset.call!==call));$('coin').className='d flip';say(`${call}...`);await pause(1100);if(id!==run)return;
  $('coin').className='d';$('coin').textContent=face[0];
  say(won?`${face}! You get the ball first.`:`${face}. The ${foe()} get it first, and you open the second half.`);await pause(1500);if(id!==run)return;
  $('coin').className='off';tossing=false;kickOff(won);
}
async function kickOff(first){
  clearTimeout(autoTimer);clash=null;lastPlay='';M=createMatch({foe:M.foe,teams:M.foe?M.teams:myTeams(),oc:M.oc,dc:M.dc,auto:M.auto,book:M.book,first});V=M;started=true;settle();clock=PLAY_CLOCK;held=false;const id=++run;busy=true;walking=false;deciding=!first;draw();
  pop('Game time!','good');say(M.yourBall?`Your ball at ${spot(M.yard)}.`:`Defense, you're up. The ${foe()} start at ${spot(100-M.yard)}.`);await pause(1300);if(id!==run)return;
  busy=false;nextSnap(id);
}

// --- guide
// Every pop-up has a fixed top and bottom. Only the middle scrolls, and only when it can't fit.
const scroller=()=>$('sheet').querySelector('.body');
function sheet(top,body,foot='<button class="close d" data-close>Done</button>',keep=false){
  const y=keep&&$('sheet').open?scroller()?.scrollTop??0:0;
  $('sheet').innerHTML=`<div class="top">${top}</div><div class="body">${body}</div>${foot}`;
  if(!$('sheet').open)$('sheet').showModal();scroller().scrollTop=y;
}
function pauseSheet(){
  if(!started||M.over)return guide();
  browsing=false;sheet('<h2>Paused</h2>','<div class="pause"><button class="d" data-close>Keep playing</button><button class="d" data-help>How to play</button><button class="d" data-home>Save and go home</button></div>','');
}
let chapter=0;
const GUIDE=[
  ['Snap',()=>`<p><b>1. Huddle.</b> Pick a play before you see how they'll line up. Go on your best players, their soft spots, the down and what they've been showing you. Green ratings are in your favor.</p>
    <p><b>2. They line up.</b> Your play brings on its players, and the defense answers once. Now you see your three matchups: each of your players against the man across from him.</p>
    <p><b>3. Snap or audible.</b> Like the matchups? Snap it. If not, audible once. You always get three other plays the same players can run, your favorites first.</p>
    <p><b>Momentum</b> fills with mismatches and big plays. Full means one trick play: huge upside, real risk.</p>`],
  ['Cards',()=>`<p><b>Play cards:</b> the gold name is who the play is for, and the arrow is where it goes. On a pass, ${Art.arrow('left')} ${Art.arrow('middle')} ${Art.arrow('right')} are left, middle and right.</p>
    <p><b>Dots</b> are how far a throw goes: ${Art.dots(1)} short, ${Art.dots(2)} medium, ${Art.dots(3)} long. Longer throws gain more and fail more.</p>
    <p><b>No dots</b> means a run. ${Art.arrow('inside left')} ${Art.arrow('inside right')} go inside, at their big tackles. ${Art.arrow('outside left')} ${Art.arrow('outside right')} go outside, around the edge. Run outside when they're Stacked and inside when they're in Nickel.</p>
    <p><b>Plays:</b> your six favorites sit on the grid. <b>All plays</b> has the other 18. Pick favorites that use your best players.</p>`],
  ['Reads',()=>`<p><b>Their safety</b> is the tell. Up front, he stops the run but leaves long throws open, most of all over the middle. Deep, he takes those away but gives up short passes and runs. A <b>red D</b> marks a receiver he's doubling. Leave him alone and throw to the other side.</p>
    <p><b>The surprise:</b> you never see their actual call. A blitz overwhelms your line but leaves receivers alone. Zone covers receivers but gives your passer time. Man follows everyone. A zone blitz stuffs runs but gives up short passes.</p>
    <p><b>Formations:</b> a linebacker can't keep up with a receiver. A cornerback can't stop a big tight end's block. More blockers than defenders up front helps a run.</p>
    <p><b>They study you.</b> Lean on one play or one player and they prepare for it.</p>
    <p><b>Set traps:</b> run from Heavy until they stack the line, then come out in Heavy again and throw.</p>`],
  ['Defense',()=>`<p><b>Defense:</b> they line up first, then you make your call. The grid on each card shows what the call covers: runs on the bottom, then short, medium and long throws going up. <b>Green</b> is covered, <b>red</b> is open. It's worked out from the real matchups, so it changes with the rivals and as your players tire. No call covers everything. Pick the one that's green where you expect them to go.</p>
    <p><b>Disguises</b> have a mask ${Art.mask()}. Your safety stands in one place, then moves at the snap. Their quarterback believes what he sees and may audible right into it. The cost: your safety gets there late, so his help is weaker. Fool them too often and they stop believing you.</p>
    <p>Their quarterback may audible when he sees you line up. You can answer with an audible of your own.</p>`],
  ['Clock',()=>`<p><b>Play clock:</b> you get ${PLAY_CLOCK} seconds a snap. Run out on offense and it costs 5 yards. On defense, your coach rushes in a call.</p>
    <p><b>Audible:</b> changing the play takes ${AUDIBLE_COST} seconds off the play clock. Do it with less than 13 left and your players are rushing: you may get a flag. With ${AUDIBLE_COST} or less on offense, the clock runs out on you. Nobody can sub, but their safety may move.</p>
    <p><b>Quarters:</b> each team gets one drive per quarter. Whoever loses the coin toss gets the ball first after halftime. A tie goes to overtime.</p>
    <p><b>Ask OC, Ask DC:</b> three questions a game for each coordinator.</p>
    <p><b>Auto</b> hands this side of the ball to your coordinator. Offense and defense switch separately.</p>`],
  ['Team',()=>`<p><b>Players</b> have two attributes, and each job uses one of them. Speed helps on long throws and outside runs, power on inside runs. Tap anyone on your team to see his. The matchups use the attribute that play calls for, so a number can differ from his overall rating.</p>
    <p><b>Stamina:</b> the three bars on an offensive play are its key players. They tire when used, more when they lose, and recover when rested. Tired players lose rating points, so you can wear a defender down. Halftime gives everyone a real rest. Rivals tire too.</p>`]];
function guide(n=chapter){
  chapter=n;browsing=false;const inGame=started&&!M.over;
  sheet(`<h2>How to play</h2><div class="tabs six">${GUIDE.map(([t],i)=>`<button class="d" data-chapter="${i}" aria-pressed="${i===n}">${t}</button>`).join('')}</div>`,(n===0&&!inGame?'<button class="lesson d" data-lesson>Play the tutorial</button>':'')+GUIDE[n][1]());
}
let squad='off';
// The team stands in formation, as you see it on the field: thirteen a side on one screen.
const ROOM={off:[['LT','LG','C','RG','RT'],['WR1','TE2','TE1','WR2'],['WR3','QB','RB','WR4']],def:[['EDGE2','DT2','DT3','DT1','EDGE1'],['LB3','LB2','LB1','CB3'],['CB2','S2','S1','CB1']]};
function teamSheet(k=squad){
  squad=k;man=null;browsing=false;const u=M.teams.u[k],v=k==='off'?M.oc:M.dc,starters=u.men.filter(p=>!SUBS.includes(p.slot)),avg=Math.round(starters.reduce((a,p)=>a+p.ovr,0)/starters.length);
  const only=s=>Object.keys(FORMS[k]).find(f=>FORMS[k][f].in===s),card=s=>{const p=player(u,s),f=only(s);return`<button class="${f?'sub':''}" data-man="${s}" aria-label="${p.name}, ${POSITION[p.pos]}, ${p.ovr}${f?`, ${f} only`:''}">${Art.portrait(p.home)}<b class="d">${p.ovr}</b><span>${last(p.name)}</span><small>${f??(p.pos==='EDGE'?'Edge':p.pos)}</small></button>`};
  sheet(`<div class="head"><h2>Your team</h2><span class="ovr d">${avg}</span></div>
  <div class="tabs">${['off','def'].map(x=>`<button class="d" data-squad="${x}" aria-pressed="${x===k}">${x==='off'?'Offense':'Defense'}</button>`).join('')}</div>`,
  `<div class="oc">${Art.coach(k)}<span><b>${COACH[k]}</b>${Math.round(coachOdds(v).best*100)}% right calls</span><div>${[55,75,95].map(n=>`<button class="d" data-coach="${k}" data-v="${n}" aria-label="Rating ${n}" aria-pressed="${n===v}">${n}</button>`).join('')}</div></div>
  ${ROOM[k].map(r=>`<div class="men">${r.map(card).join('')}</div>`).join('')}`);

}

// One player: who he is, what he's good at, which plays use him, what he's done, and who he can trade spots with.
let man=null;
let page='him';
function playerSheet(slot=man,trading=false,keep=false){
  if(slot!==man&&!keep)page='him';man=slot;browsing=false;const men=M.teams.u[squad].men,p=men.find(x=>x.slot===slot),g=group(p.pos),[n1,n2]=STATS[g],[u1,u2]=USES[g],off=squad==='off';
  const bar=(name,v,use)=>`<div class="stat"><span><b>${name}</b>${use?`<small>${use}</small>`:''}</span><b class="d">${v}</b><i><u style="width:${v}%" class="${v>=88?'hi':v<=76?'lo':''}"></u></i></div>`;
  const s=load(CAREER,{})[p.name]??{snaps:0,won:0,yards:0,touches:0,td:0,int:0,take:0},pct=s.snaps?Math.round(s.won/s.snaps*100)+'%':'0%';
  const line=p.pos==='QB'?[[s.yards,'Pass yards'],[s.td,'Touchdowns'],[s.int,'Intercepted']]:/^(RB|WR|TE)$/.test(p.pos)?[[s.touches,p.pos==='RB'?'Touches':'Catches'],[s.yards,'Yards'],[s.td,'Touchdowns']]:off?[[s.snaps,'Plays'],[s.won,'Won'],[pct,'Win rate']]:[[s.snaps,'Plays'],[pct,'Win rate'],[s.take,'Takeaways']];
  const list=PLAYS.filter(x=>x.side===squad&&x.key.includes(slot)&&(p.pos!=='QB'||M.book.off.includes(x.id))).sort((a,b)=>(target(b)===slot)-(target(a)===slot)),fav=M.book[squad],mates=men.filter(x=>x.pos===p.pos&&x!==p);
  const plays=`<div class="shelf">${list.map(x=>shelfCard(x,`${off?`<br>${target(x)===slot?'<em>For him</em>':p.pos==='QB'?'Throws':'Blocks'}`:''}`,off?spotOf(x):Art.coverage(guards(M,x)),fav,false)).join('')||'<p>None in the playbook.</p>'}</div>`;
  sheet(`<button class="back" data-squad="${squad}">Your team</button>
  <div class="hero">${Art.portrait(p.home)}<div><h2>${p.name}</h2><p>${POSITION[p.pos]}</p><p class="kind">${archetype(p)}</p></div><span class="ovr d">${p.ovr}</span></div>
  ${trading?'<h3>Trade spots with</h3>':`<div class="tabs">${[['him','Profile'],['plays',`Plays (${list.length})`]].map(([k,t])=>`<button class="d" data-page="${k}" aria-pressed="${k===page}">${t}</button>`).join('')}</div>`}`,
  trading?mates.map(m=>`<button class="mate" data-swap="${m.slot}">${Art.portrait(m.home)}<span><b>${m.name}</b>${SPOT_NAME[m.slot]}<br>${n1} ${m.a}, ${n2.toLowerCase()} ${m.b}</span><b class="d">${m.ovr}</b></button>`).join('')
  :page==='plays'?plays:`<div class="spot"><span><small>Lines up at</small><b>${SPOT_NAME[slot]}</b></span>${mates.length?'<button class="d" data-trade>Trade spots</button>':''}</div>
  <div class="stats">${bar(n1,p.a,u1)}${bar(n2,p.b,u2)}</div>
  <h3>Career</h3><div class="career">${line.map(([v,l])=>`<div><b class="d">${v}</b>${l}</div>`).join('')}</div>`,
  trading?`<button class="close d" data-man="${slot}">Never mind</button>`:undefined,keep);
}
function tradeSpots(to){
  const men=M.teams.u[squad].men;if(!swap(men,man,to))return;
  store(LINEUP,{...load(LINEUP,{}),[squad]:lineupOf(men)});man=to;playerSheet();
}

// Every play, grouped by type. During a snap the clock keeps running and tapping a play calls it.
let browsing=false,shelf='off';
const closeSheet=()=>{if($('sheet').open)$('sheet').close();browsing=false;man=null};
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.900 6.200 6.700.8-5 4.600 1.400 6.700-6-3.400-6 3.400 1.400-6.700-5-4.600 6.700-.8z"/></svg>';
const shelfCard=(p,more,icon,fav,live)=>`<div style="--t:var(--${p.type})"><button class="pick" data-pick="${p.id}" ${live?'':'disabled'}><b class="d">${p.name}</b><span>${p.formation}${p.fake?Art.mask():''}${more}</span>${icon}</button><button class="star" data-star="${p.id}" aria-pressed="${fav.includes(p.id)}" aria-label="Favorite ${p.name}">${STAR}</button></div>`;
const kind={off:'STAR',def:'STAR'}; // the open tab: your favorites, or one type
function playbook(sd=shelf,note=''){
  const live=started&&!busy&&!M.over&&M.step==='call'&&!V.auto[side(M)];if(live)sd=side(M);
  if(live&&!browsing&&kind[sd]==='STAR')kind[sd]=sd==='off'?'RUN':'ZONE'; // favorites are already on the grid
  shelf=sd;man=null;browsing=live;const u=M.teams.u[sd],fav=M.book[sd],types=sd==='off'?OFF:DEF,own=t=>fav.filter(id=>playById(id).type===t).length;
  sheet(`<div class="head"><h2>${live?'All plays':'Your playbook'}</h2>${live?`<span id="sheetclock" class="d">${Math.ceil(clock)}</span>`:''}</div>
  ${live?'':`<div class="tabs">${['off','def'].map(k=>`<button class="d" data-shelf="${k}" aria-pressed="${k===sd}">${k==='off'?'Offense':'Defense'}</button>`).join('')}</div>`}
  <div class="tabs kinds"><button class="fav" data-kind="STAR" aria-pressed="${kind[sd]==='STAR'}" aria-label="Favorites">${STAR}${fav.length} of ${FAVORITES}</button>${types.map(t=>`<button data-kind="${t}" aria-pressed="${t===kind[sd]}" style="--t:var(--${t})"><b class="d">${BAR[t]}</b>${own(t)} starred</button>`).join('')}</div>`,
  `<div class="shelf">${(kind[sd]==='STAR'?fav.map(playById):PLAYS.filter(p=>p.side===sd&&p.type===kind[sd])).map(p=>shelfCard(p,sd==='off'?`<br>${goes(p)}`:'',sd==='def'?Art.coverage(guards(M,p)):spotOf(p)+energyLegs(p.key.map(k=>player(u,k))),fav,live)).join('')}${kind[sd]==='STAR'?Array.from({length:FAVORITES-fav.length},()=>`<button class="add" data-kind="${types[0]}">Add a play</button>`).join(''):''}</div>
  <p class="count">${note||`${fav.length} of ${FAVORITES} favorites. Tap a star to change them${live?', or a play to call it':''}.`}</p>`,undefined,true);
}
function star(id){
  const from=man;if(from)shelf=squad;
  const again=note=>{if(!from)return playbook(shelf,note);playerSheet(from,false,true);if(note)scroller().insertAdjacentHTML('afterbegin',`<p class="count">${note}</p>`),scroller().scrollTop=0};
  const l=M.book[shelf],has=l.includes(id);
  if(!has&&l.length>=FAVORITES)return again(`<b>All ${FAVORITES} spots are taken.</b> Unstar one first.`);
  const next=has?l.filter(x=>x!==id):[...l,id];
  M.book[shelf]=PLAYS.filter(p=>next.includes(p.id)).map(p=>p.id); // keep the grid grouped by type
  V.book=M.book;saveBook();again();if(!busy)drawMain();
}

// --- input
$('main').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='go')return findMatch();if(b.id==='leave')return goHome();if(b.dataset.call)return toss(b.dataset.call);if(busy&&!M.over)return;
  if('all' in b.dataset)return playbook();
  if('keep' in b.dataset){picking=false;draw();preview();return}
  if(!b.dataset.play)return;picking?changeIt(b.dataset.play):callIt(b.dataset.play)};
$('kick').onclick=()=>{if(!busy)play(()=>kick(M))};
$('all').onclick=()=>playbook();
$('bar').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='snap')return snapNow();if(b.id==='audible')return pickAudible();
  if(b.id==='trick')return play(()=>trickPlay(M));
  if(b.id==='ask'){if(!busy&&askCoach(M)){V=M;draw();speak()}return}
  // auto applies to whichever side is on screen, even mid-play
  const k=side(V),on=!V.auto[k];M.auto[k]=on;V.auto[k]=on;picking=false;if(!busy)clock=Math.max(clock,AUDIBLE_COST+3);drawBar();drawClock();
  if(!busy){clearTimeout(autoTimer);drawMain();ready()}};
// after running out, the clock waits until you are back
addEventListener('pointerdown',()=>{if(held&&!busy){held=false;ready()}},true);
$('talk').onclick=$('svg').onclick=()=>{if(busy)hurry?.()};
$('help').onclick=pauseSheet;
$('sheet').onclick=e=>{const c=e.target.closest('[data-coach]');
  if(c){M[c.dataset.coach==='off'?'oc':'dc']=+c.dataset.v;store('gridiron-coaches',{oc:M.oc,dc:M.dc});teamSheet()}
  else if(e.target.closest('[data-squad]')){teamSheet(e.target.closest('[data-squad]').dataset.squad)}
  else if(e.target.closest('[data-man]')){playerSheet(e.target.closest('[data-man]').dataset.man)}
  else if(e.target.closest('[data-trade]')){playerSheet(man,true)}
  else if(e.target.closest('[data-swap]'))tradeSpots(e.target.closest('[data-swap]').dataset.swap);
  else if(e.target.closest('[data-page]')){page=e.target.closest('[data-page]').dataset.page;playerSheet(man,false,true);scroller().scrollTop=0}
  else if(e.target.closest('[data-kind]')){kind[shelf]=e.target.closest('[data-kind]').dataset.kind;playbook()}
  else if(e.target.closest('[data-chapter]'))guide(+e.target.closest('[data-chapter]').dataset.chapter);
  else if(e.target.closest('[data-help]'))guide(0);
  else if(e.target.closest('[data-home]'))goHome();
  else if(e.target.closest('[data-lesson]'))startLesson();
  else if(e.target.closest('[data-star]'))star(e.target.closest('[data-star]').dataset.star);
  else if(e.target.closest('[data-shelf]'))playbook(e.target.closest('[data-shelf]').dataset.shelf);
  else if(e.target.closest('[data-pick]'))callIt(e.target.closest('[data-pick]').dataset.pick);
  else if(e.target.closest('[data-close]')||e.target===$('sheet'))closeSheet()};
$('sheet').addEventListener('close',()=>{browsing=false});

// --- tutorial: a real match with fixed results. The coach points at things and only they can be tapped.
const LEARNED='gridiron-learned';
const learned=()=>{try{return!!(localStorage.getItem(LEARNED)||localStorage.getItem('gridiron-record')||localStorage.getItem(SAVE))}catch{return true}};
function startLesson(){
  closeSheet();clearTimeout(autoTimer);const me=lesson={},id=++run;halt();hurry?.();
  M=tutorialMatch();V=M;dress();started=true;busy=false;held=false;tossing=false;picking=false;clash=null;lastPlay='';clock=PLAY_CLOCK;stamp='';
  $('pop').className='d';$('coin').className='off';enter();settle();draw();say('');
  const live=()=>lesson===me;
  const show=(text,at,button)=>{
    me.at=at;$('tip').innerHTML=`${Art.coach(side(M))}<p>${text}</p><div>${button==='Finish'?'':'<button data-skip>Skip tutorial</button>'}${button?`<button class="d" data-next>${button}</button>`:''}</div>`;
    $('tip').hidden=false;aim();
  };
  const wait=set=>new Promise(r=>set(v=>{if(live())r(v)}));
  teach({
    scene(name){halt();stage(M,name);V=M;settle();draw();say('')},
    say:(text,at,button='Next')=>wait(done=>{me.tap=null;show(text,at,button);me.next=done}),
    act:(text,at)=>wait(done=>{show(text,at);me.next=null;me.tap={at,done}}),
    played:()=>wait(done=>{me.played=done}),
    onResult(f){me.result=f}
  }).then(()=>{if(live())goHome()});
}
// Put the spotlight on the target and the coach where he doesn't cover it.
function aim(){
  if(!lesson||$('tip').hidden)return;
  const els=[lesson.at].flat().filter(Boolean).map(q=>document.querySelector(q)).filter(Boolean),r=els.map(e=>e.getBoundingClientRect()),tip=$('tip'),spot=$('spot'),h=innerHeight;
  if(!r.length){spot.style.cssText='left:50%;top:50%;width:0;height:0';tip.style.top=`${(h-tip.offsetHeight)/2}px`;return}
  const l=Math.max(4,Math.min(...r.map(x=>x.left))-6),t=Math.max(4,Math.min(...r.map(x=>x.top))-6),R=Math.min(innerWidth-4,Math.max(...r.map(x=>x.right))+6),b=Math.min(h-4,Math.max(...r.map(x=>x.bottom))+6);
  spot.style.cssText=`left:${l}px;top:${t}px;width:${R-l}px;height:${b-t}px`;
  const under=h-b>=tip.offsetHeight+16;tip.style.top=`${under?b+10:Math.max(8+(parseFloat(getComputedStyle($('game')).paddingTop)||0),t-tip.offsetHeight-10)}px`;
}
addEventListener('resize',aim);
document.addEventListener('click',e=>{
  if(!lesson)return;const hide=()=>{$('tip').hidden=true;$('spot').style.cssText='display:none'},stop=()=>{e.stopPropagation();e.preventDefault()};
  if(e.target.closest('[data-skip]')){stop();return goHome()}
  if(e.target.closest('[data-next]')){stop();const f=lesson.next;lesson.next=null;hide();return f?.()}
  const t=lesson.tap;if(t&&e.target.closest(t.at)){lesson.tap=null;hide();const go=()=>walking?setTimeout(go,60):t.done();return void setTimeout(go)}
  if($('game').contains(e.target)||e.target.closest('#tip'))stop();
},true);
function endLesson(){
  lesson=null;$('tip').hidden=true;$('spot').style.cssText='display:none';store(LEARNED,1);
  M=createMatch({teams:myTeams(),book:saved(),...load('gridiron-coaches',{oc:75,dc:75})});V=M;stamp='';
}

// --- home
const road=()=>load('gridiron-road',START);
let gained=null;
// Runs the moment the last snap is decided, so closing the app can't undo a result.
function record(win=M.you>M.rival,score=[M.you,M.rival]){
  const r=load('gridiron-record',{w:0,l:0,streak:0,last:null});
  r[win?'w':'l']++;r.streak=win?Math.max(0,r.streak)+1:Math.min(0,r.streak)-1;r.last=score;store('gridiron-record',r);
  gained=climb(road(),win);gained.win=win;store('gridiron-road',gained.road);
}
// how far along the current league you are
function progress(r){const i=leagueAt(r.best),l=LEAGUES[i],n=LEAGUES[i+1];return{i,l,n,left:n?n.at-r.trophies:0,rail:`<span class="rail"><i style="width:${n?Math.round((r.trophies-l.at)/(n.at-l.at)*100):100}%"></i></span>`}}
const have=n=>`<span class="have d">${Art.cup}${n}</span>`;
function gainCard(){
  const g=gained,p=progress(g.road);
  return`<div class="gain">${Art.shield(p.i)}<div><b class="d">${g.promoted!==null?`Welcome to ${p.l.name}!`:p.l.name}</b><div>${g.road.trophies} trophies${p.n?`, ${p.left} to ${p.n.name}`:''}</div></div><span class="change d ${g.change>0?'':'lost'}">${Art.cup}${g.change>0?'+':''}${g.change}</span>${p.rail}</div>`;
}
const NEW=['Everyone starts here','Tougher teams, smarter calls','Even matchups, they study your habits','Defenses disguise their coverage','The best of the best'];
function roadSheet(){
  const r=road(),at=leagueAt(r.best),p=progress(r),rec=load('gridiron-record',{w:0,l:0,streak:0,last:null}),n=Math.abs(rec.streak);
  sheet(`<div class="head"><h2>Trophy road</h2>${have(r.trophies)}</div>`,`<ul class="road">${LEAGUES.map((l,i)=>`<li class="${i===at?'here':i>at?'locked':''}">${Art.shield(i)}<div><b class="d">${l.name}</b>${i===at?(p.n?`${p.left} to ${p.n.name}`:'Top of the road')+p.rail:i<at?'Reached':NEW[i]}</div>${have(l.at)}</li>`).reverse().join('')}</ul>
  <p>A win is worth ${LEAGUES[at].win}. A loss costs ${LEAGUES[at].loss}, but you never drop out of a league you've reached.</p>
  <div class="tally"><div><b class="d">${rec.w}-${rec.l}</b>Record</div><div><b class="d">${n}</b>${rec.streak<0?'Losing streak':'Win streak'}</div><div><b class="d">${r.best}</b>Most trophies</div></div>`);
}
// --- finding an opponent
const screen=id=>{for(const s of['home','match','game'])$(s).hidden=s!==id};
const foe=()=>V?.foe?.mascot??'Rivals';
function dress(){const f=M.foe,kit=f?.kit??['#f0522b','#b03213','#ff8a63'],css=document.documentElement.style;Art.dress(kit,f?.mascot??'Rivals');css.setProperty('--foe',kit[0]);css.setProperty('--foedark',kit[1]);$('foe').textContent=f?.mascot??'Rivals';stamp=''}
async function findMatch(){
  const id=++run,r=road(),last=M.foe?.team;clearTimeout(autoTimer);halt();settle();started=false;busy=true;gained=null;
  const me=`<div class="me">${Art.portrait('QB').replace('<svg','<svg class="who"')}<h2 class="d">You</h2>${have(r.trophies)}<small>${LEAGUES[leagueAt(r.best)].name}</small></div>`;
  $('match').innerHTML=`<div class="them wait">${Art.ballIcon}<h2 class="d">Finding an opponent</h2><button class="d" data-cancel>Cancel</button></div>${me}<div class="vs d">VS</div>`;screen('match');
  await new Promise(done=>setTimeout(done,1200+Math.random()*1800));if(id!==run)return;
  const f=opponent(r,last);M.foe=f;V=M;dress();
  $('match').innerHTML=`<div class="them">${Art.portrait('QB','rival').replace('<svg','<svg class="who"')}<h2 class="d">${f.team}</h2><span>${f.handle}</span>${have(f.trophies)}<small>${LEANS.off[f.off]}, ${LEANS.def[f.def]}</small></div>${me}<div class="vs d">VS</div>`;
  await new Promise(done=>setTimeout(done,2600));if(id!==run)return;
  screen('game');start();
}
let paused=null;
function goHome(){
  // stop whatever is playing; the match itself is already resolved and saved
  ++run;clearTimeout(autoTimer);halt();hurry?.();closeSheet();
  if(lesson)endLesson();else if(started&&!tossing){if(!M.over&&(!busy||walking))keep()}
  started=false;busy=false;picking=false;clash=null;lastPlay='';tossing=false;$('coin').className='off';settle();
  paused=kept();const r=road(),p=progress(r);screen('home');
  $('road').innerHTML=`${Art.shield(p.i)}<b class="d">${p.l.name}</b>${have(r.trophies)}<span class="prog">${p.rail}<span>${p.n?`${p.left} to ${p.n.name}`:'Top of the road'}</span></span>`;
  $('play').innerHTML=paused?`Resume<small>${isOvertime(paused)?'Overtime':'Q'+quarter(paused)}, you ${paused.you}, ${paused.foe?.mascot??'rivals'} ${paused.rival}</small>`:'Play';
  $('fresh').hidden=!paused;$('fresh').textContent=paused?'Forfeit this game':'';sure=false;
}
const enter=()=>screen('game');
let sure=false;
function resume(){
  const team={oc:M.oc,dc:M.dc};M=paused;Object.assign(M,team);M.book=saved();const l=load(LINEUP,{});for(const k of['off','def'])applyLineup(M.teams.u[k].men,l[k]);V=M;dress();enter();started=true;held=!M.auto[side(M)];clock=PLAY_CLOCK;stamp='';draw();ready();
}
$('posterart').innerHTML=Art.poster();
$('play').onclick=()=>paused?resume():learned()?findMatch():startLesson();
// walking out on a game is a loss, so it asks first
$('fresh').onclick=()=>{
  if(!sure){sure=true;const r=road(),lost=r.trophies-climb(r,false).road.trophies;$('fresh').textContent=lost?`Lose ${lost} trophies? Tap again`:'Take the loss? Tap again';return}
  record(false,[paused.you,paused.rival]);try{localStorage.removeItem(SAVE)}catch{}gained=null;goHome();
};
$('road').onclick=()=>roadSheet();$('match').onclick=e=>{if(e.target.closest('[data-cancel]'))goHome()};
$('goteam').onclick=()=>teamSheet();$('gobook').onclick=()=>playbook();$('gohelp').onclick=()=>guide(0);
goHome();
window.__game={get M(){return M},get busy(){return busy},get clock(){return clock},set clock(x){clock=x}};
