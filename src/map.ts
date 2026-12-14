// Real geometry from السادات كلوود.dxf (EPSG:22992), metres, origin = plot 98 label.
// World: x = east, z = -north.
import data from './mapdata.json';
export type V2=[number,number];
const w=(p:number[]):V2=>[p[0],-p[1]];
export const PLOT_PTS:V2[]=data.plot.map(w); // A(front-S),D(front-N),C,B
export const PLOT={cx:PLOT_PTS.reduce((s,p)=>s+p[0],0)/4, cz:PLOT_PTS.reduce((s,p)=>s+p[1],0)/4};
export const FRONT_MID:V2=[(PLOT_PTS[0][0]+PLOT_PTS[1][0])/2,(PLOT_PTS[0][1]+PLOT_PTS[1][1])/2];
export const SE:V2=[Math.SQRT1_2,Math.SQRT1_2]; // south-east in world
export const NE:V2=[Math.SQRT1_2,-Math.SQRT1_2];
export const JUNCTION=w(data.junction), P6869=w(data.p6869), RIYADA=w(data.riyada);
export const RAWDA=data.rawda.map(w);
export const LANDMARKS=data.landmarks.map(l=>({...l,x:l.x,z:-l.y}));
export const BUILDINGS=(data as any).buildings.map((b:any)=>({p:b.p.map(w),h:b.h,c:b.c??0.5}));
// R3 (طريق الأكسدة): axis through NE, offset o (m) to SE of plot label line; world point for (along a, offset o)
export const r3=(a:number,o:number):V2=>{const x=(a+o)/Math.SQRT2, y=(a-o)/Math.SQRT2; return [x,-y];};
export const R=2600;
export const TREES:number[][]=(data as any).trees;
export const BUILD_C=0;
export const VILLAS:any[]=(data as any).villas||[];
