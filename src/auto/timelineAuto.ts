import {Easing, interpolate} from 'remotion';
import {PLOT, LANDMARKS, FACE, FACE_ANG, CORNER, META, ZONE} from './mapAuto';
import TM0 from './timing.json';
import {ACTIVE, directedCam, SvcInfo} from './director';
const TM:any=TM0;
// Length and part starts come from timing.json (scripts/duration.mjs). Services get the time between `routes` and `overview`, split evenly.
// The frame numbers live in timing.json so scripts/timing-sheet.mjs (voice/music sheet) reads the same values.
const N = Math.max(1, LANDMARKS.length);
// service slots: equal split, or the lengths the director wrote (TM.svc)
const SVC_LEN:number[]=Array.isArray(TM.svc)&&TM.svc.length===N?TM.svc:Array.from({length:N},()=>Math.floor((TM.overview-TM.routes)/N));
const SVC_START:number[]=SVC_LEN.map((_,i)=>TM.routes+SVC_LEN.slice(0,i).reduce((a:number,b:number)=>a+b,0));
export const svcIndex=(f:number)=>{let i=0;while(i<N-1&&f>=SVC_START[i+1])i++;return i;};
export const svcStart=(i:number)=>SVC_START[i]??TM.routes;
export const svcLen=(i:number)=>SVC_LEN[i]??1;
export const T = {intro:(TM.intro||160) as number, rawda:TM.rawda, plotIn:TM.plotIn, boxUp:TM.boxUp, numbers:TM.numbers, orbit:TM.orbit, junction:TM.junction, routes:TM.routes, routeEach:Math.floor((TM.overview-TM.routes)/N), overview:TM.overview, outro:TM.outro, end:TM.end};
export const clamp=(f:number,a:number,b:number,ease=Easing.inOut(Easing.cubic))=>interpolate(f,[a,b],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:ease});
// a part shorter than the length its cards were designed for brings them in proportionally earlier
export const paceOf=(a:number,b:number,full:number)=>Math.min(1,Math.max(0.35,(b-a)/full));
export const PN=paceOf(T.numbers,T.orbit,120), PF=paceOf(T.orbit,T.junction,170), PA=paceOf(T.junction,T.routes,100);
type V=[number,number,number];
const P:V=[PLOT.cx,0,PLOT.cz];
const ease=(t:number)=>{t=Math.min(1,Math.max(0,t));return t*t*t*(t*(t*6-15)+10);}; // smootherstep: no jerk at the ends
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const lerpV=(a:V,b:V,t:number):V=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];

// One fixed viewing direction for the whole services part (no spinning left/right):
// look from the plot toward the middle of the nearby services.
const near=LANDMARKS.filter((l:any)=>l.m<1500);
const pool=near.length?near:LANDMARKS;
let hx=0,hz=-1;
if(pool.length){const mx=pool.reduce((s:number,l:any)=>s+l.x,0)/pool.length-P[0],mz=pool.reduce((s:number,l:any)=>s+l.z,0)/pool.length-P[2];const d=Math.hypot(mx,mz);if(d>20){hx=mx/d;hz=mz/d;}}
export const HEAD:[number,number]=[hx,hz];
export const INTRO_O:[number,number]=[P[0]-hx*1000,P[2]-hz*1000]; // where the night-intro lights start
const DM=Math.max(250,...pool.map((l:any)=>l.m||0)); // how far the nearby services spread
// camera "frame" around a ground point: behind it (against HEAD) and up, always the same angle
const frame=(c:V,back:number,h:number)=>({pos:[c[0]-hx*back,h,c[2]-hz*back] as V,tgt:[c[0],0,c[2]] as V});
const BASE_BACK=DM*0.95, BASE_H=DM*1.35;
const sizeFor=(d:number)=>({back:Math.max(BASE_BACK,d*0.55),h:Math.max(BASE_H,d*0.75)});
// the services land beside the plot is shown from close by, so its outline and buildings can be read
const sizeOf=(i:number)=>{const l=LANDMARKS[i];const s=sizeFor(l.m||0);return l.key==='zone'&&ZONE&&l.m<400?{back:Math.min(s.back,215),h:Math.min(s.h,205)}:s;};
const SVC=(i:number):V=>[LANDMARKS[i].x,0,LANDMARKS[i].z];
const se=(d:number,h:number):V=>[P[0]+FACE[0]*d,h,P[2]+FACE[1]*d];
const SD:[number,number]=[-FACE[1],FACE[0]];
const orbit=(a:number,r:number,h:number)=>({pos:[P[0]+Math.cos(a)*r,h,P[2]+Math.sin(a)*r] as V,tgt:[P[0],6,P[2]] as V});

