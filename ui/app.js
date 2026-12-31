// Draws the match and plays back its events. All rules live in src/.
import * as Art from './art.js';
import {OFF,DEF,CHART,FORMS,coachOdds} from '../src/rules.js';
import {NAME,COACH} from '../src/teams.js';
import {createMatch,side,rivalSide,unit,rivalUnit,player,keySlots,rating,beats,canKick,kickType,setFormation,callPlay,kick,REGULATION} from '../src/match.js';

const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const low=t=>NAME[t].toLowerCase(),last=n=>n.split(' ').pop();
const ONE={RUN:'a run',SHORT:'a short pass',MIDDLE:'a middle pass',LONG:'a long pass',ZONE:'zone coverage',BLITZ:'a blitz',ZBLITZ:'a zone blitz',MAN:'man coverage'};
const MANY={RUN:'runs',SHORT:'short passes',MIDDLE:'middle passes',LONG:'long passes',ZONE:'zone coverage',BLITZ:'blitzes',ZBLITZ:'zone blitzes',MAN:'man coverage'};
const ord=n=>['','1st','2nd','3rd','4th'][n],spot=y=>y===50?'midfield':y<50?`own ${y}`:`opp ${100-y}`;
// M is the live match. V is what the screen shows: during playback it stays at the moment before the snap.
let M=createMatch(),V=M,started=false,busy=false,run=0,hurry=null,called=-1;

$('svg').innerHTML=Art.stadium()+'<rect x="-300" y="226" width="990" height="4" fill="#5fb6ff"/><g id="marker"><rect x="-300" width="990" height="4" fill="#ffd23c"/></g><g id="far"></g><g id="near"></g><g id="chips"></g>';
const BENCH=['TE2','WR2','NCB','DT2'];
const LINEUP={off:['T','G','C','TE','WR','QB','RB','TE2','WR2'],def:['EDGE','DT','WLB','MLB','CB1','CB2','FS','NCB','DT2']};
const onField=(sd,name)=>{const f=FORMS[sd][name];return LINEUP[sd].filter(s=>BENCH.includes(s)?s===f.in:s!==f.out)};

// --- drawing
let stamp='';
function drawTeams(force){
  const id=[side(V),V.formation,V.rivalFormation].join();if(id===stamp&&!force)return;stamp=id;
  $('far').innerHTML=Art.players('rival',rivalSide(V),onField(rivalSide(V),V.rivalFormation));
  $('near').innerHTML=Art.players('you',side(V),onField(side(V),V.formation));
}
const mark=(team,slots,cls)=>document.querySelectorAll('.p.'+team).forEach(e=>e.classList.toggle(cls,slots.includes(e.dataset.s)));
const clear=(...c)=>document.querySelectorAll('.p').forEach(e=>e.classList.remove(...c));
let chips={};
function spotlight(team,slots){
  mark(team,slots,'key');const u=team==='you'?unit(V):rivalUnit(V),sd=team==='you'?side(V):rivalSide(V);
  chips[team]=slots.map(s=>Art.chip(team,sd,s,player(u,s).ovr)).join('');$('chips').innerHTML=(chips.rival??'')+(chips.you??'');
}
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
    $('look').innerHTML=V.over?'':`<span>Rivals in ${V.rivalFormation}</span><b>They like ${MANY[V.style[rivalSide(V)]]}</b>`;
  }
  drawTeams();drawBall();drawControls();
}
function drawControls(){
  const live=started&&!busy&&!V.over,s=V.suggestion,f=FORMS[side(V)][V.formation];
  if(!started||V.over){$('plays').innerHTML=`<button class="big d" id="go">${V.over?'Play again':'Kick off'}</button><ul class="facts">${(V.over?[[V.stats.yards,'yards gained'],[V.stats.superEffective,'super effective calls'],[V.stats.snaps,'snaps played']]:[['Read','See what the rivals like to call'],['Line up','Pick a formation to fit your play'],['Call','Beat their type to win the snap']]).map(([a,b])=>`<li><span class="d">${a}</span>${b}</li>`).join('')}</ul>`;$('row').innerHTML='';return}
  $('plays').innerHTML=unit(V).moves.map((m,i)=>`<button class="play ${live&&s?.type===m.t?'pick':''} ${i===called?'called':''}" data-play="${i}" ${live&&m.u?'':'disabled'} aria-label="${m.n}, ${low(m.t)}, beats ${low(beats(V,m.t))}, rating ${rating(unit(V),m,f)}, ${m.u} uses left"><span class="d" style="background:var(--${m.t})">${rating(unit(V),m,f)}</span><span><b class="d">${m.n}</b><span>${NAME[m.t]}, beats ${low(beats(V,m.t))}</span><span class="uses">${Array.from({length:m.max},(_,j)=>`<i class="${j<m.u?'on':''}"></i>`).join('')}</span></span></button>`).join('');
  $('row').innerHTML=Object.entries(FORMS[side(V)]).map(([n,x])=>`<button data-form="${n}" aria-pressed="${n===V.formation}" class="${live&&s?.formation===n?'tip':''}" ${live?'':'disabled'}><span class="d">${n}</span>${x.tip}</button>`).join('')+(live&&canKick(V)?`<button class="kick" id="kick"><span class="d">${kickType(V)==='PUNT'?'Punt':'Kick'}</span>${kickType(V)==='PUNT'?'Give it up':117-V.yard+' yards'}</button>`:'');
}
// your key players for the coach's pick, so you can see who powers it before the snap
function preview(){const m=unit(V).moves.find(x=>x.t===V.suggestion.type);spotlight('you',keySlots(m,FORMS[side(V)][V.formation]))}

