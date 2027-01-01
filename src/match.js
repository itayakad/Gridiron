// The whole match as a state machine. Nothing here draws or waits:
// every action changes the match and returns a list of events for the UI to play back.
// A snap: pick a play in the huddle (lineUp commits you), the other side lines up once, then snapBall.
// At the line you may audible once, to another play your players on the field can run.
import {FORMS,rnd,snap,winProb,PLAY_CLOCK,worth,adjust,foeOf,kindOf,frontOf,kickOdds,coachOdds,pickWeighted,effective,drain,rest,trick,COST,HIT,REST,BREATHER,flagRisk,SHIFT,THEIR_AUDIBLE,HALFTIME} from './rules.js';
import {taste} from './league.js';
import {skill} from './players.js';
import {createTeams,PLAYS,playById,defaultBook,target} from './teams.js';

export const QUARTERS=4,PER_QUARTER=2;           // possessions per quarter: one each
export const REGULATION=QUARTERS*PER_QUARTER;
export const ASKS=3;                             // coach calls per game, for each coordinator

export function createMatch({oc=75,dc=75,teams=createTeams(),book=defaultBook(),auto={off:false,def:false},foe=null,first=Math.random()<.5}={}){ // first: you won the toss
  const M={version:13,teams,book,oc,dc,foe,auto:{...auto},
    you:0,rival:0,possession:0,first,yourBall:first,yard:35,down:1,dist:10,
    step:'call',play:null,formation:'Base',rivalFormation:'Base',audibled:false,rushed:0,look:null,tape:{off:[],def:[]},seen:{off:[],def:[]},asks:{off:ASKS,def:ASKS},driveSnaps:0,quarters:Array.from({length:QUARTERS},()=>[0,0]),advice:null,momentum:0,over:false,
    stats:{snaps:0,yards:0,mismatches:0}};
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
export const currentPlay=M=>M.play?M.fooled?{...playById(M.play),fooled:true}:playById(M.play):null;
export const plays=M=>M.book[side(M)].map(playById);
const OPTIONS={};
export const options=(sd,f)=>OPTIONS[sd+f]??=PLAYS.filter(p=>p.side===sd&&p.formation===f);
export const rating=(u,play)=>Math.round(play.key.reduce((a,k)=>a+player(u,k).ovr,0)/3);
const leader=(u,play)=>play.key.map(k=>player(u,k)).sort((a,b)=>effective(b)-effective(a))[0];
const carrier=(u,play)=>player(u,target(play));
export const canKick=M=>!M.over&&M.yourBall&&M.down===4&&M.step==='call';
export const kickType=M=>117-M.yard<=60?'FIELD_GOAL':'PUNT';
export const canAudible=M=>!M.over&&M.step==='set'&&!M.audibled;
export const canTrick=M=>!M.over&&M.momentum>=100&&M.step==='call';

// --- battles
const bySlot=(u,slot)=>{for(const p of u.men)if(p.slot===slot)return p};
// average advantage of the offense across its three battles
function margin(o,d,play,form,look){
  let e=0;for(const k of play.key){const f=foeOf(k,play.type,look.formation,play.way);const a=bySlot(o,k),b=bySlot(d,f);e+=effective(a,skill(a.pos,play.type,play.way))-effective(b,skill(b.pos,play.type,play.way))-adjust(k,f,play.type,form,look,play.way)}
  return e/play.key.length;
}
// The same battles, spelled out from your point of view. look without a type is only what you can see before the snap.
export function battles(M,play=currentPlay(M),look=lookOf(M)){
  const mine=M.yourBall,o=mine?unit(M):rivalUnit(M),d=mine?rivalUnit(M):unit(M),form=mine?play.formation:M.rivalFormation;
  return play.key.map(k=>{
    const f=foeOf(k,play.type,look.formation,play.way),why=[],add=adjust(k,f,play.type,form,look,play.way,why),a=bySlot(o,k),b=bySlot(d,f);
    const A={slot:k,name:a.name,pos:a.pos,n:Math.round(effective(a,skill(a.pos,play.type,play.way)))},B={slot:f,name:b.name,pos:b.pos,n:Math.min(99,Math.round(effective(b,skill(b.pos,play.type,play.way))+add))};
    const edge=mine?A.n-B.n:B.n-A.n,
      // the biggest reason that points the way the battle leans
      top=why.filter(w=>Math.abs(w[0])>=3&&(Math.abs(edge)<3||(w[0]<0)===mine===(edge>0))).sort((x,y)=>Math.abs(y[0])-Math.abs(x[0]))[0];
    return{kind:kindOf(k,play.type),you:mine?A:B,them:mine?B:A,edge,why:top?{reason:top[1],good:(top[0]<0)===mine}:null};
  });
}
// what the offense can see of the defense: a disguised safety stands where he isn't going
const shown=p=>p.fake??p.help;
export const lookOf=M=>{const p=M.yourBall?playById(M.look):currentPlay(M);return p?{formation:p.formation,help:M.revealed?p.help:shown(p)}:{formation:'Base',help:'deep'}};
export const numbers=(form,look)=>[FORMS.off[form].blockers,frontOf(look.formation,look.help)];

// --- how the rivals think
export const SHARP=2,STUDY=4.5; // how strictly they pick their best call, on offense and on defense
const soft=(list,v,k=SHARP)=>{const w={};let top=-1e9;for(const p of list)top=Math.max(top,w[p.id]=v(p));for(const id in w)w[id]=Math.exp((w[id]-top)*k);return w};
const share=w=>{const t=Object.values(w).reduce((a,b)=>a+b);return Object.entries(w).map(([k,v])=>[playById(k),v/t])};
const NEUTRAL={formation:'Base',help:'deep'};
const value=(M,o,d,play,form,look)=>worth(winProb(margin(o,d,play,form,look),play.type),play.type,M.down,M.dist);
// They have watched your last calls. The same play, the same receiver or the same spot is what they prepare for.
function expected(M,form){
  const own=M.book.off.map(playById).filter(p=>p.formation===form),list=own.length?own:options('off',form);
  const o=unit(M),d=rivalUnit(M),w=soft(list,p=>value(M,o,d,p,form,NEUTRAL),1.4);
  M.tape.off.forEach((id,i)=>{const old=playById(id),fresh=.5+i/M.tape.off.length;
    for(const p of list){const same=p.key.filter(k=>k!=='QB'&&old.key.includes(k)).length;w[p.id]*=1+fresh*(p.id===id?5:.6*same+(p.type===old.type?.3:0)+(p.way===old.way?.4:0))}});
  return share(w).map(([p,q])=>[list.find(x=>x.id===p.id),q]);
}
// Their defense only disguises if it's sly (Pro and up); otherwise what you see of it is true. It has every other call, weighed against what they expect from this formation.
export function defenseWeights(M,form){
  const o=unit(M),d=rivalUnit(M),mix=expected(M,form);
  const w=soft(PLAYS.filter(p=>p.side==='def'&&(M.foe?.sly||!p.fake)),c=>{let e=0;for(const[p,q]of mix)e-=q*value(M,o,d,p,form,c);return e},STUDY*(M.foe?.smart??1));
  for(const id in w)w[id]*=taste(M.foe,playById(id));return w;
}
// Their offense knows your recent calls. look: your formation and safety once you have lined up, null in the huddle.
export function offenseWeights(M,look){
  const o=rivalUnit(M),d=unit(M),form=M.rivalFormation;
  const known=look?options('def',look.formation).filter(p=>shown(p)===shown(look)):M.book.def.length?M.book.def.map(playById):PLAYS.filter(p=>p.side==='def');
  // they take your safety at his word, until you have fooled them a few times
  const lies=M.tape.def.filter(id=>playById(id).fake).length;
  const lean=known.map(p=>(1+M.tape.def.filter(id=>playById(id).type===p.type).length*.5)*(p.fake?.1+lies*.3:1)),all=lean.reduce((a,b)=>a+b);
  const w=soft(options('off',form),p=>known.reduce((e,c,i)=>e+lean[i]/all*value(M,o,d,p,form,c),0),SHARP*(M.foe?.smart??1));
  for(const id in w)w[id]*=taste(M.foe,playById(id));return w;
}
function rivalFormation(M){
  const o=rivalUnit(M),d=unit(M),mine=M.book.def.map(playById),w={};
  for(const f of Object.keys(FORMS.off)){
    const v=options('off',f).map(p=>mine.reduce((e,c)=>e+value(M,o,d,p,f,c),0)/(mine.length||1)).sort((a,b)=>b-a);
    w[f]=Math.exp(2*(v[0]+v[1]+v[2])/3);
  }
  return pickWeighted(w);
}
// How good a call is for you, knowing only what you can see plus how they think.
export function outlook(M,play){
  let e=0;
  if(M.yourBall){
    // in the huddle you only know how they think; at the line you also see how they stand
    const w=share(defenseWeights(M,play.formation)),L=M.step==='set'&&playById(M.look),could=L?w.filter(([p])=>p.formation===L.formation&&shown(p)===shown(L)):w,t=could.reduce((a,x)=>a+x[1],0);
    for(const[d,q]of could)e+=q/t*value(M,unit(M),rivalUnit(M),play,play.formation,d);
    return e;
  }
  // before you line up, they have a play in mind but may change it once they see you
  for(const[look,part]of M.step==='set'?[[play,1]]:[[null,.65],[play,.35]])for(const[p,q]of share(offenseWeights(M,look)))e-=part*q*value(M,rivalUnit(M),unit(M),p,M.rivalFormation,play);
  return e;
}
// How well a defensive call holds each spot on the field: rows run, short, medium, long; columns left, middle, right (the offense's).
// Uses the plays they really have for that spot in this formation, or whoever would line up there.
export const ROWS=['RUN','SHORT','MIDDLE','LONG'],COLUMNS=['left','middle','right'];
const CENTER={Heavy:'TE2',Base:'WR3',Spread:'WR3'},CORNER={left:'LT',middle:'C',right:'RT'};
function spots(form,type,col){
  const ways=type==='RUN'?(col==='middle'?['inside left','inside right']:['outside '+col]):[col],real=options('off',form).filter(p=>p.type===type&&ways.includes(p.way));
  if(real.length)return real;
  if(type!=='RUN')return[{type,way:col,key:['QB',col==='left'?'WR1':col==='right'?'WR2':CENTER[form],CORNER[col]]}];
  return ways.map(way=>({type,way,key:way==='inside left'?['RB','LG','C']:way==='inside right'?['RB','RG','C']:way==='outside left'?['RB','LT','WR1']:['RB','RT',form==='Spread'?'WR2':'TE1']}));
}
export function guards(M,call){
  const o=M.teams.r.off,d=M.teams.u.def,form=M.yourBall?'Base':M.rivalFormation;
  return ROWS.map(t=>COLUMNS.map(c=>{const l=spots(form,t,c);return-l.reduce((e,p)=>e+margin(o,d,p,form,call),0)/l.length}));
}
// What your defensive call handles best and worst, against everything they can run from this formation.
export function coverage(M,call){
  const by={};for(const p of options('off',M.rivalFormation))(by[p.type]??=[]).push(margin(rivalUnit(M),unit(M),p,M.rivalFormation,call));
  return Object.entries(by).map(([t,l])=>[t,-l.reduce((a,b)=>a+b)/l.length]).sort((a,b)=>b[1]-a[1]);
}
// Your favorites, best first. The coach works from the same list, so a balanced playbook helps him too.
export function rankCalls(M,list=plays(M)){
  if(!list.length)list=PLAYS.filter(p=>p.side===side(M));
  return list.map(p=>({id:p.id,name:p.name,type:p.type,formation:p.formation,e:outlook(M,p)})).sort((a,b)=>b.e-a.e);
}
// The ranking is always right. The coordinator's rating decides whether you hear the best, a middling or a poor call.
export function coachCall(M){
  const list=rankCalls(M),o=coachOdds(M.yourBall?M.oc:M.dc),r=Math.random(),n=list.length;
  const c=list[r<o.best?0:r<o.best+o.mid?rnd(1,Math.max(1,Math.floor(n/2))):rnd(Math.floor(n*.7),n-1)];
  if(!M.yourBall)return{...c,expects:share(offenseWeights(M,null)).sort((a,b)=>b[1]-a[1])[0][0].type};
  const p=playById(c.id);return{...c,because:battles(M,p,NEUTRAL).sort((a,b)=>b.edge-a.edge)[0]};
}

// --- actions
export function askCoach(M){
  if(M.over||M.advice||M.asks[side(M)]<1)return null;
  M.asks[side(M)]--;return M.advice=coachCall(M);
}
// Break the huddle. This commits you: the players for that formation come on, and the other side answers once.
export function lineUp(M,id){
  const play=playById(id);
  if(M.over||M.step!=='call'||play?.side!==side(M))return[];
  M.play=id;M.formation=play.formation;M.step='set';M.advice=null;
  if(M.yourBall){show(M,M.rig?.look??pickWeighted(defenseWeights(M,play.formation)));return[{type:'SET',formation:M.formation,rivalFormation:M.rivalFormation}]}
  // their quarterback sees your look too, and may get out of a bad play
  const w=offenseWeights(M,play),top=Math.max(...Object.values(w)),bad=w[M.look]<top*.5,theirAudible=!M.rig&&bad&&Math.random()<THEIR_AUDIBLE;
  if(theirAudible){delete w[M.look];M.look=pickWeighted(w)}
  return[{type:'SET',formation:M.formation,rivalFormation:M.rivalFormation,theirAudible,fooled:M.fooled=theirAudible&&!!play.fake}];
}
const show=(M,id)=>{M.look=id;M.rivalFormation=playById(id).formation};
// Always three plays to switch to, all for the players already on the field. Your favorites come first;
// the rest are picked to be as different as possible in type and direction, and are the same every time.
export const AUDIBLES=3;
export function audibles(M){
  const now=playById(M.play);if(!now)return[];
  const out=[],fav=M.book[side(M)],all=options(side(M),now.formation).filter(p=>p!==now),spot=p=>p.way??p.fake??p.help;
  const fresh=p=>[now,...out].reduce((n,x)=>n-(x.type===p.type?2:0)-(spot(x)===spot(p)?1:0),0);
  for(const pool of[all.filter(p=>fav.includes(p.id)),all.filter(p=>!fav.includes(p.id))])
    while(out.length<AUDIBLES&&pool.length)out.push(pool.splice(pool.reduce((b,p,i)=>fresh(p)>fresh(pool[b])?i:b,0),1)[0]);
  return out;
}
// Change the play at the line, once per snap. left: seconds on the play clock after paying for it.
// Nobody can substitute, but the defense may move its safety.
export function audible(M,id,left=PLAY_CLOCK){
  const play=playById(id);
  if(!canAudible(M)||play?.side!==side(M)||!audibles(M).includes(play))return[];
  M.play=id;M.audibled=true;M.fooled=false;M.rushed=M.rig?0:flagRisk(left);let shifted=false;
  if(left<=0&&M.yourBall)return clockExpired(M);
  if(M.yourBall&&!M.rig&&Math.random()<SHIFT){
    const was=playById(M.look),w=defenseWeights(M,M.formation);for(const d in w)if(playById(d).formation!==was.formation)delete w[d];
    M.look=pickWeighted(w);shifted=shown(playById(M.look))!==shown(was);
  }
  return[{type:'AUDIBLE',play:play.name,shifted,risk:M.rushed}];
}
// The play clock ran out. On offense that is a penalty; on defense the coordinator has to call something.
export function clockExpired(M){
  if(M.over)return[];
  if(!M.yourBall){
    if(M.step==='set')return snapBall(M);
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
  if(Math.random()<M.rushed)return flag(M);
  const off=M.yourBall,u=unit(M),r=rivalUnit(M);
  const rp=playById(M.look),offPlay=off?play:rp,defPlay=off?rp:play;
  const form=off?M.formation:M.rivalFormation,e=margin(off?u:r,off?r:u,offPlay,form,defPlay),p=winProb(e,offPlay.type),res=M.rig?rigged(p,M.rig.result):snap(p,offPlay.type);
  const legs=battles(M,offPlay,defPlay),edge=off?e:-e,mine=legs.map(l=>l.you.slot),theirs=legs.map(l=>l.them.slot);
  M.tape[side(M)]=[...M.tape[side(M)],M.play].slice(-6);
  M.seen[rivalSide(M)]=[...M.seen[rivalSide(M)],off?rp.formation:rp.type].slice(-3);
  if(edge>=4){M.stats.mismatches++;charge(M,16)}else if(edge<=-4)charge(M,-8);
  const ev=[{type:'CALL',play:play.name,playType:play.type,slots:mine,rivalPlay:rp.name,rivalType:rp.type,rivalSlots:theirs,disguised:!!(off?rp:play).fake,
    formations:[M.formation,M.rivalFormation],legs,edge,numbers:offPlay.type==='RUN'?numbers(form,defPlay):null,
    // your chance to win the snap, and where it landed: below the chance, you won
    chance:off?res.p:1-res.p,roll:off?res.roll:1-res.roll,won:res.won===off}];
  const at=(un,slots)=>leader(un,{key:res.turnover==='INT'?slots.filter(k=>/^(CB|S|LB)/.test(k)):slots}),you=off?carrier(u,play):at(u,mine),them=off?at(r,theirs):carrier(r,rp);
  tire(M,mine,theirs,res.won===off);
  return resolve(M,ev,res,off?you:them,off?them:you);
}
// The tutorial decides its own results. The chance is real; only where the ball lands is fixed.
const rigged=(p,r)=>({p,roll:r.won?p*.55:p+(1-p)*.5,turnover:null,inc:false,pick6:false,...r});
// Rushed to the line and someone moved. Five yards, same down.
function flag(M){
  const off=M.yourBall,yards=off?Math.min(5,M.yard-1):Math.min(5,Math.floor((100-M.yard)/2));
  M.yard+=off?-yards:yards;M.dist+=off?yards:-yards;
  const ev=[{type:'FLAG',kind:off?'False start':'Offside',yards,yard:M.yard}];
  if(M.dist<=0){M.down=1;M.dist=Math.min(10,100-M.yard);ev.push({type:'FIRST_DOWN'})}
  readyUp(M);return ev;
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
  M.step='call';M.play=null;M.advice=null;M.audibled=false;M.fooled=false;M.rushed=0;M.formation='Base';M.rivalFormation='Base';M.look=null;
  if(!M.yourBall){M.rivalFormation=rivalFormation(M);M.look=pickWeighted(offenseWeights(M,null))}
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
  M.yourBall=next;M.yard=overtime?50:halftime?35:Math.max(3,Math.min(95,start));M.down=1;M.dist=Math.min(10,100-M.yard);
  readyUp(M);
  ev.push({type:'NEW_DRIVE',yourBall:M.yourBall,yard:M.yard,halftime,quarter:!overtime&&even?quarter(M):0,overtime,firstOvertime:M.possession===REGULATION});
  return ev;
}
