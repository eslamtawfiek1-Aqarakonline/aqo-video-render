// «الإخراج السينمائي»: the plan of a whole video in one piece: where the camera is, why, and what the sun does. Each part of the
// video has one purpose, and each part starts where the last one ended. A move the person wrote (shots.json, user: true) always wins.
import {PLOT, PLOT_PTS, META, CORNER, LANDMARKS} from '../mapAuto';
import {HOUSE, SITE, toWorld} from './house';
import {CINEMA} from './switch';
import {LK} from '../look';
import {V, Pose, fitDist, from, clearAz, FAZ, hidden} from './fit';

const lerp=(a:number,b:number,t:number)=>a+(b-a)*t, cl=(t:number)=>Math.min(1,Math.max(0,t));
const ease=(t:number)=>{t=cl(t);return t*t*t*(t*(t*6-15)+10);};
const glide=(t:number)=>lerp(cl(t),ease(t),0.55); // starts and ends softly but never stands still
const wrap=(a:number)=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
export const P:V=[PLOT.cx,0,PLOT.cz];

// ---- the sun: a real sunrise or sunset direction for Sadat City (30.4° N: 63-117° or 243-297° from north) that rakes the facade ----
export const SUN_AZ=(()=>{const b=((META.bearing??135)%360+360)%360;let best=270,cost=1e9;for(const [lo,hi] of [[243,297],[63,117]])for(let s=lo;s<=hi;s+=3){const d=Math.abs(((s-b+540)%360)-180);const c=Math.abs(d-38)+(lo===63?4:0);if(c<cost){cost=c;best=s;}}
  const r=best*Math.PI/180;return Math.atan2(-Math.cos(r),Math.sin(r));})(); // compass -> world (x east, z south)

const REACH=Math.max(250,...LANDMARKS.filter((l:any)=>l.m<1500).map((l:any)=>l.m||0)); // how far the nearby services spread
// ---- the subjects ----
const plotPts:V[]=PLOT_PTS.map(p=>[p[0],0,p[1]]);
const housePts:V[]=[[HOUSE.x0,HOUSE.z0],[HOUSE.x1,HOUSE.z0],[HOUSE.x1,HOUSE.z1+1],[HOUSE.x0,HOUSE.z1+1]].flatMap(([x,z])=>{const [a,b]=toWorld(x,z);return [[a,0,b],[a,HOUSE.h,b]] as V[];});
const mid=toWorld((HOUSE.x0+HOUSE.x1)/2,(HOUSE.z0+HOUSE.z1)/2), HC:V=[mid[0],HOUSE.h*0.46,mid[1]];
// the side of the three-quarter view: toward the corner when there is one, else toward the sun
const cornerSide=CORNER?Math.sign(wrap(Math.atan2(CORNER.z-P[2],CORNER.x-P[0])-FAZ))||1:Math.sign(wrap(SUN_AZ-FAZ))||1;
const DEG=Math.PI/180, F_HOUSE=44, F_LAND=46;
const houseAt=(az:number,pitch:number,w:number,h=0.50):Pose=>from(HC,az,pitch,fitDist(housePts,HC,az,pitch,F_HOUSE,w,h),F_HOUSE);
// three-quarter view of the house from a little above eye level: the frame the facade part ends on
const HERO=!CINEMA?{az:FAZ,cost:0}:clearAz(FAZ+cornerSide*34*DEG,26*DEG,az=>houseAt(az,11*DEG,0.86),housePts,0.5);
// the first look at the finished front from the pavement across the street; if something stands there the camera goes higher
const STREET=(()=>{if(!CINEMA)return {az:FAZ,pitch:0.04,cost:0};let r={az:FAZ-cornerSide*16*DEG,pitch:3*DEG,cost:9};for(const pitch of [2.2,5,9,14]){const q=clearAz(FAZ-cornerSide*18*DEG,22*DEG,az=>houseAt(az,pitch*DEG,0.92),housePts,0.4);if(q.cost+pitch*0.02<r.cost)r={az:q.az,pitch:pitch*DEG,cost:q.cost+pitch*0.02};if(q.cost<0.25)break;}return r;})();
// aerial side: the land is shown with the light coming from the side and the facade toward the viewer
const AIR=FAZ+wrap(HERO.az-FAZ)*0.6;
const landD=(az:number,pitch:number,w:number)=>fitDist(plotPts,P,az,pitch,F_LAND,w,0.5);
const eye=(p:Pose):Pose=>({...p,pos:[p.pos[0],Math.max(1.75,p.pos[1]),p.pos[2]]});
const numW=Math.min(26,SITE.w*0.94);export const NUM_W=numW; // the area number is as wide as the land it describes
const numPts=(az:number):V[]=>{const s=[-Math.sin(FAZ),Math.cos(FAZ)];void az;return [-1,1].flatMap(e=>[[P[0]+s[0]*e*numW/2,0,P[2]+s[1]*e*numW/2],[P[0]+s[0]*e*numW/2,numW*0.34,P[2]+s[1]*e*numW/2]] as V[]);};

