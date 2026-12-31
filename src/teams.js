// Rosters, plays and display names.
export const NAME={RUN:'Run',SHORT:'Short pass',MIDDLE:'Middle pass',LONG:'Long pass',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Zone blitz',MAN:'Man'};
const pl=(slot,name,ovr)=>({slot,name,ovr});
// key: the three players whose average rating powers the play (same slots as the repo's catalog)
const mv=(n,t,...key)=>({n,t,key,u:5,max:5});
export const createTeams=()=>({
 u:{off:{men:[pl('QB','Dex Cannon',86),pl('RB','Moose Tully',88),pl('WR','Jet Rollins',80),pl('TE','Ollie Banks',84),pl('T','Hank Dorsey',82),pl('G','Big Lou Pratt',85),pl('C','Walt Kemp',79),pl('TE2','Gabe Holt',82),pl('WR2','Zip Carter',80)],
   moves:[mv('Inside Zone','RUN','RB','G','C'),mv('Stick','SHORT','QB','TE','WR'),mv('PA Boot','MIDDLE','QB','TE','RB'),mv('Four Verts','LONG','QB','WR','T')]},
  def:{men:[pl('EDGE','Dash Mercer',84),pl('DT','Tank Osei',81),pl('MLB','Rook Vance',87),pl('WLB','Cole Finch',82),pl('CB1','Ace Lomax',86),pl('CB2','Trey Noble',78),pl('FS','Sy Palmer',85),pl('NCB','Kip Dawson',80),pl('DT2','Moe Banner',84)],
   moves:[mv('Cover 3','ZONE','FS','MLB','CB1'),mv('Inside Blitz','BLITZ','DT','MLB','WLB'),mv('Fire Zone','ZBLITZ','MLB','EDGE','FS'),mv('Cover 1','MAN','CB1','CB2','FS')]}},
 r:{off:{men:[pl('QB','Vic Storm',85),pl('RB','Gus Grady',84),pl('WR','Kit Marlow',87),pl('TE','Abe Stone',78),pl('T','Rex Hollis',83),pl('G','Bram Yost',81),pl('C','Ned Falk',82),pl('TE2','Hal Brandt',81),pl('WR2','Ty Voss',83)],
   moves:[mv('Lead Iso','RUN','RB','C','G'),mv('Bubble Screen','SHORT','QB','WR','G'),mv('Y-Cross','MIDDLE','QB','TE','WR'),mv('Air Six','LONG','QB','WR','T')]},
  def:{men:[pl('EDGE','Nix Ramsey',86),pl('DT','Bo Hatchet',85),pl('MLB','Cy Draper',83),pl('WLB','Gil Rusk',82),pl('CB1','Zed Quill',81),pl('CB2','Milo Kerr',80),pl('FS','Lane Frost',84),pl('NCB','Sol Reece',82),pl('DT2','Otto Krall',83)],
   moves:[mv('Cover 3 Cloud','ZONE','CB1','FS','MLB'),mv('Double-A Gap','BLITZ','MLB','WLB','DT'),mv('Fire Zone','ZBLITZ','MLB','EDGE','FS'),mv('Cover 2 Man','MAN','CB1','CB2','FS')]}}});
export const COACH={off:'Ray Dunn',def:'Marge Okafor'};
