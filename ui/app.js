// Draws the match and plays back its events. All rules live in src/.
import * as Art from './art.js';
import {OFF,DEF,CHART,FORMS,coachOdds,PLAY_CLOCK,AUDIBLE_COST} from '../src/rules.js';
import {NAME,COACH,BOOK} from '../src/teams.js';
import {createMatch,side,rivalSide,unit,rivalUnit,player,plays,rating,beats,canKick,canTrick,kickType,chooseFormation,callPlay,trickPlay,kick,askCoach,autoDecide,audible,canAudible,clockExpired,REGULATION,ASKS} from '../src/match.js';

const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const low=t=>NAME[t].toLowerCase(),last=n=>n.split(' ').pop();
const ONE={RUN:'a run',SHORT:'a short pass',MIDDLE:'a middle pass',LONG:'a long pass',ZONE:'zone coverage',BLITZ:'a blitz',ZBLITZ:'a zone blitz',MAN:'man coverage'};
const MANY={RUN:'runs',SHORT:'short passes',MIDDLE:'middle passes',LONG:'long passes',ZONE:'zone coverage',BLITZ:'blitzes',ZBLITZ:'zone blitzes',MAN:'man coverage'};
const TIPS={Heavy:'Run power',Base:'Balanced',Spread:'Pass speed',Stacked:'Stop runs',Nickel:'Stop passes'};
const ord=n=>['','1st','2nd','3rd','4th'][n],spot=y=>y===50?'midfield':y<50?`own ${y}`:`opp ${100-y}`;
// M is the live match. V is what the screen shows: during playback it stays at the moment before the snap.
let M=createMatch(),V=M,started=false,busy=false,run=0,hurry=null,called=-1,autoTimer=0,clock=PLAY_CLOCK,held=false;

$('svg').innerHTML=Art.stadium()+'<rect x="-300" y="226" width="990" height="4" fill="#5fb6ff"/><g id="marker"><rect x="-300" width="990" height="4" fill="#ffd23c"/></g><g id="far"></g><g id="farbars"></g><g id="near"></g><g id="bars"></g>';
const BENCH=['TE2','WR2','NCB','DT2'];
const LINEUP={off:['T','G','C','TE','WR','QB','RB','TE2','WR2'],def:['EDGE','DT','WLB','MLB','CB1','CB2','FS','NCB','DT2']};
const onField=(sd,name)=>{const f=FORMS[sd][name];return LINEUP[sd].filter(s=>BENCH.includes(s)?s===f.in:s!==f.out)};

