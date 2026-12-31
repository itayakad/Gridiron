// Draws the match and plays back its events. All rules live in src/.
import * as Art from './art.js';
import {OFF,DEF,FORMS,effective,coachOdds,PLAY_CLOCK,AUDIBLE_COST} from '../src/rules.js';
import {NAME,COACH,PLAYS,playById,defaultBook,FAVORITES,SLOTS,SUBS,POSITION} from '../src/teams.js';
import {createMatch,side,rivalSide,unit,rivalUnit,player,plays,rating,canKick,canTrick,kickType,lineUp,snapBall,trickPlay,kick,askCoach,autoDecide,battles,coverage,numbers,lookOf,audible,canAudible,currentPlay,asCalled,clockExpired,quarter,gameClock,isOvertime,ASKS} from '../src/match.js';

const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const low=t=>NAME[t].toLowerCase(),last=n=>n.split(' ').pop();
const ONE={RUN:'a run',SHORT:'a short pass',MIDDLE:'a middle pass',LONG:'a long pass',ZONE:'zone coverage',BLITZ:'a blitz',ZBLITZ:'a zone blitz',MAN:'man coverage'};
const MANY={RUN:'runs',SHORT:'short passes',MIDDLE:'middle passes',LONG:'long passes'};
const BAR={RUN:'Run',SHORT:'Short',MIDDLE:'Middle',LONG:'Long',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Z-blitz',MAN:'Man'};
const ord=n=>['','1st','2nd','3rd','4th'][n],spot=y=>y===50?'midfield':y<50?`own ${y}`:`opp ${100-y}`;
// M is the live match. V is what the screen shows: during playback it stays at the moment before the snap.
const saved=()=>{try{const b=JSON.parse(localStorage.getItem('gridiron-playbook'));if(['off','def'].every(k=>Array.isArray(b[k])&&b[k].every(id=>playById(id)?.side===k)))return b}catch{}return defaultBook()};
const load=(k,d)=>{try{return{...d,...JSON.parse(localStorage.getItem(k))}}catch{return d}},store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const saveBook=()=>{try{localStorage.setItem('gridiron-playbook',JSON.stringify(M.book))}catch{}};
let M=createMatch({book:saved(),...load('gridiron-coaches',{oc:75,dc:75})}),V=M,started=false,busy=false,run=0,hurry=null,autoTimer=0,clock=PLAY_CLOCK,held=false,tossing=false,picking=false,clash=null,lastPlay='';

$('svg').innerHTML='<rect x="-400" y="-400" width="1190" height="800" fill="#0f2a4a"/><g id="stands">'+Art.stands()+'</g><g id="turf"></g><g id="far"></g><g id="farbars"></g><g id="links"></g><g id="near"></g><g id="bars"></g><g id="marks"></g>';
const onField=(sd,name)=>{const f=FORMS[sd][name];return SLOTS[sd].filter(s=>SUBS.includes(s)?s===f.in:s!==f.out)};

// --- drawing
// where each side's free safety stands: [yours, theirs]
const helps=()=>{const h=lookOf(V).help;return V.yourBall?['',h]:[V.step==='set'||busy?h:'deep','']};
// Ratings on jerseys. Before a call: every rival, soft spots in green and stars in red. After: your battles.
const tone=n=>n>=3?'up':n<=-3?'dn':'even';
function scoutThem(){
  const[,b]=helps();$('links').innerHTML='';
  $('marks').innerHTML=onField(rivalSide(V),V.rivalFormation).map(s=>{const n=Math.round(effective(player(rivalUnit(V),s)));return Art.badge('rival',rivalSide(V),s,b,n,n<=76?'up':n>=90?'dn':'even')}).join('');
}
function showBattles(legs){
  const[a,b]=helps();
  $('links').innerHTML=legs.map(l=>Art.link(side(V),l.you.slot,l.them.slot,a||b,tone(l.edge))).join('');
  $('marks').innerHTML=legs.map(l=>Art.badge('you',side(V),l.you.slot,a,l.you.n,tone(l.edge))+Art.badge('rival',rivalSide(V),l.them.slot,b,l.them.n,tone(l.edge))).join('');
}
const hideMarks=()=>{$('links').innerHTML=$('marks').innerHTML=''};
// On defense you don't know their play, so you see how your call covers everyone who can hurt you.
const threats=()=>{const c=currentPlay(V);return[...battles(V,{type:'MIDDLE',key:onField('off',V.rivalFormation).filter(k=>/^(WR|TE)/.test(k))},c),...battles(V,{type:'RUN',key:['RB']},c)]};
let stamp='';
function drawTeams(){
  const [a,b]=helps(),id=[side(V),V.formation,V.rivalFormation,a,b].join();if(id===stamp)return;stamp=id;
  $('far').innerHTML=Art.players('rival',rivalSide(V),onField(rivalSide(V),V.rivalFormation),b);
  $('near').innerHTML=Art.players('you',side(V),onField(side(V),V.formation),a);
}
// a bar appears only when it matters: a tiring player, or one of the key players on this play
function drawBars(mine=[],theirs=[]){
  const draw=(team,u,sd,f,key)=>onField(sd,f).map(s=>player(u,s)).filter(p=>p.energy<65||key.includes(p.slot)).map(p=>Art.bar(team,sd,p.slot,p.energy,helps()[team==='you'?0:1])).join('');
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
const where=h=>({deep:'Safety deep',box:'Safety up front'})[h]??`Safety over ${last(player(M.teams.u.off,h==='left'?'WR1':'WR2').name)}`;
const does=p=>p.side==='off'?NAME[p.type]:({deep:`${BAR[p.type]}, deep`,box:`${BAR[p.type]}, front`})[p.help]??`${BAR[p.type]}, ${last(player(M.teams.r.off,p.help==='left'?'WR1':'WR2').name)}`;
function draw(){
  $('you').textContent=V.you;$('rival').textContent=V.rival;
  if(started){
    $('down').textContent=V.over?'Final':`${ord(V.down)} and ${V.yard+V.dist>=100?'goal':V.dist}`;
    $('drive').textContent=V.over?(V.quarters.length>4?'After overtime':'After four quarters'):`${isOvertime(V)?'Overtime':`Q${quarter(V)}  ${gameClock(V)}`}, ${V.yourBall?'offense':'defense'}`;
    if(tossing){$('down').textContent='Coin toss';$('drive').textContent='Winner gets the ball first'}
    $('look').innerHTML=V.over||tossing?'':`<b class="d">${V.rivalFormation} ${V.yourBall?'defense':'offense'}</b>${V.yourBall?where(lookOf(V).help):''}`;
  }
  $('help').hidden=V.over;
  drawTeams();drawBars();if(!started||tossing||V.over||busy)hideMarks();else if(V.step==='call')scoutThem();
  drawBall();drawMain();drawBar();drawClock();
}
function drawMain(){
  const el=$('main');el.className='';
  if(tossing){el.innerHTML=['Heads','Tails'].map(c=>`<button class="big call d" data-call="${c}" ${tossing==='ask'?'':'disabled'}>${c}</button>`).join('');return}
  if(!started||clash)return;
  if(V.over){
    el.innerHTML=`<button class="big d again" id="go">Play again</button><button class="big d leave" id="leave">Home</button>${boxScore()}<ul class="facts">${[[V.stats.yards,'yards gained'],[V.stats.mismatches,'mismatches found']].map(([a,b])=>`<li><span class="d">${a}</span>${b}</li>`).join('')}</ul>`;return;
  }
  if(picking){
    el.innerHTML=Object.entries(FORMS[side(V)]).map(([n,f])=>`<button class="form" data-form="${n}" ${V.step==='set'&&n===V.formation?'disabled':''}>${Art.diagram(side(V),onField(side(V),n))}<span class="d">${n}</span>${f.tip}</button>`).join('')+'<button class="keep" data-keep>Never mind</button>';return;
  }
  const off=busy||V.auto[side(V)],u=unit(V);
  if(off)el.className='wait';
  el.innerHTML=plays(V).map(p=>{
    const legs=p.key.map(k=>player(u,k)),on=V.play===p.id&&(busy||V.step==='set');
    return`<button class="play ${V.advice?.id===p.id?'tip':''} ${on?'called':''}" data-play="${p.id}" style="--t:var(--${p.type})" ${off?'disabled':''} aria-label="${p.name}, ${low(p.type)} from ${p.formation}. ${on?'Tap to snap. ':''}${legs.map(x=>`${POSITION[x.pos]} ${Math.round(x.energy)} percent energy`).join(', ')}"><b class="d">${p.name}</b><span>${does(p)}</span>${energyLegs(legs)}</button>`}).join('')
   +Array.from({length:FAVORITES-V.book[side(V)].length},()=>`<button class="play empty" data-all ${off?'disabled':''} aria-label="Add a favorite">+</button>`).join('');
}
// Your call against theirs, the three battles that decided it, and where the snap landed.
const reason=(l,type)=>{if(!l.why)return'';const g=l.why.good;return{job:'Mismatch',front:g?'Extra man up front':'Outnumbered',help:g===V.yourBall?'No safety help':'Safety helps',call:`${BAR[type]} ${g===V.yourBall?'backfires':'works'}`,key:g?'Ready for it':'Waiting for it'}[l.why.reason]};
function clashPanel(e){
  const card=(who,name,type,form)=>`<div class="call ${who}"><small>${who==='mine'?'You':'Rivals'}</small><b class="d">${name}</b><span>${NAME[type]}, ${form}</span></div>`,d=V.yourBall?e.rivalType:e.playType;
  return`<div class="clash"><div class="vs">${card('mine',e.play,e.playType,e.formations[0])}${card('yours late',e.rivalPlay,e.rivalType,e.formations[1])}</div>
  <div class="legs3 late">${e.legs.map(l=>`<div class="${tone(l.edge)}"><span>${last(l.you.name)}</span><b class="d">${l.you.n}</b><small>${reason(l,d)}</small><b class="d">${l.them.n}</b><span>${last(l.them.name)}</span></div>`).join('')}</div>
  <div class="odds late"><div class="track"><i style="width:${(e.chance*100).toFixed(1)}%"></i><u></u></div><span>${Math.round(e.chance*100)}% to win the snap</span></div>
  <div class="result d"></div></div>`;
}
const outcome=(t,k)=>{const r=document.querySelector('.result');if(r){r.textContent=t;r.className='result d on '+(k?'up':'dn')}};
function boxScore(){
  const row=(name,i,total)=>`<tr><th>${name}</th>${V.quarters.map(q=>`<td>${q[i]}</td>`).join('')}<td class="d">${total}</td></tr>`;
  return`<table class="box"><tr><th></th>${V.quarters.map((_,i)=>`<th>${i<4?'Q'+(i+1):'OT'}</th>`).join('')}<th>Final</th></tr>${row('You',0,V.you)}${row('Rivals',1,V.rival)}</table>`;
}
const energyLegs=l=>`<span class="legs">${l.map(x=>`<u style="--e:${Math.max(8,x.energy)}%;--c:${x.energy<35?'#ff5a3c':x.energy<65?'#ffd23c':'#8ff0ae'}"></u>`).join('')}</span>`;
// --- play clock: runs only while you are deciding
const ticking=()=>started&&!busy&&!held&&!V.over&&!V.auto[side(V)]&&!($('sheet').open&&!browsing)&&!document.hidden;
function drawClock(){
  const live=started&&!tossing&&!V.over&&!V.auto[side(V)],el=$('clock'),low=clock<=5;
  el.hidden=!live;el.textContent=Math.ceil(clock);el.style.setProperty('--p',clock/PLAY_CLOCK*100+'%');el.classList.toggle('low',low&&ticking());
  const a=$('audible');a.hidden=!live||busy||picking;a.disabled=clock<=AUDIBLE_COST||!canAudible(V);a.lastChild.textContent=V.audibled?'used':'5 seconds';
  $('all').hidden=!live||busy||picking;
  const k=$('kick');k.hidden=!live||busy||picking||!canKick(V);k.innerHTML=kickType(V)==='PUNT'?'<span class="d">Punt</span>':`<span class="d">Kick</span>${117-V.yard} yards`;
  const s=$('sheetclock');if(s)s.textContent=Math.ceil(clock);
}
let before=performance.now();
setInterval(()=>{
  const now=performance.now(),dt=Math.min(.25,(now-before)/1000);before=now;
  if(!ticking())return;
  clock=Math.max(0,clock-dt);
  if(clock<=0&&picking){picking=false;drawMain()}
  if(clock<=0&&M.step==='set')return snapNow();
  if(clock<=0){drawClock();held=true;closeSheet();return play(()=>clockExpired(M))}
  drawClock();
},100);

function drawBar(){
  if(!started||V.over||tossing){$('bar').innerHTML='';return}
  const a=V.auto[side(V)],full=V.momentum>=100,asks=V.asks[side(V)],who=V.yourBall?'OC':'DC';
  const set=V.step==='set'&&!busy&&!a&&!picking;
  $('bar').innerHTML=(full?`<button id="trick" class="d" ${busy||a||!canTrick(V)?'disabled':''}>${V.yourBall?'Trick play!':'All-out blitz!'}</button>`:set?'':`<div id="mo">Momentum<div><i style="width:${V.momentum}%"></i></div></div>`)+`
  ${set?'<button id="snap" class="d">Snap the ball</button>':`<button id="ask" ${busy||a||picking||V.step==='set'||V.advice||!asks?'disabled':''} aria-label="Ask your ${who}, ${asks} left">Ask ${who}<span class="pips">${Array.from({length:ASKS},(_,i)=>`<i class="${i<asks?'on':''}"></i>`).join('')}</span></button>`}
  <button id="auto" class="${a?'on':''}" role="switch" aria-checked="${a}" aria-label="Auto ${V.yourBall?'offense':'defense'}">Auto<span class="sw"></span></button>`;
}

// --- pacing
const watching=()=>V.auto[side(V)]; // auto plays run at double speed
const pause=ms=>new Promise(r=>{const t=setTimeout(done,watching()?ms*.5:ms);function done(){clearTimeout(t);hurry=null;r()}hurry=done});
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
    say(V.yourBall?'What did they call?':'What are they running?');await pause(500);if(id!==run)return;
    show('.call');mark('rival',theirs,'key');say(`${V.yourBall?"They're in":'They call'} ${ONE[e.rivalType]}!`);await pause(600);if(id!==run)return;
    show('.legs3');showBattles(e.legs);say(e.numbers?`${V.yourBall?`${e.numbers[0]} blockers against ${e.numbers[1]} up front.`:`${e.numbers[1]} up front against ${e.numbers[0]} blockers.`}`:'Here are the battles.');
    if(Math.abs(e.edge)>=4)pop(e.edge>0?'Mismatch!':'Bad spot',e.edge>0?'good':'bad');await pause(1000);if(id!==run)return;
    show('.odds');await pause(250);if(id!==run)return;
    el.querySelector('.track u').style.left=`${Math.max(2,Math.min(98,e.roll*100))}%`;await pause(800)},
  async DELAY(e){settle();drawBall(e.yard);pop('Delay of game','bad');say(`Too slow. ${e.yards} yards back, same down.`);await pause(1300)},
  async RUSHED(e){pop('Too slow!','bad');say(`The clock runs out. Your coach rushes in ${e.play}.`);await pause(1000)},
  async TRICK(e){mine=e.slots;theirs=[];mark('you',mine,'key');pop(e.play+'!','good');say(V.yourBall?'Nobody saw this coming...':'Everyone is coming after the quarterback!');await pause(1200)},
  async GAIN(e){
    hideMarks();mark('you',mine,'lunge');mark('rival',theirs,'lunge');await pause(230);
    clear('lunge');mark(e.youWon?'rival':'you',e.youWon?theirs:mine,'down');drawBall(e.yard);
    const n=e.yards,text=e.incomplete?'Incomplete':n>0?`${n} yard${n>1?'s':''}`:n===0?'No gain':`Loss of ${-n}`;
    outcome(`${e.youWon?'You win':'They win'}: ${text.toLowerCase()}`,e.youWon);
    const key=clash&&[...clash.legs].sort((a,b)=>e.youWon?b.edge-a.edge:a.edge-b.edge)[0];
    if(key){const w=e.youWon?key.you:key.them,l=e.youWon?key.them:key.you,by=e.youWon?key.edge:-key.edge;lastPlay=`${clash.play}: ${text.toLowerCase()}. ${by>0?`${last(w.name)} beat ${last(l.name)}.`:`${last(w.name)} won it against the odds.`}`}
    pop(e.incomplete?'Incomplete':n>0?`+${n}`:n===0?'No gain':`${n}`,e.youWon?'good':'bad');
    say(e.incomplete?'The pass falls incomplete.':n>=20?`${e.runner} breaks free for ${n} yards!`:n>0?`${e.runner} picks up ${n}.`:n===0?`${e.stopper} stuffs it.`:`${e.stopper} drops the play for a loss of ${-n}.`);
    await pause(clash?1500:1000)},
  async FIRST_DOWN(){say('First down!');await pause(400)},
  async DOWNS(){pop('Stopped!');say('Turnover on downs.');await pause(1000)},
  async TURNOVER(e){hideMarks();outcome(e.kind==='INT'?'Intercepted!':'Fumble!',e.yoursNow);pop(e.kind==='INT'?'Picked off!':'Fumble!',e.yoursNow?'good':'bad');say(e.returned?`${e.by} takes it all the way back!`:e.kind==='INT'?`${e.by} intercepts it.`:`${e.by} falls on the ball.`);await pause(1300)},
  async FIELD_GOAL(e){clash=null;settle();say(`${e.by==='you'?'You line':'Rivals line'} up a ${e.distance}-yard field goal...`);await pause(1100);if(!e.good){pop('No good!',e.by==='you'?'bad':'good');say('It drifts wide.');await pause(1000)}},
  async PUNT(e){settle();say(e.by==='you'?'You punt it away.':'Rivals punt it away.');await pause(900)},
  async SCORE(e){const you=e.by==='you';clear('down','key');document.querySelectorAll('.p.'+e.by).forEach(x=>x.classList.add('joy'));celebrate(you);
    $('you').textContent=e.you;$('rival').textContent=e.rival;pop(HOW[e.how],you?'good':'bad');say(`${e.points} points for ${you?'you':'the rivals'}.`);await pause(1800)},
  async NEW_DRIVE(e){V=M;clash=null;lastPlay='';settle();draw();if(e.firstOvertime){pop('Overtime!');say('All tied up. Overtime starts at midfield.');await pause(1200)}
    else if(e.halftime){pop('Halftime');say(`${V.you} to ${V.rival} at the half. Everyone gets a rest.`);await pause(1700)}
    else if(e.quarter){pop(`${ord(e.quarter)} quarter`);await pause(900)}
    say(e.yourBall?`Your ball at ${spot(e.yard)}. Offense, take the field!`:`Time to defend. Rivals start at ${spot(100-e.yard)}.`);await pause(1000)},
  async FINAL(e){V=M;clash=null;settle();draw();if(e.win)document.querySelectorAll('.p.you').forEach(x=>x.classList.add('joy'));celebrate(e.win);pop(e.win?'You win!':'You lose',e.win?'good':'bad');say(e.win?`You beat the rivals ${V.you} to ${V.rival}.`:`The rivals beat you ${V.rival} to ${V.you}.`)}
};
async function play(act){
  clearTimeout(autoTimer);const id=++run;clash=null;V=structuredClone(M);const events=act();
  if(events.some(e=>e.type==='RUSHED')){V.formation=M.formation;V.rivalFormation=M.rivalFormation;V.play=M.play}
  busy=true;picking=false;drawMain();drawBar();drawClock();
  for(const e of events){await SHOW[e.type](e);if(id!==run)return}
  V=M;busy=false;clash=null;clock=PLAY_CLOCK;if(V.over){keep();record();drawMain();drawBar();drawClock();return}
  settle();draw();ready();
}
// First tap lines up and shows the battles. Tap the same play again, or Snap, to run it. Changing your mind is free.
function callIt(id){
  if(busy)return;if(M.step==='set'&&M.play===id&&!browsing)return snapNow();
  const e=lineUp(M,id)[0];if(!e)return;
  closeSheet();V=M;settle();draw();preview();
}
function preview(lead=''){
  const p=currentPlay(M);mark('you',p.key,'key');
  if(!M.yourBall){
    const c=coverage(M,p),bad=c.at(-1);showBattles(threats());
    return say(`${lead}Stops ${MANY[c[0][0]]}. Weak against ${MANY[bad[0]]}.`);
  }
  const legs=battles(M);showBattles(legs);const l=[...legs].sort((a,b)=>b.edge-a.edge),top=l[0],low=l.at(-1),[us,them]=numbers(p.formation,lookOf(M));
  say(lead+(p.type==='RUN'?`${us} v ${them} up front. `:'')+(top.edge>=3?`${last(top.you.name)} beats ${last(top.them.name)}. `:'No clear edge. ')+(low.edge<=-3?`${last(low.you.name)} can't handle ${last(low.them.name)}.`:''));
}
const snapNow=()=>{if(!busy&&M.step==='set')play(()=>snapBall(M))};
// Audible: open the formation picker. The snap waits, but the play clock does not.
function pickFormation(){
  if(busy||picking||clock<=AUDIBLE_COST||!canAudible(M))return;
  picking=true;drawMain();drawBar();drawClock();say(M.step==='set'?`Keep ${currentPlay(M).name}, new look. Which formation?`:'Line up first. Which formation?');
}
function changeIt(name){
  const e=audible(M,name)[0];if(!e)return;
  picking=false;clock-=AUDIBLE_COST;V=M;settle();draw();const p=currentPlay(M);
  if(p){if(e.caught)pop('Caught them!','good');return preview(e.caught?`Stuck in ${M.rivalFormation}! `:M.yourBall?`They switch to ${M.rivalFormation}. `:'')}
  say(M.yourBall?`They answer with ${M.rivalFormation}. Call a play.`:`${name} against their ${M.rivalFormation}.`);
}
function speak(){const a=M.advice;say(a.because?`${last(a.because.you.name)} can win against ${last(a.because.them.name)}. Try ${a.name}.`:`Expect ${ONE[a.expects]}. Try ${a.name}.`,true)}
// Phones close apps in the background, so the match is saved before every snap.
const SAVE='gridiron-match';
const keep=()=>{try{M.over?localStorage.removeItem(SAVE):localStorage.setItem(SAVE,JSON.stringify(M))}catch{}};
const kept=()=>{try{const m=JSON.parse(localStorage.getItem(SAVE));return m?.version===M.version&&!m.over&&m.step==='call'?m:null}catch{return null}};
// your turn, or the coordinator's
function ready(){
  if(M.step==='call')keep();
  if(M.auto[side(M)])return M.step==='set'?snapNow():coachPlays();
  if(held)return say('The clock is stopped. Tap anything when you are ready.');
  say(canKick(M)?'Kick or go?':canTrick(M)?`Momentum is yours. ${M.yourBall?'Trick play':'All-out blitz'}?`:lastPlay||(M.yourBall?'Green is a soft spot. Tap a play.':`Rivals come out in ${M.rivalFormation}. Tap a call.`));
}
function coachPlays(){
  const id=run,d=autoDecide(M);
  if(d.act==='kick')return play(()=>kick(M));
  if(d.act==='trick')return play(()=>trickPlay(M));
  lineUp(M,d.id);V=M;settle();draw();preview();
  say(`Coach ${last(COACH[side(M)])} calls ${playById(d.id).name}.`,true);
  autoTimer=setTimeout(()=>{if(id===run&&!busy)play(()=>snapBall(M))},calm?300:900);
}
function start(){
  clearTimeout(autoTimer);++run;busy=true;started=true;tossing='ask';M=createMatch({oc:M.oc,dc:M.dc,auto:M.auto,book:M.book,first:true});V=M;settle();
  $('pop').className='d';$('coin').className='d';$('coin').textContent='?';draw();say('Call it in the air.');
}
async function toss(call){
  if(tossing!=='ask')return;const id=++run,won=Math.random()<.5,face=won?call:call==='Heads'?'Tails':'Heads';
  tossing='air';drawMain();document.querySelectorAll('[data-call]').forEach(b=>b.classList.toggle('not',b.dataset.call!==call));$('coin').className='d flip';say(`${call}...`);await pause(1100);if(id!==run)return;
  $('coin').className='d';$('coin').textContent=face[0];
  say(won?`${face}! You get the ball first.`:`${face}. Rivals get it first, and you open the second half.`);await pause(1500);if(id!==run)return;
  $('coin').className='off';tossing=false;kickOff(won);
}
async function kickOff(first){
  clearTimeout(autoTimer);clash=null;lastPlay='';M=createMatch({oc:M.oc,dc:M.dc,auto:M.auto,book:M.book,first});V=M;started=true;settle();clock=PLAY_CLOCK;held=false;const id=++run;busy=true;draw();
  pop('Game time!','good');say(M.yourBall?`Your ball at ${spot(M.yard)}.`:`Defense, you're up. Rivals start at ${spot(100-M.yard)}.`);await pause(1300);if(id!==run)return;
  busy=false;draw();ready();
}

