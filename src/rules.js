// Pure rules: matchups, win odds, yardage, formations, rival tendencies. No state, no drawing.
// Matchup chart, win roll and coach curve started in itayakad/football (playLibrary.ts, matchEngine.ts).
export const OFF=['RUN','SHORT','MIDDLE','LONG'],DEF=['ZONE','BLITZ','ZBLITZ','MAN'];
export const CHART={RUN:{ZONE:0,BLITZ:1,ZBLITZ:-1,MAN:0},SHORT:{ZONE:0,BLITZ:0,ZBLITZ:1,MAN:-1},MIDDLE:{ZONE:1,BLITZ:-1,ZBLITZ:0,MAN:0},LONG:{ZONE:-1,BLITZ:0,ZBLITZ:0,MAN:1}};
export const POWER=2.5,TYPE=.6,OFFENSE=1.25;
// How easy each type is to complete, before the matchup. Deep balls are long shots that pay off big.
export const EASE={RUN:1.45,SHORT:1.3,MIDDLE:.8,LONG:.52};
// One roll decides the snap. Win it and you always gain; lose it and you never gain much. That is what the odds on screen mean.
// gain / big: yards on a win. short: yards on a loss that still moves (inc: chance it falls incomplete instead). bad: a disaster, to: chance it's a turnover.
export const CURVE={
  RUN:   {gain:[5,12],big:[16,44],short:[1,4],inc:0,  bad:[-5,-2],to:.14},
  SHORT: {gain:[6,13],big:[15,36],short:[1,4],inc:.5, bad:[-6,-3],to:.18},
  MIDDLE:{gain:[10,18],big:[22,46],short:[2,5],inc:.7,bad:[-8,-4],to:.24},
  LONG:  {gain:[20,34],big:[38,80],short:[0,0],inc:1, bad:[-9,-5],to:.34}};
export const bigChance=p=>.05+.22*p,badChance=p=>.08+.22*(1-p);
export const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
export const strength=p=>Math.pow(p.ovr/75,POWER)*(p.fit||1);
export function winProb(o,ot,d,dt){const m=CHART[ot][dt],a=strength(o)*OFFENSE*EASE[ot]*(1+TYPE*m),b=strength(d)*(1-TYPE*m);return a/(a+b)}
// roll: where the snap landed between 0 and 1. Below p, the offense wins it.
export function snap(o,ot,d,dt){
  const p=winProb(o,ot,d,dt),roll=Math.random(),won=roll<p,c=CURVE[ot];let yards=0,turnover=null,inc=false;
  if(won)yards=rnd(...(Math.random()<bigChance(p)?c.big:c.gain));
  else if(Math.random()<badChance(p)){yards=rnd(...c.bad);if(Math.random()<c.to){turnover=ot==='RUN'?'FUMBLE':'INT';yards=0}}
  else if(Math.random()<c.inc)inc=true;
  else yards=rnd(...c.short)-(ot==='RUN'&&Math.random()<.4?2:0);
  return{p,roll,won,yards,turnover,inc,m:CHART[ot][dt],pick6:!!turnover&&Math.random()<.1};
}
// What a snap is worth to the offense, in rough tens of yards. Coaches and Auto rank plays with this.
const mid=([a,b])=>Math.min(24,(a+b)/2);
export function worth(p,type,down,dist){
  const c=CURVE[type],g=bigChance(p),b=badChance(p),win=(1-g)*mid(c.gain)+g*mid(c.big),lose=(1-b)*(1-c.inc)*mid(c.short)+b*(mid(c.bad)-c.to*35);
  const need=down>=3?.9:.25,converts=c.gain[0]>=dist?1:c.gain[1]>=dist?(c.gain[1]-dist+1)/(c.gain[1]-c.gain[0]+1)*(1-g)+g:g;
  return(p*win+(1-p)*lose)/10+need*p*converts;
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
export const SHARP=1.9;
// Rival play call: leans on its style, reads the situation and formations, counters what you repeat.
export function callWeights(star,side,sit,recent,own=0,foe=0){
  const types=side==='off'?OFF:DEF,w={};
  for(const t of types){
    let v=star.type===t?1.9:1;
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
    w[t]=v**SHARP; // sharper means easier to read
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
