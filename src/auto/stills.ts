// Clean pictures of the plot (no text, no labels) used as start images for the AI clips of the «نص أوتوماتيك» line:
// 0 = the empty land by day, 1 = a villa on it at golden hour, 2 = the area at night with the plot glowing.
import {PLOT, FACE_ANG, CORNER, META} from './mapAuto';
import {T} from './timelineAuto';
type V=[number,number,number];
export type Still={f:number;D:number;N:number;villa:boolean;box:boolean;cam:{pos:V;tgt:V;fov?:number}};
const S=Math.max(11,Math.hypot(META.front||20,META.depth||35)/2); // half the plot diagonal
// look from the facade side, turned a little toward the corner when there is one
const turn=(()=>{if(!CORNER)return 0.5;let d=Math.atan2(CORNER.z-PLOT.cz,CORNER.x-PLOT.cx)-FACE_ANG;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return 0.6*(Math.sign(d)||1);})();
const from=(az:number,dist:number,h:number,ty:number)=>({pos:[PLOT.cx+Math.cos(FACE_ANG+az)*dist,h,PLOT.cz+Math.sin(FACE_ANG+az)*dist] as V,tgt:[PLOT.cx,ty,PLOT.cz] as V});
const f=T.junction-12; // everything is built, no part of the services / route graphics has started
export const STILLS:Still[]=[
  {f,D:0,N:0,villa:false,box:false,cam:from(turn,S*7,S*2.9,4)},
  {f,D:0.8,N:0,villa:true,box:false,cam:from(turn,S*3.5,S*1.35,3)},
  {f,D:1,N:0.42,villa:false,box:true,cam:from(turn,S*13,S*6,6)},
];
