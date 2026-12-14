import {Easing, interpolate} from 'remotion';
import {PLOT, LANDMARKS, JUNCTION, SE} from './map';
export const T = {rawda:150, plotIn:300, boxUp:330, numbers:470, orbit:640, junction:840, routes:990, routeEach:60, outro:1290, end:1500};
export const clamp=(f:number,a:number,b:number,ease=Easing.inOut(Easing.cubic))=>interpolate(f,[a,b],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:ease});
type V=[number,number,number];
const P:V=[PLOT.cx,0,PLOT.cz];
const J:V=[JUNCTION[0],0,JUNCTION[1]];
function routeView(i:number):{pos:V;tgt:V}{const l=LANDMARKS[i];const dx=l.x-P[0],dz=l.z-P[2];const d0=Math.hypot(dx,dz);const d=Math.max(d0,480);
  const ux=dx/d0,uz=dz/d0; const sx=-uz, sz=ux;
  return {pos:[P[0]-ux*d*0.45+sx*d*0.06, d*1.05, P[2]-uz*d*0.45+sz*d*0.06], tgt:[P[0]+ux*d0*0.55,0,P[2]+uz*d0*0.55]};}
const push=(v:{pos:V;tgt:V},k:number):{pos:V;tgt:V}=>({pos:[v.pos[0]+(v.tgt[0]-v.pos[0])*k,v.pos[1]*(1-k),v.pos[2]+(v.tgt[2]-v.pos[2])*k],tgt:v.tgt});
const orbit=(a:number,r=95,h=48):{pos:V;tgt:V}=>({pos:[P[0]+Math.cos(a)*r,h,P[2]+Math.sin(a)*r],tgt:[P[0],6,P[2]]});
const A0=Math.PI/4; // SE
const se=(d:number,h:number):V=>[P[0]+SE[0]*d,h,P[2]+SE[1]*d];
export const KEYS:{f:number;pos:V;tgt:V}[]=[
  {f:0,pos:[P[0]-450,3900,P[2]+330],tgt:[P[0]-450,0,P[2]+250]},
  {f:70,pos:[P[0]-300,3000,P[2]+600],tgt:[P[0]-350,0,P[2]+100]},
  {f:150,pos:[P[0]+650,950,P[2]+950],tgt:[P[0]-420,0,P[2]-520]},
  {f:300,pos:[P[0]+230,210,P[2]+260],tgt:P},
  {f:420,pos:[P[0]+95,70,P[2]+120],tgt:[P[0],5,P[2]]},
  {f:470,...{pos:se(88,30),tgt:[P[0],7,P[2]]}},
  {f:620,pos:[P[0]+SE[0]*72+14,26,P[2]+SE[1]*72-14],tgt:[P[0],7,P[2]]},
  {f:700,...orbit(A0+0.45,95,46)},
  {f:780,...orbit(A0-0.55,110,62)},
  {f:840,pos:[P[0]+120,220,P[2]+40],tgt:[(P[0]+J[0])/2,0,(P[2]+J[2])/2]},
  {f:900,pos:[J[0]+170,330,J[2]+260],tgt:[J[0]+2,0,J[2]+6]},
  {f:975,pos:[J[0]+120,260,J[2]+230],tgt:[J[0]+2,0,J[2]+6]},
  ...LANDMARKS.flatMap((_,i)=>{const s0=T.routes+30+i*T.routeEach;return [{f:s0+8,...routeView(i)},{f:s0+58,...push(routeView(i),0.07)}];}),
  {f:1300,pos:[P[0]-200,4200,P[2]+900],tgt:[P[0]-500,0,P[2]+0]},
  {f:1500,pos:[P[0]-200,4600,P[2]+900],tgt:[P[0]-500,0,P[2]+0]},
];
function cr(p0:number,p1:number,p2:number,p3:number,t:number){const t2=t*t,t3=t2*t;return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);}
export function camAt(f:number){
  const k=KEYS;let i=0;while(i<k.length-2&&f>=k[i+1].f)i++;
  const a=k[Math.max(0,i-1)],b=k[i],c=k[i+1],d=k[Math.min(k.length-1,i+2)];
  let t=Math.min(1,Math.max(0,(f-b.f)/(c.f-b.f)));
  t=t*t*(3-2*t)*0.5+t*0.5;
  const pos=[0,1,2].map(j=>cr(a.pos[j],b.pos[j],c.pos[j],d.pos[j],t)) as V;
  const tgt=[0,1,2].map(j=>cr(a.tgt[j],b.tgt[j],c.tgt[j],d.tgt[j],t)) as V;
  return {pos,tgt};
}
