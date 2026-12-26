// «المخرج» at render time: turns src/auto/shots.json (written by scripts/director.mjs) into camera poses,
// light (dusk/night) and per-part effects. Empty plan -> the classic hand-tuned camera in timelineAuto.ts.
import SHOTS from './shots.json';
import {PLOT, LANDMARKS, FACE, CORNER, BUILDINGS} from './mapAuto';
import {CINEMA} from './engine/switch';
import {cinemaPose, cinemaWide, cinemaLight, setHead} from './engine/cinema';
import {lift, travel, pace} from './engine/fit';

type V=[number,number,number];
export type Pose={pos:V;tgt:V;fov?:number};
export type Part={id:string;move:string;speed:string;height:string|null;dir:number;deg:string|null;fx:string[];from:number;to:number;hero?:boolean;user?:boolean;L:{D:number;N:number}};
export const PLAN:{parts:Part[]}=(SHOTS as any)?.parts?.length?(SHOTS as any):{parts:[]};
export const ACTIVE=PLAN.parts.length>0;

const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const lerpV=(a:V,b:V,t:number):V=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const cl=(t:number)=>Math.min(1,Math.max(0,t));
const smooth=(t:number)=>{t=cl(t);return t*t*t*(t*(t*6-15)+10);};
const sstep=(a:number,b:number,t:number)=>smooth((t-a)/(b-a));
const outCubic=(t:number)=>1-Math.pow(1-cl(t),3);

// ---- keep the camera out of buildings: a smooth "roof height" field from the building footprints ----
const CELL=12;const HG=new Map<string,number>();
for(const b of BUILDINGS as any[]){
  const xs=b.p.map((p:number[])=>p[0]),zs=b.p.map((p:number[])=>p[1]);
  for(let x=Math.floor(Math.min(...xs)/CELL);x<=Math.floor(Math.max(...xs)/CELL);x++)for(let z=Math.floor(Math.min(...zs)/CELL);z<=Math.floor(Math.max(...zs)/CELL);z++){
    const k=x+','+z;HG.set(k,Math.max(HG.get(k)||0,b.h||8));}
}
export function roofAt(x:number,z:number){
  const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL);let m=0;
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const h=HG.get((cx+i)+','+(cz+j));if(!h)continue;
    const d=Math.hypot(i,j);if(d>3.5)continue;m=Math.max(m,h*(1-Math.max(0,d-0.8)/3));}
  return m;
}
function safe(p:Pose):Pose{
  const floor=Math.max(5,roofAt(p.pos[0],p.pos[2])+6);
  const pos:V=[p.pos[0],Math.max(p.pos[1],floor),p.pos[2]];
  const tgt:V=[p.tgt[0],Math.max(0,p.tgt[1]),p.tgt[2]];
  // never look straight down (lookAt flips): keep a small horizontal offset
  if(Math.hypot(pos[0]-tgt[0],pos[2]-tgt[2])<0.5){pos[0]+=0.6;}
  return {pos,tgt,fov:p.fov};
}

// ---- where each part looks ----
const P:V=[PLOT.cx,0,PLOT.cz];
type Ctx={C:V;R:number;H:[number,number]};
let hx=0,hz=-1;{const near=LANDMARKS.filter((l:any)=>l.m<1500);const pool=near.length?near:LANDMARKS;
  if(pool.length){const mx=pool.reduce((s:number,l:any)=>s+l.x,0)/pool.length-P[0],mz=pool.reduce((s:number,l:any)=>s+l.z,0)/pool.length-P[2];const d=Math.hypot(mx,mz);if(d>20){hx=mx/d;hz=mz/d;}}}
const HEAD:[number,number]=[hx,hz];setHead(HEAD);
const DM=Math.max(250,...LANDMARKS.filter((l:any)=>l.m<1500).map((l:any)=>l.m||0));
function wideCtx():Ctx{const all=[P,...LANDMARKS.filter((l:any)=>l.m<1500).map((l:any)=>[l.x,0,l.z] as V)];
  const cx=all.reduce((s,p)=>s+p[0],0)/all.length,cz=all.reduce((s,p)=>s+p[2],0)/all.length;
  const ext=Math.max(DM,...all.map(p=>Math.hypot(p[0]-cx,p[2]-cz)));return {C:[cx,0,cz],R:ext*1.15,H:HEAD};}
