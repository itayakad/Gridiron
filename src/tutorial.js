// The rigged first drive. Each scene fixes the situation, the rivals' answer and the result; the odds shown are the real ones.
import {createMatch} from './match.js';
import {defaultBook} from './teams.js';

const THEM={off:{QB:82,RB:84,WR1:86,WR2:73,WR3:80,TE1:79,LT:83,LG:82,C:81,RG:78,RT:75,TE2:79,WR4:80},
  def:{EDGE1:72,EDGE2:85,DT1:73,DT2:87,LB1:83,LB2:83,LB3:82,CB1:92,CB2:84,S1:73,S2:72,DT3:84,CB3:83}};
export const SCENES={
  run:   {yourBall:true, yard:40,down:1,dist:10,look:'cover-4',result:{won:true,yards:8}},
  double:{yourBall:true, yard:48,down:2,dist:2, look:'cover-3-cloud',result:{won:true,yards:27}},
  trap:  {yourBall:true, yard:75,down:1,dist:10,look:'fire-zone',result:{won:true,yards:25}},
  stop:  {yourBall:false,yard:35,down:1,dist:10,form:'Heavy',look:'power',result:{won:false,yards:-3}},
  pick:  {yourBall:false,yard:32,down:2,dist:13,form:'Spread',look:'air-six',result:{won:false,yards:0,turnover:'INT'}}};
export function tutorialMatch(){
  const M=createMatch({first:true,book:defaultBook()});
  for(const sd of['off','def'])for(const p of M.teams.r[sd].men)p.ovr=p.a=p.b=THEM[sd][p.slot];
  stage(M,'run');return M;
}
export function stage(M,name){
  const s=SCENES[name];
  for(const t of[M.teams.u,M.teams.r])for(const u of[t.off,t.def])u.men.forEach(p=>p.energy=100);
  Object.assign(M,{yourBall:s.yourBall,yard:s.yard,down:s.down,dist:s.dist,step:'call',play:null,advice:null,audibled:false,rushed:0,momentum:Math.min(M.momentum,60),
    formation:'Base',rivalFormation:s.form??'Base',look:s.yourBall?null:s.look,rig:{look:s.look,result:s.result}});
}
