import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,callPlay,kick,canKick,setFormation,rankCalls,unit,rating} from '../src/match.js';
import {OFF,DEF,CHART,FORMS,winProb,fit} from '../src/rules.js';

function playGame(opts,policy){
  const M=createMatch(opts);let guard=0;
  while(!M.over){
    assert.ok(++guard<2000,'match never ended');
    if(canKick(M)){assert.ok(kick(M).length);continue}
    const p=policy(M);setFormation(M,p.formation);
    assert.ok(callPlay(M,unit(M).moves.findIndex(m=>m.t===p.type)).length);
  }
  assert.notEqual(M.you,M.rival);
  return M;
}
const follow=M=>M.suggestion;
const best=M=>{const c=rankCalls(M)[0];return{type:c.type,formation:c.formations[0]}};
const any=a=>a[Math.floor(Math.random()*a.length)];
const random=M=>({type:any(unit(M).moves.filter(m=>m.u)).t,formation:any(Object.keys(FORMS[M.yourBall?'off':'def']))});
const rate=(o,p,n=3000)=>{let w=0;for(let i=0;i<n;i++){const M=playGame(o,p);w+=M.you>M.rival}return w/n};

test('every type beats one type and loses to one',()=>{
  for(const o of OFF)assert.deepEqual(DEF.map(d=>CHART[o][d]).sort(),[-1,0,0,1]);
  for(const d of DEF)assert.deepEqual(OFF.map(o=>CHART[o][d]).sort(),[-1,0,0,1]);
});
test('better players and better matchups win more',()=>{
  assert.ok(winProb({ovr:90},'RUN',{ovr:80},'ZONE')>winProb({ovr:80},'RUN',{ovr:80},'ZONE'));
  assert.ok(winProb({ovr:80},'RUN',{ovr:80},'BLITZ')>winProb({ovr:80},'RUN',{ovr:80},'ZBLITZ'));
});
test('size helps runs, speed helps passes, middle ignores both',()=>{
  assert.ok(fit('RUN',1,0)>1&&fit('LONG',1,0)<1&&fit('MIDDLE',1,-1)===1);
});
test('upgrading a key player raises the play he powers',()=>{
  const M=createMatch(),u=M.teams.u.off,run=u.moves[0],before=rating(u,run);
  u.men.find(p=>p.slot==='G').ovr=99;assert.ok(rating(u,run)>before);
});
test('better coordinators win more games',()=>{
  const r=[55,75,95].map(n=>rate({oc:n,dc:n},follow));
  console.log('follow OC/DC 55/75/95:',r.map(x=>(x*100).toFixed(0)+'%').join(' '),'| random',(rate({},random)*100).toFixed(0)+'%','| best',(rate({},best)*100).toFixed(0)+'%');
  assert.ok(r[0]<r[1]&&r[1]<r[2]);
});
