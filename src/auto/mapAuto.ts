// Generic plot map: everything comes from src/auto/plot.json (written by scripts/plot/gen_plot.py).
// World: x = east, z = -north. Origin = plot label.
import data from './plot.json';
export type V2=[number,number];
const d:any=data;
const w=(p:number[]):V2=>[p[0],-p[1]];
export const META:any=d.meta;
export const PLOT_PTS:V2[]=d.plot.map(w); // [0]->[1] = facade edge
export const PLOT={cx:PLOT_PTS.reduce((s,p)=>s+p[0],0)/PLOT_PTS.length, cz:PLOT_PTS.reduce((s,p)=>s+p[1],0)/PLOT_PTS.length};
export const FRONT_MID:V2=[(PLOT_PTS[0][0]+PLOT_PTS[1][0])/2,(PLOT_PTS[0][1]+PLOT_PTS[1][1])/2];
export const FACE:V2=[d.face[0],-d.face[1]]; // facade outward direction in world
export const FACE_ROT=Math.atan2(FACE[0],FACE[1]); // rotation-y that turns local +z to the facade
export const FACE_ANG=Math.atan2(FACE[1],FACE[0]); // angle for orbit (cos->x, sin->z)
export const DISTRICT:V2[]=(d.district_poly||[]).map(w);
export const LANDMARKS:any[]=d.landmarks.map((l:any)=>({...l,x:l.x,z:-l.y}));
export const BUILDINGS=d.buildings.map((b:any)=>({p:b.p.map(w),h:b.h,c:b.c??0.5,rt:b.rt}));
export const TREES:number[][]=d.trees;
export const R:number=d.R||2600;
export const NEAR={x:META.near_center[0],z:-META.near_center[1],half:META.near_half};
export const ROADS:any[]=(META.main_roads||[]).map((r:any)=>({...r,z:-r.y}));
export const ROAD_LINES:V2[][]=(d.road_lines||[]).map((L:number[][])=>L.map(w));
export const INTRO:string=META.look&&META.look!=='classic'?META.look:META.intro||'clouds'; // the drawn styles have their own opening (kits.tsx)
// corner plot: the corner vertex + outward direction (half-circle mark), and the «غير ملتصق» garden strip
export const CORNER:{x:number;z:number;dx:number;dz:number}|null=META.corner_pt?{x:META.corner_pt.x,z:-META.corner_pt.y,dx:META.corner_pt.dir[0],dz:-META.corner_pt.dir[1]}:null;
export const GARDEN:V2[]=(d.garden||[]).map(w); // [0]->[1] = the plot side, [2],[3] = the far side
export const ROUTE:V2[]=(d.route||[]).map(w); // plot -> main road along the streets (moving light / car)
// the services land beside the plot: outline + where the simple models of its services stand
export const ZONE:{poly:V2[];sites:{k:string;x:number;z:number}[]}|null=d.zone?{poly:d.zone.poly.map(w),sites:(d.zone.sites||[]).map((s:any)=>({k:s.k,x:s.x,z:-s.y}))}:null;
// «ملف القطعة»: his main-street photos (shown on the main road part), the «مميزات القطعة» gallery and feature notes
export const STREET_PHOTOS:{photo:string;ar:number;label:string}[]=d.street_photos||[];
// places the camera has no time to visit (duration.mjs): still written in the final list, after the
// visited ones so the numbers on the cards and in the list agree
export const LISTED:any[]=[...(d.landmarks||[]),...(d.more||[])];
export const GALLERY:{photo:string;ar:number;label:string}[]=d.gallery||[];
export const FEATURES:string[]=d.features||[];
