// What is drawn on the property: the true boundary, the measured lines and the way to the main road. Amber, thin, exact. A line is
// only drawn where a number in the property file (or on the map) stands behind it; its label is written by ui/Labels.tsx at the same point.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {fatLines, Seg} from '../../auto/engine/lines';
import {PLOT_PTS, ROUTE} from '../../auto/mapAuto';
import {FILM, SC, sceneAt} from '../film';
import {C, num} from '../identity';
import {CORNERS, LAND, world, V3} from '../frame';
import {camera, MAIN, seg, HOME, onWay, rideAt} from './camera';
import {roofY} from '../assets/hall';
import type {Metric} from '../film';
export type Dim={k:string;a:V3;b:V3;text:string;segs:Seg[];scene:number;order:number};
const say=(m:Metric)=>`${m.approx?'حوالي ':''}${typeof m.v==='number'?num(m.v,m.d||0):m.v}${m.unit?' '+m.unit:''}`;
const metric=(k:string)=>FILM.dims[k];
// a measured line between two points of the property, standing `off` metres out from the thing it measures, with ticks and short extension lines
function dim(k:string,p:V3,q:V3,out:V3,off:number,text:string,scene:number,order:number,tick=0.7):Dim{const add=(v:V3,d:V3,t:number):V3=>[v[0]+d[0]*t,v[1]+d[1]*t,v[2]+d[2]*t];const W=(v:V3)=>world(v[0],v[1],v[2]);const A=add(p,out,off),B=add(q,out,off);const L=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2])||1,t:V3=[(B[0]-A[0])/L,(B[1]-A[1])/L,(B[2]-A[2])/L];
  const s=(a:V3,b:V3)=>[...W(a),...W(b)] as Seg;const tk=(v:V3)=>s([v[0]-(t[0]+out[0])*tick,v[1]-(t[1]+out[1])*tick,v[2]-(t[2]+out[2])*tick],[v[0]+(t[0]+out[0])*tick,v[1]+(t[1]+out[1])*tick,v[2]+(t[2]+out[2])*tick]);
  return {k,a:W(A),b:W(B),text,scene,order,segs:[s(A,B),s(add(p,out,0.3),add(p,out,off+tick)),s(add(q,out,0.3),add(q,out,off+tick)),tk(A),tk(B)]};}
export const DIMS:Dim[]=(()=>{const D:Dim[]=[];SC.forEach((s,i)=>{const near=(()=>{const c=camera(s.at+s.len*0.5).pos;const l=[(c[0]-HOME[0]),(c[2]-HOME[2])];const x=world(1,0,0),o=world(0,0,0);return (x[0]-o[0])*l[0]+(x[2]-o[2])*l[1]>=0?1:-1;})();
    if(s.id==='boundary'){const y=0.35,w=metric('land_front'),d=metric('land_depth');const zf=(CORNERS[0][1]+CORNERS[1][1])/2,xs=CORNERS.map(c=>c[0]),x=near>0?Math.max(...xs):Math.min(...xs),zs=CORNERS.map(c=>c[1]);const off=Math.max(2.5,LAND.w*0.05),tick=Math.max(0.6,LAND.w*0.012);
      if(w)D.push(dim('land_front',[CORNERS[0][0],y,zf],[CORNERS[1][0],y,zf],[0,0,1],off,say(w),i,0,tick));if(d)D.push(dim('land_depth',[x,y,Math.max(...zs)],[x,y,Math.min(...zs)],[near,0,0],off,say(d),i,1,tick));}
    if(s.id==='dimensions'&&MAIN){const v=MAIN,x0=v.x-v.w/2,x1=v.x+v.w/2,z1=v.z+v.d/2,z0=v.z-v.d/2,zo=Math.max(...FILM.volumes.map(q=>q.z+q.d/2)),y=0.35,xn=near>0?x1:x0,xf=near>0?x0:x1,off=Math.max(1.6,v.w*0.07),tick=Math.max(0.35,v.w*0.016);const w=metric('width'),d=metric('depth'),e=metric('eave'),r=metric('ridge');
      if(w)D.push(dim('width',[x0,y,zo],[x1,y,zo],[0,0,1],off,say(w),i,0,tick));if(d)D.push(dim('depth',[xn,y,z1],[xn,y,z0],[near,0,0],off,say(d),i,1,tick));if(e)D.push(dim('eave',[xn,0.1,z1],[xn,v.eave,z1],[near*0.707,0,0.707],off*0.75,say(e),i,2,tick));
      if(r&&v.ridge&&v.ridge>v.eave){const top=roofY(v,0,0);const q=dim('ridge',[xf,0.1,z1],[xf,top,z1],[-near,0,0],off*0.9,say(r),i,3,tick);const ro=world(v.x,top,z1+0.1);q.segs[2]=[...ro,...world(xf-near*(off*0.9+tick),top,z1+0.1)] as Seg;D.push(q);}}});return D;})();
