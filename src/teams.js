// Rosters, plays and display names.
export const NAME={RUN:'Run',SHORT:'Short pass',MIDDLE:'Middle pass',LONG:'Long pass',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Zone blitz',MAN:'Man'};
const pl=(slot,name,ovr)=>({slot,name,ovr,energy:100});
export const createTeams=()=>({
 u:{off:{men:[pl('QB','Dex Cannon',86),pl('RB','Moose Tully',88),pl('WR','Jet Rollins',80),pl('TE','Ollie Banks',84),pl('T','Hank Dorsey',82),pl('G','Big Lou Pratt',85),pl('C','Walt Kemp',79),pl('TE2','Gabe Holt',82),pl('WR2','Zip Carter',80)]},
  def:{men:[pl('EDGE','Dash Mercer',84),pl('DT','Tank Osei',81),pl('MLB','Rook Vance',87),pl('WLB','Cole Finch',82),pl('CB1','Ace Lomax',86),pl('CB2','Trey Noble',78),pl('FS','Sy Palmer',85),pl('NCB','Kip Dawson',80),pl('DT2','Moe Banner',84)]}},
 r:{off:{men:[pl('QB','Vic Storm',88),pl('RB','Gus Grady',87),pl('WR','Kit Marlow',90),pl('TE','Abe Stone',81),pl('T','Rex Hollis',86),pl('G','Bram Yost',84),pl('C','Ned Falk',85),pl('TE2','Hal Brandt',84),pl('WR2','Ty Voss',86)]},
  def:{men:[pl('EDGE','Nix Ramsey',89),pl('DT','Bo Hatchet',88),pl('MLB','Cy Draper',86),pl('WLB','Gil Rusk',85),pl('CB1','Zed Quill',84),pl('CB2','Milo Kerr',83),pl('FS','Lane Frost',87),pl('NCB','Sol Reece',85),pl('DT2','Otto Krall',86)]}}});
export const COACH={off:'Ray Dunn',def:'Marge Okafor'};

// The full playbook: 24 plays a side, six of each type. A play brings its own formation.
// key: the three players who power it.
const book=(side,rows)=>rows.map(([name,type,formation,...key])=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),side,name,type,formation,key}));
export const PLAYS=[...book('off',[
  ['Power','RUN','Heavy','RB','G','T'],['Lead Iso','RUN','Heavy','RB','C','TE2'],['Counter','RUN','Heavy','RB','G','TE'],
  ['Inside Zone','RUN','Base','RB','G','C'],['Toss Sweep','RUN','Base','RB','T','WR'],['Outside Zone','RUN','Spread','RB','T','G'],
  ['Stick','SHORT','Heavy','QB','TE','TE2'],['Hitch','SHORT','Base','QB','WR','TE'],['Quick Out','SHORT','Base','QB','WR','T'],
  ['Slants','SHORT','Spread','QB','WR','WR2'],['Mesh','SHORT','Spread','QB','WR2','RB'],['Bubble Screen','SHORT','Spread','WR2','WR','G'],
  ['PA Boot','MIDDLE','Heavy','QB','TE','RB'],['Levels','MIDDLE','Heavy','QB','TE2','C'],['Y-Cross','MIDDLE','Base','QB','TE','WR'],
  ['Curl Flat','MIDDLE','Base','QB','WR','RB'],['Drive','MIDDLE','Spread','QB','WR2','C'],['Snag','MIDDLE','Spread','QB','WR2','G'],
  ['Take Shot','LONG','Heavy','QB','TE','T'],['Four Verts','LONG','Base','QB','WR','T'],['Sail','LONG','Base','QB','WR','TE'],
  ['Post-Wheel','LONG','Spread','QB','WR','RB'],['PA Crossers','LONG','Spread','QB','WR2','WR'],['Air Six','LONG','Spread','QB','WR2','T']]),
...book('def',[
  ['Tampa 2','ZONE','Stacked','FS','MLB','CB1'],['Cover 2','ZONE','Base','FS','MLB','WLB'],['Cover 3','ZONE','Base','FS','CB1','CB2'],
  ['Cover 4','ZONE','Nickel','FS','NCB','CB1'],['Cover 6','ZONE','Nickel','FS','CB2','NCB'],['Cover 3 Cloud','ZONE','Nickel','CB1','FS','MLB'],
  ['Double-A Gap','BLITZ','Stacked','MLB','WLB','DT2'],['Inside Blitz','BLITZ','Stacked','DT','DT2','MLB'],['Edge Blitz','BLITZ','Base','EDGE','MLB','DT'],
  ['Safety Blitz','BLITZ','Base','FS','WLB','EDGE'],['Slot Blitz','BLITZ','Nickel','NCB','MLB','EDGE'],['Cover 0 Blitz','BLITZ','Nickel','CB1','EDGE','DT'],
  ['Fire Zone','ZBLITZ','Stacked','MLB','EDGE','FS'],['Cross Dog','ZBLITZ','Stacked','WLB','DT','DT2'],['NCAA Blitz','ZBLITZ','Stacked','WLB','EDGE','CB1'],
  ['Sim Pressure','ZBLITZ','Base','WLB','DT','FS'],['Three Deep','ZBLITZ','Base','EDGE','MLB','CB1'],['Five Under','ZBLITZ','Nickel','NCB','MLB','FS'],
  ['Press Man','MAN','Stacked','CB1','EDGE','MLB'],['Cover 1','MAN','Base','CB1','CB2','FS'],['Cover 0 Man','MAN','Base','CB1','CB2','MLB'],
  ['Match Man','MAN','Nickel','NCB','CB1','CB2'],['Cover 2 Man','MAN','Nickel','CB1','NCB','FS'],['Robber','MAN','Nickel','CB2','MLB','NCB']])];
export const playById=id=>PLAYS.find(p=>p.id===id);
export const FAVORITES=9;
export const defaultBook=()=>({
  off:['power','inside-zone','stick','slants','pa-boot','y-cross','drive','four-verts','post-wheel'],
  def:['cover-3','cover-4','inside-blitz','slot-blitz','fire-zone','cross-dog','sim-pressure','cover-1','match-man']});