// --- pacing
const pause=ms=>new Promise(r=>{const t=setTimeout(done,ms);function done(){clearTimeout(t);hurry=null;r()}hurry=done});
function say(t,face=false){$('talk').innerHTML=(face?Art.coach(side(V)):'')+'<span></span>';$('talk').lastChild.textContent=t}
function pop(t,mood=''){const p=$('pop');p.textContent=t;p.className='d';void p.offsetWidth;p.className='d on '+mood}
function celebrate(win){
  $('svg').classList.add('cheer');
  if(win&&!calm)$('confetti').innerHTML=Array.from({length:44},()=>`<i style="left:${Math.random()*100}%;background:${['#ffd23c','#2458e6','#fff','#5b88ff'][Math.floor(Math.random()*4)]};animation-delay:${(Math.random()*.7).toFixed(2)}s"></i>`).join('');
}
const settle=()=>{$('svg').classList.remove('cheer');$('confetti').innerHTML='';if(calm)$('pop').className='d';clear('key','lunge','down','joy');chips={};$('chips').innerHTML=''};

const HOW={TD:'Touchdown!',FG:"It's good!",SAFETY:'Safety!',DEFENSIVE_TD:'Taken back!'};
let mineKeys=[],rivalKeys=[];
const SHOW={
  async CALL(e){mineKeys=e.slots;clear('key');chips={};spotlight('you',e.slots);say(`You call ${e.play}. ${e.names.map(last).join(', ').replace(/, ([^,]*)$/,' and $1')} lead it.`);await pause(950)},
  async RIVAL_CALL(e){rivalKeys=e.slots;spotlight('rival',e.slots);say(`Rivals call ${e.play}. That's ${ONE[e.playType]}!`);await pause(950)},
  async MATCHUP(e){pop(e.good?'Super effective!':'Bad matchup',e.good?'good':'bad');await pause(800)},
  async GAIN(e){
    chips={};$('chips').innerHTML='';mark('you',mineKeys,'lunge');mark('rival',rivalKeys,'lunge');await pause(260);
    clear('lunge');mark(e.youWon?'rival':'you',e.youWon?rivalKeys:mineKeys,'down');drawBall(e.yard);
    const n=e.yards;pop(e.incomplete?'Incomplete':n>0?`+${n}`:n===0?'No gain':`${n}`,e.youWon?'good':'bad');
    say(e.incomplete?'The pass falls incomplete.':n>=20?`${e.runner} breaks free for ${n} yards!`:n>0?`${e.runner} picks up ${n}.`:n===0?`${e.stopper} stuffs it.`:`${e.stopper} drops the play for a loss of ${-n}.`);
    await pause(1250)},
  async FIRST_DOWN(){say('First down!');await pause(550)},
  async DOWNS(){pop('Stopped!');say('Turnover on downs.');await pause(1100)},
  async TURNOVER(e){chips={};$('chips').innerHTML='';pop(e.kind==='INT'?'Picked off!':'Fumble!',e.yoursNow?'good':'bad');say(e.returned?`${e.by} takes it all the way back!`:e.kind==='INT'?`${e.by} intercepts it.`:`${e.by} falls on the ball.`);await pause(1400)},
  async FIELD_GOAL(e){settle();say(`${e.by==='you'?'You line':'Rivals line'} up a ${e.distance}-yard field goal...`);await pause(1300);if(!e.good){pop('No good!',e.by==='you'?'bad':'good');say('It drifts wide.');await pause(1100)}},
  async PUNT(e){settle();say(e.by==='you'?'You punt it away.':'Rivals punt it away.');await pause(1000)},
  async SCORE(e){const mine=e.by==='you';clear('down','key');document.querySelectorAll('.p.'+e.by).forEach(x=>x.classList.add('joy'));celebrate(mine);
    $('you').textContent=e.you;$('rival').textContent=e.rival;pop(HOW[e.how],mine?'good':'bad');say(`${e.points} points for ${mine?'you':'the rivals'}.`);await pause(1900)},
  async NEW_DRIVE(e){V=M;settle();draw();if(e.firstOvertime){pop('Overtime!');say('All tied up. Overtime starts at midfield.');await pause(1300)}
    say(e.yourBall?`Your ball at ${spot(e.yard)}. Offense, take the field!`:`Time to defend. Rivals start at ${spot(100-e.yard)}.`);await pause(1100)},
  async FINAL(e){V=M;settle();draw();if(e.win)document.querySelectorAll('.p.you').forEach(x=>x.classList.add('joy'));celebrate(e.win);pop(e.win?'You win!':'You lose',e.win?'good':'bad');say(e.win?`You beat the rivals ${V.you} to ${V.rival}.`:`The rivals beat you ${V.rival} to ${V.you}.`)}
};
async function play(act){
  V=structuredClone(M);const events=act();
  const id=++run;busy=true;
  const before=[...document.querySelectorAll('.play')];before.forEach(b=>b.disabled=true);
  if(called>=0)before[called]?.classList.add('called');
  $('row').querySelectorAll('button').forEach(b=>b.disabled=true);
  for(const e of events){await SHOW[e.type](e);if(id!==run)return}
  V=M;busy=false;called=-1;if(V.over){drawControls();return}
  settle();draw();ready();
}
function ready(){
  const s=V.suggestion,who=V.yourBall?COACH.off:COACH.def;preview();
  say(`Coach ${last(who)} expects ${ONE[s.expects]}. Try ${s.play} from ${s.formation}.`,true);
}
async function start(){
  M=createMatch({oc:M.oc,dc:M.dc});V=M;started=true;settle();called=-1;const id=++run;busy=true;draw();
  pop('Game time!','good');say(V.yourBall?`Your ball at ${spot(V.yard)}. Read the rivals and call a play that beats theirs.`:'');await pause(1700);if(id!==run)return;
  busy=false;draw();ready();
}