// --- drawing
let stamp='';
function drawTeams(){
  const id=[side(V),V.formation,V.rivalFormation].join();if(id===stamp)return;stamp=id;
  $('far').innerHTML=Art.players('rival',rivalSide(V),onField(rivalSide(V),V.rivalFormation));
  $('near').innerHTML=Art.players('you',side(V),onField(side(V),V.formation));
}
// a bar appears only when it matters: a tiring player, or one of the key players on this play
function drawBars(mine=[],theirs=[]){
  const draw=(team,u,sd,f,key)=>onField(sd,f).map(s=>player(u,s)).filter(p=>p.energy<65||key.includes(p.slot)).map(p=>Art.bar(team,sd,p.slot,p.energy)).join('');
  $('bars').innerHTML=draw('you',unit(V),side(V),V.formation,mine);
  $('farbars').innerHTML=draw('rival',rivalUnit(V),rivalSide(V),V.rivalFormation,theirs);
}
const mark=(team,slots,cls)=>document.querySelectorAll('.p.'+team).forEach(e=>e.classList.toggle(cls,slots.includes(e.dataset.s)));
const clear=(...c)=>document.querySelectorAll('.p').forEach(e=>e.classList.remove(...c));
function drawBall(yard=V.yard){
  const x=y=>(V.yourBall?y:100-y)+'%';
  $('ball').style.left=x(Math.max(0,yard));$('line').style.left=x(Math.min(100,V.yard+V.dist));
  $('marker').setAttribute('transform',`translate(0 ${226+(V.yourBall?-1:1)*Math.min(V.dist,18)*(V.yourBall?4.6:7)})`);
}
function draw(){
  $('you').textContent=V.you;$('rival').textContent=V.rival;
  if(started){
    $('down').textContent=V.over?'Final':`${ord(V.down)} and ${V.yard+V.dist>=100?'goal':V.dist}`;
    $('drive').textContent=V.possession>=REGULATION?'Overtime':`Drive ${Math.floor(V.possession/2)+1} of 3, ${V.yourBall?'offense':'defense'}`;
    $('look').innerHTML=V.over?'':`<b class="d">${V.rivalFormation} ${V.yourBall?'defense':'offense'}</b>They like ${MANY[V.style[rivalSide(V)]]}`;
  }
  drawTeams();drawBars();drawBall();drawMain();drawBar();drawClock();
}
function drawMain(){
  const el=$('main');el.className='';
  if(!started||V.over){
    const rows=V.over?[[V.stats.yards,'yards gained'],[V.stats.superEffective,'super effective calls'],[V.stats.snaps,'snaps played']]:[['Line up','Pick a formation and see how they react'],['Call','Beat their type to win the snap'],['Rotate','Players tire, so spread the work']];
    el.innerHTML=`<button class="big d" id="go">${V.over?'Play again':'Kick off'}</button><ul class="facts">${rows.map(([a,b])=>`<li><span class="d">${a}</span>${b}</li>`).join('')}</ul>`;return;
  }
  const off=busy||V.auto[side(V)],dis=off?'disabled':'',tip=V.advice;
  if(off)el.className='wait';
  if(V.step==='formation'){
    const extra=[canKick(V)?`<button class="extra d" id="kick" ${dis}>${kickType(V)==='PUNT'?'Punt':`Kick, ${117-V.yard} yards`}</button>`:'',canTrick(V)?`<button class="extra trick d" id="trick" ${dis}>${V.yourBall?'Trick play':'All-out blitz'}</button>`:''].filter(Boolean);
    el.innerHTML=Object.keys(BOOK[side(V)]).map(n=>`<button class="form ${tip?.formation===n?'tip':''}" data-form="${n}" ${dis||(n===V.previous?'disabled':'')}>${Art.diagram(side(V),onField(side(V),n))}<span class="d">${n}</span>${TIPS[n]}</button>`).join('')+(extra.length===1?extra[0].replace('extra','extra wide'):extra.join(''));
  }else el.innerHTML=plays(V).map((p,i)=>{
    const legs=p.key.map(k=>player(unit(V),k)),weak=legs.filter(x=>x.energy<35);
    return`<button class="play ${tip?.formation===V.formation&&tip.index===i?'tip':''} ${i===called?'called':''}" data-play="${i}" ${dis} aria-label="${p.name}, ${low(p.type)}, beats ${low(beats(V,p.type))}. ${legs.map(x=>`${x.slot} ${Math.round(x.energy)} percent energy`).join(', ')}"><i style="background:var(--${p.type})"></i><span><b class="d">${p.name}</b>${weak.length?`${NAME[p.type]}, ${last(weak[0].name)} is gassed`:`${NAME[p.type]}, beats ${low(beats(V,p.type))}`}</span><span class="legs">${legs.map(x=>`<u style="--e:${Math.max(8,x.energy)}%;--c:${x.energy<35?'#e0452b':x.energy<65?'#e8a800':'#2fae5c'}"></u>`).join('')}</span></button>`}).join('');
}
// --- play clock: runs only while you are deciding
const ticking=()=>started&&!busy&&!held&&!V.over&&!V.auto[side(V)]&&!$('sheet').open&&!document.hidden;
function drawClock(){
  const live=started&&!V.over&&!V.auto[side(V)],el=$('clock'),low=clock<=5;
  el.hidden=!live;el.textContent=Math.ceil(clock);el.style.setProperty('--p',clock/PLAY_CLOCK*100+'%');el.classList.toggle('low',low&&ticking());
  const a=$('audible');a.hidden=!live||busy||!canAudible(V);a.disabled=clock<=AUDIBLE_COST;
}
let before=performance.now();
setInterval(()=>{
  const now=performance.now(),dt=Math.min(.25,(now-before)/1000);before=now;
  if(!ticking())return;
  clock-=dt;
  if(clock<=0){clock=0;drawClock();held=true;return play(()=>clockExpired(M))}
  drawClock();
},100);

