// The plot's edge and its dimension lines as numbers, apart from how they are drawn, so scripts/check-engine.mjs can measure them.
import {PLOT, PLOT_PTS} from '../mapAuto';
import type {Seg} from './lines';
export const Y=0.32;
export const loop=(p:number[][],y:number):Seg[]=>p.map((a,i)=>{const b=p[(i+1)%p.length];return [a[0],y,a[1],b[0],y,b[1]] as Seg;});
export const EDGE=loop(PLOT_PTS,Y);
// front and side: the measured line stands 2.4 m outside the land, with a tick at each end. [0] is the measured line itself
export const DIMS:Seg[][]=[[0,1],[PLOT_PTS.length-1,0]].map(([i,j])=>{const a=PLOT_PTS[i],b=PLOT_PTS[j];const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=[(b[0]-a[0])/l,(b[1]-a[1])/l];let n=[-t[1],t[0]];if((a[0]+b[0])/2*n[0]+(a[1]+b[1])/2*n[1]<PLOT.cx*n[0]+PLOT.cz*n[1])n=[-n[0],-n[1]];
  const at=(p:number[],d:number)=>[p[0]+n[0]*d,p[1]+n[1]*d];const A=at(a,2.4),B=at(b,2.4);const s=(p:number[],q:number[]):Seg=>[p[0],Y,p[1],q[0],Y,q[1]];
  const tick=(p:number[]):Seg=>s([p[0]-(t[0]+n[0])*0.55,p[1]-(t[1]+n[1])*0.55],[p[0]+(t[0]+n[0])*0.55,p[1]+(t[1]+n[1])*0.55]);
  return [s(A,B),s(at(a,0.5),at(a,3.0)),s(at(b,0.5),at(b,3.0)),tick(A),tick(B)];});