// --- guide
function guide(){
  browsing=false;const inGame=started&&!M.over;
  $('sheet').innerHTML=`${inGame?`<h2>Paused</h2><div class="pause"><button class="d" data-close>Keep playing</button><button class="d" data-home>Save and go home</button></div>`:''}<h2>${inGame?'How to win':'How to play'}</h2>
  <p><b>Battles:</b> every play is three of your players, each against whoever lines up across from him. Win those and you probably win the snap.</p>
  <p><b>Read them:</b> the numbers on their jerseys are ratings. Green is a soft spot to attack. Red is a star to avoid.</p>
  <p><b>Tap a play</b> to line up and see its battles. Try as many as you like. <b>Tap it again</b> to snap.</p>
  <p><b>Formations:</b> a linebacker can't keep up with a receiver. A cornerback can't stop a big tight end's block. More blockers than defenders up front helps a run.</p>
  <p><b>Their safety</b> is the tell. Up front, he stops the run but leaves deep passes open. Over a receiver, he doubles that side and leaves the other alone.</p>
  <p><b>The surprise:</b> you never see their actual call. A blitz overwhelms your line but leaves receivers alone. Zone covers receivers but gives your passer time. Man follows everyone. A zone blitz stuffs runs but gives up short passes.</p>
  <p><b>They study you.</b> Lean on one play or one player and they prepare for it. Use that to set up something else.</p>
  <p><b>Defense:</b> your calls work the same way. Pick who your safety helps and which weakness you can live with.</p>
  <p><b>Plays:</b> your nine favorites sit on the grid. <b>All plays</b> has the other 15. Pick favorites that use your best players.</p>
  <p><b>Quarters:</b> each team gets one drive per quarter. Whoever loses the coin toss gets the ball first after halftime. A tie goes to overtime.</p>
  <p><b>Play clock:</b> you get ${PLAY_CLOCK} seconds a snap. Run out on offense and it costs 5 yards. On defense, your coach rushes in a call.</p>
  <p><b>Audible:</b> once per snap, any time before the ball is snapped, spend ${AUDIBLE_COST} seconds to switch formation. Do it after lining up and your play stays, but the defense is often stuck with its answer to your first look.</p>
  <p><b>Stamina:</b> the three bars on a play are its key players. They tire when used, more when they lose, and recover when rested. Tired players lose rating points, so you can wear a defender down. Halftime gives everyone a real rest. Rivals tire too.</p>
  <p><b>Ask OC, Ask DC:</b> three questions a game for each coordinator.</p>
  <p><b>Momentum</b> fills with mismatches and big plays. Full means one trick play: huge upside, real risk.</p>
  <p><b>Auto</b> hands this side of the ball to your coordinator. Offense and defense switch separately.</p>${inGame?'':'<button class="close d" data-close>Done</button>'}`;
  if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0;
}
let squad='off';
function teamSheet(k=squad){
  squad=k;browsing=false;const u=M.teams.u[k],v=k==='off'?M.oc:M.dc,y=$('sheet').open?$('sheet').scrollTop:0;
  const starters=u.men.filter(p=>!SUBS.includes(p.slot)),subs=u.men.filter(p=>SUBS.includes(p.slot)),avg=Math.round(starters.reduce((a,p)=>a+p.ovr,0)/starters.length);
  const card=p=>`<div>${Art.portrait(p.slot)}<span class="d">${p.ovr}</span> ${p.pos}<br>${p.name}</div>`;
  $('sheet').innerHTML=`<div class="head"><h2>Your team</h2><span class="ovr d">${avg}</span></div>
  <div class="tabs">${['off','def'].map(x=>`<button class="d" data-squad="${x}" aria-pressed="${x===k}">${x==='off'?'Offense':'Defense'}</button>`).join('')}</div>
  <div class="oc">${Art.coach(k)}<span><b>${COACH[k]}</b>Right call ${Math.round(coachOdds(v).best*100)}% of the time</span><div>${[55,75,95].map(n=>`<button class="d" data-coach="${k}" data-v="${n}" aria-label="Rating ${n}" aria-pressed="${n===v}">${n}</button>`).join('')}</div></div>
  <h3>Starters</h3><div class="men">${starters.map(card).join('')}</div>
  <h3>Formation subs</h3><div class="men">${subs.map(card).join('')}</div><button class="close d" data-close>Done</button>`;
  if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=y;
}

