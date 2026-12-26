// One builder for every industrial building: hangar, factory hall, warehouse, workshop, office block. It draws what the property file
// says (size, heights, roof, cladding, openings, structure) and nothing more; a new kind of building is a preset in presets.ts.
import {Geo, MAT, P3, Paint} from './mesh';
export type Side='front'|'back'|'left'|'right';
export type Opening={side:Side;kind:'roller'|'door'|'window'|'louver'|'glass';u:number;w:number;y?:number;h:number;repeat?:number;gap?:number;main?:boolean;canopy?:boolean;dock?:boolean};
export type Volume={
  id?:string;x:number;z:number;w:number;d:number;   // middle of the building in the axes of the land (frame.ts), size along the front and in depth
  eave:number;ridge?:number;ridgeAlong?:'depth'|'front';parapet?:number; // heights in metres
  structure:'steel'|'concrete';clad:'panel'|'masonry'|'plaster'|'concrete';color?:number;trim?:number;plinth?:number;floors?:number;
  bay?:number;skylights?:boolean;vents?:boolean;crane?:{t?:number;y:number}|null;openings:Opening[];inside?:{floor?:'epoxy'|'concrete';color?:number};
};
export type Built={shell:Geo;roofLight:Geo;door:Geo;main:{x:number;z:number;w:number;h:number;side:Side}|null;bays:number;bay:number};
const CLAD={panel:MAT.PANEL,masonry:MAT.MASONRY,plaster:MAT.PLASTER,concrete:MAT.CONCRETE};
export const roofY=(v:Volume,x:number,z:number)=>{const r=v.ridge??v.eave;if(r<=v.eave)return v.eave;const t=v.ridgeAlong==='front'?Math.abs(z)/(v.d/2):Math.abs(x)/(v.w/2);return v.eave+(r-v.eave)*(1-Math.min(1,t));};
// expands «6 windows, every 4 m» and keeps every opening inside its wall and under its roof
export function openingsOf(v:Volume,side:Side):Opening[]{const L=side==='front'||side==='back'?v.w:v.d;const out:Opening[]=[];
  for(const o of v.openings.filter(q=>q.side===side)){const n=Math.max(1,o.repeat||1),g=o.gap??0;for(let i=0;i<n;i++){const u=o.u+(i-(n-1)/2)*(o.w+g);if(Math.abs(u)+o.w/2<L/2-0.3)out.push({...o,u,main:o.main&&i===Math.floor((n-1)/2)});}}return out;}

