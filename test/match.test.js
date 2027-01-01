import {skill,archetype,SPOT_NAME,swap,applyLineup,lineupOf,tally} from '../src/players.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,lineUp,snapBall,trickPlay,kick,canKick,canTrick,askCoach,autoDecide,audible,canAudible,audibles,outlook,currentPlay,clockExpired,rankCalls,battles,guards,ROWS,lookOf,offenseWeights,unit,side,player,plays,ASKS,quarter,gameClock,isOvertime,REGULATION} from '../src/match.js';
import {OFF,DEF,HELP,FORMS,winProb,snap,foeOf,adjust,flagRisk} from '../src/rules.js';
import {LEAGUES,START,leagueAt,settle,opponent} from '../src/league.js';
import {PLAYS,playById,defaultBook,trimBook,FAVORITES,SLOTS,SUBS,posOf,POSITION,createTeams} from '../src/teams.js';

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
      // look at how they lined up, and get out of a bad play
      const l=audibles(M).map(x=>[x.id,outlook(M,x)]).sort((a,b)=>b[1]-a[1])[0];
      if(l&&l[1]>outlook(M,currentPlay(M))+.1){assert.ok(audible(M,l[0],20).length);if(tally)tally.audibles++}
    }
    if(tally){const x=playById(M.play);for(const k of[side(M)+' '+x.formation,x.type])tally.use[k]=(tally.use[k]??0)+1}
    assert.ok(snapBall(M).length);
    for(const u of[M.teams.u.off,M.teams.u.def,M.teams.r.off,M.teams.r.def])for(const x of u.men)assert.ok(x.energy>=0&&x.energy<=100);
  }
  if(tally)tally.games.push(M);
  return M;
}
const random=M=>any(plays(M)),best=M=>rankCalls(M)[0],sharp=M=>({...best(M),audible:true}),blind=M=>({...any(plays(M)),audible:true}),spam=M=>plays(M)[1];
const auto=M=>autoDecide({...M,momentum:0,down:Math.min(M.down,3)});
const rate=(o,p,n=250,t)=>{let w=0;for(let i=0;i<n;i++){const M=playGame(typeof o==='function'?o():o,p,t);w+=M.you>M.rival}return w/n};
const pc=x=>(x*100).toFixed(0)+'%';