// Every play, grouped by type. During a snap the clock keeps running and tapping a play calls it.
let browsing=false,shelf='off';
const closeSheet=()=>{if($('sheet').open)$('sheet').close();browsing=false};
function playbook(sd=shelf,note=''){
  const live=started&&!busy&&!M.over&&!V.auto[side(M)];if(live)sd=side(M);
  shelf=sd;browsing=live;const u=M.teams.u[sd],fav=M.book[sd],y=$('sheet').open?$('sheet').scrollTop:0;
  $('sheet').innerHTML=`<div class="head"><h2>${live?'All plays':'Your playbook'}</h2>${live?`<span id="sheetclock" class="d">${Math.ceil(clock)}</span>`:''}</div>
  ${live?'':`<div class="tabs">${['off','def'].map(k=>`<button class="d" data-shelf="${k}" aria-pressed="${k===sd}">${k==='off'?'Offense':'Defense'}</button>`).join('')}</div>`}
  <p class="count">${note||`${fav.length} of ${FAVORITES} favorites. Tap a star to change them${live?', or a play to call it':''}.`}</p>
  ${(sd==='off'?OFF:DEF).map(t=>`<h3>${NAME[t]}</h3><div class="shelf">${PLAYS.filter(p=>p.side===sd&&p.type===t).map(p=>live?asCalled(M,p):p).map(p=>`<div style="--t:var(--${t})"><button class="pick" data-pick="${p.id}" ${live?'':'disabled'}><b class="d">${p.name}</b><span>${p.formation}, ${rating(u,p)}${sd==='def'?`<br>${does(p).split(', ')[1]}`:''}</span>${energyLegs(p.key.map(k=>player(u,k)))}</button><button class="star" data-star="${p.id}" aria-pressed="${fav.includes(p.id)}" aria-label="Favorite ${p.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.900 6.200 6.700.8-5 4.600 1.400 6.700-6-3.400-6 3.400 1.400-6.700-5-4.600 6.700-.8z"/></svg></button></div>`).join('')}</div>`).join('')}<button class="close d" data-close>Done</button>`;
  if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=y;
}
function star(id){
  const l=M.book[shelf],has=l.includes(id);
  if(!has&&l.length>=FAVORITES)return playbook(shelf,`<b>All ${FAVORITES} spots are taken.</b> Unstar one first.`);
  const next=has?l.filter(x=>x!==id):[...l,id];
  M.book[shelf]=PLAYS.filter(p=>next.includes(p.id)).map(p=>p.id); // keep the grid grouped by type
  V.book=M.book;saveBook();playbook(shelf);if(!busy)drawMain();
}

