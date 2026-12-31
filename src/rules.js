// Pure rules: one-on-one battles, win odds, yardage, formations. No state, no drawing.
export const OFF=['RUN','SHORT','MIDDLE','LONG'],DEF=['ZONE','BLITZ','ZBLITZ','MAN'];
// How easy each type is with even battles (log odds). Deep balls are long shots that pay off big.
export const EASE={RUN:-.1,SHORT:-.15,MIDDLE:-.5,LONG:-.8};
export const EDGE=.115; // what one rating point of average advantage is worth
export const winProb=(margin,type)=>1/(1+Math.exp(-(margin*EDGE+EASE[type])));
// One roll decides the snap. Win it and you always gain; lose it and you never gain much. That is what the odds on screen mean.
// gain / big: yards on a win. short: yards on a loss that still moves (inc: chance it falls incomplete instead). bad: a disaster, to: chance it's a turnover.
export const CURVE={
  RUN:   {gain:[5,12],big:[16,44],short:[1,4],inc:0,  bad:[-5,-2],to:.14},
  SHORT: {gain:[6,13],big:[15,36],short:[1,4],inc:.5, bad:[-6,-3],to:.18},
  MIDDLE:{gain:[10,18],big:[22,46],short:[2,5],inc:.7,bad:[-8,-4],to:.24},
  LONG:  {gain:[20,34],big:[38,80],short:[0,0],inc:1, bad:[-9,-5],to:.34}};
export const bigChance=p=>.05+.22*p,badChance=p=>.08+.22*(1-p);
export const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
// roll: where the snap landed between 0 and 1. Below p, the offense wins it.
export function snap(p,type){
  const roll=Math.random(),won=roll<p,c=CURVE[type];let yards=0,turnover=null,inc=false;
  if(won)yards=rnd(...(Math.random()<bigChance(p)?c.big:c.gain));
  else if(Math.random()<badChance(p)){yards=rnd(...c.bad);if(Math.random()<c.to){turnover=type==='RUN'?'FUMBLE':'INT';yards=0}}
  else if(Math.random()<c.inc)inc=true;
  else yards=rnd(...c.short)-(type==='RUN'&&Math.random()<.4?2:0);
  return{p,roll,won,yards,turnover,inc,pick6:!!turnover&&Math.random()<.1};
}
// What a snap is worth to the offense, in rough tens of yards. Coaches and Auto rank plays with this.
const mid=([a,b])=>Math.min(24,(a+b)/2);
export function worth(p,type,down,dist){
  const c=CURVE[type],g=bigChance(p),b=badChance(p),win=(1-g)*mid(c.gain)+g*mid(c.big),lose=(1-b)*(1-c.inc)*mid(c.short)+b*(mid(c.bad)-c.to*35);
  const need=down>=3?.9:.25,converts=c.gain[0]>=dist?1:c.gain[1]>=dist?(c.gain[1]-dist+1)/(c.gain[1]-c.gain[0]+1)*(1-g)+g:g;
  return(p*win+(1-p)*lose)/10+need*p*converts;
}
export const kickOdds=d=>d<=25?.96:d<=35?.9:d<=42?.82:d<=48?.7:d<=53?.55:d<=58?.35:.18;
// Formations. blockers / front: how many big bodies each side has near the ball. swap: who leaves and who replaces him.
export const FORMS={off:{Heavy:{blockers:7,out:'WR3',in:'TE2',tip:'Run +'},Base:{blockers:6,tip:'Balanced'},Spread:{blockers:5,out:'TE1',in:'WR4',tip:'Pass +'}},
             def:{Stacked:{front:8,out:'S2',in:'DT3',tip:'Stops run'},Base:{front:7,tip:'Balanced'},Nickel:{front:6,out:'LB3',in:'CB3',tip:'Stops pass'}}};