test('two passes for each of the nine spots, and runs to all four lanes',()=>{
  const n={};for(const p of PLAYS.filter(p=>p.side==='off'))n[(p.type==='RUN'?'':p.type+' ')+p.way]=(n[(p.type==='RUN'?'':p.type+' ')+p.way]??0)+1;
  for(const t of['SHORT','MIDDLE','LONG'])for(const w of['left','middle','right'])assert.equal(n[t+' '+w],2,t+w);
  for(const w of['inside left','inside right','outside left','outside right'])assert.ok(n[w]>=1,w);
  assert.ok(PLAYS.every(p=>p.way!=='middle'||!p.key.some(k=>k==='WR1'||k==='WR2')),'a double never touches the middle');
});
test('each spot opens and closes with what they show',()=>{
  const look=(formation,help='none')=>({formation,help}),pass=(t,w,d)=>adjust('WR3','CB3',t,'Base',d,w),run=(w,d)=>adjust('LG','DT1','RUN','Heavy',d,w);
  assert.ok(run('outside left',look('Stacked'))<run('inside left',look('Stacked'))&&run('inside left',look('Nickel'))<run('outside left',look('Nickel')));
  assert.ok(pass('LONG','middle',look('Base','box'))<pass('LONG','left',look('Base','box'))&&pass('LONG','middle',look('Base','deep'))>0&&pass('SHORT','middle',look('Base','deep'))<0);
  assert.ok(pass('MIDDLE','middle',look('Stacked'))<0&&pass('MIDDLE','middle',look('Nickel'))>0);
  assert.equal(pass('MIDDLE','middle',look('Base','left')),pass('MIDDLE','middle',look('Base','right')));
});
test('every player always has someone across from him who is on the field',()=>{
  const on=(sd,f)=>SLOTS[sd].filter(s=>SUBS.includes(s)?s===FORMS[sd][f].in:s!==FORMS[sd][f].out);
  for(const d in FORMS.def)for(const p of PLAYS.filter(p=>p.side==='off')){
    const f=p.formation,foes=p.key.map(k=>foeOf(k,p.type,d,p.way));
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
  for(const sd of['off','def']){assert.ok(new Set(defaultBook()[sd].flatMap(id=>playById(id).key)).size>=9,'most of the team matters in the starting favorites');const b=defaultBook()[sd];assert.equal(b.length,FAVORITES);b.forEach(id=>assert.equal(playById(id).side,sd))}
});
test('eleven on the field in every formation, 26 on the roster',()=>{
  for(const sd of['off','def']){
    assert.equal(SLOTS[sd].length,13);
    for(const f of Object.values(FORMS[sd]))assert.equal(SLOTS[sd].filter(s=>SUBS.includes(s)?s===f.in:s!==f.out).length,11);
    for(const t of Object.values(createTeams()))assert.deepEqual(t[sd].men.map(m=>m.slot),SLOTS[sd]);
    for(const s of SLOTS[sd]){assert.ok(POSITION[posOf(s)]);assert.ok(PLAYS.filter(p=>p.key.includes(s)).length>=2,s)}
  }
  assert.equal(Object.keys(POSITION).length,12);
  for(const p of PLAYS.filter(p=>p.side==='off'&&p.type!=='RUN'))assert.equal(p.key.filter(k=>/^(RB|WR|TE)/.test(k)).length,1,p.name+' has one target');
});
test('a longer saved list is trimmed to six, two a formation where it can',()=>{
  const old=['power','inside-zone','stick','slants','pa-boot','y-cross','drive','four-verts','pa-crossers'],b=trimBook(old);assert.equal(b.length,FAVORITES);
  for(const f of['Heavy','Base','Spread'])assert.equal(b.filter(id=>playById(id).formation===f).length,2);
  assert.deepEqual(trimBook(['power']),['power']);assert.equal(trimBook(PLAYS.filter(p=>p.formation==='Nickel').map(p=>p.id)).length,FAVORITES);
  for(const sd of['off','def'])for(const id of defaultBook()[sd])assert.ok(defaultBook()[sd].some(x=>x!==id&&playById(x).formation===playById(id).formation),id+' can be audibled out of');
});
test('any play can be called, not just favorites',()=>{const M=createMatch({first:true});assert.ok(!M.book.off.includes('air-six'));assert.ok(lineUp(M,'air-six').length);assert.ok(snapBall(M).length)});
test('tired players make a play worse',()=>{
  const M=createMatch({first:true}),e=()=>{lineUp(M,'inside-zone');return battles(M)[0].edge},before=e();
  player(unit(M),'RB').energy=0;assert.equal(e(),before-22);
});
test('each coordinator can be asked a few times',()=>{
  for(const mine of[true,false]){const M=createMatch({first:mine});for(let i=0;i<ASKS;i++){M.advice=null;assert.ok(askCoach(M))}M.advice=null;assert.equal(askCoach(M),null)}
});
test('a play commits you, and the defense answers once',()=>{
  const M=createMatch({first:true});assert.equal(M.look,null,'nothing to peek at in the huddle');assert.ok(!canAudible(M));
  lineUp(M,'slants');assert.equal(M.formation,'Spread');const look=M.look;assert.ok(look);
  assert.equal(lineUp(M,'power').length,0);assert.equal(M.play,'slants');assert.equal(M.look,look);
});
test('an audible changes the play, not the players, once per snap',()=>{
  for(let i=0;i<60;i++){
    const M=createMatch({first:true});lineUp(M,'slants');const front=M.rivalFormation;
    assert.ok(audibles(M).every(p=>p.formation==='Spread'&&p.id!=='slants'));assert.equal(audibles(M)[0].id,'pa-crossers','favorites first');
    assert.equal(audible(M,'power',20).length,0,'Power needs Heavy');assert.equal(audible(M,PLAYS.find(p=>p.formation==='Spread'&&p.id!=='slants'&&!audibles(M).includes(p)).id,20).length,0,'not one of the three');
    assert.ok(audible(M,'pa-crossers',20).length);assert.equal(M.play,'pa-crossers');assert.equal(M.formation,'Spread');assert.equal(M.rivalFormation,front,'they cannot substitute either');
    assert.equal(audible(M,'slants',20).length,0);assert.ok(snapBall(M)[0].type==='CALL');
  }
});
test('always three audibles, favorites first, never all alike',()=>{
  for(const p of PLAYS){const M=createMatch({first:p.side==='off'});for(const book of[defaultBook()[p.side],[],PLAYS.filter(x=>x.side===p.side&&x.formation===p.formation).map(x=>x.id)]){
    M.book[p.side]=book;M.play=p.id;const l=audibles(M);assert.equal(l.length,3,p.name);assert.equal(new Set(l.map(x=>x.id)).size,3);assert.ok(l.every(x=>x.formation===p.formation&&x!==p));
    assert.deepEqual(l.map(x=>book.includes(x.id)),l.map(x=>book.includes(x.id)).sort((a,b)=>b-a));assert.ok(new Set([p,...l].map(x=>x.type)).size>=2,p.name);assert.deepEqual(audibles(M),l)}}
});
test('a late audible risks a flag, and a very late one is a delay of game',()=>{
  assert.equal(flagRisk(8),0);assert.ok(flagRisk(2)>flagRisk(6)&&flagRisk(6)>0);
  const M=createMatch({first:true});lineUp(M,'slants');assert.equal(audible(M,'pa-crossers',0)[0].type,'DELAY');assert.equal(M.yard,30);assert.equal(M.step,'call');
  let flags=0;for(let i=0;i<400;i++){const N=createMatch({first:true});lineUp(N,'slants');audible(N,'pa-crossers',1);const e=snapBall(N)[0];if(e.type==='FLAG'){flags++;assert.deepEqual([N.yard,N.dist,N.down,e.kind],[30,15,1,'False start'])}}
  assert.ok(flags>120&&flags<270,flags);
  const D=createMatch({first:false});lineUp(D,'cover-1');let k=0;while(D.rushed<1&&k++<1){audible(D,audibles(D)[0].id,1);D.rushed=1}const y=D.yard;assert.equal(snapBall(D)[0].kind,'Offside');assert.equal(D.yard,y+5);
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
  const team=run=>{const t=createTeams();for(const p of t.u.off.men)p.ovr=p.a=p.b=/^(RB|LT|LG|C|RG|RT|TE)/.test(p.slot)===run?88:76;return t};
  const share=run=>{let r=0,n=0;for(let g=0;g<40;g++){const M=createMatch({teams:team(run)});while(!M.over){if(canKick(M)){kick(M);continue}const b=rankCalls(M)[0];if(M.yourBall){n++;r+=b.type==='RUN'}lineUp(M,b.id);snapBall(M)}}return r/n};
  const a=share(true),b=share(false);console.log(`best call is a run: power team ${pc(a)}, passing team ${pc(b)}`);assert.ok(a>b+.2);
});
test('the coverage grid tells the truth: green spots hold, red spots leak, and nothing covers it all',()=>{
  const T={g:[0,0],r:[0,0]};
  for(let g=0;g<120;g++){const M=createMatch({first:false});while(!M.over){if(canKick(M)){kick(M);continue}const id=any(plays(M)).id;lineUp(M,id);
    if(M.yourBall){snapBall(M);continue}
    const G=guards(M,currentPlay(M)),flat=G.flat();assert.equal(flat.length,12);const p=playById(M.look),v=G[ROWS.indexOf(p.type)][p.way.endsWith('left')?0:p.way.endsWith('right')?2:1],c=snapBall(M)[0],k=v>=2.5?'g':v<=-2.5?'r':null;if(k&&c.type==='CALL'){T[k][0]++;T[k][1]+=c.won}}}
  const w=k=>T[k][1]/T[k][0];console.log(`they attack a green spot: you win ${pc(w('g'))}, a red one: ${pc(w('r'))}`);assert.ok(w('g')>w('r')+.18);
  const M=createMatch({first:false});for(const p of PLAYS.filter(p=>p.side==='def'))assert.ok(guards(M,p).flat().some(v=>v<2.5),p.name);
});
test('disguises fool them at first, cost some coverage, and wear thin',()=>{
  const fakes=PLAYS.filter(p=>p.fake);assert.equal(fakes.length,6);assert.deepEqual(new Set(fakes.map(p=>p.formation)),new Set(['Base','Nickel','Stacked']));
  for(const p of fakes){assert.notEqual(p.fake,p.help);
    const M=createMatch({first:false});lineUp(M,p.id);assert.equal(lookOf(M).help,p.fake,'they see the fake');
    const honest={...p,fake:undefined},grid=c=>guards(M,c).flat().map(v=>v.toFixed(2)).join();assert.notEqual(grid(p),grid(honest),'late help is different help')}
  // a safety who looks deep invites the run; the more you lie the less they believe it
  const runs=n=>{let r=0;for(let i=0;i<150;i++){const M=createMatch({first:false});M.rivalFormation='Base';M.tape.def=Array(n).fill('safety-blitz');const w=offenseWeights(M,playById('safety-blitz')),t=Object.values(w).reduce((a,b)=>a+b);for(const id in w)if(playById(id).type==='RUN')r+=w[id]/t}return r/150};
  const fresh=runs(0),stale=runs(6);
  // calling it every snap is worse than mixing it in
  const M0=()=>createMatch({first:false});for(let i=0;i<200;i++){const M=M0();lineUp(M,any(fakes).id);const c=snapBall(M)[0];if(c.type==='CALL')assert.equal(c.disguised,true)}
  for(let i=0;i<300;i++){const M=createMatch({first:true});lineUp(M,any(plays(M)).id);assert.ok(!playById(M.look).fake,'rivals stay honest')}
  console.log(`they run into a fake-deep look ${pc(fresh)} of the time, ${pc(stale)} once they stop believing it`);assert.ok(fresh>stale+.03);
});
test('attributes: each averages to the overall, matters in its job, and swaps keep the roster intact',()=>{
  const t=createTeams();for(const u of[t.u.off,t.u.def,t.r.off,t.r.def])for(const p of u.men){assert.ok(Math.abs((p.a+p.b)/2-p.ovr)<=2,p.name);assert.ok(p.a<=99&&p.b<=99);assert.equal(archetype(p).length>3,true);assert.ok(SPOT_NAME[p.slot])}
  assert.deepEqual([skill('WR','LONG','left'),skill('WR','SHORT','left'),skill('RB','RUN','outside left'),skill('RB','RUN','inside left'),skill('G','RUN'),skill('G','LONG')],['a','b','a','b','a','b']);
  const M=createMatch({first:true}),men=M.teams.u.off.men;lineUp(M,'four-verts');const long=battles(M).find(l=>l.kind==='catch').you.n;assert.equal(long,player(unit(M),'WR1').a,'speed on a long throw');
  const before=lineupOf(men);assert.ok(swap(men,'WR1','WR2'));assert.ok(!swap(men,'WR1','RB'));assert.equal(player({men},'WR1').name,'Zip Carter');assert.equal(player({men},'WR1').home,'WR2');assert.deepEqual(men.map(p=>p.slot),SLOTS.off);
  const fresh=createTeams().u.off.men;applyLineup(fresh,lineupOf(men));assert.equal(fresh.find(p=>p.slot==='WR2').name,'Jet Rollins');applyLineup(fresh,before);assert.deepEqual(lineupOf(fresh),before);
  applyLineup(fresh,['nobody']);applyLineup(fresh,[...before].reverse());assert.deepEqual(lineupOf(fresh),before,'nonsense is ignored');
});
test('career totals add up to what happened',()=>{
  const book={};let yards=0,td=0;for(let g=0;g<20;g++){const M=createMatch();while(!M.over){if(canKick(M)){kick(M);continue}const mine=M.yourBall;lineUp(M,any(plays(M)).id);const e=snapBall(M);tally(book,e);if(mine&&e[0].type==='CALL'){const g=e.find(x=>x.type==='GAIN');if(g&&!g.incomplete)yards+=g.yards;if(e.some(x=>x.type==='SCORE'&&x.how==='TD'))td++}}}
  const sum=(k,f)=>Object.entries(book).filter(([n])=>f(n)).reduce((a,[,s])=>a+s[k],0),qb=n=>n==='Dex Cannon';assert.equal(sum('yards',n=>!qb(n)),yards);assert.equal(sum('td',n=>!qb(n)),td);assert.ok(sum('take',()=>true)>0);
});
test('leaning on one play stops working',()=>{
  let first=[0,0],later=[0,0];
  for(let g=0;g<500;g++){const M=createMatch({first:true}),id=M.book.off[g%FAVORITES];for(let i=0;i<5;i++){M.yard=35;M.down=1;M.dist=10;M.yourBall=true;for(const t of[M.teams.u.off,M.teams.r.def])t.men.forEach(p=>p.energy=100);
    lineUp(M,id);const e=battles(M,currentPlay(M),playById(M.look)).reduce((a,l)=>a+l.edge,0)/3,b=i?later:first;b[0]++;b[1]+=e;snapBall(M);if(M.over||!M.yourBall)break;M.step='call'}}
  const x=first[1]/first[0],y=later[1]/later[0];console.log(`same play over and over, average edge: first call ${x.toFixed(1)}, repeated ${y.toFixed(1)}`);assert.ok(y<x-1);
});
test('balance',()=>{
  const t={energy:[],use:{},audibles:0,games:[]},r=rate({},random),s=rate({},spam),b=rate({},best),x=rate({},sharp,250,t),z=rate({},blind);
  const a=[55,75,95].map(n=>rate({oc:n,dc:n},auto));
  const lop=rate(()=>({book:{off:PLAYS.filter(p=>p.type==='RUN'||p.type==='SHORT').slice(0,9).map(p=>p.id),def:defaultBook().def}}),best);
  const avg=f=>(t.games.reduce((x,g)=>x+f(g),0)/t.games.length).toFixed(1);
  console.log(`random ${pc(r)} | one play all game ${pc(s)} | auto 55/75/95 ${a.map(pc).join(' ')} | best ${pc(b)} | with audibles ${pc(x)}, random huddle with audibles ${pc(z)} | best with lopsided playbook ${pc(lop)}`);
  console.log(`score ${avg(g=>g.you)}-${avg(g=>g.rival)}, ${avg(g=>g.stats.snaps)} snaps, ${(t.audibles/250).toFixed(1)} audibles, energy ${(t.energy.reduce((x,y)=>x+y)/t.energy.length).toFixed(0)}`);
  console.log(JSON.stringify(t.use));
  console.log(`won toss ${pc(rate({first:true},best,250))} | lost toss ${pc(rate({first:false},best,250))}`);
  assert.ok(a[0]<a[2]&&s<b-.2&&r<b-.3&&z>r+.1);
});
test('the tutorial is fair to look at: every lesson shows what the coach says, and ends as planned',async()=>{
  const {tutorialMatch,stage}=await import('../src/tutorial.js'),avg=M=>battles(M).reduce((a,l)=>a+l.edge,0)/3;
  for(let i=0;i<30;i++){
    const M=tutorialMatch();assert.ok(player(M.teams.r.def,'DT1').ovr===73&&player(M.teams.u.off,'LG').ovr===90);
    lineUp(M,'inside-zone');assert.equal(M.rivalFormation,'Nickel');assert.ok(battles(M).every(l=>l.edge>=3),'all green');
    let e=snapBall(M);assert.ok(e[0].won&&e[0].roll<e[0].chance&&e[0].chance>.6);assert.deepEqual([M.yard,M.down,M.dist],[48,2,2]);
    stage(M,'double');lineUp(M,'slants');assert.ok(battles(M).find(l=>l.you.slot==='WR1').edge<=-3,'Rollins is red');
    assert.ok(audible(M,'pa-crossers',20).length);assert.ok(battles(M).find(l=>l.you.slot==='WR4').edge>=3,'Vale is green');
    e=snapBall(M);assert.ok(e[0].chance>.45);assert.equal(M.yard,75);assert.equal(M.down,1);
    stage(M,'trap');lineUp(M,'pa-boot');assert.equal(M.rivalFormation,'Stacked');assert.ok(avg(M)>3);
    e=snapBall(M);assert.ok(e[0].chance>.5);assert.equal(M.you,7);assert.equal(M.yourBall,false);
    stage(M,'stop');lineUp(M,'three-deep');e=snapBall(M);assert.ok(e[0].won&&e[0].chance>.5&&e[0].rivalType==='RUN');assert.deepEqual([M.yard,M.down,M.dist],[32,2,13]);
    stage(M,'pick');lineUp(M,'cover-4');e=snapBall(M);assert.ok(e[0].chance>.5);assert.equal(e[1].kind,'INT');assert.ok(M.yourBall);
  }
});

test('trophies go up on a win, and a loss never costs you a league',()=>{
  let r=START;for(let i=0;i<5;i++)r=settle(r,false).road;assert.equal(r.trophies,0);
  let ups=[];for(let i=0;i<70;i++){const s=settle(r,true);assert.equal(s.change,30);if(s.promoted!==null)ups.push(s.promoted);r=s.road}
  assert.deepEqual(ups,[1,2,3,4]);
  for(let i=0;i<200;i++)r=settle(r,false).road;assert.equal(r.trophies,LEAGUES[4].at);assert.equal(leagueAt(r.best),4);
  const edge=settle({trophies:305,best:305},false);assert.equal(edge.road.trophies,300);assert.equal(edge.change,-5);assert.equal(edge.promoted,null);
});
test('opponents fit the league: never the same one twice, close in trophies, better as you climb',()=>{
  const avg=at=>{let n=0;for(let i=0;i<60;i++){const f=opponent({trophies:at,best:at}),t=createTeams(f.shift).r;n+=[...t.off.men,...t.def.men].reduce((a,p)=>a+p.ovr,0)/26}return n/60};
  assert.ok(avg(1800)-avg(0)>4);
  let last;for(let i=0;i<200;i++){const f=opponent({trophies:500,best:500},last);assert.notEqual(f.team,last);last=f.team;assert.ok(Math.abs(f.trophies-500)<45)}
});
test('only Pro and Legends rivals disguise their defense, and you see the lie until the snap',()=>{
  const fakes=at=>{const foe=opponent({trophies:at,best:at});let n=0;for(let i=0;i<400;i++){const M=createMatch({first:true,foe});lineUp(M,M.book.off[0]);const p=playById(M.look);if(p.fake){n++;assert.equal(lookOf(M).help,p.fake);assert.equal(snapBall(M).find(e=>e.type==='CALL')?.disguised??true,true)}}return n};
  assert.equal(fakes(700),0);assert.ok(fakes(1200)>20);
});