// a line leaves before the camera starts to move to the next view
const gone=(d:Dim)=>{const s=SC[d.scene],n=SC[d.scene+1];return s.at+s.len-(n&&n.id==='interior'?52:24);};
export const dimAt=(d:Dim,f:number)=>{const s=SC[d.scene];return seg(f,s.at+16+d.order*13,s.at+42+d.order*13)*(1-seg(f,gone(d),gone(d)+14));};
const edgeY=FILM.fence?FILM.fence.h+0.16:0.30, // on top of the wall when the land has one
  EDGE:Seg[]=PLOT_PTS.map((a:number[],i:number)=>{const b=PLOT_PTS[(i+1)%PLOT_PTS.length];return [a[0],edgeY,a[1],b[0],edgeY,b[1]] as Seg;});
// the way in is drawn from the main road to the land in the scene that follows it
const way1=(R:number[][])=>R.slice(1).map((q,i)=>[R[i][0],0.5,R[i][1],q[0],0.5,q[1]] as Seg);
const WAY_IN:Seg[]=ROUTE.length>2&&SC.some(s=>s.id==='route')?way1([...ROUTE].reverse() as number[][]):[];
const WAY:Seg[]=ROUTE.length>1?ROUTE.slice(1).map((q:number[],i:number)=>[ROUTE[i][0],0.5,ROUTE[i][1],q[0],0.5,q[1]] as Seg):[];
// how much of the boundary is there: drawn in the first scene, redrawn round the land in the boundary scene, quiet or gone elsewhere
export function edgeAt(f:number){const i=sceneAt(f),s=SC[i],k=f-s.at;const on={site:1,street:1,around:1,boundary:1,access:1,route:1,dimensions:0,structure:0,facade:0,specs:FILM.volumes.length?0:1,hero:1,interior:0,photo:0,details:0}[s.id] as number;
  const first=SC.findIndex(q=>q.id==='site')===i;const p=first?seg(f,s.at+4,s.at+44):s.id==='boundary'||s.id==='hero'?seg(k,0,42):1;const prev=SC[i-1];void prev;
  return {p,o:on*(1-(SC[i+1]&&!['site','street','around','boundary','access','route','hero'].includes(SC[i+1].id)?seg(f,s.at+s.len-14,s.at+s.len):0))*(s.id==='boundary'||s.id==='hero'||first?1:seg(k,0,14))};}
// a small soft light, drawn once
function light(){const n=64,D=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot(x-31.5,y-31.5)/31.5,i=(y*n+x)*4,core=Math.max(0,1-r/0.34),glow=Math.max(0,1-r);D[i]=255;D[i+1]=Math.round(190+65*Math.min(1,core*3));D[i+2]=Math.round(96+159*Math.min(1,core*3));D[i+3]=Math.round(255*Math.min(1,Math.min(1,core*4)+0.55*glow*glow));}
  const t=new THREE.DataTexture(D,n,n);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));s.renderOrder=45;s.frustumCulled=false;return s;}