export type Info={u:number;c:V;back:number;h:number};
// u = 0..1 through the part
export function cinemaPose(id:string,u:number,svc:Info|null):Pose|null{
  const e=glide(u);
  switch(id){
    // the plan of the city turns into the city: from almost overhead down to the district
    case 'intro':{const az=AIR-cornerSide*lerp(0.75,0.35,e);return from(P,az,lerp(74,50,ease(u))*DEG,lerp(1080,560,e),F_LAND);}
    // one long approach to the land, the horizon comes in
    case 'district':{const az=AIR-cornerSide*lerp(0.35,0.12,e),D=landD(AIR,34*DEG,0.40);return from(P,az,lerp(50,33,e)*DEG,560*Math.pow(D/560,e),F_LAND);}
    // slow turn while the edge is drawn: the shape and the lengths must read
    case 'plot':{const az=AIR+cornerSide*lerp(-0.12,0.22,e),p=lerp(33,40,e)*DEG;return from(P,az,p,landD(az,p,lerp(0.40,0.60,e)),F_LAND);}
    // the area number, head on (factory rule), the camera sinks to it
    case 'numbers':{const az=FAZ+cornerSide*lerp(0.26,-0.14,e),p=lerp(22,9,e)*DEG,c:V=[P[0],numW*0.15,P[2]];return from(c,az,p,fitDist(numPts(az),c,az,p,F_LAND,lerp(0.62,0.78,e),0.5),F_LAND);}
    // the building: along the street while it goes up, then a rise to the three-quarter view
    case 'facade':{const k=glide(cl(u/0.62)),r=ease((u-0.46)/0.54);const a0=STREET.az-cornerSide*0.17*(1-k)*(STREET.cost<1?1:0);const az=lerp(a0,HERO.az,r),p=lerp(STREET.pitch,11*DEG,r);return eye(houseAt(az,p,lerp(lerp(0.80,0.92,k),0.86,r)));}
    // up and away: the house lets go of the frame and the street network with the way to the main road takes it
    case 'area':{const s=houseAt(HERO.az,11*DEG,0.86);const D0=Math.hypot(s.pos[0]-HC[0],s.pos[1]-HC[1],s.pos[2]-HC[2]);const az=HERO.az+cornerSide*0.30*e;const D1=Math.max(Math.min(420,Math.max(190,...(META.main_roads||[]).slice(0,1).map((r:any)=>(r.edge??r.m??100)*2.1+130))),0.78*REACH); // wide enough for the way to the main road, and close to where the services part begins
      const t:V=[lerp(HC[0],P[0],e),lerp(HC[1],0,e),lerp(HC[2],P[2],e)];return from(t,az,lerp(11,42,ease(Math.min(1,u*1.25)))*DEG,D0*Math.pow(D1/D0,e),lerp(F_HOUSE,50,e));}
    case 'overview':case 'outro':return null; // wide() in director.ts: needs the services
  }
  if(id.startsWith('service_')&&svc){const H=svcHead();return {pos:[svc.c[0]-H[0]*svc.back*1.22,svc.h*0.74,svc.c[2]-H[1]*svc.back*1.22],tgt:[svc.c[0]+H[0]*svc.back*0.06,0,svc.c[2]+H[1]*svc.back*0.06],fov:50};}
  return null;
}
let head:[number,number]=[0,-1];export const setHead=(h:[number,number])=>{head=h;};const svcHead=()=>head;
// the last wide picture: every service with the evening sky over them
export function cinemaWide(C:V,R:number,u:number):Pose{const e=glide(u);const az=Math.atan2(-head[1],-head[0])+lerp(0.10,-0.10,e);return from([C[0]+head[0]*R*0.25*e,0,C[2]+head[1]*R*0.25*e],az,lerp(36,15,e)*DEG,R*lerp(1.9,2.15,e),50);}

// ---- the light plan: one afternoon, from bright day to the last sun, with the first lights on ----
const DAY:Record<string,[number,number]>={intro:[0.30,0],district:[0.42,0],plot:[0.52,0],numbers:[0.56,0],facade:[0.66,0],area:[0.66,0],service:[0.62,0],overview:[0.78,0.08],outro:[0.78,0.08]};
// the sheet turns into the real city in full golden light; lamps in the model and the painted night need the dark
if(LK.id==='blueprint')DAY.overview=DAY.outro=[0.60,0];if(LK.id==='model'||LK.id==='flat')DAY.overview=DAY.outro=[1,0.62];
export const cinemaLight=(id:string)=>{const [D,N]=DAY[id]||DAY[id.split('_')[0]]||DAY.service;return {D,N};};
export const REPORT={sun:SUN_AZ,hero:HERO,street:STREET,hidden:hidden(houseAt(HERO.az,11*DEG,0.86),housePts),landmarks:LANDMARKS.length};
