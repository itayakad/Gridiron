import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,chooseFormation,callPlay,trickPlay,kick,canKick,canTrick,askCoach,autoDecide,audible,canAudible,clockExpired,outlook,rankCalls,unit,side,player,ASKS} from '../src/match.js';
import {OFF,DEF,CHART,FORMS,winProb,fit} from '../src/rules.js';
import {BOOK} from '../src/teams.js';

const any=a=>a[Math.floor(Math.random()*a.length)];
function playGame(opts,policy,tally){
  const M=createMatch(opts);let guard=0;
  while(!M.over){
    assert.ok(++guard<3000,'match never ended');
    if(tally){tally.energy.push(...unit(M).men.map(p=>p.energy))}
    if(canTrick(M)){if(tally)tally.tricks++;assert.ok(trickPlay(M).length);continue}
    if(canKick(M)){assert.ok(kick(M).length);continue}
    const p=policy(M);
    if(tally){const k=side(M)+' '+p.formation;tally.forms[k]=(tally.forms[k]??0)+1;tally.types[p.type]=(tally.types[p.type]??0)+1}
    assert.ok(chooseFormation(M,p.formation).length);
    if(p.audible&&canAudible(M)){
      const now=rankCalls(M)[0].e,peek=rankCalls({...M,step:'formation',audibled:true,previous:M.formation})[0];
      if(peek.e>now+.03){audible(M);if(tally)tally.audibles++;assert.equal(audible(M),false);assert.ok(chooseFormation(M,peek.formation).length)}
    }
    const i=p.reread?rankCalls(M)[0].index:p.index;
    assert.ok(callPlay(M,i).length);
    for(const u of[M.teams.u.off,M.teams.u.def,M.teams.r.off,M.teams.r.def])for(const x of u.men)assert.ok(x.energy>=0&&x.energy<=100);
  }
  if(tally)tally.games.push(M);
  return M;
}
const at=(M,f,i)=>({formation:f,index:i,type:BOOK[side(M)][f][i].type});
const random=M=>at(M,any(Object.keys(FORMS[side(M)])),any([0,1,2]));
const best=M=>({...rankCalls(M)[0],reread:true});
const sharp=M=>({...best(M),audible:true});
const spam=M=>M.yourBall?at(M,'Base',0):at(M,'Base',0);
const auto=M=>{const d=autoDecide({...M,momentum:0,down:Math.min(M.down,3)});return at(M,d.name,d.then)};
const rate=(o,p,n=1500,t)=>{let w=0;for(let i=0;i<n;i++){const M=playGame(o,p,t);w+=M.you>M.rival}return w/n};
const pc=x=>(x*100).toFixed(0)+'%';

test('every type beats one type and loses to one',()=>{
  for(const o of OFF)assert.deepEqual(DEF.map(d=>CHART[o][d]).sort(),[-1,0,0,1]);
  for(const d of DEF)assert.deepEqual(OFF.map(o=>CHART[o][d]).sort(),[-1,0,0,1]);
});
test('every play uses three players who are on the field',()=>{
  for(const sd of['off','def'])for(const[f,list]of Object.entries(BOOK[sd])){
    assert.equal(new Set(list.map(p=>p.type)).size,3);
    for(const p of list){assert.equal(new Set(p.key).size,3);for(const k of p.key){
      assert.notEqual(k,FORMS[sd][f].out);
      if(['TE2','WR2','NCB','DT2'].includes(k))assert.equal(k,FORMS[sd][f].in);
    }}
  }
});
test('size helps runs, speed helps passes',()=>{assert.ok(fit('RUN',1,0)>1&&fit('LONG',1,0)<1&&fit('MIDDLE',1,-1)===1)});
test('tired players make a play worse',()=>{
  const M=createMatch({style:{off:'RUN',def:'ZONE'}}),e=()=>rankCalls(M).find(c=>c.name==='Inside Zone').e,before=e();
  player(unit(M),'RB').energy=20;assert.ok(e()<before-.02);
});
test('the coach can only be asked a few times',()=>{
  const M=createMatch();assert.ok(askCoach(M));assert.equal(askCoach(M),null);
  for(let i=1;i<ASKS;i++){M.advice=null;assert.ok(askCoach(M))}
  M.advice=null;assert.equal(askCoach(M),null);
});
test('an audible works once and must change the formation',()=>{
  const M=createMatch();assert.equal(audible(M),false);chooseFormation(M,'Heavy');assert.ok(audible(M));
  assert.equal(chooseFormation(M,'Heavy').length,0);assert.ok(chooseFormation(M,'Spread').length);assert.equal(audible(M),false);
  callPlay(M,0);if(!M.over){chooseFormation(M,Object.keys(BOOK[side(M)])[0]);assert.ok(canAudible(M))}
});
test('letting the clock run out costs five yards on offense and forces a call on defense',()=>{
  const M=createMatch();assert.equal(clockExpired(M)[0].type,'DELAY');assert.deepEqual([M.yard,M.dist,M.down],[30,15,1]);
  M.yard=3;clockExpired(M);clockExpired(M);assert.equal(M.yard,1);
  const D=createMatch();while(D.yourBall&&!D.over){if(canKick(D))kick(D);else{chooseFormation(D,'Base');callPlay(D,0)}}
  if(!D.over){const n=D.stats.snaps;assert.equal(clockExpired(D)[0].type,'RUSHED');assert.equal(D.stats.snaps,n+1)}
});
test('balance',()=>{
  const t={energy:[],forms:{},types:{},tricks:0,audibles:0,games:[]},r=rate({},random),s=rate({},spam),b=rate({},best,1500),x=rate({},sharp,1500,t);
  const a=[55,75,95].map(n=>rate({oc:n,dc:n},auto));
  const avg=f=>(t.games.reduce((x,g)=>x+f(g),0)/t.games.length).toFixed(1);
  console.log(`random ${pc(r)} | one play all game ${pc(s)} | auto 55/75/95 ${a.map(pc).join(' ')} | best ${pc(b)} | best with audibles ${pc(x)}`);
  console.log(`best play: ${avg(g=>g.you)}-${avg(g=>g.rival)}, ${avg(g=>g.stats.snaps)} snaps, ${(t.tricks/1500).toFixed(1)} tricks, ${(t.audibles/1500).toFixed(1)} audibles, mean energy ${(t.energy.reduce((x,y)=>x+y)/t.energy.length).toFixed(0)}, under 50: ${pc(t.energy.filter(e=>e<50).length/t.energy.length)}`);
  console.log(JSON.stringify(t.forms),JSON.stringify(t.types));
  assert.ok(a[0]<a[2]&&s<b&&r<b);
});
