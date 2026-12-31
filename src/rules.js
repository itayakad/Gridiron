// Pure rules: matchups, win odds, yardage, formations, rival tendencies. No state, no drawing.
// Matchup chart, win roll and coach curve started in itayakad/football (playLibrary.ts, matchEngine.ts).
export const OFF=['RUN','SHORT','MIDDLE','LONG'],DEF=['ZONE','BLITZ','ZBLITZ','MAN'];
export const CHART={RUN:{ZONE:0,BLITZ:1,ZBLITZ:-1,MAN:0},SHORT:{ZONE:0,BLITZ:0,ZBLITZ:1,MAN:-1},MIDDLE:{ZONE:1,BLITZ:-1,ZBLITZ:0,MAN:0},LONG:{ZONE:-1,BLITZ:0,ZBLITZ:0,MAN:1}};
export const POWER=2.5,TYPE=.35,OFFENSE=1.3;
// [great, gain, neutral, stop, disaster] yard ranges, inc / drop = chance a neutral / good snap falls incomplete, to = turnover chance on disaster
export const CURVE={
  RUN:   {y:[[16,42],[5,10],[2,5],[-2,1],[-4,-1]],inc:0,drop:0,to:.22},
  SHORT: {y:[[16,38],[6,12],[3,6],[0,0],[-5,-2]],inc:.3,drop:0,to:.26},
  MIDDLE:{y:[[22,48],[10,17],[4,8],[0,0],[-8,-4]],inc:.6,drop:.1,to:.32},
  LONG:  {y:[[36,80],[17,30],[0,0],[0,0],[-9,-5]],inc:1,drop:.42,to:.42}};
export const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
export const gauss=(m,s)=>m+s*Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(2*Math.PI*Math.random());
export const strength=p=>Math.pow(p.ovr/75,POWER)*(p.fit||1);
export function winProb(o,ot,d,dt){const m=CHART[ot][dt],a=strength(o)*OFFENSE*(1+TYPE*m),b=strength(d)*(1-TYPE*m);return a/(a+b)}
export function snap(o,ot,d,dt){
  const p=winProb(o,ot,d,dt),won=Math.random()<p,edge=(p-.5)*2;
  const s=gauss((won?.8:-.8)+edge*1.2,.9),c=CURVE[ot],k=s>2?0:s>.5?1:s>-.5?2:s>-2?3:4;
  let yards=rnd(...c.y[k]),turnover=null,inc=false;
  if(k===2&&Math.random()<c.inc){yards=0;inc=true}
  if(k===1&&Math.random()<c.drop){yards=0;inc=true}
  if(k===3&&ot!=='RUN')inc=true;
  if(k===4&&Math.random()<c.to)turnover=ot==='RUN'?'FUMBLE':'INT';
  return{p,won,k,yards,turnover,inc,m:CHART[ot][dt],pick6:!!turnover&&Math.random()<.1};
}
export const kickOdds=d=>d<=25?.96:d<=35?.9:d<=42?.82:d<=48?.7:d<=53?.55:d<=58?.35:.18;
// Formations. bulk: +1 big bodies, -1 speed. swap: which starter leaves and who replaces him.
export const FORMS={off:{Heavy:{bulk:1,out:'WR3',in:'TE2',tip:'Run +'},Base:{bulk:0,tip:'Balanced'},Spread:{bulk:-1,out:'TE1',in:'WR4',tip:'Pass +'}},
             def:{Stacked:{bulk:1,out:'S2',in:'DT3',tip:'Stops run'},Base:{bulk:0,tip:'Balanced'},Nickel:{bulk:-1,out:'LB3',in:'CB3',tip:'Stops pass'}}};
