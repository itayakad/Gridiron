// Who a player is: his two attributes, what each is for, his type, and his spot on the field.
// Attribute pairs and type names come from itayakad/football (personnel.ts).
export const STATS={QB:['Accuracy','Arm'],RB:['Speed','Power'],WR:['Speed','Hands'],TE:['Hands','Blocking'],OL:['Strength','Technique'],
  EDGE:['Speed','Strength'],DT:['Strength','Technique'],LB:['Speed','Tackling'],CB:['Speed','Coverage'],S:['Tackling','Coverage']};
export const USES={QB:['Short and medium throws','Long throws'],RB:['Outside runs','Inside runs'],WR:['Long throws','Short and medium throws'],TE:['Catching','Run blocking'],OL:['Run blocking','Protecting the passer'],
  EDGE:['Rushing the passer','Stopping runs'],DT:['Stopping runs','Rushing the passer'],LB:['Coverage and outside runs','Inside runs'],CB:['Long throws','Short and medium throws'],S:['Stopping runs','Coverage']};
export const group=pos=>/^[TGC]$/.test(pos)?'OL':pos;
// Which attribute this job calls for: 'a' is the first, 'b' the second.
export function skill(pos,type,way=''){
  const run=type==='RUN',long=type==='LONG',outside=way.startsWith('outside');
  switch(group(pos)){
    case'QB':return long?'b':'a';
    case'RB':return run&&!outside?'b':'a';
    case'WR':case'CB':return long?'a':'b';
    case'TE':case'EDGE':case'S':return run?group(pos)==='S'?'a':'b':group(pos)==='S'?'b':'a';
    case'OL':case'DT':return run?'a':'b';
    case'LB':return run&&!outside?'b':'a';
  }
}
// Five tiers from first-attribute heavy to second-attribute heavy, two names each.
const TYPES={
  QB:['Precision Surgeon|Touch Passer','Field General|Pocket Maestro','Dual Threat|Complete Signal-Caller','Gunslinger|Strong-Arm Playmaker','Cannon Arm|Rocket Launcher'],
  RB:['Breakaway Burner|Jet Sweeper','Elusive Back|Scatback','All-Purpose Back|Complete Runner','Power Runner|Downhill Hammer','Bruiser|Workhorse'],
  WR:['Deep Threat|Burner','Vertical Weapon|Field Stretcher','Route Technician|Complete Receiver','Possession Target|Sure Hands','Chain Mover|Contested Catch King'],
  TE:['Seam Stretcher|Receiving Weapon','Move Tight End|Red Zone Target','Complete Tight End|Versatile Weapon','Y-Tight End|In-Line Blocker','Road Grader|Mauler'],
  OL:['Pancake Machine|Power Mauler','Road Grader|Drive Blocker','Complete Lineman|Anchor','Pass Protector|Technician','Wall Specialist|Finesse Blocker'],
  EDGE:['Speed Rusher|Edge Burner','Bend Specialist|Edge Rusher','Complete End|Versatile Edge','Power End|Bull Rusher','Run Stuffer|Anchor End'],
  DT:['Space Eater|Immovable Object','Interior Anchor|Nose Tackle','Two-Gap Defender|Complete Interior','Disruptor|Penetrator','Quick Twitch|Interior Menace'],
  LB:['Coverage Backer|Rangefinder','Sideline-to-Sideline|Pursuit Specialist','Complete Linebacker|Field General','Downhill Thumper|Sure Tackler','Run Stopper|Enforcer'],
  CB:['Press Specialist|Shutdown Speed','Lockdown Corner|Trail Specialist','Complete Corner|Versatile Cover Man','Ball Hawk|Zone Reader','Coverage Technician|Instinct Player'],
  S:['Box Safety|Enforcer','Hard Hitter|Run Support','Complete Safety|Two-Way Player','Center Fielder|Playmaker','Deep Safety|Ball Hawk']};
export function archetype(p){
  const d=p.a-p.b,tier=d>=10?0:d>=4?1:d>-4?2:d>-10?3:4;
  return TYPES[group(p.pos)][tier].split('|')[[...p.name].reduce((n,c)=>n+c.charCodeAt(0),0)%2];
}
// Spots as you see them on the field. On defense you stand behind your team, so sides are yours.
export const SPOT_NAME={QB:'Quarterback',RB:'Running back',WR1:'Left receiver',WR2:'Right receiver',WR3:'Slot receiver',WR4:'Spread only',TE1:'Right tight end',TE2:'Heavy only',
  LT:'Left tackle',LG:'Left guard',C:'Center',RG:'Right guard',RT:'Right tackle',EDGE1:'Right edge',EDGE2:'Left edge',DT1:'Right tackle',DT2:'Left tackle',DT3:'Stacked only',
  LB1:'Right linebacker',LB2:'Middle linebacker',LB3:'Left linebacker',CB1:'Right corner',CB2:'Left corner',CB3:'Nickel only',S1:'Free safety',S2:'Strong safety'};
// A lineup is just names in slot order. Anything that doesn't match the roster is ignored.
export const lineupOf=men=>men.map(p=>p.name);
export function applyLineup(men,names){
  if(!Array.isArray(names)||names.length!==men.length)return men;
  const by=names.map((n,i)=>men.find(p=>p.name===n&&p.pos===men[i].pos));
  if(by.some(p=>!p)||new Set(by).size!==men.length)return men;
  const slots=men.map(p=>p.slot);by.forEach((p,i)=>p.slot=slots[i]);men.splice(0,men.length,...by);return men;
}
export function swap(men,x,y){
  const i=men.findIndex(p=>p.slot===x),j=men.findIndex(p=>p.slot===y),p=men[i],q=men[j];
  if(!p||!q||p.pos!==q.pos)return false;
  [p.slot,q.slot]=[q.slot,p.slot];men[i]=q;men[j]=p;return true;
}
// What your players did on one snap, added to their career totals.
export function tally(book,events){
  const of=n=>book[n]??={snaps:0,won:0,yards:0,touches:0,td:0,int:0,take:0},call=events.find(e=>e.type==='CALL');if(!call)return book;
  const mine=call.legs.map(l=>l.you),off=call.legs.some(l=>l.you.slot==='RB'||l.you.slot==='QB'),pass=call.playType!=='RUN',qb=mine.find(p=>p.slot==='QB');
  for(const p of mine){const s=of(p.name);s.snaps++;if(call.won)s.won++}
  for(const e of events){
    if(off&&e.type==='GAIN'&&!e.incomplete){const s=of(e.runner);s.touches++;s.yards+=e.yards;if(pass&&qb){of(qb.name).touches++;of(qb.name).yards+=e.yards}}
    if(e.type==='SCORE'&&e.by==='you'&&e.how==='TD'){const g=events.find(x=>x.type==='GAIN');if(g){of(g.runner).td++;if(pass&&qb)of(qb.name).td++}}
    if(e.type==='TURNOVER'){if(off){if(qb&&e.kind==='INT')of(qb.name).int++}else of(e.by).take++}
  }
  return book;
}
