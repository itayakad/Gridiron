// The whole match as a state machine. Nothing here draws or waits:
// every action changes the match and returns a list of events for the UI to play back.
// A snap: lineUp with a play (the rivals react), then snapBall, with one audible allowed in between.
import {OFF,DEF,CHART,FORMS,rnd,snap,winProb,worth,fit,kickOdds,coachOdds,formWeights,pickWeighted,callWeights,effective,drain,rest,trick,COST,HIT,REST,BREATHER,CAUGHT,SHIFTS,HALFTIME} from './rules.js';
import {createTeams,PLAYS,playById,defaultBook} from './teams.js';

export const QUARTERS=4,PER_QUARTER=2;           // possessions per quarter: one each
export const REGULATION=QUARTERS*PER_QUARTER;
export const ASKS=3;                             // coach calls per game, for each coordinator

export function createMatch({oc=75,dc=75,teams=createTeams(),book=defaultBook(),style,auto={off:false,def:false},first=Math.random()<.5}={}){ // first: you won the toss
  const M={version:9,teams,book,oc,dc,auto:{...auto},style:style??{off:OFF[rnd(0,3)],def:DEF[rnd(0,3)]},
    you:0,rival:0,possession:0,first,yourBall:first,yard:35,down:1,dist:10,
    step:'call',play:null,formation:'Base',rivalFormation:'Base',audibled:false,fooled:null,recent:[],asks:{off:ASKS,def:ASKS},driveSnaps:0,quarters:Array.from({length:QUARTERS},()=>[0,0]),advice:null,momentum:0,over:false,
    stats:{snaps:0,yards:0,superEffective:0}};
  readyUp(M);
  return M;
}

