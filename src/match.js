// The whole match as a state machine. Nothing here draws or waits:
// every action changes the match and returns a list of events for the UI to play back.
import {OFF,DEF,CHART,FORMS,MISFIT,rnd,snap,winProb,fit,kickOdds,coachOdds,pickForm,pickWeighted,callWeights} from './rules.js';
import {createTeams} from './teams.js';

export const REGULATION=6; // possessions, three each

export function createMatch({oc=75,dc=75,teams=createTeams(),style}={}){
  const M={version:1,teams,oc,dc,style:style??{off:OFF[rnd(0,3)],def:DEF[rnd(0,3)]},
    you:0,rival:0,possession:0,yourBall:true,yard:35,down:1,dist:10,
    formation:'Base',rivalFormation:'Base',lastBulk:0,recent:[],suggestion:null,over:false,
    stats:{snaps:0,yards:0,superEffective:0}};
  readyUp(M);
  return M;
}

// --- reading the match
export const side=M=>M.yourBall?'off':'def';
export const rivalSide=M=>M.yourBall?'def':'off';
export const unit=M=>M.teams.u[side(M)];
export const rivalUnit=M=>M.teams.r[rivalSide(M)];
export const player=(u,slot)=>u.men.find(p=>p.slot===slot);
const mine=M=>FORMS[side(M)][M.formation],theirs=M=>FORMS[rivalSide(M)][M.rivalFormation];
// a substitute takes over the role of the man he replaced
export const keySlots=(move,f)=>move.key.map(k=>k===f.out?f.in:k);
export const rating=(u,move,f={})=>Math.round(move.key.reduce((a,k)=>a+(k===f.out?player(u,f.in).ovr-(f.bulk>0?MISFIT:0):player(u,k).ovr),0)/3);
const leader=(u,slots)=>slots.map(k=>player(u,k)).sort((a,b)=>b.ovr-a.ovr)[0];
export const beats=(M,type)=>M.yourBall?DEF.find(d=>CHART[type][d]===1):OFF.find(o=>CHART[o][type]===-1);
export const canKick=M=>!M.over&&M.yourBall&&M.down===4;
export const kickType=M=>117-M.yard<=60?'FIELD_GOAL':'PUNT';

const weights=(M,f)=>callWeights({type:M.style[rivalSide(M)]},rivalSide(M),M,M.recent,theirs(M).bulk,f.bulk);

// True chance your side wins the snap, against everything the rivals might call.
export function outlook(M,move,f){
  const w=weights(M,f),total=Object.values(w).reduce((a,b)=>a+b),rf=theirs(M);let e=0;
  for(const t in w){
    const you={ovr:rating(unit(M),move,f)},them={ovr:rating(rivalUnit(M),rivalUnit(M).moves.find(x=>x.t===t),rf)};
    if(M.yourBall){you.fit=fit(move.t,f.bulk,rf.bulk);e+=w[t]/total*winProb(you,move.t,them,t)}
    else{them.fit=fit(t,rf.bulk,f.bulk);e+=w[t]/total*(1-winProb(them,t,you,move.t))}
  }
  if(M.yourBall){
    if(M.dist<=3&&move.t==='RUN')e+=.04;
    if(M.dist>=8&&M.down>=3)e+=move.t==='LONG'?.06:move.t==='MIDDLE'?.04:0;
  }
  return e;
}
export function rankCalls(M){
  return unit(M).moves.filter(m=>m.u).map(m=>{
    const f=Object.entries(FORMS[side(M)]).map(([name,f])=>({name,e:outlook(M,m,f)})).sort((a,b)=>b.e-a.e);
    return{type:m.t,play:m.n,formations:f.map(x=>x.name),e:f[0].e};
  }).sort((a,b)=>b.e-a.e);
}
// The ranking is always right. The coordinator's rating decides whether you hear the best, a middling or the worst call.
function suggest(M){
  const list=rankCalls(M),odds=coachOdds(M.yourBall?M.oc:M.dc),r=Math.random();
  const tier=r<odds.best?0:r<odds.best+odds.mid?1:2;
  const pick=list[tier===0?0:tier===1?Math.min(rnd(1,2),list.length-1):list.length-1];
  return{type:pick.type,play:pick.play,formation:pick.formations[tier],expects:beats(M,pick.type)};
}
function readyUp(M){
  if(unit(M).moves.every(m=>!m.u))unit(M).moves.forEach(m=>m.u=1); // never leave nothing to call
  M.rivalFormation=pickForm(rivalSide(M),M.style[rivalSide(M)],M,M.lastBulk);
  M.suggestion=suggest(M);
}

// --- actions
export function setFormation(M,name){if(!M.over&&FORMS[side(M)][name])M.formation=name}

