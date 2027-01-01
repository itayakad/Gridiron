// The trophy road: leagues, what a game is worth, and who you get matched with.
// shift: rating points added to rivals. smart: how well they pick calls (1 is the base engine). sly: they disguise their defense.
export const LEAGUES=[
  {name:'Backyard',at:0,win:30,loss:8,shift:-3.5,smart:.6,sly:false},
  {name:'High School',at:300,win:30,loss:14,shift:-2,smart:.75,sly:false},
  {name:'College',at:700,win:30,loss:20,shift:-.5,smart:.9,sly:false},
  {name:'Pro',at:1200,win:30,loss:25,shift:1,smart:1,sly:true},
  {name:'Legends',at:1800,win:30,loss:30,shift:2.5,smart:1.15,sly:true}];
export const leagueAt=t=>LEAGUES.reduce((b,l,i)=>t>=l.at?i:b,0);
// best: the most trophies you have ever had. Losing never takes you below the league you have reached.
export const START={trophies:0,best:0};
export function settle(road,won){
  const before=leagueAt(road.best),l=LEAGUES[before],trophies=won?road.trophies+l.win:Math.max(l.at,road.trophies-l.loss),best=Math.max(road.best,trophies);
  return{road:{trophies,best},change:trophies-road.trophies,promoted:leagueAt(best)>before?leagueAt(best):null};
}
// Team names and styles from itayakad/football.
const TEAMS=['New York Titans','Los Angeles Wolves','Chicago Storm','Atlanta Blaze','Miami Thunder','Seattle Falcons','Boston Monarchs','Denver Pioneers','Philadelphia Liberty','Pittsburgh Iron','Dallas Vanguard','Houston Force','Phoenix Fury','Portland Surge','Nashville Vipers','Kansas Stallions','Tampa Barracudas','San Diego Aviators','Detroit Motors','Cleveland Anchors','Columbus Crushers','Birmingham Bulls','Raleigh Rockets','Sacramento Strikers','Louisville Lightning','Omaha Outlaws','Tulsa Tigers','Albuquerque Arsenal','Memphis Mules','Saint Louis Sentinels'];
const FIRST=['blitz','gunslinger','coach','sideline','hailmary','redzone','fourthdown','pancake','endzone','turf','gridiron','spiral','backfield','audible','snapcount','shotgun','pigskin','tailgate','huddle','cleats'],LAST=['kev','ray','mo','dre','tess','lou','nate','jules','ty','max','ro','sam','ace','gio','kim','bo','lex','dani','trey','ash'];
// main, dark, light. Nothing blue, so they never look like you.
const KITS=[['#f0522b','#b03213','#ff8a63'],['#8b3fd1','#5d2496','#b37bea'],['#2b2f3a','#14171f','#5c6475'],['#b3213f','#7c1029','#e05673'],['#0f8f8a','#07615d','#46c2bc'],['#d9791a','#9c520b','#f5a552'],['#c2347f','#862057','#e56eac']];
// What a team leans on. It nudges their calls; the matchups still decide most of it.
export const LEANS={off:{RUN:'Loves to run',PASS:'Loves to throw',EVEN:'Mixes it up'},def:{BLITZ:'blitzes a lot',ZONE:'sits in zone',MAN:'plays tight man',EVEN:'shows every look'}};
const pick=l=>l[Math.floor(Math.random()*l.length)];
export function opponent(road,last){
  const name=pick(TEAMS.filter(t=>t!==last)),trophies=Math.max(0,road.trophies+Math.round((Math.random()-.45)*70)),l=LEAGUES[leagueAt(road.best)];
  return{team:name,mascot:name.split(' ').at(-1),handle:Math.random()<.5?pick(FIRST)+pick(LAST):pick(LAST)+pick(FIRST)+(Math.random()<.5?Math.floor(Math.random()*90+10):''),trophies,kit:pick(KITS),
    off:pick(Object.keys(LEANS.off)),def:pick(Object.keys(LEANS.def)),shift:l.shift,smart:l.smart,sly:l.sly};
}
// How much more often they make a call that suits their style.
export const taste=(foe,p)=>{
  if(!foe)return 1;
  if(p.side==='off')return foe.off==='RUN'?(p.type==='RUN'?2:1):foe.off==='PASS'?(p.type==='RUN'?.5:1):1;
  return foe.def==='BLITZ'?(/BLITZ/.test(p.type)?2:1):foe.def===p.type?2:1;
};