function drawBar(){
  if(!started||V.over){$('bar').innerHTML='';return}
  const a=V.auto[side(V)],full=V.momentum>=100;
  $('bar').innerHTML=`<div id="mo">${full?'Momentum full!':'Momentum'}<div><i style="width:${V.momentum}%"></i></div></div>
  <button id="ask" ${busy||a||V.advice||!V.asks?'disabled':''} aria-label="Ask coach, ${V.asks} left">Ask coach<span class="pips">${Array.from({length:ASKS},(_,i)=>`<i class="${i<V.asks?'on':''}"></i>`).join('')}</span></button>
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
  async CALL(e){mine=e.slots;theirs=e.rivalSlots;mark('you',mine,'key');mark('rival',theirs,'key');drawBars(mine,theirs);
    say(`${e.play} against ${e.rivalPlay}. ${V.yourBall?"They're in":"They're calling"} ${ONE[e.rivalType]}!`);
    if(e.matchup){await pause(450);pop(e.matchup>0?'Super effective!':'Bad matchup',e.matchup>0?'good':'bad')}
    await pause(900)},
  async DELAY(e){settle();drawBall(e.yard);pop('Delay of game','bad');say(`Too slow. ${e.yards} yards back, same down.`);await pause(1300)},
  async RUSHED(e){pop('Too slow!','bad');say(`The clock runs out. Your coach rushes in ${e.play}.`);await pause(1000)},
  async SHIFT(){},
  async TRICK(e){mine=e.slots;theirs=[];mark('you',mine,'key');pop(e.play+'!','good');say(V.yourBall?'Nobody saw this coming...':'Everyone is coming after the quarterback!');await pause(1200)},
  async GAIN(e){
    mark('you',mine,'lunge');mark('rival',theirs,'lunge');await pause(230);
    clear('lunge');mark(e.youWon?'rival':'you',e.youWon?theirs:mine,'down');drawBall(e.yard);
    const n=e.yards;pop(e.incomplete?'Incomplete':n>0?`+${n}`:n===0?'No gain':`${n}`,e.youWon?'good':'bad');
    say(e.incomplete?'The pass falls incomplete.':n>=20?`${e.runner} breaks free for ${n} yards!`:n>0?`${e.runner} picks up ${n}.`:n===0?`${e.stopper} stuffs it.`:`${e.stopper} drops the play for a loss of ${-n}.`);
    await pause(1000)},
  async FIRST_DOWN(){say('First down!');await pause(400)},
  async DOWNS(){pop('Stopped!');say('Turnover on downs.');await pause(1000)},
  async TURNOVER(e){pop(e.kind==='INT'?'Picked off!':'Fumble!',e.yoursNow?'good':'bad');say(e.returned?`${e.by} takes it all the way back!`:e.kind==='INT'?`${e.by} intercepts it.`:`${e.by} falls on the ball.`);await pause(1300)},
  async FIELD_GOAL(e){settle();say(`${e.by==='you'?'You line':'Rivals line'} up a ${e.distance}-yard field goal...`);await pause(1100);if(!e.good){pop('No good!',e.by==='you'?'bad':'good');say('It drifts wide.');await pause(1000)}},
  async PUNT(e){settle();say(e.by==='you'?'You punt it away.':'Rivals punt it away.');await pause(900)},
  async SCORE(e){const you=e.by==='you';clear('down','key');document.querySelectorAll('.p.'+e.by).forEach(x=>x.classList.add('joy'));celebrate(you);
    $('you').textContent=e.you;$('rival').textContent=e.rival;pop(HOW[e.how],you?'good':'bad');say(`${e.points} points for ${you?'you':'the rivals'}.`);await pause(1800)},
  async NEW_DRIVE(e){V=M;settle();draw();if(e.firstOvertime){pop('Overtime!');say('All tied up. Overtime starts at midfield.');await pause(1200)}
    say(e.yourBall?`Your ball at ${spot(e.yard)}. Offense, take the field!`:`Time to defend. Rivals start at ${spot(100-e.yard)}.`);await pause(1000)},
  async FINAL(e){V=M;settle();draw();if(e.win)document.querySelectorAll('.p.you').forEach(x=>x.classList.add('joy'));celebrate(e.win);pop(e.win?'You win!':'You lose',e.win?'good':'bad');say(e.win?`You beat the rivals ${V.you} to ${V.rival}.`:`The rivals beat you ${V.rival} to ${V.you}.`)}
};
async function play(act){
  clearTimeout(autoTimer);const id=++run;V=structuredClone(M);const events=act();
  if(events.some(e=>e.type==='RUSHED')){V.formation=M.formation;V.rivalFormation=M.rivalFormation}
  busy=true;drawMain();drawBar();drawClock();
  for(const e of events){await SHOW[e.type](e);if(id!==run)return}
  V=M;busy=false;called=-1;clock=PLAY_CLOCK;if(V.over){drawMain();drawBar();drawClock();return}
  settle();draw();ready();
}
function lineUp(name){
  const e=busy?null:chooseFormation(M,name)[0];if(!e)return;
  V=M;settle();draw();
  if(e.caught)pop('Caught them!','good');else if(e.shifted)pop('They shift!','bad');
  say(e.caught?`They're stuck in ${M.rivalFormation}. Your call.`:e.shifted?`Rivals move to ${M.rivalFormation}. Stay or audible?`:M.yourBall?`They ${e.audible?'adjust to':'answer with'} ${M.rivalFormation}. Your call.`:`${name} against their ${M.rivalFormation}. Your call.`);
  if(M.advice?.formation===name)speak();
}
function changeIt(){
  if(busy||clock<=AUDIBLE_COST||!audible(M))return;
  clock-=AUDIBLE_COST;V=M;draw();say('Audible! Pick a new formation, quick.');
}
const call=i=>{called=i;play(()=>callPlay(M,i))};
function speak(){const a=M.advice;say(`Coach ${last(COACH[side(M)])}: ${M.step==='formation'?`Expect ${ONE[a.expects]}. Call ${a.name} from ${a.formation}.`:`${a.name}. Expect ${ONE[a.expects]}.`}`,true)}
// your turn, or the coordinator's
function ready(){
  if(M.auto[side(M)])return coachPlays();
  if(held)return say('The clock is stopped. Tap anything when you are ready.');
  say(M.step==='play'?'Your call.':canKick(M)?'Fourth down. Kick it or go for it?':canTrick(M)?`Momentum is yours. Try ${M.yourBall?'a trick play':'an all-out blitz'}?`:M.yourBall?'Pick a formation.':`Rivals come out in ${M.rivalFormation}. Line up your defense.`);
}
function coachPlays(){
  const id=run,d=autoDecide(M);
  if(d.act==='kick')return play(()=>kick(M));
  if(d.act==='trick')return play(()=>trickPlay(M));
  let i=d.index;
  if(d.act==='formation'){chooseFormation(M,d.name);i=d.then;V=M;settle();draw()}
  say(`Coach ${last(COACH[side(M)])} calls ${plays(M)[i].name} from ${M.formation}.`,true);
  autoTimer=setTimeout(()=>{if(id===run&&!busy)call(i)},calm?300:650);
}
async function start(){
  clearTimeout(autoTimer);M=createMatch({oc:M.oc,dc:M.dc,auto:M.auto});V=M;started=true;settle();called=-1;clock=PLAY_CLOCK;held=false;const id=++run;busy=true;draw();
  pop('Game time!','good');say(`Your ball at ${spot(M.yard)}.`);await pause(1300);if(id!==run)return;
  busy=false;draw();ready();
}