// --- input
$('main').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='go')return start();if(b.id==='leave')return goHome();if(b.dataset.call)return toss(b.dataset.call);if(busy&&!M.over)return;
  if('all' in b.dataset)return playbook();
  if(b.dataset.form)return changeIt(b.dataset.form);
  if('keep' in b.dataset){picking=false;draw();const p=currentPlay(M);if(p)preview();else ready();return}
  callIt(b.dataset.play)};
$('kick').onclick=()=>{if(!busy)play(()=>kick(M))};
$('all').onclick=()=>playbook();
$('bar').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='snap')return snapNow();
  if(b.id==='trick')return play(()=>trickPlay(M));
  if(b.id==='ask'){if(!busy&&askCoach(M)){V=M;draw();speak()}return}
  // auto applies to whichever side is on screen, even mid-play
  const k=side(V),on=!V.auto[k];M.auto[k]=on;V.auto[k]=on;picking=false;if(!busy)clock=Math.max(clock,AUDIBLE_COST+3);drawBar();drawClock();
  if(!busy){clearTimeout(autoTimer);drawMain();ready()}};
$('audible').onclick=pickFormation;
// after running out, the clock waits until you are back
addEventListener('pointerdown',()=>{if(held&&!busy){held=false;ready()}},true);
$('talk').onclick=$('svg').onclick=()=>{if(busy)hurry?.()};
$('help').onclick=guide;
$('sheet').onclick=e=>{const c=e.target.closest('[data-coach]');
  if(c){const y=$('sheet').scrollTop;M[c.dataset.coach==='off'?'oc':'dc']=+c.dataset.v;store('gridiron-coaches',{oc:M.oc,dc:M.dc});teamSheet();$('sheet').scrollTop=y}
  else if(e.target.closest('[data-squad]')){teamSheet(e.target.closest('[data-squad]').dataset.squad);$('sheet').scrollTop=0}
  else if(e.target.closest('[data-home]'))goHome();
  else if(e.target.closest('[data-star]'))star(e.target.closest('[data-star]').dataset.star);
  else if(e.target.closest('[data-shelf]'))playbook(e.target.closest('[data-shelf]').dataset.shelf);
  else if(e.target.closest('[data-pick]'))callIt(e.target.closest('[data-pick]').dataset.pick);
  else if(e.target.closest('[data-close]')||e.target===$('sheet'))closeSheet()};