// --- reading the match
export const isOvertime=M=>M.possession>=REGULATION;
export const quarter=M=>Math.min(QUARTERS,Math.floor(M.possession/PER_QUARTER)+1);
// As in the original game, quarters are made of drives and the clock follows from them: it can't cut a drive short.
export function gameClock(M){
  if(M.over||isOvertime(M))return'0:00';
  const each=900/PER_QUARTER,left=900-M.possession%PER_QUARTER*each-Math.min(each-20,M.driveSnaps*38);
  return`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
}
export const side=M=>M.yourBall?'off':'def';
export const rivalSide=M=>M.yourBall?'def':'off';
export const unit=M=>M.teams.u[side(M)];
export const rivalUnit=M=>M.teams.r[rivalSide(M)];
export const player=(u,slot)=>u.men.find(p=>p.slot===slot);
// A play called from another formation keeps its idea and swaps in whoever is on the field.
export function fromFormation(play,f){
  if(!play||play.formation===f)return play;
  const home=FORMS[play.side][play.formation],now=FORMS[play.side][f];
  return{...play,formation:f,key:play.key.map(k=>k===home.in?home.out:k).map(k=>k===now.out?now.in:k)};
}
// An audible fixes the formation for the rest of the snap. Otherwise each play brings its own.
export const asCalled=(M,play)=>M.audibled?fromFormation(play,M.formation):play;
export const currentPlay=M=>M.play?fromFormation(playById(M.play),M.formation):null;
export const plays=M=>M.book[side(M)].map(id=>asCalled(M,playById(id)));
const options=(sd,f)=>PLAYS.filter(p=>p.side===sd&&p.formation===f);
export const rating=(u,play)=>Math.round(play.key.reduce((a,k)=>a+player(u,k).ovr,0)/3);
const power=(u,play)=>play.key.reduce((a,k)=>a+effective(player(u,k)),0)/3;
const leader=(u,play)=>play.key.map(k=>player(u,k)).sort((a,b)=>effective(b)-effective(a))[0];
// who has the ball: the back on a run, otherwise the freshest receiver in the play. Never a lineman.
const carrier=(u,play)=>play.type==='RUN'?player(u,'RB'):leader(u,{key:play.key.filter(k=>/^(WR|TE|RB)/.test(k))});
const bulk=(sd,f)=>FORMS[sd][f].bulk;
export const beats=(M,type)=>M.yourBall?DEF.find(d=>CHART[type][d]===1):OFF.find(o=>CHART[o][type]===-1);
export const canKick=M=>!M.over&&M.yourBall&&M.down===4&&M.step==='call';
export const kickType=M=>117-M.yard<=60?'FIELD_GOAL':'PUNT';
export const canAudible=M=>!M.over&&!M.audibled;
export const canTrick=M=>!M.over&&M.momentum>=100&&M.step==='call';
const share=w=>{const t=Object.values(w).reduce((a,b)=>a+b);return Object.entries(w).map(([k,v])=>[k,v/t])};

// what the rivals may line up in, given your formation. An offense has already shown its hand.
function rivalForms(M,f){
  if(!M.yourBall||M.step==='set'||M.audibled)return[[M.rivalFormation,1]];
  return share(formWeights('def',M.style.def,M,bulk('off',f)));
}
// what they may call from there; they avoid leaning on tired players. saw: the bulk they think you are in
function rivalCalls(M,saw,rf){
  const sd=rivalSide(M),w=callWeights({type:M.style[sd]},sd,M,M.recent,bulk(sd,rf),saw),list=options(sd,rf),out={};
  for(const p of list)out[p.id]=w[p.type]/list.filter(x=>x.type===p.type).length*(power(rivalUnit(M),p)/80)**7;
  return out;
}
// chance the offense wins the snap
function chance(M,play,f,rp,rf){
  const you={ovr:power(unit(M),play)},them={ovr:power(rivalUnit(M),rp)},a=bulk(side(M),f),b=bulk(rivalSide(M),rf);
  if(M.yourBall){you.fit=fit(play.type,a,b);return winProb(you,play.type,them,rp.type)}
  them.fit=fit(rp.type,b,a);return winProb(them,rp.type,you,play.type);
}
// How good a call is for you, against everything the rivals might do.
export function outlook(M,play){
  let e=0;const f=play.formation;
  for(const[rf,p]of rivalForms(M,f))for(const[id,q]of share(rivalCalls(M,M.fooled??bulk(side(M),f),rf))){
    const rp=playById(id),v=worth(chance(M,play,f,rp,rf),(M.yourBall?play:rp).type,M.down,M.dist);
    e+=p*q*(M.yourBall?v:-v);
  }
  return e;
}
// What they are likely to call, by type: [type, chance], most likely first. Sharper once both teams are lined up.
export function read(M){
  const f=M.formation,by={};
  for(const[rf,p]of rivalForms(M,f))for(const[id,q]of share(rivalCalls(M,M.fooled??bulk(side(M),f),rf))){const t=playById(id).type;by[t]=(by[t]??0)+p*q}
  return Object.entries(by).sort((a,b)=>b[1]-a[1]);
}
// Your favorites, best first. The coach works from the same list, so a balanced playbook helps him too.
export function rankCalls(M,list=plays(M)){
  if(!list.length)list=PLAYS.filter(p=>p.side===side(M)).map(p=>asCalled(M,p));
  return list.map(p=>({id:p.id,name:p.name,type:p.type,formation:p.formation,e:outlook(M,p)})).sort((a,b)=>b.e-a.e);
}
// The ranking is always right. The coordinator's rating decides whether you hear the best, a middling or a poor call.
export function coachCall(M){
  const list=rankCalls(M),o=coachOdds(M.yourBall?M.oc:M.dc),r=Math.random(),n=list.length;
  const c=list[r<o.best?0:r<o.best+o.mid?rnd(1,Math.max(1,Math.floor(n/2))):rnd(Math.floor(n*.7),n-1)];
  return{...c,expects:beats(M,c.type)};
}

// --- actions
export function askCoach(M){
  if(M.over||M.advice||M.asks[side(M)]<1)return null;
  M.asks[side(M)]--;return M.advice=coachCall(M);
}
// Call a play and line up in it. A defense reacts to you; an offense may shift on you.
export function lineUp(M,id){
  const play=asCalled(M,playById(id));
  if(M.over||M.step!=='call'||play?.side!==side(M))return[];
  const name=play.formation,seen=M.audibled;let shifted=false;
  if(M.yourBall){if(!seen)M.rivalFormation=pickWeighted(formWeights('def',M.style.def,M,bulk('off',name)))}
  else if(Math.random()<SHIFTS){
    // they look for the formation your defense is worst suited to: big against small, fast against big
    const w=formWeights('off',M.style.off,M),b=bulk('def',name);delete w[M.rivalFormation];
    for(const f in w)w[f]*=bulk('off',f)*b<0?3:bulk('off',f)*b>0?.4:1;
    M.rivalFormation=pickWeighted(w);shifted=true;
  }
  M.play=id;M.formation=name;M.step='set';
  return[{type:'SET',formation:name,rivalFormation:M.rivalFormation,shifted,seen}];
}
// Once per snap, at any point before it: switch formation and keep the play, if there is one.
// Before a play is called the defense simply answers. After, it is already set and usually can't adjust.
export function audible(M,name){
  if(!canAudible(M)||!FORMS[side(M)][name]||(M.step==='set'&&name===M.formation))return[];
  const caught=M.yourBall&&M.step==='set'&&Math.random()<CAUGHT;
  if(caught)M.fooled=bulk('off',M.formation); // still set up for what you showed first
  else if(M.yourBall)M.rivalFormation=pickWeighted(formWeights('def',M.style.def,M,bulk('off',name)));
  M.formation=name;M.audibled=true;M.advice=null;
  return[{type:'AUDIBLE',formation:name,rivalFormation:M.rivalFormation,caught}];
}
// The play clock ran out. On offense that is a penalty; on defense the coordinator has to call something.
export function clockExpired(M){
  if(M.over)return[];
  if(M.step==='set')return snapBall(M);
  if(!M.yourBall){
    const c=coachCall(M);lineUp(M,c.id);
    return[{type:'RUSHED',play:c.name},...snapBall(M)];
  }
  const yards=Math.min(5,M.yard-1);
  M.yard-=yards;M.dist+=yards;readyUp(M);
  return[{type:'DELAY',yards,yard:M.yard}];
}
export function snapBall(M){
  const play=currentPlay(M);
  if(M.over||M.step!=='set'||!play)return[];
  const off=M.yourBall,u=unit(M),r=rivalUnit(M),rsd=rivalSide(M),a=bulk(side(M),M.formation),b=bulk(rsd,M.rivalFormation);
  const rp=playById(pickWeighted(rivalCalls(M,M.fooled??a,M.rivalFormation)));
  const offPlay=off?play:rp,defPlay=off?rp:play;
  const A={ovr:power(u,play)},B={ovr:power(r,rp)};
  (off?A:B).fit=off?fit(offPlay.type,a,b):fit(offPlay.type,b,a);
  const res=snap(off?A:B,offPlay.type,off?B:A,defPlay.type),matchup=off?res.m:-res.m;
  M.recent=[...M.recent,play.type].slice(-3);
  if(matchup>0){M.stats.superEffective++;charge(M,18)}else if(matchup<0)charge(M,-10);
  const ev=[{type:'CALL',play:play.name,playType:play.type,slots:play.key,rivalPlay:rp.name,rivalType:rp.type,rivalSlots:rp.key,matchup,
    // everything that went into the odds, from your point of view
    formations:[M.formation,M.rivalFormation],size:off?Math.sign((A.fit??1)-1):-Math.sign((B.fit??1)-1),
    ratings:[Math.round(A.ovr),Math.round(B.ovr)],chance:off?res.p:1-res.p,roll:off?res.roll:1-res.roll,won:res.won===off}];
  const you=off?carrier(u,play):leader(u,play),them=off?leader(r,rp):carrier(r,rp);
  tire(M,play.key,rp.key,res.won===off);
  return resolve(M,ev,res,off?you:them,off?them:you);
}
export function trickPlay(M){
  if(!canTrick(M))return[];
  const off=M.yourBall,u=unit(M),r=rivalUnit(M),key=off?['QB','RB','WR1']:['EDGE1','LB1','LB2'],res=trick(off);
  M.momentum=0;
  const you=player(u,off?'WR1':'EDGE1'),them=player(r,off?'S1':'QB');
  tire(M,key,[],true);
  return resolve(M,[{type:'TRICK',play:off?'Flea Flicker':'Jailbreak Blitz',slots:key}],{pick6:false,inc:false,turnover:null,...res},off?you:them,off?them:you);
}
export const kick=M=>canKick(M)?doKick(M,[]):[];
// What the coordinator does when Auto is on for this unit.
export function autoDecide(M){
  if(M.step==='call'){
    if(canTrick(M)&&M.down<3)return{act:'trick'};
    if(canKick(M)&&!(M.dist<=2&&M.yard>=50)&&!(M.possession>=REGULATION-2&&M.you<M.rival&&kickType(M)==='PUNT'))return{act:'kick'};
  }
  return{act:'play',id:coachCall(M).id};
}

// --- internals
function readyUp(M){
  M.step='call';M.play=null;M.advice=null;M.audibled=false;M.fooled=null;M.formation='Base';
  M.rivalFormation=M.yourBall?'Base':pickWeighted(formWeights('off',M.style.off,M));
}
const charge=(M,n)=>{M.momentum=Math.max(0,Math.min(100,M.momentum+n))};
function tire(M,mine,theirs,youWon){
  for(const[u,key,lost]of[[unit(M),mine,!youWon],[rivalUnit(M),theirs,youWon]])
    for(const p of u.men)key.includes(p.slot)?drain(p,COST+(lost?HIT:0)):rest(p,REST);
}
function resolve(M,ev,res,runner,stopper){
  const off=M.yourBall;M.stats.snaps++;M.driveSnaps++;
  if(res.turnover){
    if(!off)charge(M,25);
    ev.push({type:'TURNOVER',kind:res.turnover,by:stopper.name,yoursNow:!off,returned:res.pick6});
    return res.pick6?score(M,ev,!off,7,'DEFENSIVE_TD'):endDrive(M,ev,100-M.yard);
  }
  const yards=Math.min(res.yards,100-M.yard);
  M.yard+=yards;if(off)M.stats.yards+=yards;
  if(off?yards>=20:yards<=0)charge(M,off?15:7);
  ev.push({type:'GAIN',yards,incomplete:!!res.inc,runner:runner.name,stopper:stopper.name,yard:M.yard,youWon:(res.won??yards>=4)===off});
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
  if(isOvertime(M)&&M.quarters.length===QUARTERS)M.quarters.push([0,0]);
  M.quarters[isOvertime(M)?QUARTERS:quarter(M)-1][yours?0:1]+=points;
  if(yours)M.you+=points;else{M.rival+=points;if(points===7)charge(M,-25)}
  ev.push({type:'SCORE',by:yours?'you':'rival',points,how,you:M.you,rival:M.rival});
  return endDrive(M,ev,35);
}
function endDrive(M,ev,start){
  M.possession++;M.driveSnaps=0;
  const even=M.possession%2===0;
  // alternate, except that the other team opens the second half and overtime gets its own toss
  const half=M.possession===REGULATION/2,next=half?!M.first:M.possession===REGULATION?Math.random()<.5:!M.yourBall;
  // done once both teams have had their turn, or if the team due the last possession already leads
  const leads=next?M.you>M.rival:M.rival>M.you;
  const settled=even?M.possession>=REGULATION&&M.you!==M.rival:M.possession>=REGULATION-1&&leads;
  if(settled){M.over=true;ev.push({type:'FINAL',win:M.you>M.rival,...M.stats});return ev}
  const overtime=isOvertime(M),halftime=half;
  for(const t of[M.teams.u,M.teams.r])for(const u of[t.off,t.def])u.men.forEach(p=>rest(p,halftime?HALFTIME:BREATHER));
  M.yourBall=next;M.yard=overtime?50:halftime?35:Math.max(3,Math.min(95,start));M.down=1;M.dist=Math.min(10,100-M.yard);M.recent=[];
  readyUp(M);
  ev.push({type:'NEW_DRIVE',yourBall:M.yourBall,yard:M.yard,halftime,quarter:!overtime&&even?quarter(M):0,overtime,firstOvertime:M.possession===REGULATION});
  return ev;
}
