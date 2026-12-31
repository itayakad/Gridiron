import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,lineUp,snapBall,trickPlay,kick,canKick,canTrick,askCoach,autoDecide,audible,canAudible,fromFormation,outlook,currentPlay,clockExpired,rankCalls,read,unit,side,player,plays,ASKS,quarter,gameClock,isOvertime,REGULATION} from '../src/match.js';
import {OFF,DEF,CHART,FORMS,fit,snap} from '../src/rules.js';
import {PLAYS,playById,defaultBook,FAVORITES,SLOTS,SUBS,posOf,POSITION,createTeams} from '../src/teams.js';

const any=a=>a[Math.floor(Math.random()*a.length)];
function playGame(opts,policy,tally){
  const M=createMatch(opts);let guard=0;
  while(!M.over){
    assert.ok(++guard<3000,'match never ended');
    if(tally)tally.energy.push(...unit(M).men.map(p=>p.energy));
    if(canTrick(M)){assert.ok(trickPlay(M).length);continue}
    if(canKick(M)){assert.ok(kick(M).length);continue}
    const p=policy(M);assert.ok(lineUp(M,p.id).length);
    if(p.audible){
      // would another formation beat the look they are showing?
      const now=outlook(M,currentPlay(M)),fooled=M.yourBall?FORMS.off[M.formation].bulk:null;
      const alt=Object.keys(FORMS[side(M)]).filter(f=>f!==M.formation).map(f=>({f,e:outlook({...M,formation:f,audibled:true,fooled},fromFormation(playById(M.play),f))})).sort((a,b)=>b.e-a.e)[0];
      if(alt.e>now+.06){assert.ok(audible(M,alt.f).length);if(tally)tally.audibles++}
    }
    if(tally){const x=playById(M.play);for(const k of[side(M)+' '+x.formation,x.type])tally.use[k]=(tally.use[k]??0)+1}
    assert.ok(snapBall(M).length);
    for(const u of[M.teams.u.off,M.teams.u.def,M.teams.r.off,M.teams.r.def])for(const x of u.men)assert.ok(x.energy>=0&&x.energy<=100);
  }
  if(tally)tally.games.push(M);
  return M;
}
const random=M=>any(plays(M)),best=M=>rankCalls(M)[0],sharp=M=>({...best(M),audible:true}),scout=M=>{audible(M,best(M).formation);return best(M)},spam=M=>plays(M)[1];
const auto=M=>autoDecide({...M,momentum:0,down:Math.min(M.down,3)});
const rate=(o,p,n=1200,t)=>{let w=0;for(let i=0;i<n;i++){const M=playGame(typeof o==='function'?o():o,p,t);w+=M.you>M.rival}return w/n};
const pc=x=>(x*100).toFixed(0)+'%';