$('sheet').addEventListener('close',()=>{browsing=false});

// --- home
function record(){
  const r=load('gridiron-record',{w:0,l:0,streak:0,last:null}),win=M.you>M.rival;
  r[win?'w':'l']++;r.streak=win?Math.max(0,r.streak)+1:Math.min(0,r.streak)-1;r.last=[M.you,M.rival];store('gridiron-record',r);
}
let paused=null;
function goHome(){
  // stop whatever is playing; the match itself is already resolved and saved
  ++run;clearTimeout(autoTimer);hurry?.();closeSheet();
  if(started&&!tossing){if(M.over){if(busy){keep();record()}}else if(M.step==='call')keep()}
  started=false;busy=false;picking=false;clash=null;lastPlay='';tossing=false;$('coin').className='off';settle();$('game').hidden=true;$('home').hidden=false;
  paused=kept();const r=load('gridiron-record',{w:0,l:0,streak:0,last:null}),n=Math.abs(r.streak);
  $('record').innerHTML=r.w+r.l?`<div><b class="d">${r.w}-${r.l}</b>Record</div><div><b class="d">${n}</b>${r.streak>0?'Win streak':'Losing streak'}</div><div><b class="d">${r.last[0]}-${r.last[1]}</b>Last game, ${r.last[0]>r.last[1]?'won':'lost'}</div>`:'<p>Read the rival. Call the play. Win the snap.</p>';
  $('play').innerHTML=paused?`Resume<small>${isOvertime(paused)?'Overtime':'Q'+quarter(paused)}, you ${paused.you}, rivals ${paused.rival}</small>`:'Play';$('fresh').hidden=!paused;
}
const enter=()=>{$('home').hidden=true;$('game').hidden=false};
function resume(){
  const team={oc:M.oc,dc:M.dc};M=paused;Object.assign(M,team);M.book=saved();V=M;enter();started=true;held=!M.auto[side(M)];clock=PLAY_CLOCK;stamp='';draw();ready();
}
$('posterart').innerHTML=Art.poster();
$('play').onclick=()=>paused?resume():(enter(),start());
$('fresh').onclick=()=>{try{localStorage.removeItem(SAVE)}catch{}enter();start()};
$('goteam').onclick=()=>teamSheet();$('gobook').onclick=()=>playbook();$('gohelp').onclick=guide;
goHome();
window.__game={get M(){return M},get busy(){return busy},get clock(){return clock},set clock(x){clock=x}};