// Bigger than the other side: runs gain, short and long passes suffer. Middle passes do not care.
export const fit=(t,ob,db)=>1+(t==='RUN'?.2:t==='MIDDLE'?0:-.1)*(ob-db);
// Same curve as the repo's hcPickWeights, now applied to the OC / DC.
export function coachOdds(ovr){const c=(x,a,b)=>Math.max(a,Math.min(b,x)),best=c(.2+(ovr-50)*.012,.2,.8),worst=c(.3-(ovr-50)*.005,.05,.3);return{best,worst,mid:1-best-worst}}
// Rival formation odds. On defense they react to the formation you just showed (foe: your bulk).
export function formWeights(side,style,sit,foe=0){
  const w=side==='off'?{Heavy:style==='RUN'?3:1,Base:1.5,Spread:style==='LONG'||style==='SHORT'?3:1}:{Stacked:1,Base:1.5,Nickel:1};
  const[big,,small]=Object.keys(FORMS[side]);
  if(sit.dist<=3)w[big]*=2;if(sit.dist>=8&&sit.down>=2)w[small]*=2;
  if(side==='def'){if(foe===1)w[big]*=2.5;if(foe===-1)w[small]*=2.5}
  return w;
}
// Rival play call: leans on its style, reads the situation and formations, counters what you repeat.
export function callWeights(star,side,sit,recent,own=0,foe=0){
  const types=side==='off'?OFF:DEF,w={};
  for(const t of types){
    let v=star.type===t?2.6:1;
    if(side==='off'){
      if(sit.dist<=3)v*=t==='RUN'?2:t==='LONG'?.5:1;
      if(sit.dist>=8&&sit.down>=2)v*=t==='RUN'?.4:t==='SHORT'?.9:1.5;
    }else{
      if(sit.dist<=3)v*=t==='ZBLITZ'?1.8:t==='BLITZ'?1.4:.8;
      if(sit.dist>=8&&sit.down>=2)v*=t==='ZONE'?1.8:t==='ZBLITZ'?.7:1;
    }
    // own formation is a tell; your formation tips your hand
    if(side==='off'){if(own>0)v*={RUN:2,SHORT:.8,MIDDLE:1.2,LONG:.5}[t];if(own<0)v*={RUN:.5,SHORT:1.5,MIDDLE:1,LONG:1.6}[t];
      if(foe<0)v*=t==='RUN'?2:1;if(foe>0)v*={RUN:.6,SHORT:1.4,MIDDLE:1,LONG:1.5}[t]}
    else{if(foe>0)v*={ZONE:.9,BLITZ:.8,ZBLITZ:1.8,MAN:.9}[t];if(foe<0)v*={ZONE:1.6,BLITZ:1.2,ZBLITZ:.6,MAN:1.7}[t]}
    for(const r of recent)v*=1-.22*(side==='off'?-CHART[t][r]:CHART[r][t]);
    w[t]=v;
  }
  return w;
}
export function pickWeighted(w){let r=Math.random()*Object.values(w).reduce((a,b)=>a+b);for(const k in w)if((r-=w[k])<=0)return k;return Object.keys(w)[0]}

// Stamina. Tired players play below their rating; the QB tires at half speed because most passes need him.
export const TIRED=.3,COST=26,HIT=9,REST=2,BREATHER=14,HALFTIME=45;
export const effective=p=>p.ovr-(100-p.energy)*TIRED;
export const drain=(p,n)=>{p.energy=Math.max(0,p.energy-(p.slot==='QB'?n/2:n))};
export const rest=(p,n)=>{p.energy=Math.min(100,p.energy+n)};
// Seconds. The clock itself runs in the UI; the engine only knows what happens when it is spent.
export const PLAY_CLOCK=30,AUDIBLE_COST=5;
export const CAUGHT=.75; // chance the defense can't adjust to an audible
export const SHIFTS=.35; // chance the rival offense shifts after you set your defense

// Trick plays ignore the matchup: huge upside, real risk.
export function trick(offense){
  const r=Math.random();
  if(offense)return r<.45?{yards:rnd(28,70)}:r<.72?{yards:0,inc:true}:r<.86?{yards:rnd(-10,-5)}:{yards:0,turnover:'INT'};
  return r<.22?{yards:0,turnover:'FUMBLE'}:r<.6?{yards:rnd(-12,-6)}:r<.75?{yards:0,inc:true}:{yards:rnd(12,34)};
}