function ctxOf(id:string):Ctx{
  switch(id){
    case 'intro':return {C:P,R:1000,H:HEAD};
    case 'district':return {C:P,R:520,H:HEAD};
    case 'plot':return {C:P,R:95,H:HEAD};
    case 'numbers':return {C:[P[0],4,P[2]],R:68,H:HEAD};
    case 'facade':{const C:V=CORNER?[lerp(P[0],CORNER.x,0.55),3,lerp(P[2],CORNER.z,0.55)]:[P[0],3,P[2]];return {C,R:CORNER?70:80,H:[-FACE[0],-FACE[1]]};}
    case 'area':return {C:P,R:Math.max(260,DM*0.7),H:HEAD};
    default:return wideCtx();
  }
}

// ---- the move library: u = 0..1 through the part ----
function move(p:Part,u:number,x:Ctx):Pose{
  const {C,H}=x;const sp=p.speed;const amp=sp==='slow'?0.7:1;
  const e=sp==='fast'?outCubic(u):smooth(u);
  const t=(a:number,b:number,k=e)=>lerp(a,lerp(a,b,amp),k); // slow = less travel in the same time
  const hm=p.height==='low'?0.55:p.height==='high'?1.6:1;
  const R=x.R*(p.height==='high'?1.25:1);
  const d=p.dir||1;
  const at=(az:number,dist:number,h:number,ty=C[1]):Pose=>{const c=Math.cos(az),s=Math.sin(az);const rx=H[0]*c-H[1]*s,rz=H[0]*s+H[1]*c;
    return {pos:[C[0]-rx*dist,h,C[2]-rz*dist],tgt:[C[0],ty,C[2]]};};
  const S:[number,number]=[-H[1],H[0]];
  switch(p.move){
    case 'descend':return at(t(-0.2,0.15)*d,t(2.4*R,1.05*R),t(4.2*R,0.85*R)*hm);
    case 'rise':return at(t(0.1,-0.12)*d,t(1.0*R,2.2*R),t(0.7*R,3.2*R)*hm);
    case 'orbit':{const deg=p.deg==='full'?Math.PI*2:p.deg==='half'?Math.PI:2.1;return at((-deg/2+deg*t(0,1))*d,1.15*R,0.5*R*hm);}
    case 'spiral':return at(t(-1.6,1.6)*d,t(2.0*R,0.95*R),t(2.6*R,0.55*R)*hm);
    case 'crash':{const k=outCubic(Math.min(1,u/0.3));const drift=Math.max(0,(u-0.3)/0.7)*0.08;
      const r=at(0.1*d,lerp(4.2*R,0.95*R,k)*(1-drift),lerp(2.4*R,0.55*R,k)*hm);return {...r,fov:lerp(62,50,k)};}
    case 'push':return at(t(0.12,0)*d,t(2.1*R,1.05*R),t(1.25*R,0.6*R)*hm);
    case 'pull':return at(t(0,0.15)*d,t(0.95*R,2.6*R),t(0.55*R,1.7*R)*hm);
    case 'vertigo':{const dist=t(0.9*R,2.5*R);const r=at(0.08*d,dist,dist*0.32*hm,C[1]+R*0.08);
      return {...r,fov:2*Math.atan(Math.tan(33*Math.PI/180)*0.9*R/dist)*180/Math.PI};}
    case 'reveal':{const lowH=Math.max(8,0.06*R);const k=sstep(0.15,1,u);
      const r=at(0.1*d,lerp(1.7*R,1.25*R,k),lerp(lowH,0.75*R*hm,k),lerp(lowH,C[1],k));return r;}
    case 'fpv':{const dist=t(5*R,1.0*R);const low=Math.max(12,0.12*R);const h=lerp(low,0.45*R*hm,sstep(0.7,1,u));
      const sw=Math.sin(u*Math.PI*2)*0.15*R*(1-u)*d;const r=at(0,dist,h,4);r.pos[0]+=S[0]*sw;r.pos[2]+=S[1]*sw;return r;}
    case 'topdown':{const az=t(0,0.6)*d;const r=at(az,0.22*R,t(2.8*R,2.3*R)*hm);return r;}
    case 'hold':{const b=1+0.03*Math.sin(u*Math.PI);return at(0.35*d,1.3*R*b,0.8*R*hm);}
    case 'tilt':{const r=at(0.15*d,t(1.4*R,1.3*R),Math.max(14,0.2*R)*hm);
      const g:V=[r.pos[0]+H[0]*25,0,r.pos[2]+H[1]*25];const up:V=[C[0],C[1]+R*0.25,C[2]];return {pos:r.pos,tgt:lerpV(g,up,smooth(u))};}
    case 'slide':{const lat=t(-0.9*R,0.9*R)*d;return {pos:[C[0]-H[0]*1.25*R+S[0]*lat,0.45*R*hm,C[2]-H[1]*1.25*R+S[1]*lat],tgt:[C[0]+S[0]*lat*0.3,C[1],C[2]+S[1]*lat*0.3]};}
    case 'track':return {pos:[C[0]-H[0]*t(1.6*R,1.1*R),t(0.9*R,0.7*R)*hm,C[2]-H[1]*t(1.6*R,1.1*R)],tgt:[C[0]+H[0]*t(-0.2*R,0.2*R),C[1],C[2]+H[1]*t(-0.2*R,0.2*R)]};
    case 'arc':return at(t(-0.45,0.45)*d,t(1.5*R,1.15*R),t(0.85*R,0.6*R)*hm);
    case 'flyover':{const off=t(-2.4*R,1.2*R);const k=Math.max(0,off)+0.25*R;
      return {pos:[C[0]+H[0]*off,t(1.0*R,1.25*R)*hm,C[2]+H[1]*off],tgt:[C[0]+H[0]*k,C[1],C[2]+H[1]*k]};}
  }
  return at(0,1.3*R,0.8*R);
}