// Corner plot: the arc slows down in front of the corner (hero shot, low and close), then rises away
function CORNER_KEYS(){
  const C=CORNER!;const a=Math.atan2(C.z-P[2],C.x-P[0]);
  // turn the short way from the facade side to the corner side
  let da=a-FACE_ANG;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;const s=Math.sign(da)||1;
  const tgt:V=[lerp(P[0],C.x,0.55),5,lerp(P[2],C.z,0.55)];
  const at=(ang:number,r:number,h:number)=>({pos:[C.x+Math.cos(ang)*r,h,C.z+Math.sin(ang)*r] as V,tgt});
  return [
    {f:T.orbit+70*PF,...at(a-s*0.55,62,26)},
    {f:T.orbit+125*PF,...at(a+s*0.05,48,20)},
    {f:T.junction,...orbit(FACE_ANG+da+s*0.6,130,80)},
  ];
}
// Opening keys: slow, steady descent toward the plot, then a short gentle arc around it.
const start=frame(P,BASE_BACK,BASE_H);
const KEYS:{f:number;pos:V;tgt:V}[]=[
  {f:0,pos:[P[0]-hx*900,3300,P[2]-hz*900],tgt:[P[0]+hx*250,0,P[2]+hz*250]},
  {f:T.rawda,pos:[P[0]-hx*750,1700,P[2]-hz*750],tgt:[P[0]+hx*120,0,P[2]+hz*120]},
  {f:T.plotIn,pos:[P[0]-hx*300,380,P[2]-hz*300],tgt:P},
  // area number: always seen from the front (it faces the facade), a slow crane from front-left to front-right
  {f:T.numbers,pos:[P[0]+FACE[0]*80-SD[0]*22,24,P[2]+FACE[1]*80-SD[1]*22],tgt:[P[0],6,P[2]]},
  {f:T.numbers+70*PN,pos:[P[0]+FACE[0]*56+SD[0]*12,13,P[2]+FACE[1]*56+SD[1]*12],tgt:[P[0],5,P[2]]},
  {f:T.orbit,pos:[P[0]+FACE[0]*78+SD[0]*18,30,P[2]+FACE[1]*78+SD[1]*18],tgt:[P[0],7,P[2]]},
  ...(CORNER?CORNER_KEYS():[{f:T.orbit+90*PF,...orbit(FACE_ANG+0.45,95,48)},{f:T.junction,...orbit(FACE_ANG+0.85,130,80)}]),
  {f:T.routes,...start},
];
function keyCam(f:number){
  let i=0;while(i<KEYS.length-2&&f>=KEYS[i+1].f)i++;
  const a=KEYS[i],b=KEYS[i+1];const t=ease((f-a.f)/(b.f-a.f));
  return {pos:lerpV(a.pos,b.pos,t),tgt:lerpV(a.tgt,b.tgt,t)};
}
// inside one service slot: 0..go = line + camera travel plot -> service, go..hold = stay on the service, hold..1 = glide back to the plot
export const sizeAt=(i:number)=>sizeOf(i);
// voice-fit.mjs writes one rhythm per service (TM.slots) so the card shows up when the voice names the place
export type Slot={go:[number,number];hold:number};
export const slotAt=(i:number):Slot=>(Array.isArray(TM.slots)&&TM.slots.length===N&&TM.slots[i])||TM.slot;
export function svcPhase(f:number,i:number){return (f-svcStart(i))/svcLen(i);}
export const lineProgress=(f:number,i:number)=>{const {go}=slotAt(i);return ease((svcPhase(f,i)-go[0])/(go[1]-go[0]));};
// what the services part is doing at frame f (shared by the classic camera and the director)
function svcInfo(f:number):SvcInfo|null{
  if(f<T.routes||f>=T.overview||!LANDMARKS.length)return null;
  const i=svcIndex(f);const u=svcPhase(f,i), S=SVC(i), sz=sizeOf(i);
  const tgo=lineProgress(f,i), tback=ease((u-slotAt(i).hold)/(1-slotAt(i).hold));
  const c=lerpV(lerpV(P,S,tgo),P,tback);const k=Math.max(0,Math.min(1,tgo-tback));
  return {u,c,back:lerp(BASE_BACK,sz.back,k),h:lerp(BASE_H,sz.h,k),go:slotAt(i).go,hold:slotAt(i).hold};
}
export function camAt(f:number):{pos:V;tgt:V;fov?:number}{
  if(ACTIVE) return directedCam(f,svcInfo);
  if(f<T.routes) return keyCam(f);
  if(f<T.overview){
    const i=svcIndex(f);
    if(i<0||!LANDMARKS.length) return start;
    const u=svcPhase(f,i), S=SVC(i), sz=sizeOf(i);
    const tgo=lineProgress(f,i);
    const tback=ease((u-slotAt(i).hold)/(1-slotAt(i).hold));
    const c=lerpV(lerpV(P,S,tgo),P,tback);
    const k=Math.max(0,Math.min(1,tgo-tback));
    const back=lerp(BASE_BACK,sz.back,k), h=lerp(BASE_H,sz.h,k);
    return frame(c,back,h);
  }
  // final wide shot: rise slowly over the plot and every service, same direction
  const all=[P,...pool.map((l:any)=>[l.x,0,l.z] as V)];
  const cx=all.reduce((s,p)=>s+p[0],0)/all.length, cz=all.reduce((s,p)=>s+p[2],0)/all.length;
  const ext=Math.max(DM,...all.map(p=>Math.hypot(p[0]-cx,p[2]-cz)));
  const wide=frame([cx-hx*ext*0.35,0,cz-hz*ext*0.35],ext*1.3,ext*2.4);
  const wider=frame([cx-hx*ext*0.35,0,cz-hz*ext*0.35],ext*1.45,ext*2.7);
  if(f<T.outro){const t=ease((f-T.overview)/(T.outro-T.overview-30));return {pos:lerpV(start.pos,wide.pos,t),tgt:lerpV(start.tgt,wide.tgt,t)};}
  const t=Math.min(1,(f-T.outro)/(T.end-T.outro));
  return {pos:lerpV(wide.pos,wider.pos,t),tgt:lerpV(wide.tgt,wider.tgt,t)};
}

// «نص أوتوماتيك»: his three AI clips (day land, villa, night) play over these parts; the map, area number, route and services stay ours.
// The villa starts after the facade arrow has been seen; the night clip runs behind the final list and the start of the outro.
const AI_SRC:{src:string;dur:number}[]=Array.isArray(META.ai_clips)?META.ai_clips:[];
const AI_AT:[number,number][]=[[0,165],[T.orbit+35,T.junction+8],[T.overview-6,T.outro+30]];
export const AI_CLIPS=AI_SRC.slice(0,3).map((c,i)=>({...c,from:AI_AT[i][0],to:AI_AT[i][1]}));
const AI_FADE=10;
export const aiOpacity=(f:number,c:{from:number;to:number})=>Math.min(c.from===0?1:clamp(f,c.from,c.from+AI_FADE),1-clamp(f,c.to-AI_FADE,c.to));
export const aiCover=(f:number)=>AI_CLIPS.reduce((m,c)=>f>=c.from&&f<=c.to?Math.max(m,aiOpacity(f,c)):m,0);
