// The open land of the property: paved yard, boundary wall and gates. Each one is there only when the property file has it.
import {Geo, MAT} from './mesh';
import type {Film} from '../film';
import type {Volume} from './hall';
import {CORNERS, LAND} from '../frame';
export function yardOf(F:Film,V:Volume[]){const g=new Geo();
  if(F.yard){const c=CORNERS,cx=c.reduce((s,p)=>s+p[0],0)/c.length,cz=c.reduce((s,p)=>s+p[1],0)/c.length;g.poly(c.map(p=>[cx+(p[0]-cx)*0.997,cz+(p[1]-cz)*0.997] as [number,number]),0.02,{m:MAT.YARD,c:0,s:0.3});}
  if(F.fence){const h=F.fence.h;CORNERS.forEach((a,i)=>{const b=CORNERS[(i+1)%CORNERS.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<0.5)return;const t=[(b[0]-a[0])/L,(b[1]-a[1])/L];const front=i===0; // [0]-[1] is the front line
      const at=(s:number,y:number):[number,number,number]=>[a[0]+t[0]*s,y,a[1]+t[1]*s];const holes=front?F.gates.map(q=>{const s=((a[0]<b[0]?q.u:-q.u)+LAND.w/2)*L/LAND.w;return [s-q.w/2,s+q.w/2];}).sort((p,q)=>p[0]-q[0]):[];
      let s0=0;const run=(s1:number)=>{if(s1-s0<0.2)return;g.bar(at(s0,h/2),at(s1,h/2),0.22,h,h,{m:MAT.PLASTER,c:7,s:0.4});g.bar(at(s0,h+0.05),at(s1,h+0.05),0.34,0.10,0.10,{m:MAT.CONCRETE,c:1});};
      for(const [p,q] of holes){run(p);for(const e of [p-0.2,q+0.2]){const c=at(e,0);g.box(c[0]-0.3,0,c[2]-0.3,c[0]+0.3,h+0.5,c[2]+0.3,{m:MAT.PLASTER,c:0,s:0.2});}
        const n=Math.round((q-p)/0.14);for(let j=0;j<=n;j++){const e=p+(q-p)*j/n;g.bar(at(e,0.12),at(e,h-0.1),0.03,0.03,0.03,{m:MAT.STEEL,c:4});}for(const y of [0.2,h*0.5,h-0.12])g.bar(at(p,y),at(q,y),0.05,0.07,0.07,{m:MAT.STEEL,c:4});s0=q;}
      run(L);});}
  void V;return g;}
