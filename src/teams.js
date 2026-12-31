// Rosters, plays and display names.
export const NAME={RUN:'Run',SHORT:'Short pass',MIDDLE:'Middle pass',LONG:'Long pass',ZONE:'Zone',BLITZ:'Blitz',ZBLITZ:'Zone blitz',MAN:'Man'};
const pl=(slot,name,ovr)=>({slot,name,ovr,energy:100});
export const createTeams=()=>({
 u:{off:{men:[pl('QB','Dex Cannon',86),pl('RB','Moose Tully',88),pl('WR','Jet Rollins',80),pl('TE','Ollie Banks',84),pl('T','Hank Dorsey',82),pl('G','Big Lou Pratt',85),pl('C','Walt Kemp',79),pl('TE2','Gabe Holt',82),pl('WR2','Zip Carter',80)]},
  def:{men:[pl('EDGE','Dash Mercer',84),pl('DT','Tank Osei',81),pl('MLB','Rook Vance',87),pl('WLB','Cole Finch',82),pl('CB1','Ace Lomax',86),pl('CB2','Trey Noble',78),pl('FS','Sy Palmer',85),pl('NCB','Kip Dawson',80),pl('DT2','Moe Banner',84)]}},
 r:{off:{men:[pl('QB','Vic Storm',88),pl('RB','Gus Grady',87),pl('WR','Kit Marlow',90),pl('TE','Abe Stone',81),pl('T','Rex Hollis',86),pl('G','Bram Yost',84),pl('C','Ned Falk',85),pl('TE2','Hal Brandt',84),pl('WR2','Ty Voss',86)]},
  def:{men:[pl('EDGE','Nix Ramsey',89),pl('DT','Bo Hatchet',88),pl('MLB','Cy Draper',86),pl('WLB','Gil Rusk',85),pl('CB1','Zed Quill',84),pl('CB2','Milo Kerr',83),pl('FS','Lane Frost',87),pl('NCB','Sol Reece',85),pl('DT2','Otto Krall',86)]}}});
export const COACH={off:'Ray Dunn',def:'Marge Okafor'};

const play=(name,type,...key)=>({name,type,key});
// Each formation carries three plays. key: the three players who power the play.
// A formation can't call its fourth type, which is part of what it gives away.
export const BOOK={
  off:{Heavy:[play('Power','RUN','RB','G','T'),play('Stick','SHORT','QB','TE','TE2'),play('PA Boot','MIDDLE','QB','TE','RB')],
    Base:[play('Inside Zone','RUN','RB','G','C'),play('Y-Cross','MIDDLE','QB','TE','WR'),play('Four Verts','LONG','QB','WR','T')],
    Spread:[play('Slants','SHORT','QB','WR','WR2'),play('Drive','MIDDLE','QB','WR2','C'),play('Post-Wheel','LONG','QB','WR','RB')]},
  def:{Stacked:[play('Fire Zone','ZBLITZ','EDGE','DT2','MLB'),play('Inside Blitz','BLITZ','DT','DT2','WLB'),play('Press Man','MAN','CB1','EDGE','MLB')],
    Base:[play('Cover 3','ZONE','FS','MLB','CB1'),play('Edge Blitz','BLITZ','EDGE','DT','WLB'),play('Cross Dog','ZBLITZ','MLB','WLB','DT')],
    Nickel:[play('Cover 4','ZONE','FS','CB1','CB2'),play('Slot Blitz','BLITZ','NCB','MLB','EDGE'),play('Cover 1','MAN','CB1','CB2','NCB')]}};