// services: the subject travels plot -> service -> plot (same rhythm as the classic camera); the move shapes the framing
export type SvcInfo={u:number;c:V;back:number;h:number;go:[number,number];hold:number};
function svcPose(p:Part,s:SvcInfo):Pose{
  const {c,back,h,u}=s;const d=p.dir||1;const H=HEAD;
  const fr=(az:number,b:number,hh:number):Pose=>{const co=Math.cos(az),si=Math.sin(az);const rx=H[0]*co-H[1]*si,rz=H[0]*si+H[1]*co;return {pos:[c[0]-rx*b,hh,c[2]-rz*b],tgt:[c[0],0,c[2]]};};
  switch(p.move){
    case 'arc':return fr(lerp(-0.4,0.4,smooth(u))*d,back,h);
    case 'topdown':return fr(lerp(0,0.5,smooth(u))*d,back*0.18,h*1.5);
    case 'push':{const k=sstep(s.go[1],s.hold,u)*(1-sstep(s.hold,1,u));return fr(0,back*lerp(1,0.62,k),h*lerp(1,0.62,k));}
  }
  return fr(0,back,h);
}

// shake: a short hand-held tremor at the start of the part (or the whole part, softly)
function shake(p:Part,f:number,pose:Pose):Pose{
  return pose; // factory rule (Islam, Dec 17): no shake/tremor in any video
  if(!p.fx.includes('shake'))return pose;const k=f-p.from;const a=(k<30?1-k/30:0.15)*Math.hypot(pose.pos[0]-pose.tgt[0],pose.pos[1]-pose.tgt[1],pose.pos[2]-pose.tgt[2])*0.012;
  return {...pose,pos:[pose.pos[0]+Math.sin(f*2.1)*a,pose.pos[1]+Math.sin(f*2.9+1)*a,pose.pos[2]+Math.cos(f*1.7)*a]};
}

