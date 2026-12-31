import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,lineUp,snapBall,trickPlay,kick,canKick,canTrick,askCoach,autoDecide,audible,canAudible,fromFormation,outlook,currentPlay,clockExpired,rankCalls,battles,unit,side,player,plays,ASKS,quarter,gameClock,isOvertime,REGULATION} from '../src/match.js';
import {OFF,DEF,HELP,FORMS,winProb,snap,foeOf,adjust} from '../src/rules.js';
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
      // never happy with the first look: try another formation and hope they are stuck
      const alt=Object.keys(FORMS[side(M)]).filter(f=>f!==M.formation),e=f=>battles(M,fromFormation(playById(M.play),f)).reduce((a,l)=>a+l.edge,0)/3;
      if(M.yourBall){const f=alt.sort((a,b)=>e(b)-e(a))[0];if(e(f)>e(M.formation)+3){assert.ok(audible(M,f).length);if(tally)tally.audibles++}}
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
const rate=(o,p,n=250,t)=>{let w=0;for(let i=0;i<n;i++){const M=playGame(typeof o==='function'?o():o,p,t);w+=M.you>M.rival}return w/n};
const pc=x=>(x*100).toFixed(0)+'%';

test('every player always has someone across from him who is on the field',()=>{
  const on=(sd,f)=>SLOTS[sd].filter(s=>SUBS.includes(s)?s===FORMS[sd][f].in:s!==FORMS[sd][f].out);
  for(const f in FORMS.off)for(const d in FORMS.def)for(const p of PLAYS.filter(p=>p.side==='off')){
    const foes=fromFormation(p,f).key.map(k=>foeOf(k,p.type,d));
    for(const x of foes)assert.ok(on('def',d).includes(x),`${p.name} ${f} ${d} ${x}`);assert.equal(new Set(foes).size,3,`${p.name} ${f} ${d}: ${foes}`)}
  for(const p of PLAYS)assert.equal(p.side==='def',HELP.includes(p.help),p.name);
});
test('lineups decide who is in the wrong job',()=>{
  const a=(s,f,t,o,d)=>adjust(s,f,t,o,d),base={formation:'Base',help:'deep'},nick={formation:'Nickel',help:'deep'};
  assert.ok(a('WR3','LB1','MIDDLE','Base',base)<a('WR3','CB3','MIDDLE','Base',nick),'a linebacker on a receiver');
  assert.ok(a('TE2','CB3','RUN','Heavy',nick)<a('TE2','LB1','RUN','Heavy',base),'a corner against a tight end');
  assert.ok(a('RB','S1','RUN','Heavy',nick)<a('RB','S1','RUN','Spread',nick),'more blockers');
  assert.ok(a('WR1','CB1','LONG','Base',{...base,help:'left'})>0&&a('WR2','CB2','LONG','Base',{...base,help:'left'})<0,'doubling one side frees the other');
  assert.ok(a('QB','S1','LONG','Base',{...base,help:'box'})<0,'a safety up front leaves it open deep');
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
test('any play can be called, not just favorites',()=>{const M=createMatch({first:true});assert.ok(!M.book.off.includes('air-six'));assert.ok(lineUp(M,'air-six').length);assert.ok(snapBall(M).length)});
test('tired players make a play worse',()=>{
  const M=createMatch({first:true}),e=()=>{lineUp(M,'inside-zone');return battles(M)[0].edge},before=e();
  player(unit(M),'RB').energy=20;assert.equal(e(),before-24);
});
test('each coordinator can be asked a few times',()=>{
  for(const mine of[true,false]){const M=createMatch({first:mine});for(let i=0;i<ASKS;i++){M.advice=null;assert.ok(askCoach(M))}M.advice=null;assert.equal(askCoach(M),null)}
});
test('an audible switches formation once, before or after the call, and keeps the play',()=>{
  const M=createMatch({first:true});lineUp(M,'slants');const first=M.look;lineUp(M,'power');lineUp(M,'slants');assert.equal(M.look,first,'looking around never changes their answer');assert.equal(audible(M,'Spread').length,0,'already in Spread');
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
  for(const o of OFF)for(let i=0;i<2000;i++){const r=snap(winProb(i%20-10,o),o);assert.equal(r.won,r.roll<r.p);if(r.won)assert.ok(r.yards>=5&&!r.turnover&&!r.inc);else assert.ok(r.yards<=5)}
});
test('what you can see matters more than what you cannot',()=>{
  const B={good:[0,0],even:[0,0],bad:[0,0]};let vis=0,hid=0,n=0;
  for(let g=0;g<150;g++){const M=createMatch();while(!M.over){if(canKick(M)){kick(M);continue}lineUp(M,any(plays(M)).id);
    if(!M.yourBall){snapBall(M);continue}
    const seen=battles(M).reduce((a,l)=>a+l.edge,0)/3,c=snapBall(M)[0],k=seen>=5?'good':seen<=-5?'bad':'even';B[k][0]++;B[k][1]+=c.won;vis+=seen**2;hid+=(c.edge-seen)**2;n++}}
  const w=k=>B[k][1]/B[k][0];
  console.log(`win the snap when the battles you see are good ${pc(w('good'))}, even ${pc(w('even'))}, bad ${pc(w('bad'))} | spread seen ${Math.sqrt(vis/n).toFixed(1)}, hidden ${Math.sqrt(hid/n).toFixed(1)}`);
  assert.ok(w('good')>w('bad')+.25&&vis>hid*2);
});
test('your roster decides which plays are yours',()=>{
  // same calls, two teams: one built to run, one built to throw
  const team=run=>{const t=createTeams();for(const p of t.u.off.men)p.ovr=/^(RB|LT|LG|C|RG|RT|TE)/.test(p.slot)===run?88:76;return t};
  const share=run=>{let r=0,n=0;for(let g=0;g<40;g++){const M=createMatch({teams:team(run)});while(!M.over){if(canKick(M)){kick(M);continue}const b=rankCalls(M)[0];if(M.yourBall){n++;r+=b.type==='RUN'}lineUp(M,b.id);snapBall(M)}}return r/n};
  const a=share(true),b=share(false);console.log(`best call is a run: power team ${pc(a)}, passing team ${pc(b)}`);assert.ok(a>b+.2);
});
test('leaning on one play stops working',()=>{
  let first=[0,0],later=[0,0];
  for(let g=0;g<500;g++){const M=createMatch({first:true}),id=M.book.off[g%9];for(let i=0;i<5;i++){M.yard=35;M.down=1;M.dist=10;M.yourBall=true;for(const t of[M.teams.u.off,M.teams.r.def])t.men.forEach(p=>p.energy=100);
    lineUp(M,id);const e=battles(M,currentPlay(M),playById(M.look)).reduce((a,l)=>a+l.edge,0)/3,b=i?later:first;b[0]++;b[1]+=e;snapBall(M);if(M.over||!M.yourBall)break;M.step='call'}}
  const x=first[1]/first[0],y=later[1]/later[0];console.log(`same play over and over, average edge: first call ${x.toFixed(1)}, repeated ${y.toFixed(1)}`);assert.ok(y<x-1);
});
test('balance',()=>{
  const t={energy:[],use:{},audibles:0,games:[]},r=rate({},random),s=rate({},spam),b=rate({},best),x=rate({},sharp,250,t),z=rate({},scout);
  const a=[55,75,95].map(n=>rate({oc:n,dc:n},auto));
  const lop=rate(()=>({book:{off:PLAYS.filter(p=>p.type==='RUN'||p.type==='SHORT').slice(0,9).map(p=>p.id),def:defaultBook().def}}),best);
  const avg=f=>(t.games.reduce((x,g)=>x+f(g),0)/t.games.length).toFixed(1);
  console.log(`random ${pc(r)} | one play all game ${pc(s)} | auto 55/75/95 ${a.map(pc).join(' ')} | best ${pc(b)} | with audibles ${pc(x)}, audible first ${pc(z)} | best with lopsided playbook ${pc(lop)}`);
  console.log(`score ${avg(g=>g.you)}-${avg(g=>g.rival)}, ${avg(g=>g.stats.snaps)} snaps, ${(t.audibles/250).toFixed(1)} audibles, energy ${(t.energy.reduce((x,y)=>x+y)/t.energy.length).toFixed(0)}`);
  console.log(JSON.stringify(t.use));
  console.log(`won toss ${pc(rate({first:true},best,250))} | lost toss ${pc(rate({first:false},best,250))}`);
  assert.ok(a[0]<a[2]&&s<b-.2&&r<b-.3&&x<b+.12);
});