export const Marks:React.FC<{f:number}>=({f})=>{
  const o=useMemo(()=>{const mk=(segs:Seg[],px:number,m:number,color=C.amber)=>{const l=fatLines(segs,{color,px,m});const t=new THREE.Mesh(l.g,l.m);t.frustumCulled=false;t.renderOrder=40;return {t,m:l.m};};
    // a low curtain of light over the line, so the boundary is read from the air as well as from the street
    const h=Math.max(1.6,Math.min(7,LAND.w*0.055));const P:number[]=[],K:number[]=[];let len=0;const T=EDGE.reduce((s,q)=>s+Math.hypot(q[3]-q[0],q[5]-q[2]),0);for(const q of EDGE){const l=Math.hypot(q[3]-q[0],q[5]-q[2]);const a=len/T,b=(len+l)/T;P.push(q[0],0.2,q[2],q[3],0.2,q[5],q[3],h,q[5],q[0],0.2,q[2],q[3],h,q[5],q[0],h,q[2]);K.push(a,0,b,0,b,1,a,0,b,1,a,1);len+=l;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('k',new THREE.Float32BufferAttribute(K,2));
    const cm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{p:{value:1},o:{value:1},c:{value:new THREE.Color(C.amber)}},vertexShader:'attribute vec2 k; varying vec2 v; void main(){v=k; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec2 v; uniform float p; uniform float o; uniform vec3 c; void main(){ if(v.x>p) discard; gl_FragColor=vec4(c,o*0.34*(1.0-v.y)*(1.0-v.y));\n#include <colorspace_fragment>\n}'});
    const curtain=new THREE.Mesh(g,cm);curtain.frustumCulled=false;curtain.renderOrder=39;
    // a light wash over the land itself, so its size is read at once among its neighbours; only while the land is the subject
    const fg=new THREE.BufferGeometry(),fp:number[]=[];for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(PLOT_PTS.map((p:number[])=>new THREE.Vector2(p[0],p[1])),[]))for(const n of [i,j,k])fp.push(PLOT_PTS[n][0],0.24,PLOT_PTS[n][1]);fg.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));
    const fm=new THREE.MeshBasicMaterial({color:C.amber,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),fill=new THREE.Mesh(fg,fm);fill.frustumCulled=false;fill.renderOrder=38;
    return {edge:mk(EDGE,6.5,0.22),curtain,cm,fill,fm,way:WAY.length?mk(WAY,7,1.6):null,road:WAY_IN.length?mk(WAY_IN,5,2.2,C.sand):null,ride:WAY_IN.length?mk(WAY_IN,9,3.0):null,head:WAY_IN.length?light():null,dims:DIMS.map(d=>{const q=mk(d.segs,5,0.10);q.m.depthTest=d.k==='land_front'||d.k==='land_depth';return q;})};},[]);
  const e=edgeAt(f);o.edge.m.uniforms.p.value=e.p;o.edge.m.uniforms.o.value=e.o;o.edge.t.visible=e.o>0.01;o.cm.uniforms.p.value=e.p;o.cm.uniforms.o.value=e.o;o.curtain.visible=e.o>0.01;
  const wash=FILM.volumes.length?0:e.o*({site:0.20,around:0.24,access:0.16,route:0.16,boundary:0.13,street:0.05,hero:0.10} as any)[SC[sceneAt(f)].id]*(e.p>=1?1:e.p*e.p);o.fm.opacity=wash||0;o.fill.visible=wash>0.005;
  const s=SC[sceneAt(f)],way=s.id==='access'?seg(f,s.at+14,s.at+s.len*0.62):0;if(o.way){o.way.t.visible=way>0;o.way.m.uniforms.p.value=way;o.way.m.uniforms.o.value=0.95*(1-seg(f,s.at+s.len-12,s.at+s.len));}
  // the whole way lies there quietly, the part already travelled is lit, a point of light leads
  if(o.road&&o.ride&&o.head){const on=s.id==='route',k=on?(f-s.at)/s.len:0,u=rideAt(k),a=on?seg(f,s.at,s.at+14)*(1-seg(f,s.at+s.len-16,s.at+s.len-2)):0;o.road.t.visible=o.ride.t.visible=o.head.visible=a>0.01;o.road.m.uniforms.p.value=1;o.road.m.uniforms.o.value=a*0.55;o.ride.m.uniforms.p.value=u;o.ride.m.uniforms.o.value=a;
    if(on){const h=onWay(u),c=camera(f).pos,d=Math.hypot(c[0]-h[0],c[1],c[2]-h[2]);o.head.position.set(h[0],1.2,h[2]);o.head.scale.setScalar(d*0.036);(o.head.material as THREE.SpriteMaterial).opacity=a*(1-seg(u,0.985,1));}}
  o.dims.forEach((m,i)=>{const t=dimAt(DIMS[i],f),on=sceneAt(f)===DIMS[i].scene;m.t.visible=on&&t>0;m.m.uniforms.p.value=seg(f,SC[DIMS[i].scene].at+16+DIMS[i].order*13,SC[DIMS[i].scene].at+42+DIMS[i].order*13);m.m.uniforms.o.value=1-seg(f,gone(DIMS[i]),gone(DIMS[i])+14);});
  return <><primitive object={o.fill}/><primitive object={o.curtain}/><primitive object={o.edge.t}/>{o.way&&<primitive object={o.way.t}/>}{o.road&&<primitive object={o.road.t}/>}{o.ride&&<primitive object={o.ride.t}/>}{o.head&&<primitive object={o.head}/>}{o.dims.map((d,i)=><primitive key={i} object={d.t}/>)}</>;
};