// --- sheets
function sheet(html){$('sheet').innerHTML=html+'<button class="close d" data-close>Done</button>';if(!$('sheet').open)$('sheet').showModal()}
const tag=t=>`<span class="tag" style="background:var(--${t})">${NAME[t]}</span>`;
function teamSheet(){
  sheet('<h2>Your team</h2><p>Three key players power each play. Their average is its rating.</p>'+['off','def'].map(k=>{
    const u=M.teams.u[k],v=k==='off'?M.oc:M.dc;
    return`<h3>${k==='off'?'Offense':'Defense'}</h3><div class="oc">${Art.coach(k)}<span><b>${COACH[k]}</b>Right call ${Math.round(coachOdds(v).best*100)}% of the time</span><div>${[55,75,95].map(n=>`<button class="d" data-coach="${k}" data-v="${n}" aria-pressed="${n===v}">${n}</button>`).join('')}</div></div>
    <div class="men">${u.men.map(p=>`<div>${Art.portrait(p.slot)}<span class="d">${p.ovr}</span> ${p.slot}<br>${p.name}</div>`).join('')}</div>${u.moves.map(m=>`<div class="pr">${tag(m.t)}<span>${m.n}<small>${m.key.join(' + ')}</small></span><span class="d">${rating(u,m)}</span></div>`).join('')}`}).join(''));
}
function chartSheet(){
  sheet(`<h2>Matchups</h2><p>Beat the rival's type and the snap tilts your way.</p><div class="chart"><b>Offense</b><b>Beats</b><b>Loses to</b>${OFF.map(t=>tag(t)+tag(DEF.find(d=>CHART[t][d]===1))+tag(DEF.find(d=>CHART[t][d]===-1))).join('')}</div><p>Runs are steady. Long passes swing big.</p>
  <h3>Formations</h3><p><b>Heavy</b> trades a receiver for a second tight end. <b>Spread</b> trades the tight end for a second receiver. On defense, <b>Stacked</b> adds a tackle and <b>Nickel</b> adds a corner.</p><p>Bigger than them? Runs get easier. Faster? Short and long passes do. Middle passes don't care, so they punish a rival who guesses from your formation.</p>`);
}

// --- input
$('plays').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='go')return start();if(busy)return;called=+b.dataset.play;play(()=>callPlay(M,called))};
$('row').onclick=e=>{const b=e.target.closest('button');if(!b||busy)return;if(b.id==='kick')return play(()=>kick(M));setFormation(M,b.dataset.form);draw();preview()};
$('talk').onclick=$('svg').onclick=()=>hurry?.();
$('team').onclick=teamSheet;$('chart').onclick=chartSheet;
$('sheet').onclick=e=>{const c=e.target.closest('[data-coach]');
  if(c){const y=$('sheet').scrollTop;M[c.dataset.coach==='off'?'oc':'dc']=+c.dataset.v;teamSheet();$('sheet').scrollTop=y}
  else if(e.target.closest('[data-close]')||e.target===$('sheet'))$('sheet').close()};

draw();say('Three drives each, most points wins.');
const hot=window.claude?.hot;
hot?.snapshot?.(()=>started&&!busy?{M}:null);
hot?.ready?.(d=>{if(d?.M?.version===M.version){M=d.M;V=M;started=true;stamp='';draw();if(M.over)say('Final score.');else ready()}});
window.__game={get M(){return M},get busy(){return busy},start};