export const partAt=(f:number)=>{const ps=PLAN.parts;let i=0;while(i<ps.length-1&&f>=ps[i+1].from)i++;return i;};
function raw(i:number,f:number,svc:(f:number)=>SvcInfo|null):Pose{
  const p=PLAN.parts[i];
  if(p.id.startsWith('service_')&&!(CINEMA&&!p.user)){const s=svc(f);if(s)return svcPose(p,s);}
  if(p.id==='outro'){ // keep drifting away from where the overview ended
    const prev=PLAN.parts[i-1];const end=raw(i-1,prev.to-1,svc);const u=cl((f-p.from)/(p.to-p.from));
    const C=end.tgt;const k=1+0.15*smooth(u);return {pos:[C[0]+(end.pos[0]-C[0])*k,C[1]+(end.pos[1]-C[1])*k,C[2]+(end.pos[2]-C[2])*k],tgt:C,fov:end.fov};}
  if(CINEMA&&!p.user){const u=cl((f-p.from)/Math.max(1,p.to-p.from));if(p.id==='overview'){const x=wideCtx();return cinemaWide(x.C,x.R,u);}const q=cinemaPose(p.id,u,svc(f));if(q)return q;}
  if(p.id==='numbers')return numbersPose(p,cl((f-p.from)/Math.max(1,p.to-p.from)));
  return move(p,cl((f-p.from)/Math.max(1,p.to-p.from)),ctxOf(p.id));
}
// the area number stands up facing the facade: whatever move was asked, stay in FRONT of it so it reads clearly
// (Islam, Dec 17). A slow crane: front-left -> front-right, coming closer and lower; the number falls into the frame.
function numbersPose(p:Part,u:number):Pose{
  const d=p.dir||1;const e=smooth(u);const sp=p.speed==='fast'?1.25:p.speed==='slow'?0.75:1;
  const az=lerp(-0.38,0.30,e)*d*sp;const dist=lerp(82,54,e)*(p.height==='high'?1.2:1);const h=lerp(24,12,e)*(p.height==='high'?1.6:p.height==='low'?0.7:1);
  const S:[number,number]=[-FACE[1],FACE[0]];const c=Math.cos(az),s=Math.sin(az);
  const dx=FACE[0]*c+S[0]*s, dz=FACE[1]*c+S[1]*s;
  return {pos:[P[0]+dx*dist,h,P[2]+dz*dist],tgt:[P[0],lerp(7,5,e),P[2]]};
}
// move from pose a to pose b like a real camera: the look-at point glides, the distance changes in proportion
// (a zoom from 900 m to 90 m feels as smooth as one from 90 m to 9 m) and the direction turns on a sphere
function blend(a:Pose,b:Pose,k:number):Pose{
  const tgt=lerpV(a.tgt,b.tgt,k);
  const oa:V=[a.pos[0]-a.tgt[0],a.pos[1]-a.tgt[1],a.pos[2]-a.tgt[2]],ob:V=[b.pos[0]-b.tgt[0],b.pos[1]-b.tgt[1],b.pos[2]-b.tgt[2]];
  const ra=Math.max(1,Math.hypot(...oa)),rb=Math.max(1,Math.hypot(...ob));
  const ua=oa.map(x=>x/ra) as V,ub=ob.map(x=>x/rb) as V;
  const dot=Math.max(-1,Math.min(1,ua[0]*ub[0]+ua[1]*ub[1]+ua[2]*ub[2]));const om=Math.acos(dot);
  let u:V;if(om<1e-3)u=lerpV(ua,ub,k);else{const s0=Math.sin((1-k)*om)/Math.sin(om),s1=Math.sin(k*om)/Math.sin(om);u=[ua[0]*s0+ub[0]*s1,ua[1]*s0+ub[1]*s1,ua[2]*s0+ub[2]*s1];}
  const r=ra*Math.pow(rb/ra,k);
  return {pos:[tgt[0]+u[0]*r,tgt[1]+u[1]*r,tgt[2]+u[2]*r],tgt,fov:lerp(a.fov||52,b.fov||52,k)};
}
// cinema: the services are one flight, plot -> first place -> next place -> the whole picture, without coming back to the plot each time.
// It stays on a place exactly as long as its card is up (go/hold of the slot), closing in a little.
const stopOf=(i:number)=>{const p=PLAN.parts[i];return p&&p.id.startsWith('service_')&&!p.user;};
function stopKey(i:number,svc:(f:number)=>SvcInfo|null,end:number){
  const p=PLAN.parts[i],L=p.to-p.from,s=svc(p.from)!,A=p.from+L*s.go[1],B=p.from+L*s.hold,q=cinemaPose(p.id,0,svc(Math.round((A+B)/2)))!;
  const z=end?0.95:1.04;return {f:end?B:A,pose:{...q,pos:q.pos.map((v,k)=>q.tgt[k]+(v-q.tgt[k])*z) as V}};
}
const landing=(p:Part)=>p.from+Math.min(75,(p.to-p.from)*0.6);
function flight(i:number,f:number,svc:(f:number)=>SvcInfo|null):Pose|null{
  const p=PLAN.parts[i];if(i<1)return null;
  let a,b;
  if(p.id==='overview'&&!p.user){if(!stopOf(i-1)||f>=landing(p))return null;a=stopKey(i-1,svc,1);b={f:landing(p),pose:raw(i,landing(p),svc)};}
  else if(!stopOf(i)||!svc(p.from))return null;
  else{const A=stopKey(i,svc,0),B=stopKey(i,svc,1),n=PLAN.parts[i+1];
    if(f<A.f){a=stopOf(i-1)?stopKey(i-1,svc,1):{f:p.from,pose:raw(i-1,PLAN.parts[i-1].to-1,svc)};b=A;}
    else if(f<=B.f){a=A;b=B;}
    else{a=B;b=stopOf(i+1)?stopKey(i+1,svc,0):n&&n.id==='overview'&&!n.user?{f:landing(n),pose:raw(i+1,landing(n),svc)}:null;if(!b)return B.pose;}}
  return travel(a.pose,b.pose,pace((f-a.f)/Math.max(1,b.f-a.f)));
}
// pose at frame f: the part's move, blended in from where the previous part ended (unless «قطع»)
function posed(f:number,svc:(f:number)=>SvcInfo|null):Pose{
  const i=partAt(f);const p=PLAN.parts[i];
  if(CINEMA){const q=flight(i,f,svc);if(q)return q;}
  const pose=raw(i,f,svc);
  const W=Math.max(30,Math.min(75,(p.to-p.from)*0.55));
  if(i>0&&!p.fx.includes('cut')&&f-p.from<W&&!(CINEMA&&p.id==='overview'&&!p.user&&stopOf(i-1))){
    const prev=PLAN.parts[i-1];const a=raw(i-1,prev.to-1,svc);const k=smooth((f-p.from)/W);
    return blend(a,pose,k);
  }
  return pose;
}
export function directedCam(f:number,svc:(f:number)=>SvcInfo|null):Pose{
  const p=PLAN.parts[partAt(f)],pose=posed(f,svc),end=PLAN.parts[PLAN.parts.length-1].to;
  if(CINEMA&&!p.user)return lift(pose,(k)=>posed(Math.min(end,Math.max(0,f+k)),svc).pos);
  return safe(shake(p,f,pose));
}

// light: each part's {D (dusk), N (night)}, changing smoothly around the part start
export function directedLight(f:number){
  const i=partAt(f);const p=PLAN.parts[i];
  // cinema: one slow afternoon over the whole video, unless a light was asked for
  if(CINEMA&&!(PLAN as any).own_light){const b=cinemaLight(p.id),a=i?cinemaLight(PLAN.parts[i-1].id):b;const k=sstep(p.from-15,p.from+(p.to-p.from)*(p.id==='overview'?0.6:0.9),f);return {D:lerp(a.D,b.D,k),N:lerp(a.N,b.N,k)};}
  if(i===0)return p.L;
  const a=PLAN.parts[i-1].L;const k=sstep(p.from-20,p.from+40,f);
  return {D:lerp(a.D,p.L.D,k),N:lerp(a.N,p.L.N,k)};
}
// effects for the 2D layer
export const FLASHES:number[]=PLAN.parts.filter(p=>p.fx.includes('flash')).map(p=>p.from+2);
export function directedBars(f:number){let b=0;for(const p of PLAN.parts)if(p.fx.includes('bars'))b=Math.max(b,sstep(p.from-10,p.from+15,f)*(1-sstep(p.to-15,p.to+10,f)));return b;}
