// Rosters, plays and display names.
export const NAME={RUN:'Run',SHORT:'Short pass',MIDDLE:'Medium pass',LONG:'Long pass',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Zone blitz',MAN:'Man'};
// Twelve positions. A slot is one spot in the lineup: LT and RT are both tackles, so any tackle can fill either.
export const POSITION={QB:'Quarterback',RB:'Running back',WR:'Receiver',TE:'Tight end',T:'Tackle',G:'Guard',C:'Center',EDGE:'Edge',DT:'Defensive tackle',LB:'Linebacker',CB:'Cornerback',S:'Safety'};
export const posOf=slot=>({LT:'T',RT:'T',LG:'G',RG:'G'})[slot]??slot.replace(/\d/,'');
// Eleven starters a side, then the two who come in with a formation.
export const SLOTS={off:['QB','RB','WR1','WR2','WR3','TE1','LT','LG','C','RG','RT','TE2','WR4'],
  def:['EDGE1','EDGE2','DT1','DT2','LB1','LB2','LB3','CB1','CB2','S1','S2','DT3','CB3']};
export const SUBS=['TE2','WR4','DT3','CB3'];
// lean: how far the first attribute sits above the overall (the second sits as far below). home: whose number and face he wears, wherever he lines up.
const men=(sd,names,ovrs,lean)=>({men:SLOTS[sd].map((slot,i)=>({slot,home:slot,pos:posOf(slot),name:names[i],ovr:ovrs[i],a:Math.min(99,ovrs[i]+lean[i]),b:Math.min(99,ovrs[i]-lean[i]),energy:100}))});
const roll=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
// Every rival has two stars and two soft spots on each side of the ball. Finding them is the game.
function scout(n,shift=0){
  const o=Array.from({length:n},()=>roll(81,87)),order=[...o.keys()].slice(0,11).sort(()=>Math.random()-.5);
  order.slice(0,2).forEach(i=>o[i]=roll(90,94));order.slice(2,4).forEach(i=>o[i]=roll(70,75));return o.map(v=>Math.max(50,Math.min(97,Math.round(v+shift+Math.random()-.5))));
}
const leans=n=>Array.from({length:n},()=>roll(-6,6));
// shift: how much better or worse the rivals are than usual
export const createTeams=(shift=0)=>({
 u:{off:men('off',['Dex Cannon','Moose Tully','Jet Rollins','Zip Carter','Theo Banks','Ollie Marsh','Hank Dorsey','Big Lou Pratt','Walt Kemp','Ike Boone','Roy Haskins','Gabe Holt','Nico Vale'],
      [83,91,89,76,81,85,81,90,84,75,83,79,80],[4,-3,6,-5,-3,5,-4,6,-2,7,2,-7,6]),
    def:men('def',['Dash Mercer','Bram Tate','Tank Osei','Moe Banner','Cole Finch','Rook Vance','Jax Dunmore','Ace Lomax','Trey Noble','Sy Palmer','Reed Avery','Gus Pell','Kip Dawson'],
      [91,78,81,87,80,90,77,89,75,86,81,82,80],[5,-6,5,-3,5,-4,-4,-3,6,-4,6,6,-3])},
 r:{off:men('off',['Vic Storm','Gus Grady','Kit Marlow','Ty Voss','Ash Pike','Abe Stone','Rex Hollis','Bram Yost','Ned Falk','Curt Zeller','Milt Crane','Hal Brandt','Dov Lark'],scout(13,shift),leans(13)),
    def:men('def',['Nix Ramsey','Shep Conroy','Bo Hatchet','Otto Krall','Gil Rusk','Cy Draper','Wes Tolan','Zed Quill','Milo Kerr','Lane Frost','Cade Orr','Judd Knox','Sol Reece'],scout(13,shift),leans(13))}});
export const COACH={off:'Ray Dunn',def:'Marge Okafor'};

// The full playbook: 24 plays a side, six of each type. A play brings its own formation.
// key: the three players who power it. A run is the back and two blockers; a pass is the passer, the one receiver it's designed for, and a blocker. way is the spot it attacks: with the type, 9 for passes (left, middle, right by short, medium, long) and 4 for runs (inside or outside, left or right). On defense, help is where the free safety goes. fake, if any, is where he stands before the snap.
const book=(side,rows)=>rows.map(([name,type,formation,...key])=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),side,name,type,formation,key:key.slice(0,3),...(key[3]&&{[side==='def'?'help':'way']:key[3]}),...(key[4]&&{fake:key[4]})}));
export const PLAYS=[...book('off',[
  ['Power','RUN','Heavy','RB','RG','C','inside right'],['Lead Iso','RUN','Heavy','RB','RG','TE2','inside right'],
  ['Counter','RUN','Heavy','RB','LG','C','inside left'],['Inside Zone','RUN','Base','RB','C','LG','inside left'],
  ['Toss Sweep','RUN','Spread','RB','LT','WR1','outside left'],['Outside Zone','RUN','Base','RB','RT','TE1','outside right'],
  ['Stick','SHORT','Heavy','QB','TE2','RG','middle'],['Hitch','SHORT','Base','QB','WR1','LG','left'],
  ['Quick Out','SHORT','Base','QB','WR2','RT','right'],['Slants','SHORT','Spread','QB','WR1','LT','left'],
  ['Mesh','SHORT','Spread','QB','WR3','RG','middle'],['Bubble Screen','SHORT','Spread','QB','WR4','LT','right'],
  ['PA Boot','MIDDLE','Heavy','QB','TE1','RT','right'],['Levels','MIDDLE','Heavy','QB','TE2','C','left'],
  ['Y-Cross','MIDDLE','Base','QB','TE1','LG','middle'],['Curl Flat','MIDDLE','Base','QB','WR1','RG','left'],
  ['Drive','MIDDLE','Spread','QB','WR3','C','middle'],['Snag','MIDDLE','Spread','QB','WR4','LG','right'],
  ['Take Shot','LONG','Heavy','QB','WR1','LT','left'],['Four Verts','LONG','Base','QB','WR1','LT','left'],
  ['Sail','LONG','Base','QB','WR2','RT','right'],['Post-Wheel','LONG','Spread','QB','WR3','C','middle'],
  ['PA Crossers','LONG','Spread','QB','WR4','LT','right'],['Air Six','LONG','Spread','QB','WR4','RG','middle']]),
...book('def',[
  ['Tampa 2','ZONE','Stacked','LB2','CB1','S1','deep','box'],['Cover 2','ZONE','Base','S1','S2','LB3','deep'],
  ['Cover 3','ZONE','Base','S1','CB1','CB2','box'],['Cover 4','ZONE','Nickel','S1','S2','CB3','deep'],
  ['Cover 6','ZONE','Nickel','S2','CB2','CB3','right','left'],['Cover 3 Cloud','ZONE','Nickel','CB1','S1','LB1','left'],
  ['Double-A Gap','BLITZ','Stacked','LB2','LB3','DT3','box'],['Inside Blitz','BLITZ','Stacked','DT1','DT2','LB2','deep'],
  ['Edge Blitz','BLITZ','Base','EDGE1','EDGE2','DT1','left'],['Safety Blitz','BLITZ','Base','S2','LB1','EDGE2','box','deep'],
  ['Slot Blitz','BLITZ','Nickel','CB3','EDGE1','LB2','right'],['Cover 0 Blitz','BLITZ','Nickel','CB1','EDGE1','DT2','box'],
  ['Fire Zone','ZBLITZ','Stacked','LB2','EDGE1','S1','box'],['Cross Dog','ZBLITZ','Stacked','LB1','DT1','DT3','left'],
  ['NCAA Blitz','ZBLITZ','Stacked','LB3','EDGE2','CB1','right','left'],['Sim Pressure','ZBLITZ','Base','LB1','DT2','S2','deep','box'],
  ['Three Deep','ZBLITZ','Base','EDGE2','LB3','CB2','box'],['Five Under','ZBLITZ','Nickel','CB3','LB2','S2','deep'],
  ['Press Man','MAN','Stacked','CB1','CB2','EDGE1','right'],['Cover 1','MAN','Base','CB1','CB2','S1','deep'],
  ['Cover 0 Man','MAN','Base','CB2','LB1','LB2','box'],['Match Man','MAN','Nickel','CB3','CB1','S2','left'],
  ['Cover 2 Man','MAN','Nickel','CB3','S1','CB2','deep'],['Robber','MAN','Nickel','LB1','S2','CB1','box','deep']])];
// the one player an offensive play is designed for
export const target=p=>p.key.find(k=>/^(RB|WR|TE)/.test(k));
const INDEX=new Map(PLAYS.map(p=>[p.id,p]));
export const playById=id=>INDEX.get(id);
export const FAVORITES=6;
// Two from each formation.
export const defaultBook=()=>({
  off:['power','inside-zone','slants','pa-boot','four-verts','pa-crossers'],
  def:['cover-4','inside-blitz','sim-pressure','three-deep','press-man','match-man']});
// An older or edited list that is too long: keep up to two from each formation first, then fill up in order.
export function trimBook(ids){
  if(ids.length<=FAVORITES)return ids;
  const n={},first=ids.filter(id=>{const f=playById(id).formation;n[f]=(n[f]??0)+1;return n[f]<=2});
  const keep=[...first,...ids.filter(id=>!first.includes(id))].slice(0,FAVORITES);
  return ids.filter(id=>keep.includes(id));
}