test('every type beats one type and loses to one',()=>{
  for(const o of OFF)assert.deepEqual(DEF.map(d=>CHART[o][d]).sort(),[-1,0,0,1]);
  for(const d of DEF)assert.deepEqual(OFF.map(o=>CHART[o][d]).sort(),[-1,0,0,1]);
});
test('the playbook is complete and every play uses players on the field',()=>{
  assert.equal(new Set(PLAYS.map(p=>p.id)).size,48);
  for(const t of[...OFF,...DEF])assert.equal(PLAYS.filter(p=>p.type===t).length,6);
  for(const p of PLAYS){const f=FORMS[p.side][p.formation];assert.equal(new Set(p.key).size,3,p.name);
    for(const k of p.key){assert.notEqual(k,f.out,p.name);if(SUBS.includes(k))assert.equal(k,f.in,p.name)}}
  for(const sd of['off','def']){assert.deepEqual(new Set(defaultBook()[sd].flatMap(id=>playById(id).key)),new Set(SLOTS[sd]),'every player matters in the starting favorites');const b=defaultBook()[sd];assert.equal(b.length,FAVORITES);b.forEach(id=>assert.equal(playById(id).side,sd))}
});
test('eleven on the field in every formation, 26 on the roster',()=>{
  for(const sd of['off','def']){
    assert.equal(SLOTS[sd].length,13);
    for(const f of Object.values(FORMS[sd]))assert.equal(SLOTS[sd].filter(s=>SUBS.includes(s)?s===f.in:s!==f.out).length,11);
    for(const t of Object.values(createTeams()))assert.deepEqual(t[sd].men.map(m=>m.slot),SLOTS[sd]);
    for(const s of SLOTS[sd]){assert.ok(POSITION[posOf(s)]);assert.ok(PLAYS.filter(p=>p.key.includes(s)).length>=2,s)}
  }
  assert.equal(Object.keys(POSITION).length,12);
});
test('size helps runs, speed helps passes',()=>{assert.ok(fit('RUN',1,0)>1&&fit('LONG',1,0)<1&&fit('MIDDLE',1,-1)===1)});
test('any play can be called, not just favorites',()=>{const M=createMatch({first:true});assert.ok(!M.book.off.includes('air-six'));assert.ok(lineUp(M,'air-six').length);assert.ok(snapBall(M).length)});
test('tired players make a play worse',()=>{
  const M=createMatch({first:true,style:{off:'RUN',def:'ZONE'}}),e=()=>rankCalls(M).find(c=>c.id==='inside-zone').e,before=e();
  player(unit(M),'RB').energy=20;assert.ok(e()<before-.04);
});
test('each coordinator can be asked a few times',()=>{
  const M=createMatch({first:true});
  for(const mine of[true,false]){M.yourBall=mine;for(let i=0;i<ASKS;i++){M.advice=null;assert.ok(askCoach(M))}M.advice=null;assert.equal(askCoach(M),null)}
});
test('an audible switches formation once, before or after the call, and keeps the play',()=>{
  const M=createMatch({first:true});lineUp(M,'slants');assert.equal(audible(M,'Spread').length,0,'already in Spread');
  assert.ok(audible(M,'Heavy').length);assert.equal(M.play,'slants');assert.equal(M.formation,'Heavy');assert.deepEqual(currentPlay(M).key,['QB','WR1','TE1']);
  assert.equal(audible(M,'Base').length,0);assert.ok(snapBall(M).length);
  const N=createMatch({first:true});assert.ok(audible(N,'Spread').length);const look=N.rivalFormation;
  assert.ok(plays(N).every(p=>p.formation==='Spread'));lineUp(N,'power');assert.equal(N.formation,'Spread');assert.equal(N.rivalFormation,look);assert.equal(audible(N,'Heavy').length,0);
});
test('every play works from every formation',()=>{
  for(const p of PLAYS)for(const[f,x]of Object.entries(FORMS[p.side])){const k=fromFormation(p,f).key;
    assert.equal(new Set(k).size,3,p.name+f);for(const s of k){assert.notEqual(s,x.out);if(SUBS.includes(s))assert.equal(s,x.in,p.name+f)}}
});
test('letting the clock run out costs five yards on offense and forces a call on defense',()=>{
  const M=createMatch({first:true});assert.equal(clockExpired(M)[0].type,'DELAY');assert.deepEqual([M.yard,M.dist,M.down],[30,15,1]);
  const D=createMatch({first:true});while(D.yourBall&&!D.over){if(canKick(D))kick(D);else{lineUp(D,'inside-zone');snapBall(D)}}
  if(!D.over){const n=D.stats.snaps;assert.equal(clockExpired(D)[0].type,'RUSHED');assert.equal(D.stats.snaps,n+1)}
});
test('four quarters, one drive each per quarter, and a clock that only runs down',()=>{
  const secs=M=>{const[m,s]=gameClock(M).split(':');return m*60+ +s};
  for(let n=0;n<200;n++){
    const M=createMatch(),seen=new Set();let q=1,t=900;assert.equal(gameClock(M),'15:00');
    while(!M.over){
      if(!isOvertime(M)){seen.add(M.possession);if(quarter(M)!==q){q=quarter(M);t=900}assert.ok(secs(M)<=t&&secs(M)>0);t=secs(M)}
      if(canKick(M))kick(M);else{lineUp(M,any(plays(M)).id);snapBall(M)}
    }
    assert.ok(seen.size>=REGULATION-1);assert.equal(q,4);
    for(const i of[0,1])assert.equal(M.quarters.reduce((a,x)=>a+x[i],0),i?M.rival:M.you);
  }
});
test('the toss decides who opens, and the other team opens the second half',()=>{
  for(const first of[true,false])for(let n=0;n<200;n++){
    const M=createMatch({first}),order={};
    while(!M.over){order[M.possession]=M.yourBall;if(canKick(M))kick(M);else{lineUp(M,any(plays(M)).id);snapBall(M)}}
    for(let p=0;p<REGULATION;p++)if(p in order)assert.equal(order[p],(p%2===0)===(p<REGULATION/2?first:!first));
    assert.notEqual(M.you,M.rival);
  }
});
test('winning the snap always means a good result',()=>{
  for(const o of OFF)for(const d of DEF)for(let i=0;i<500;i++){const r=snap({ovr:80},o,{ovr:80},d);assert.equal(r.won,r.roll<r.p);if(r.won)assert.ok(r.yards>=5&&!r.turnover&&!r.inc);else assert.ok(r.yards<=5)}
});
test('rivals are readable, and a right read usually works',()=>{
  let top=0,hit=0,n=0;const B={1:[0,0],0:[0,0],'-1':[0,0]};
  for(let g=0;g<800;g++){const M=createMatch();while(!M.over){if(canKick(M)){kick(M);continue}lineUp(M,any(plays(M)).id);const r=read(M),c=snapBall(M)[0];top+=r[0][1];hit+=r[0][0]===c.rivalType;n++;B[c.matchup][0]++;B[c.matchup][1]+=c.won}}
  const w=k=>B[k][1]/B[k][0];
  console.log(`top read ${pc(top/n)} (came true ${pc(hit/n)}) | win the snap: good matchup ${pc(w(1))}, even ${pc(w(0))}, bad ${pc(w(-1))}`);
  assert.ok(Math.abs(top-hit)/n<.03&&hit/n>.48&&w(1)>.72&&w(-1)<.32);
});
test('balance',()=>{
  const t={energy:[],use:{},audibles:0,games:[]},r=rate({},random),s=rate({},spam),b=rate({},best),x=rate({},sharp,1200,t),z=rate({},scout);
  const a=[55,75,95].map(n=>rate({oc:n,dc:n},auto));
  const lop=rate(()=>({book:{off:PLAYS.filter(p=>p.type==='RUN'||p.type==='SHORT').slice(0,9).map(p=>p.id),def:defaultBook().def}}),best);
  const avg=f=>(t.games.reduce((x,g)=>x+f(g),0)/t.games.length).toFixed(1);
  console.log(`random ${pc(r)} | one play all game ${pc(s)} | auto 55/75/95 ${a.map(pc).join(' ')} | best ${pc(b)} | audible after the call ${pc(x)} | audible before it ${pc(z)} | best with lopsided playbook ${pc(lop)}`);
  console.log(`score ${avg(g=>g.you)}-${avg(g=>g.rival)}, ${avg(g=>g.stats.snaps)} snaps, ${(t.audibles/1200).toFixed(1)} audibles, energy ${(t.energy.reduce((x,y)=>x+y)/t.energy.length).toFixed(0)}`);
  console.log(JSON.stringify(t.use));
  console.log(`won toss ${pc(rate({first:true},best,2500))} | lost toss ${pc(rate({first:false},best,2500))}`);
  assert.ok(a[0]<a[2]&&s<b&&r<b&&lop<b+.03);
});