// --- guide
const tag=t=>`<span class="tag" style="background:var(--${t})">${NAME[t]}</span>`;
function guide(){
  const team=k=>{const u=M.teams.u[k],v=k==='off'?M.oc:M.dc;
    return`<h3>${k==='off'?'Offense':'Defense'}</h3><div class="oc">${Art.coach(k)}<span><b>${COACH[k]}</b>Right call ${Math.round(coachOdds(v).best*100)}% of the time</span><div>${[55,75,95].map(n=>`<button class="d" data-coach="${k}" data-v="${n}" aria-pressed="${n===v}">${n}</button>`).join('')}</div></div>
    <div class="men">${u.men.map(p=>`<div>${Art.portrait(p.slot)}<span class="d">${p.ovr}</span> ${p.slot}<br>${p.name}</div>`).join('')}</div>${Object.entries(BOOK[k]).map(([f,l])=>`<p class="f d">${f}</p>`+l.map(m=>`<div class="pr">${tag(m.type)}<span>${m.name}<small>${m.key.join(' + ')}</small></span><span class="d">${rating(u,m)}</span></div>`).join('')).join('')}`};
  $('sheet').innerHTML=`<h2>Matchups</h2><div class="chart"><b>Offense</b><b>Beats</b><b>Loses to</b>${OFF.map(t=>tag(t)+tag(DEF.find(d=>CHART[t][d]===1))+tag(DEF.find(d=>CHART[t][d]===-1))).join('')}</div>
  <p><b>Formations</b> decide which three plays you can call, and give the rivals a hint. Bigger teams run better, faster teams pass better.</p>
  <p><b>Stamina:</b> the three bars on a play are its key players. They tire when used, more when they lose, and recover when rested. Rivals tire too.</p>
  <p><b>Play clock:</b> you get ${PLAY_CLOCK} seconds a snap. Run out on offense and it costs 5 yards. On defense, your coach rushes in a call.</p>
  <p><b>Audible:</b> once per snap, spend ${AUDIBLE_COST} seconds to change formation. Defenses are slow to adjust, so it can catch them in the wrong look. Rival offenses may shift on you too.</p>
  <p><b>Momentum</b> fills with good reads and big plays. Full means one trick play: huge upside, real risk.</p>
  <p><b>Auto</b> hands this side of the ball to your coordinator. Offense and defense switch separately.</p>${team('off')}${team('def')}<button class="close d" data-close>Done</button>`;
  if(!$('sheet').open){$('sheet').showModal();$('sheet').scrollTop=0}
}

