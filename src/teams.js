// Rosters, plays and display names.
export const NAME={RUN:'Run',SHORT:'Short pass',MIDDLE:'Middle pass',LONG:'Long pass',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Zone blitz',MAN:'Man'};
// Twelve positions. A slot is one spot in the lineup: LT and RT are both tackles, so any tackle can fill either.
export const POSITION={QB:'Quarterback',RB:'Running back',WR:'Receiver',TE:'Tight end',T:'Tackle',G:'Guard',C:'Center',EDGE:'Edge',DT:'Defensive tackle',LB:'Linebacker',CB:'Cornerback',S:'Safety'};
export const posOf=slot=>({LT:'T',RT:'T',LG:'G',RG:'G'})[slot]??slot.replace(/\d/,'');
// Eleven starters a side, then the two who come in with a formation.
export const SLOTS={off:['QB','RB','WR1','WR2','WR3','TE1','LT','LG','C','RG','RT','TE2','WR4'],
  def:['EDGE1','EDGE2','DT1','DT2','LB1','LB2','LB3','CB1','CB2','S1','S2','DT3','CB3']};
export const SUBS=['TE2','WR4','DT3','CB3'];
const pl=(slot,name,ovr)=>({slot,pos:posOf(slot),name,ovr,energy:100});
export const createTeams=()=>({
 u:{off:{men:[pl('QB','Dex Cannon',86),pl('RB','Moose Tully',88),pl('WR1','Jet Rollins',85),pl('WR2','Zip Carter',82),pl('WR3','Theo Banks',79),
    pl('TE1','Ollie Marsh',84),pl('LT','Hank Dorsey',83),pl('LG','Big Lou Pratt',85),pl('C','Walt Kemp',81),pl('RG','Ike Boone',80),
    pl('RT','Roy Haskins',82),pl('TE2','Gabe Holt',81),pl('WR4','Nico Vale',80)]},
  def:{men:[pl('EDGE1','Dash Mercer',86),pl('EDGE2','Bram Tate',81),pl('DT1','Tank Osei',83),pl('DT2','Moe Banner',84),pl('LB1','Cole Finch',82),
    pl('LB2','Rook Vance',88),pl('LB3','Jax Dunmore',80),pl('CB1','Ace Lomax',86),pl('CB2','Trey Noble',80),pl('S1','Sy Palmer',85),
    pl('S2','Reed Avery',81),pl('DT3','Gus Pell',80),pl('CB3','Kip Dawson',81)]}},
 r:{off:{men:[pl('QB','Vic Storm',88),pl('RB','Gus Grady',87),pl('WR1','Kit Marlow',90),pl('WR2','Ty Voss',86),pl('WR3','Ash Pike',84),
    pl('TE1','Abe Stone',84),pl('LT','Rex Hollis',87),pl('LG','Bram Yost',84),pl('C','Ned Falk',86),pl('RG','Curt Zeller',85),
    pl('RT','Milt Crane',84),pl('TE2','Hal Brandt',84),pl('WR4','Dov Lark',84)]},
  def:{men:[pl('EDGE1','Nix Ramsey',89),pl('EDGE2','Shep Conroy',85),pl('DT1','Bo Hatchet',88),pl('DT2','Otto Krall',86),pl('LB1','Gil Rusk',85),
    pl('LB2','Cy Draper',87),pl('LB3','Wes Tolan',84),pl('CB1','Zed Quill',87),pl('CB2','Milo Kerr',84),pl('S1','Lane Frost',87),
    pl('S2','Cade Orr',84),pl('DT3','Judd Knox',84),pl('CB3','Sol Reece',85)]}}});
export const COACH={off:'Ray Dunn',def:'Marge Okafor'};

// The full playbook: 24 plays a side, six of each type. A play brings its own formation.
// key: the three players who power it.
const book=(side,rows)=>rows.map(([name,type,formation,...key])=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),side,name,type,formation,key}));
export const PLAYS=[...book('off',[
  ['Power','RUN','Heavy','RB','RG','RT'],['Lead Iso','RUN','Heavy','RB','C','TE2'],
  ['Counter','RUN','Heavy','RB','LG','TE1'],['Inside Zone','RUN','Base','RB','C','LG'],
  ['Toss Sweep','RUN','Base','RB','LT','WR2'],['Outside Zone','RUN','Spread','RB','RT','RG'],
  ['Stick','SHORT','Heavy','QB','TE1','TE2'],['Hitch','SHORT','Base','QB','WR1','WR3'],
  ['Quick Out','SHORT','Base','QB','WR2','RT'],['Slants','SHORT','Spread','QB','WR1','WR4'],
  ['Mesh','SHORT','Spread','QB','WR3','WR2'],['Bubble Screen','SHORT','Spread','WR4','WR3','LT'],
  ['PA Boot','MIDDLE','Heavy','QB','TE1','RB'],['Levels','MIDDLE','Heavy','QB','TE2','C'],
  ['Y-Cross','MIDDLE','Base','QB','TE1','WR3'],['Curl Flat','MIDDLE','Base','QB','WR2','RB'],
  ['Drive','MIDDLE','Spread','QB','WR3','C'],['Snag','MIDDLE','Spread','QB','WR4','LG'],
  ['Take Shot','LONG','Heavy','QB','WR1','LT'],['Four Verts','LONG','Base','QB','WR1','WR2'],
  ['Sail','LONG','Base','QB','WR2','TE1'],['Post-Wheel','LONG','Spread','QB','WR1','RB'],
  ['PA Crossers','LONG','Spread','QB','WR4','LT'],['Air Six','LONG','Spread','QB','WR2','RG']]),
...book('def',[
  ['Tampa 2','ZONE','Stacked','LB2','CB1','S1'],['Cover 2','ZONE','Base','S1','S2','LB3'],
  ['Cover 3','ZONE','Base','S1','CB1','CB2'],['Cover 4','ZONE','Nickel','S1','S2','CB3'],
  ['Cover 6','ZONE','Nickel','S2','CB2','CB3'],['Cover 3 Cloud','ZONE','Nickel','CB1','S1','LB1'],
  ['Double-A Gap','BLITZ','Stacked','LB2','LB3','DT3'],['Inside Blitz','BLITZ','Stacked','DT1','DT2','LB2'],
  ['Edge Blitz','BLITZ','Base','EDGE1','EDGE2','DT1'],['Safety Blitz','BLITZ','Base','S2','LB1','EDGE2'],
  ['Slot Blitz','BLITZ','Nickel','CB3','EDGE1','LB2'],['Cover 0 Blitz','BLITZ','Nickel','CB1','EDGE1','DT2'],
  ['Fire Zone','ZBLITZ','Stacked','LB2','EDGE1','S1'],['Cross Dog','ZBLITZ','Stacked','LB1','DT1','DT3'],
  ['NCAA Blitz','ZBLITZ','Stacked','LB3','EDGE2','CB1'],['Sim Pressure','ZBLITZ','Base','LB1','DT2','S2'],
  ['Three Deep','ZBLITZ','Base','EDGE2','LB3','CB2'],['Five Under','ZBLITZ','Nickel','CB3','LB2','S2'],
  ['Press Man','MAN','Stacked','CB1','CB2','EDGE1'],['Cover 1','MAN','Base','CB1','CB2','S1'],
  ['Cover 0 Man','MAN','Base','CB2','LB1','LB2'],['Match Man','MAN','Nickel','CB3','CB1','S2'],
  ['Cover 2 Man','MAN','Nickel','CB3','S1','CB2'],['Robber','MAN','Nickel','LB1','S2','CB1']])];
export const playById=id=>PLAYS.find(p=>p.id===id);
export const FAVORITES=9;
export const defaultBook=()=>({
  off:['power','inside-zone','stick','slants','pa-boot','y-cross','drive','four-verts','pa-crossers'],
  def:['cover-3','cover-4','inside-blitz','slot-blitz','fire-zone','cross-dog','three-deep','cover-1','match-man']});