// --- battles. Every play is three of its players, each against whoever lines up across from him.
export const kindOf=(slot,type)=>slot==='QB'?'read':type==='RUN'?(slot==='RB'?'carry':'block'):/^(LT|LG|C|RG|RT)$/.test(slot)?'protect':'catch';
const ACROSS={LT:'EDGE1',LG:'DT1',RG:'DT2',RT:'EDGE2',WR1:'CB1',WR2:'CB2'};
// Who meets this player, given the defense's formation. Fewer corners or safeties means someone is in the wrong job.
export function foeOf(slot,type,form,way=''){
  const big=form==='Stacked',small=form==='Nickel';
  switch(slot){
    case'QB':return type==='SHORT'?'LB2':'S1';
    case'RB':if(way.startsWith('outside'))return way.endsWith('left')?'LB1':'S1';return type==='RUN'&&!big?'S1':'LB2';
    case'C':return big?'DT3':type==='RUN'?'LB2':'DT1';
    case'WR3':case'TE2':return small?'CB3':'LB1';
    case'WR4':return big?'LB3':'S2';
    case'TE1':return small?'S2':'LB3';
  }
  return ACROSS[slot];
}
// Rating points a defender gains or loses for the job he is stuck with.
const JOB={catch:{WR:{LB:-9,S:-4},TE:{CB:-3,LB:-1},RB:{S:1}},block:{OL:{},TE:{CB:-9,S:-6},WR:{LB:4,S:1}},carry:{RB:{S:-3}}};
const group=slot=>/^(LT|LG|C|RG|RT)$/.test(slot)?'OL':slot.replace(/\d/,'');
export const LEFT=['WR1','WR3','TE2'],RIGHT=['WR2','WR4','TE1','RB'];
// A double takes away one receiver. Nobody is left to help on the far side of the field.
export const DOUBLED={left:'WR1',right:'WR2'};
// The free safety is the visible tell. deep: he sits back. box: he comes up to stop the run. left / right: he doubles the receiver on that side.
export const HELP=['deep','box','left','right'];
export const LATE=.75,BAIT=5; // a disguised safety has ground to cover, so his help is weaker. bait: what every defender gains if their quarterback fell for it
export const frontOf=(form,help)=>FORMS.def[form].front+(help==='box'?1:0);
// d is what the offense knows of the defense: {formation,help}, plus {type,key} once the call is revealed.
// Returns rating points for the defender. why collects [points, reason].
export function adjust(slot,foe,type,offForm,d,way=LEFT.includes(slot)?'left':'right',why){
  const kind=kindOf(slot,type),late=d.type&&d.fake?LATE:1,add=(n,r)=>{if(r==='help')n*=late;if(n){v+=n;why?.push([n,r])}},run=type==='RUN';let v=0;
  add(JOB[kind]?.[group(slot)]?.[group(foe)]??0,'job');
  if(run)add(3*(FORMS.def[d.formation].front+(d.help==='box'?late:0)-FORMS.off[offForm].blockers-1),'front');
  // big bodies clog the middle and leave the edges; a light front is the other way around
  if(run)add(way.startsWith('outside')?(d.formation==='Stacked'?-6:d.formation==='Nickel'?0:-2):(d.formation==='Stacked'?2:d.formation==='Nickel'?-2:0),'lane');
  if(kind==='carry'&&d.help==='deep')add(-4,'help');
  if(kind==='catch'||kind==='read'){
    const long=type==='LONG',mid=type==='MIDDLE',center=way==='middle';
    add(d.formation==='Stacked'?(mid?-5:-3):d.formation==='Nickel'?(mid?3:1):0,'cover'); // one safety fewer, or one corner more
    if(d.help==='deep')add(long?(center?6:4):mid?(center?3:1):-3,'help');
    if(d.help==='box')add(long?(center?-9:-6):mid?(center?-5:-3):1,'help');
    if(kind==='catch'&&DOUBLED[d.help])add(slot===DOUBLED[d.help]?7:way===(d.help==='left'?'right':'left')?-4:0,'help')
  }
  if(d.fooled)add(BAIT,'fooled');
  if(d.type){
    const c={ZONE:{carry:-1,block:-2,protect:-4,catch:type==='SHORT'?1:3,read:2},
      BLITZ:{carry:-3,block:3,protect:8,catch:-6,read:type==='SHORT'?-2:2},
      ZBLITZ:{carry:4,block:4,protect:5,catch:type==='SHORT'?-6:-1,read:0},
      MAN:{carry:-2,block:0,protect:1,catch:4,read:-2}}[d.type][kind];
    add(c,'call');if(d.key.includes(foe))add(3,'key');
  }
  return v;
}
// Same curve as the repo's hcPickWeights, now applied to the OC / DC.
export function coachOdds(ovr){const c=(x,a,b)=>Math.max(a,Math.min(b,x)),best=c(.2+(ovr-50)*.012,.2,.8),worst=c(.3-(ovr-50)*.005,.05,.3);return{best,worst,mid:1-best-worst}}
export function pickWeighted(w){let r=Math.random()*Object.values(w).reduce((a,b)=>a+b);for(const k in w)if((r-=w[k])<=0)return k;return Object.keys(w)[0]}

// Stamina. Tired players play below their rating; the QB tires at half speed because most passes need him.
export const TIRED=.22,COST=19,HIT=7,REST=3,BREATHER=14,HALFTIME=45;
export const effective=(p,stat='ovr')=>p[stat]-(100-p.energy)*TIRED;
export const drain=(p,n)=>{p.energy=Math.max(0,p.energy-(p.slot==='QB'?n/2:n))};
export const rest=(p,n)=>{p.energy=Math.min(100,p.energy+n)};
// Seconds. The clock itself runs in the UI; the engine only knows what happens when it is spent.
export const PLAY_CLOCK=30,AUDIBLE_COST=5;
// Changing the play late means rushing to the line. left: seconds on the clock once the audible is made.
export const flagRisk=left=>left>=8?0:Math.min(.5,(8-left)*.07);
export const SHIFT=.6; // chance the defense adjusts its call after your audible
export const THEIR_AUDIBLE=.5; // chance a rival offense that dislikes your look gets out of its play

// Trick plays ignore the battles: huge upside, real risk.
export function trick(offense){
  const r=Math.random();
  if(offense)return r<.45?{yards:rnd(28,70)}:r<.72?{yards:0,inc:true}:r<.86?{yards:rnd(-10,-5)}:{yards:0,turnover:'INT'};
  return r<.22?{yards:0,turnover:'FUMBLE'}:r<.6?{yards:rnd(-12,-6)}:r<.75?{yards:0,inc:true}:{yards:rnd(12,34)};
}