// --- input
$('main').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='go')return start();if(busy)return;
  if(b.id==='kick')return play(()=>kick(M));if(b.id==='trick')return play(()=>trickPlay(M));
  if(b.dataset.form)return lineUp(b.dataset.form);call(+b.dataset.play)};
$('bar').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='ask'){if(!busy&&askCoach(M)){V=M;draw();speak()}return}
  // auto applies to whichever side is on screen, even mid-play
  const k=side(V),on=!V.auto[k];M.auto[k]=on;V.auto[k]=on;if(!busy)clock=Math.max(clock,AUDIBLE_COST+3);drawBar();drawClock();
  if(!busy){clearTimeout(autoTimer);drawMain();ready()}};
$('audible').onclick=changeIt;
// after running out, the clock waits until you are back
addEventListener('pointerdown',()=>{if(held&&!busy){held=false;ready()}},true);
$('talk').onclick=$('svg').onclick=()=>hurry?.();
$('help').onclick=guide;
$('sheet').onclick=e=>{const c=e.target.closest('[data-coach]');
  if(c){const y=$('sheet').scrollTop;M[c.dataset.coach==='off'?'oc':'dc']=+c.dataset.v;guide();$('sheet').scrollTop=y}
  else if(e.target.closest('[data-close]')||e.target===$('sheet'))$('sheet').close()};

draw();say('Three drives each, most points wins.');
const hot=window.claude?.hot;
hot?.snapshot?.(()=>started&&!busy?{M}:null);
hot?.ready?.(d=>{if(d?.M?.version===M.version){M=d.M;V=M;started=true;stamp='';draw();if(M.over)say('Final score.');else ready()}});
window.__game={get M(){return M},get busy(){return busy},get clock(){return clock},set clock(x){clock=x}};