export function buildVolume(v:Volume):Built{
  const S=new Geo(),K=new Geo(),D=new Geo();const {w,d}=v;const flat=(v.ridge??v.eave)<=v.eave,seed=((v.x*7.13+v.z*3.7+w)%1+1)%1;
  const skin:Paint={m:CLAD[v.clad],c:v.color??0,s:seed,skin:1},lining:Paint={m:v.clad==='panel'?MAT.PANEL:MAT.PLASTER,c:0,s:seed,in:1,skin:1},frame:Paint={m:MAT.STEEL,c:v.trim??4},stl:Paint={m:MAT.STEEL,c:1,in:1};
  const T=v.clad==='panel'?0.10:0.22,ph=v.clad==='panel'?v.plinth??1.2:0;let main:Built['main']=null;
  const along=v.ridgeAlong==='front';                                  // which way the ridge runs
  const span=along?d:w,run=along?w:d,L=(a:number,b:number):[number,number]=>along?[b,a]:[a,b]; // a across the span, b along the ridge
  const nb=Math.max(2,Math.round(run/(v.bay||6))),bay=run/nb;
  // ---------- walls ----------
  const walls:Record<Side,{c:[number,number];t:[number,number];n:[number,number];len:number}>={front:{c:[0,d/2],t:[1,0],n:[0,1],len:w},back:{c:[0,-d/2],t:[-1,0],n:[0,-1],len:w},right:{c:[w/2,0],t:[0,-1],n:[1,0],len:d},left:{c:[-w/2,0],t:[0,1],n:[-1,0],len:d}};
  for(const side of Object.keys(walls) as Side[]){const W=walls[side];const at=(u:number,y:number,off:number):P3=>[W.c[0]+W.t[0]*u+W.n[0]*off,y,W.c[1]+W.t[1]*u+W.n[1]*off];
    const top=(u:number)=>v.parapet&&(side==='front'||flat)?v.eave+v.parapet:roofY(v,W.c[0]+W.t[0]*u,W.c[1]+W.t[1]*u)+(flat?0:0.02);
    const ops=openingsOf(v,side).map(o=>{const y0=o.kind==='window'||o.kind==='louver'?o.y??Math.max(1.2,v.eave-1.2-o.h):o.y??0;return {...o,y0,y1:Math.min(y0+o.h,top(Math.abs(o.u)+o.w/2)-0.35)};});
    const us=[...new Set([-W.len/2,0,W.len/2,...ops.flatMap(o=>[o.u-o.w/2,o.u+o.w/2])].map(q=>+q.toFixed(4)))].sort((a,b)=>a-b);
    const q=(u0:number,u1:number,y0:number,y1a:number,y1b:number,p:Paint,off:number,flip:boolean)=>{const a=at(u0,y0,off),b=at(u1,y0,off),c=at(u1,y1b,off),e=at(u0,y1a,off);const U=[[u0,y0],[u1,y0],[u1,y1b],[u0,y1a]];flip?S.quad(b,a,e,c,p,[[-u1,y0],[-u0,y0],[-u0,y1a],[-u1,y1b]]):S.quad(a,b,c,e,p,U);};
    for(let i=0;i<us.length-1;i++){const u0=us[i],u1=us[i+1],mid=(u0+u1)/2;const holes=ops.filter(o=>Math.abs(mid-o.u)<o.w/2).sort((a,b)=>a.y0-b.y0);let y=0;
      const solid=(a:number,b:number|null)=>{const t0=b??top(u0),t1=b??top(u1);const cuts=ph>a&&ph<Math.min(t0,t1)?[[a,ph,ph,1],[ph,t0,t1,0]]:[[a,t0,t1,ph>=Math.max(t0,t1)?1:0]];
        for(const [lo,h0,h1,pl] of cuts){if(Math.max(h0,h1)-lo<0.005)continue;q(u0,u1,lo,h0,h1,pl?{m:MAT.MASONRY,c:5,s:seed,skin:1}:skin,pl?0.06:0,false);q(u0,u1,lo,h0,h1,pl?{m:MAT.PLASTER,c:0,s:seed,in:1,skin:1}:lining,-T,true);}};
      for(const h of holes){if(h.y0>y+0.005)solid(y,h.y0);y=h.y1;}solid(y,null);}
    // the edge of a parapet, the corner flashings
    if(v.parapet&&(side==='front'||flat))S.bar(at(-W.len/2,top(0),-T/2),at(W.len/2,top(0),-T/2),T+0.10,0.07,0.07,{...frame,skin:1});
    for(const e of [-1,1])if(v.clad==='panel')S.bar(at(e*(W.len/2-0.02),ph,0.02),at(e*(W.len/2-0.02),top(e*W.len/2)-0.02,0.02),0.18,0.18,0.18,{...frame,skin:1});
    if(ph){let u=-W.len/2;const line=(b:number)=>{if(b-u>0.05)S.bar(at(u,ph,0.05),at(b,ph,0.05),0.12,0.05,0.05,{...frame,skin:1});}; // stops at every door and window it meets
      for(const o of ops.filter(q=>q.y0<ph&&q.y1>ph).sort((p,q)=>p.u-q.u)){line(o.u-o.w/2);u=Math.max(u,o.u+o.w/2);}line(W.len/2);}
    // ---------- openings: frames, leaves, panes, canopies ----------
    for(const o of ops){const u0=o.u-o.w/2,u1=o.u+o.w/2,H=o.y1-o.y0;const fr=(a:P3,b:P3,s=0.09,dp=0.16)=>S.bar(a,b,dp,s,s,{...frame,skin:1});
      const rect=(off:number,s:number,dp:number)=>{fr(at(u0,o.y0,off),at(u0,o.y1,off),s,dp);fr(at(u1,o.y0,off),at(u1,o.y1,off),s,dp);fr(at(u0,o.y1,off),at(u1,o.y1,off),s,dp);if(o.y0>0.1)fr(at(u0,o.y0,off),at(u1,o.y0,off),s,dp);};
      const pane=(G:Geo,p:Paint,off:number)=>{G.quad(at(u0,o.y0,off),at(u1,o.y0,off),at(u1,o.y1,off),at(u0,o.y1,off),p,[[u0,o.y0],[u1,o.y0],[u1,o.y1],[u0,o.y1]]);G.quad(at(u1,o.y0,off-0.03),at(u0,o.y0,off-0.03),at(u0,o.y1,off-0.03),at(u1,o.y1,off-0.03),{...p,in:1},[[-u1,o.y0],[-u0,o.y0],[-u0,o.y1],[-u1,o.y1]]);};
      rect(-T/2,0.12,T+0.12);
      if(o.kind==='roller'){pane(o.main?D:S,{m:MAT.SHUTTER,c:2,s:seed,skin:o.main?0:1},-T*0.6);S.bar(at(u0-0.1,o.y1+0.22,-T-0.22),at(u1+0.1,o.y1+0.22,-T-0.22),0.42,0.42,0.42,{m:MAT.GALV,in:1,skin:1}); // the drum of the shutter
        if(o.main&&!main){const c=at(o.u,0,0);main={x:c[0]+v.x,z:c[2]+v.z,w:o.w,h:H,side};}}
      else if(o.kind==='door')pane(S,{m:MAT.STEEL,c:v.trim??4,s:seed,skin:1},-T*0.5);
      else if(o.kind==='louver'){const n=Math.round(H/0.12);for(let i=0;i<n;i++)S.bar(at(u0,o.y0+(i+0.5)*H/n,-0.04),at(u1,o.y0+(i+0.5)*H/n,-0.04),0.10,0.03,0.03,{m:MAT.GALV,skin:1});pane(S,{m:MAT.RUBBER,skin:1},-T);}
      else{pane(S,{m:MAT.GLASS,s:seed,skin:1},-Math.min(0.16,T*0.8));const m=Math.max(1,Math.round(o.w/1.5));for(let i=1;i<m;i++){const u=u0+(u1-u0)*i/m;fr(at(u,o.y0,-T*0.5),at(u,o.y1,-T*0.5),0.055,0.12);}if(H>2.2)for(let y=o.y0+1.1;y<o.y1-0.6;y+=3.4)fr(at(u0,y,-T*0.5),at(u1,y,-T*0.5),0.05,0.10);}
      if(o.canopy){const a=at(u0-0.7,o.y1+0.45,0.85),b=at(u1+0.7,o.y1+0.45,0.85);S.bar(a,b,1.7,0.12,0.12,{...frame,skin:1});}
      if(o.dock)for(const e of [u0+0.15,u1-0.15])S.bar(at(e,0.35,0.08),at(e,1.0,0.08),0.22,0.22,0.22,{m:MAT.RUBBER,skin:1});
    }}
  // ---------- roof ----------
  const RT=0.10,ov=flat?0:0.35,half=span/2;
  if(flat){S.quad([-w/2+T,v.eave,d/2-T],[w/2-T,v.eave,d/2-T],[w/2-T,v.eave,-d/2+T],[-w/2+T,v.eave,-d/2+T],{m:MAT.CONCRETE,c:1,s:seed,skin:1},[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]);
    S.quad([-w/2+T,v.eave-0.22,-d/2+T],[w/2-T,v.eave-0.22,-d/2+T],[w/2-T,v.eave-0.22,d/2-T],[-w/2+T,v.eave-0.22,d/2-T],{m:MAT.CONCRETE,c:0,s:seed,in:1,skin:1},[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]);}
  else{const rise=v.ridge!-v.eave,y=(a:number)=>v.eave+rise*(1-Math.abs(a)/half),sl=Math.hypot(half,rise)/half;
    const sheet=(G:Geo,s:1|-1,a0:number,a1:number,b0:number,b1:number,p:Paint,up:number)=>{const P=(a:number,b:number):P3=>{const [x,z]=L(s*a,b);return [x,y(a)+up,z];};let q:[P3,P3,P3,P3]=[P(a1,b0),P(a1,b1),P(a0,b1),P(a0,b0)];const U=[[b0,-a1*sl],[b1,-a1*sl],[b1,-a0*sl],[b0,-a0*sl]];
      const n=(q[1][2]-q[0][2])*(q[2][0]-q[0][0])-(q[1][0]-q[0][0])*(q[2][2]-q[0][2]);const wantUp=!p.in;if((n>0)!==wantUp){q=[q[1],q[0],q[3],q[2]];const v0=U.slice();U[0]=v0[1];U[1]=v0[0];U[2]=v0[3];U[3]=v0[2];}G.quad(q[0],q[1],q[2],q[3],p,U);};
    const rp:Paint={m:MAT.ROOF,c:v.color??0,s:seed,skin:1},ri:Paint={m:MAT.ROOF,c:0,s:seed,in:1,skin:1},A0=half*0.12,A1=half*0.86,sw=0.62;
    const strips=v.skylights?Array.from({length:nb},(_,i)=>-run/2+(i+0.5)*bay):[];const marks=[-run/2-ov,...strips.flatMap(b=>[b-sw,b+sw]),run/2+ov];
    for(const s of [1,-1] as const){const e=half+ov;for(let i=0;i<marks.length-1;i++){const b0=marks[i],b1=marks[i+1],light=i%2===1;
        if(!light){sheet(S,s,0,e,b0,b1,rp,RT);sheet(S,s,0,half-T,Math.max(b0,-run/2+T),Math.min(b1,run/2-T),ri,0);}
        else{for(const [a0,a1] of [[0,A0],[A1,e]]){sheet(S,s,a0,a1,b0,b1,rp,RT);sheet(S,s,a0,Math.min(a1,half-T),b0,b1,ri,0);}sheet(K,s,A0,A1,b0,b1,{m:MAT.SKYLIGHT,skin:1},RT);sheet(K,s,A0,A1,b0,b1,{m:MAT.SKYLIGHT,in:1,skin:1},0);}}
      // gutter, down pipes, gable edge
      const g=(a:number,b:number,yy:number):P3=>{const [x,z]=L(s*a,b);return [x,yy,z];};S.bar(g(e+0.05,-run/2-ov,y(e)+0.03),g(e+0.05,run/2+ov,y(e)+0.03),0.20,0.18,0.18,{m:MAT.GALV,skin:1});
      for(let i=0;i<=nb;i+=2){const b=Math.min(run/2-0.25,Math.max(-run/2+0.25,-run/2+i*bay));S.bar(g(half+0.12,b,0.2),g(half+0.12,b,y(e)),0.11,0.11,0.11,{m:MAT.GALV,skin:1});}
      if(!(v.parapet&&!along))for(const b of [-run/2-ov,run/2+ov])S.bar(g(0,b,y(0)+RT+0.02),g(e,b,y(e)+RT+0.02),0.08,0.24,0.24,{...frame,skin:1},true);}
    {const [x0,z0]=L(0,-run/2-ov),[x1,z1]=L(0,run/2+ov);S.bar([x0,y(0)+RT+0.03,z0],[x1,y(0)+RT+0.03,z1],0.55,0.06,0.06,{m:MAT.ROOF,c:v.color??0,skin:1});}
    if(v.vents)for(let i=0;i<nb;i++){const [x,z]=L(0,-run/2+(i+0.5)*bay);S.box(x-0.40,y(0)+RT-0.1,z-0.40,x+0.40,y(0)+RT+0.45,z+0.40,{m:MAT.GALV,skin:1});S.box(x-0.62,y(0)+RT+0.45,z-0.62,x+0.62,y(0)+RT+0.60,z+0.62,{m:MAT.GALV,skin:1});}}
  // ---------- structure ----------
  const inn=T+0.06;
  if(v.structure==='steel'){const cd=Math.min(0.62,0.24+span*0.011),rd=Math.min(0.95,0.32+span*0.016),rise=(v.ridge??v.eave)-v.eave,y=(a:number)=>v.eave+rise*(1-Math.abs(a)/half)-(flat?0.24:0.24);
    const many=span>34;
    for(let i=0;i<=nb;i++){const b=Math.min(run/2-inn-0.12,Math.max(-run/2+inn+0.12,-run/2+i*bay));const p=(a:number,yy:number):P3=>{const [x,z]=L(a,b);return [x,yy,z];};const a=half-inn-cd/2;
      // the web of the column stands in the plane of the frame
      for(const s of [-1,1]){const c=(da:number,wa:number,wb:number,y0:number,y1:number)=>{const [x,z]=L(s*(a+da),b);const hx=along?wb/2:wa/2,hz=along?wa/2:wb/2;S.box(x-hx,y0,z-hz,x+hx,y1,z+hz,stl);};const ty=y(a);
        c(cd/2-0.012,0.024,0.24,0.02,ty);c(-cd/2+0.012,0.024,0.24,0.02,ty-0.25);c(0,cd,0.016,0.02,ty-0.02);c(0,cd+0.24,0.46,0,0.06);
        S.ibeam(p(s*(half-inn),y(half-inn)),p(s*half*0.55,y(half*0.55)),0.22,rd,rd*0.62,stl,true);S.ibeam(p(s*half*0.55,y(half*0.55)),p(0,y(0)),0.22,rd*0.62,rd*0.55,stl,true);}
      if(many&&i>0&&i<nb){const [x,z]=L(0,b);S.box(x-0.15,0,z-0.15,x+0.15,y(0)-rd*0.5,z+0.15,stl);}}
    if(!flat)for(const s of [-1,1])for(let a=half-0.6;a>0.4;a-=1.55){const [x0,z0]=L(s*a,-run/2+T),[x1,z1]=L(s*a,run/2-T);S.bar([x0,y(a)+0.20,z0],[x1,y(a)+0.20,z1],0.065,0.20,0.20,{...stl,m:MAT.GALV},true);}
    for(const s of [-1,1])for(let yy=ph+1.5;yy<v.eave-0.5;yy+=1.7){const [x0,z0]=L(s*(half-T-0.05),-run/2+T),[x1,z1]=L(s*(half-T-0.05),run/2-T);const cut=v.openings.some(o=>(along?(o.side===(s>0?'front':'back')):(o.side===(s>0?'right':'left')))&&(o.y??(o.kind==='window'?v.eave-1.2-o.h:0))<yy+0.1&&(o.y??(o.kind==='window'?v.eave-1.2-o.h:0))+o.h>yy-0.1);if(!cut)S.bar([x0,yy,z0],[x1,yy,z1],0.06,0.18,0.18,{...stl,m:MAT.GALV});}
    for(const i of nb>3?[0,nb-1]:[0])for(const s of [-1,1]){const b0=-run/2+i*bay+0.3,b1=b0+bay-0.6,a=half-inn-0.2;const p=(aa:number,b:number,yy:number):P3=>{const [x,z]=L(aa,b);return [x,yy,z];};S.bar(p(s*a,b0,0.5),p(s*a,b1,v.eave-0.8),0.04,0.04,0.04,stl);S.bar(p(s*a,b1,0.5),p(s*a,b0,v.eave-0.8),0.04,0.04,0.04,stl);
      if(!flat){S.bar(p(s*half*0.92,b0,y(half*0.92)-0.1),p(s*half*0.08,b1,y(half*0.08)-0.1),0.035,0.035,0.035,stl);S.bar(p(s*half*0.92,b1,y(half*0.92)-0.1),p(s*half*0.08,b0,y(half*0.08)-0.1),0.035,0.035,0.035,stl);}}
    if(v.crane){const yy=Math.min(v.crane.y,v.eave-1),a=half-inn-cd-0.35,p=(aa:number,b:number,y0:number):P3=>{const [x,z]=L(aa,b);return [x,y0,z];};for(const s of [-1,1]){S.ibeam(p(s*a,-run/2+0.5,yy),p(s*a,run/2-0.5,yy),0.2,0.45,0.45,{...stl,c:4},true);for(let i=0;i<=nb;i++){const b=Math.min(run/2-0.6,Math.max(-run/2+0.6,-run/2+i*bay));S.bar(p(s*(a+0.35),b,yy-0.62),p(s*(a-0.1),b,yy-0.52),0.18,0.3,0.18,stl);}}
      const b=-run*0.12;for(const e of [-0.55,0.55])S.ibeam(p(-a,b+e,yy+0.62),p(a,b+e,yy+0.62),0.24,0.62,0.62,{m:MAT.STEEL,c:3,in:1},true);const t=p(a*0.25,b,yy+0.72);S.box(t[0]-0.7,t[1],t[2]-0.7,t[0]+0.7,t[1]+0.5,t[2]+0.7,{m:MAT.STEEL,c:4,in:1});}
  }else{const nx=Math.max(1,Math.round(w/6.5)),nz=Math.max(1,Math.round(d/6.5)),fl=Math.max(1,v.floors||1),fh=v.eave/fl;const co:Paint={m:MAT.CONCRETE,c:0,s:seed,in:1};
    for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){const x=-w/2+inn+0.25+(w-2*inn-0.5)*i/nx,z=-d/2+inn+0.25+(d-2*inn-0.5)*k/nz;S.box(x-0.25,0,z-0.25,x+0.25,v.eave-0.22,z+0.25,co);}
    for(let j=1;j<=fl;j++){const y=j*fh-0.22;for(let i=0;i<=nx;i++){const x=-w/2+inn+0.25+(w-2*inn-0.5)*i/nx;S.box(x-0.15,y-0.5,-d/2+inn,x+0.15,y,d/2-inn,co);}for(let k=0;k<=nz;k++){const z=-d/2+inn+0.25+(d-2*inn-0.5)*k/nz;S.box(-w/2+inn,y-0.5,z-0.15,w/2-inn,y,z+0.15,co);}if(j<fl)S.box(-w/2+inn,y,-d/2+inn,w/2-inn,y+0.22,d/2-inn,co);}
  }
  // floor and apron
  S.quad([-w/2+T,0.03,d/2-T],[w/2-T,0.03,d/2-T],[w/2-T,0.03,-d/2+T],[-w/2+T,0.03,-d/2+T],{m:v.inside?.floor==='epoxy'?MAT.EPOXY:MAT.YARD,c:v.inside?.color??0,s:seed,in:1},[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]);
  return {shell:S,roofLight:K,door:D,main,bays:nb,bay};
}
