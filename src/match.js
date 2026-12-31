// The whole match as a state machine. Nothing here draws or waits:
// every action changes the match and returns a list of events for the UI to play back.
// A snap has two steps: chooseFormation, then callPlay.
import {OFF,DEF,CHART,FORMS,rnd,snap,winProb,fit,kickOdds,coachOdds,formWeights,pickWeighted,callWeights,effective,drain,rest,trick,COST,HIT,REST,BREATHER,CAUGHT,SHIFTS} from './rules.js';
import {createTeams,BOOK} from './teams.js';

export const REGULATION=6; // possessions, three each
export const ASKS=3;       // coach calls per game

export function createMatch({oc=75,dc=75,teams=createTeams(),style,auto={off:false,def:false}}={}){
  const M={version:3,teams,oc,dc,auto:{...auto},style:style??{off:OFF[rnd(0,3)],def:DEF[rnd(0,3)]},
    you:0,rival:0,possession:0,yourBall:true,yard:35,down:1,dist:10,
    step:'formation',formation:'Base',rivalFormation:'Base',audibled:false,previous:null,recent:[],asks:ASKS,advice:null,momentum:0,over:false,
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
export const plays=(M,f=M.formation)=>BOOK[side(M)][f];
export const rating=(u,play)=>Math.round(play.key.reduce((a,k)=>a+player(u,k).ovr,0)/3);
const power=(u,play)=>play.key.reduce((a,k)=>a+effective(player(u,k)),0)/3;
const leader=(u,play)=>play.key.map(k=>player(u,k)).sort((a,b)=>effective(b)-effective(a))[0];
const bulk=(sd,f)=>FORMS[sd][f].bulk;
export const beats=(M,type)=>M.yourBall?DEF.find(d=>CHART[type][d]===1):OFF.find(o=>CHART[o][type]===-1);
export const canKick=M=>!M.over&&M.yourBall&&M.down===4&&M.step==='formation';
export const kickType=M=>117-M.yard<=60?'FIELD_GOAL':'PUNT';
export const canAudible=M=>!M.over&&M.step==='play'&&!M.audibled;
export const canTrick=M=>!M.over&&M.momentum>=100&&M.step==='formation';
const share=w=>{const t=Object.values(w).reduce((a,b)=>a+b);return Object.entries(w).map(([k,v])=>[k,v/t])};

// what the rivals may line up in, given your formation. An offense has already shown its hand.
const rivalForms=(M,f)=>{
  if(!M.yourBall||M.step==='play')return[[M.rivalFormation,1]];
  const w=share(formWeights('def',M.style.def,M,bulk('off',f)));
  return M.audibled?[...w.map(([k,p])=>[k,p*(1-CAUGHT)]),[M.rivalFormation,CAUGHT]]:w;
};
// what they may call from there; they avoid leaning on tired players
function rivalCalls(M,f,rf){
  const sd=rivalSide(M),w=callWeights({type:M.style[sd]},sd,M,M.recent,bulk(sd,rf),bulk(side(M),f)),out={};
  BOOK[sd][rf].forEach((p,i)=>out[i]=w[p.type]*(power(rivalUnit(M),p)/80)**7);
  return out;
}
function odds(M,play,f,rp,rf){
  const you={ovr:power(unit(M),play)},them={ovr:power(rivalUnit(M),rp)},a=bulk(side(M),f),b=bulk(rivalSide(M),rf);
  if(M.yourBall){you.fit=fit(play.type,a,b);return winProb(you,play.type,them,rp.type)}
  them.fit=fit(rp.type,b,a);return 1-winProb(them,rp.type,you,play.type);
}
// True chance your side wins the snap, against everything the rivals might do.
export function outlook(M,play,f){
  let e=0;
  for(const[rf,p]of rivalForms(M,f))for(const[i,q]of share(rivalCalls(M,f,rf)))e+=p*q*odds(M,play,f,BOOK[rivalSide(M)][rf][i],rf);
  if(M.yourBall){
    if(M.dist<=3&&play.type==='RUN')e+=.04;
    if(M.dist>=8&&M.down>=3)e+=play.type==='LONG'?.06:play.type==='MIDDLE'?.04:play.type==='RUN'?-.05:0;
  }
  return e;
}
export function rankCalls(M){
  const forms=M.step==='play'?[M.formation]:Object.keys(BOOK[side(M)]).filter(f=>f!==M.previous);
  return forms.flatMap(f=>plays(M,f).map((p,index)=>({formation:f,index,name:p.name,type:p.type,e:outlook(M,p,f)}))).sort((a,b)=>b.e-a.e);
}
// The ranking is always right. The coordinator's rating decides whether you hear the best, a middling or a poor call.
export function coachCall(M){
  const list=rankCalls(M),o=coachOdds(M.yourBall?M.oc:M.dc),r=Math.random(),n=list.length;
  const c=list[r<o.best?0:r<o.best+o.mid?rnd(1,Math.max(1,Math.floor(n/2))):rnd(Math.floor(n*.7),n-1)];
  return{...c,expects:beats(M,c.type)};
}

// --- actions
export function askCoach(M){
  if(M.over||M.advice||M.asks<1)return null;
  M.asks--;return M.advice=coachCall(M);
}
export function chooseFormation(M,name){
  if(M.over||M.step!=='formation'||!BOOK[side(M)][name]||name===M.previous)return[];
  const caught=M.yourBall&&M.audibled&&Math.random()<CAUGHT;
  if(M.yourBall&&!caught)M.rivalFormation=pickWeighted(formWeights('def',M.style.def,M,bulk('off',name)));
  let shifted=false;
  if(!M.yourBall&&!M.audibled&&Math.random()<SHIFTS){
    // they look for the formation your defense is worst suited to: big against small, fast against big
    const w=formWeights('off',M.style.off,M),b=bulk('def',name);delete w[M.rivalFormation];
    for(const f in w)w[f]*=bulk('off',f)*b<0?3:bulk('off',f)*b>0?.4:1;
    M.rivalFormation=pickWeighted(w);shifted=true;
  }
  M.formation=name;M.step='play';
  return[{type:'SHIFT',formation:name,rivalFormation:M.rivalFormation,audible:M.audibled,caught,shifted}];
}
// Once per snap: back out of the formation and pick a different one.
export function audible(M){
  if(!canAudible(M))return false;
  M.audibled=true;M.previous=M.formation;M.step='formation';M.advice=null;return true;
}
// The play clock ran out. On offense that is a penalty; on defense the coordinator has to call something.
export function clockExpired(M){
  if(M.over)return[];
  if(!M.yourBall){
    const c=coachCall(M);if(M.step==='formation')chooseFormation(M,c.formation);
    return[{type:'RUSHED',play:plays(M)[c.index].name},...callPlay(M,c.index)];
  }
  const yards=Math.min(5,M.yard-1);
  M.yard-=yards;M.dist+=yards;readyUp(M);
  return[{type:'DELAY',yards,yard:M.yard}];
}
export function callPlay(M,index){
  const play=plays(M)[index];
  if(M.over||M.step!=='play'||!play)return[];
  const off=M.yourBall,u=unit(M),r=rivalUnit(M),rsd=rivalSide(M);
  const rp=BOOK[rsd][M.rivalFormation][pickWeighted(rivalCalls(M,M.formation,M.rivalFormation))];
  const a=bulk(side(M),M.formation),b=bulk(rsd,M.rivalFormation),offPlay=off?play:rp,defPlay=off?rp:play;
  const A={ovr:power(u,play)},B={ovr:power(r,rp)};
  (off?A:B).fit=off?fit(offPlay.type,a,b):fit(offPlay.type,b,a);
  const res=snap(off?A:B,offPlay.type,off?B:A,defPlay.type),matchup=off?res.m:-res.m;
  M.recent=[...M.recent,play.type].slice(-3);
  if(matchup>0){M.stats.superEffective++;charge(M,18)}else if(matchup<0)charge(M,-10);
  const ev=[{type:'CALL',play:play.name,playType:play.type,slots:play.key,rivalPlay:rp.name,rivalType:rp.type,rivalSlots:rp.key,matchup}];
  const you=leader(u,play),them=leader(r,rp);
  tire(M,play.key,rp.key,(res.yards>=4&&!res.turnover)===off);
  return resolve(M,ev,res,off?you:them,off?them:you);
}
export function trickPlay(M){
  if(!canTrick(M))return[];
  const off=M.yourBall,u=unit(M),r=rivalUnit(M),key=off?['QB','RB','WR']:['EDGE','MLB','WLB'],res=trick(off);
  M.momentum=0;
  const you=player(u,off?'WR':'EDGE'),them=player(r,off?'FS':'QB');
  tire(M,key,[],true);
  return resolve(M,[{type:'TRICK',play:off?'Flea Flicker':'Jailbreak Blitz',slots:key}],{pick6:false,inc:false,turnover:null,...res},off?you:them,off?them:you);
}
export const kick=M=>canKick(M)?doKick(M,[]):[];
// What the coordinator does when Auto is on for this unit.
export function autoDecide(M){
  if(M.step==='formation'){
    if(canTrick(M)&&M.down<3)return{act:'trick'};
    if(canKick(M)&&!(M.dist<=2&&M.yard>=50)&&!(M.possession>=REGULATION-2&&M.you<M.rival&&kickType(M)==='PUNT'))return{act:'kick'};
  }
  const c=coachCall(M);return M.step==='formation'?{act:'formation',name:c.formation,then:c.index}:{act:'play',index:c.index};
}

// --- internals
function readyUp(M){
  M.step='formation';M.advice=null;M.audibled=false;M.previous=null;M.formation='Base';
  M.rivalFormation=M.yourBall?'Base':pickWeighted(formWeights('off',M.style.off,M));
}
const charge=(M,n)=>{M.momentum=Math.max(0,Math.min(100,M.momentum+n))};
function tire(M,mine,theirs,youWon){
  for(const[u,key,lost]of[[unit(M),mine,!youWon],[rivalUnit(M),theirs,youWon]])
    for(const p of u.men)key.includes(p.slot)?drain(p,COST+(lost?HIT:0)):rest(p,REST);
}
function resolve(M,ev,res,runner,stopper){
  const off=M.yourBall;M.stats.snaps++;
  if(res.turnover){
    if(!off)charge(M,25);
    ev.push({type:'TURNOVER',kind:res.turnover,by:stopper.name,yoursNow:!off,returned:res.pick6});
    return res.pick6?score(M,ev,!off,7,'DEFENSIVE_TD'):endDrive(M,ev,100-M.yard);
  }
  const yards=Math.min(res.yards,100-M.yard);
  M.yard+=yards;if(off)M.stats.yards+=yards;
  if(off?yards>=20:yards<=0)charge(M,off?15:7);
  ev.push({type:'GAIN',yards,incomplete:!!res.inc,runner:runner.name,stopper:stopper.name,yard:M.yard,youWon:(yards>=4)===off});
  if(M.yard>=100)return score(M,ev,off,7,'TD');
  if(M.yard<=0)return score(M,ev,!off,2,'SAFETY');
  M.dist-=yards;
  if(M.dist<=0){M.down=1;M.dist=Math.min(10,100-M.yard);if(off)charge(M,4);ev.push({type:'FIRST_DOWN'})}
  else if(++M.down>4){ev.push({type:'DOWNS'});return endDrive(M,ev,100-M.yard)}
  if(!off&&M.down===4&&rivalsKick(M))return doKick(M,ev);
  readyUp(M);
  return ev;
}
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
  if(yours)M.you+=points;else{M.rival+=points;if(points===7)charge(M,-25)}
  ev.push({type:'SCORE',by:yours?'you':'rival',points,how,you:M.you,rival:M.rival});
  return endDrive(M,ev,35);
}
function endDrive(M,ev,start){
  M.possession++;
  const even=M.possession%2===0;
  const settled=even?M.possession>=REGULATION&&M.you!==M.rival:M.possession>=REGULATION-1&&M.rival>M.you;
  if(settled){M.over=true;ev.push({type:'FINAL',win:M.you>M.rival,...M.stats});return ev}
  const overtime=M.possession>=REGULATION;
  for(const t of[M.teams.u,M.teams.r])for(const u of[t.off,t.def])u.men.forEach(p=>rest(p,BREATHER));
  M.yourBall=!M.yourBall;M.yard=overtime?50:Math.max(3,Math.min(95,start));M.down=1;M.dist=Math.min(10,100-M.yard);M.recent=[];
  readyUp(M);
  ev.push({type:'NEW_DRIVE',yourBall:M.yourBall,yard:M.yard,overtime,firstOvertime:M.possession===REGULATION});
  return ev;
}