export function callPlay(M,index){
  const u=unit(M),r=rivalUnit(M),move=u.moves[index],f=mine(M),rf=theirs(M);
  if(M.over||!move?.u)return[];
  const theirType=pickWeighted(weights(M,f)),theirMove=r.moves.find(x=>x.t===theirType);
  const slots=keySlots(move,f),rivalSlots=keySlots(theirMove,rf),you=leader(u,slots),them=leader(r,rivalSlots);
  move.u--;M.recent=[...M.recent,move.t].slice(-3);M.lastBulk=f.bulk;M.stats.snaps++;
  const A={ovr:rating(u,move,f)},B={ovr:rating(r,theirMove,rf)},off=M.yourBall;
  const offType=off?move.t:theirType;
  (off?A:B).fit=off?fit(offType,f.bulk,rf.bulk):fit(offType,rf.bulk,f.bulk);
  const res=off?snap(A,offType,B,theirType):snap(B,offType,A,move.t);
  const runner=off?you:them,stopper=off?them:you,matchup=off?res.m:-res.m;
  if(matchup>0)M.stats.superEffective++;
  const ev=[{type:'CALL',play:move.n,slots,names:slots.map(k=>player(u,k).name)},
            {type:'RIVAL_CALL',play:theirMove.n,playType:theirType,slots:rivalSlots}];
  if(matchup)ev.push({type:'MATCHUP',good:matchup>0});

  if(res.turnover){
    ev.push({type:'TURNOVER',kind:res.turnover,by:stopper.name,yoursNow:!off,returned:res.pick6});
    return res.pick6?score(M,ev,!off,7,'DEFENSIVE_TD'):endDrive(M,ev,100-M.yard);
  }
  const yards=Math.min(res.yards,100-M.yard);
  M.yard+=yards;if(off)M.stats.yards+=yards;
  ev.push({type:'GAIN',yards,incomplete:res.inc,runner:runner.name,stopper:stopper.name,yard:M.yard,youWon:(yards>=4)===off});
  if(M.yard>=100)return score(M,ev,off,7,'TD');
  if(M.yard<=0)return score(M,ev,!off,2,'SAFETY');
  M.dist-=yards;
  if(M.dist<=0){M.down=1;M.dist=Math.min(10,100-M.yard);ev.push({type:'FIRST_DOWN'})}
  else if(++M.down>4){ev.push({type:'DOWNS'});return endDrive(M,ev,100-M.yard)}
  if(!off&&M.down===4&&rivalsKick(M))return doKick(M,ev);
  readyUp(M);
  return ev;
}
export function kick(M){return canKick(M)?doKick(M,[]):[]}

function rivalsKick(M){
  const lastChance=M.possession>=REGULATION-1&&M.rival<M.you,d=117-M.yard;
  if(M.dist<=2&&M.yard>=50)return false;
  return!lastChance||(d<=58&&M.you-M.rival<=3);
}
function doKick(M,ev){
  const by=M.yourBall?'you':'rival',distance=117-M.yard;
  if(distance<=60){
    const good=Math.random()<kickOdds(distance);
    ev.push({type:'FIELD_GOAL',by,distance,good});
    return good?score(M,ev,M.yourBall,3,'FG'):endDrive(M,ev,Math.max(20,100-M.yard));
  }
  ev.push({type:'PUNT',by});
  return endDrive(M,ev,Math.max(10,Math.min(80,100-M.yard-rnd(30,41))));
}
function score(M,ev,yours,points,how){
  if(yours)M.you+=points;else M.rival+=points;
  ev.push({type:'SCORE',by:yours?'you':'rival',points,how,you:M.you,rival:M.rival});
  return endDrive(M,ev,35);
}
function endDrive(M,ev,start){
  M.possession++;
  const even=M.possession%2===0;
  const settled=even?M.possession>=REGULATION&&M.you!==M.rival:M.possession>=REGULATION-1&&M.rival>M.you;
  if(settled){M.over=true;M.suggestion=null;ev.push({type:'FINAL',win:M.you>M.rival,...M.stats});return ev}
  const overtime=M.possession>=REGULATION;
  M.yourBall=!M.yourBall;M.yard=overtime?50:Math.max(3,Math.min(95,start));M.down=1;M.dist=Math.min(10,100-M.yard);
  M.recent=[];M.lastBulk=0;M.formation='Base';
  if(overtime)unit(M).moves.forEach(m=>m.u=Math.max(m.u,2));
  readyUp(M);
  ev.push({type:'NEW_DRIVE',yourBall:M.yourBall,yard:M.yard,overtime,firstOvertime:M.possession===REGULATION});
  return ev;
}
