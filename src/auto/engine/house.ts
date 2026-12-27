// The «تصور معماري توضيحي»: a modern Sadat City house worked out from the plot's own front and depth (set-backs, floors, bays), with
// real openings in thick walls. One mesh, one material; uBuild 0..1 raises it like a building site: slabs and columns, walls, finishes.
import * as THREE from 'three';
import {PLOT, PLOT_PTS, FACE_ROT, META, CORNER} from '../mapAuto';
import {dress} from './atmos';
import {SKIN, surface} from './skin';
type Box=[number,number,number,number,number,number]; // x0,y0,z0,x1,y1,z1  (x along the front, z toward the street)
const PLASTER=0,STONE=1,WOOD=2,GLASS=3,CONC=4,METAL=5,GRASS=6,PAVE=7,HEDGE=8,RAIL=9;
const cos=Math.cos(FACE_ROT),sin=Math.sin(FACE_ROT);
export const toWorld=(x:number,z:number):[number,number]=>[PLOT.cx+x*cos+z*sin,PLOT.cz-x*sin+z*cos];
const inPlot=(x:number,z:number)=>{const [wx,wz]=toWorld(x,z);let c=false;for(let i=0,j=PLOT_PTS.length-1;i<PLOT_PTS.length;j=i++){const [xi,zi]=PLOT_PTS[i],[xj,zj]=PLOT_PTS[j];if((zi>wz)!==(zj>wz)&&wx<(xj-xi)*(wz-zi)/(zj-zi)+xi)c=!c;}return c;};
// the land the house can use: the plot's own front x depth when it is a rectangle, else the largest rectangle that fits in the real
// outline (triangles, cut corners). x, z = its middle
export const SITE=(()=>{const W=META.front||20,D=META.depth||20;
  const ok=(x:number,z:number,w:number,d:number)=>[[-1,-1],[1,-1],[1,1],[-1,1],[0,1],[0,-1],[1,0],[-1,0]].every(([a,b])=>inPlot(x+a*w*0.4925,z+b*d*0.4925));
  for(let k=0;k<4;k++){const s=Math.pow(0.97,k);if(ok(0,0,W*s,D*s))return {w:W*s,d:D*s,x:0,z:0};}
  let r={w:0,d:0,x:0,z:0},best=0;const L=Math.max(W,D)*1.5;
  for(let x=-L/2;x<=L/2;x+=L/40)for(let z=-L/2;z<=L/2;z+=L/40)if(inPlot(x,z))for(const q of [0.35,0.5,0.7,1,1.4,2,2.8]){ // q = width / depth
    let lo=0,hi=L;for(let i=0;i<9;i++){const m=(lo+hi)/2;if(ok(x,z,m*Math.sqrt(q),m/Math.sqrt(q)))lo=m;else hi=m;}
    const w=lo*Math.sqrt(q),d=lo/Math.sqrt(q),v=Math.min(w,30)*Math.min(d,30)*Math.min(1,w/7)*Math.min(1,d/7);if(v>best){best=v;r={w,d,x,z};}}
  return best?r:{w:W*0.4,d:D*0.4,x:0,z:0};})();
export const HOUSE=(()=>{
  const {w:W,d:D}=SITE;const side=W>26?3.5:W>16?2:W>11?1:0.4,front=Math.min(5,Math.max(1.6,D*0.19)),back=Math.min(4,Math.max(0.7,D*0.09));
  const small=W*D<110?0.4:1,w=Math.min(19,W-2*side),d=Math.min(15,D-(front+back)*small),floors=w*d>170?2:3,fh=3.35;
  const z1=SITE.z+D/2-front*small,z0=z1-d;return {w,d,x0:SITE.x-w/2,x1:SITE.x+w/2,z0,z1,floors,fh,h:floors*fh+0.3+1.0};})();

export function houseGeometry(){
  const P:number[]=[],N:number[]=[],A:number[]=[];
  const box=(b:Box,mat:number,t:number)=>{const [x0,y0,z0,x1,y1,z1]=b;if(x1-x0<0.005||y1-y0<0.005||z1-z0<0.005)return;
    const f=(q:number[][],n:number[])=>{for(const i of [0,1,2,0,2,3]){P.push(q[i][0]+SITE.x,q[i][1],q[i][2]+SITE.z);N.push(...n);A.push(mat,t,y0,y1);}};
    f([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]);f([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]);f([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]);f([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]);
    f([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0]);if(y0>0.3)f([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0]);};
  const TH=0.3;
  // a wall with real openings: u along the wall, the pane stands 0.2 m behind the outer face
  type Op={u0:number;u1:number;y0:number;y1:number;mull?:number;door?:boolean};
  const wall=(dir:'z'|'x',at:number,out:1|-1,u0:number,u1:number,y0:number,y1:number,ops:Op[],mat:number,t:number)=>{
    const put=(a:number,b:number,c:number,e:number,off0:number,off1:number,m:number,tt:number)=>{const p=at-out*off0,q=at-out*off1;const lo=Math.min(p,q),hi=Math.max(p,q);dir==='z'?box([a,c,lo,b,e,hi],m,tt):box([lo,c,a,hi,e,b],m,tt);};
    const us=[...new Set([u0,u1,...ops.flatMap(o=>[o.u0,o.u1])])].sort((a,b)=>a-b);
    for(let i=0;i<us.length-1;i++){const a=us[i],b=us[i+1];const o=ops.find(q=>q.u0<=a+1e-6&&q.u1>=b-1e-6);if(!o)put(a,b,y0,y1,0,TH,mat,t);else{put(a,b,y0,o.y0,0,TH,mat,t);put(a,b,o.y1,y1,0,TH,mat,t);}}
    for(const o of ops){const g=t+0.2;put(o.u0,o.u1,o.y0,o.y1,0.20,0.24,o.door?WOOD:GLASS,g);const n=o.door?0:o.mull??Math.max(1,Math.round((o.u1-o.u0)/1.15));
      for(let i=0;i<=n;i++){const u=o.u0+(o.u1-o.u0)*i/Math.max(1,n);put(Math.max(o.u0,u-0.03),Math.min(o.u1,u+0.03),o.y0,o.y1,0.13,0.21,METAL,g);}
      put(o.u0,o.u1,o.y0,o.y0+0.06,0.13,0.21,METAL,g);put(o.u0,o.u1,o.y1-0.06,o.y1,0.13,0.21,METAL,g);if(o.y0>0.5+Math.floor(o.y0/HOUSE.fh)*HOUSE.fh)put(o.u0-0.08,o.u1+0.08,o.y0-0.07,o.y0,-0.07,0.2,CONC,g);}
  };
  const {w,d,floors,fh}=HOUSE,G=0.3,x0=HOUSE.x0-SITE.x,x1=HOUSE.x1-SITE.x,z0=HOUSE.z0-SITE.z,z1=HOUSE.z1-SITE.z; // everything below is measured from the middle of the site
  // which side the solid stone volume stands on: away from the corner, so the open terraces look at the crossing
  let sgn=-1;if(CORNER){const dx=(CORNER.x-PLOT.cx)*cos-(CORNER.z-PLOT.cz)*sin;sgn=dx>0?-1:1;}
  const X=(u:number)=>sgn<0?x0+u*w:x1-u*w; // u = 0 at the stone side
  const span=(a:number,b:number):[number,number]=>{const p=X(a),q=X(b);return [Math.min(p,q),Math.max(p,q)];};
  const sw=Math.min(0.40,Math.max(0.30,4.6/w)),proj=Math.min(0.9,d*0.1),top=G+floors*fh;
  // site: paving, lawn, hedge, low wall
  const S=SITE,s=0.12;box([-S.w/2+s,0.02,-S.d/2+s,S.w/2-s,0.2,S.d/2-s],PAVE,0);
  const lawn=span(0.58,1);if(S.d/2-z1>1.4)box([lawn[0],0.2,z1+0.5,lawn[1],0.27,S.d/2-0.55],GRASS,0.72);if(S.w/2-x1>1.2)for(const e of [-1,1])box([Math.min(e*(x1+0.35),e*(S.w/2-0.4)),0.2,z0,Math.max(e*(x1+0.35),e*(S.w/2-0.4)),0.27,z1],GRASS,0.72);
  const fw=0.18,FH=0.95,ex=S.w/2-s,ez=S.d/2-s,door=span(sw+0.02,sw+0.02+Math.min(0.2,2.2/w));
  box([-ex,0.2,-ez,ex,FH+0.7,-ez+fw],PLASTER,0.66);for(const e of [-1,1])box([Math.min(e*ex,e*(ex-fw)),0.2,-ez,Math.max(e*ex,e*(ex-fw)),FH,ez],PLASTER,0.66);
  box([-ex,0.2,ez-fw,door[0]-0.3,FH,ez],PLASTER,0.66);box([door[1]+0.3,0.2,ez-fw,ex,FH,ez],PLASTER,0.66);if(ez-z1>1.6){box([-ex+0.3,0.2,ez-fw-0.55,door[0]-0.4,FH+0.35,ez-fw],HEDGE,0.84);box([door[1]+0.4,0.2,ez-fw-0.55,ex-0.3,FH+0.35,ez-fw],HEDGE,0.84);}
  // the frame: footings, columns, slabs, floor after floor
  const nx=Math.max(2,Math.round(w/4.2)),nz=Math.max(1,Math.round(d/4.4));
  for(let j=0;j<floors;j++){const y=G+j*fh,t=0.03+j*0.40/floors;for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){const cx=x0+0.32+(w-0.64)*i/nx,cz=z0+0.32+(d-0.64)*k/nz;box([cx-0.17,j?y:0.1,cz-0.17,cx+0.17,y+fh-0.22,cz+0.17],CONC,t);}
    box([x0+0.06,y+fh-0.24,z0+0.06,x1-0.06,y+fh,z1-0.06],CONC,t+0.24/floors);}
  box([x0+0.02,0.1,z0+0.02,x1-0.02,G,z1-0.02],CONC,0);
  // walls
  const W0=0.46,ST=(j:number)=>W0+j*0.05;const sx=span(0,sw),rx=span(sw,1);
  const mid=(a:[number,number],k:number,hw:number):[number,number]=>{const c=a[0]+(a[1]-a[0])*k;return [c-hw,c+hw];};
  for(let j=0;j<floors;j++){const y=G+j*fh,t=ST(j),yt=y+fh;
    // stone volume, a little in front of the rest: tall narrow windows
    const n=2,ops:Op[]=[];for(let i=0;i<n;i++){const [a,b]=mid(sx,(i+0.5)/n*0.8+0.1,Math.min(0.62,(sx[1]-sx[0])*0.15));ops.push({u0:a,u1:b,y0:y+(j?0.45:0.85),y1:y+2.65,mull:1});}
    wall('z',z1+proj,1,sx[0],sx[1],y,yt,ops,STONE,t+0.02);
    for(const e of [0,1])box([e?sx[1]-TH:sx[0],y,z1-0.02,e?sx[1]:sx[0]+TH,yt,z1+proj-TH],STONE,t+0.02);
    // open side: wide glazing behind terraces; the entrance beside the stone
    const o:Op[]=[];const rl=rx[1]-rx[0];
    if(j===0){const [a,b]=span(sw+0.02,sw+0.02+Math.min(0.13,1.5/w));o.push({u0:a,u1:b,y0:y,y1:y+2.5,door:true});const [c,e]=span(sw+0.08+Math.min(0.13,1.5/w),0.94);if(e-c>1.4)o.push({u0:c,u1:e,y0:y+0.35,y1:y+2.6});}
    else{const [a,b]=span(sw+0.05,sw+0.05+(1-sw)*0.62),[c,e]=span(sw+0.05+(1-sw)*0.70,0.95);o.push({u0:a,u1:b,y0:y+0.04,y1:y+2.6});if(e-c>0.7&&rl>5)o.push({u0:c,u1:e,y0:y+0.9,y1:y+2.6,mull:1});}
    wall('z',z1,1,rx[0],rx[1],y,yt,o,PLASTER,t);
    // sides and back
    for(const e of [-1,1] as const){const n2=Math.max(1,Math.round(d/3.6)),q:Op[]=[];for(let i=0;i<n2;i++){const c=z0+d*(i+0.5)/n2;const big=(i+j)%2===0;q.push({u0:c-(big?0.85:0.5),u1:c+(big?0.85:0.5),y0:y+(big?0.75:1.1),y1:y+2.6,mull:big?2:1});}wall('x',e>0?x1:x0,e,z0+TH,z1-TH,y,yt,q,PLASTER,t+0.01);}
    {const n2=Math.max(2,Math.round(w/4)),q:Op[]=[];for(let i=0;i<n2;i++){const c=x0+w*(i+0.5)/n2;q.push({u0:c-0.6,u1:c+0.6,y0:y+1,y1:y+2.6,mull:1});}wall('z',z0,-1,x0,x1,y,yt,q,PLASTER,t);}
    // terrace: thin slab, wooden ceiling, glass rail with a metal top
    if(j>0){const D=Math.min(1.5,Math.max(1.0,proj+0.55)),[a,b]=span(sw,1);const t2=0.72+j*0.02;box([a,y-0.24,z1,b,y,z1+D],PLASTER,t2);box([a+0.1,y-0.27,z1,b-0.1,y-0.24,z1+D-0.1],WOOD,t2);
      box([a+0.04,y+0.02,z1+D-0.07,b-0.04,y+0.98,z1+D-0.05],RAIL,t2+0.06);box([a+0.02,y+0.98,z1+D-0.09,b-0.02,y+1.03,z1+D-0.03],METAL,t2+0.06);const free=sgn<0?b-0.06:a+0.04;box([free,y+0.02,z1,free+0.02,y+0.98,z1+D-0.07],RAIL,t2+0.06);box([free-0.02,y+0.98,z1,free+0.04,y+1.03,z1+D-0.03],METAL,t2+0.06);}
  }
  // wooden fins from the entrance to the roof, tying the two volumes together
  {const [a,b]=span(sw+0.002,sw+0.03+Math.min(0.02,0.3/w));for(let x=a+0.05;x<b;x+=0.2)box([x,G+fh,z1+0.06,x+0.08,top+0.7,z1+0.3],WOOD,0.80);}
  // canopy over the door, roof edge, stair room, pergola
  {const [a,b]=span(sw,sw+Math.min(0.26,2.6/w));box([a,G+2.62,z1,b,G+2.78,z1+1.35],METAL,0.78);}
  box([x0-0.02,top,z0-0.02,x1+0.02,top+0.02,z1+0.02],CONC,0.6);
  for(const [q,m] of [[[rx[0],top,z1-0.2,rx[1],top+0.95,z1],PLASTER],[[x0,top,z0,x1,top+0.95,z0+0.2],PLASTER],[[x0,top,z0,x0+0.2,top+0.95,z1],PLASTER],[[x1-0.2,top,z0,x1,top+0.95,z1],PLASTER],[[sx[0],top,z1+proj-0.25,sx[1],top+1.35,z1+proj],STONE],[[sx[0],top,z1-0.2,sx[0]+0.25,top+1.35,z1+proj-0.25],STONE],[[sx[1]-0.25,top,z1-0.2,sx[1],top+1.35,z1+proj-0.25],STONE],[[rx[0],top+0.95,z1-0.24,rx[1],top+1.0,z1+0.04],METAL]] as [Box,number][])box(q,m,0.68);
  {const [a,b]=span(0.08,Math.min(0.42,0.08+3.6/w));box([a,top,z0+0.5,b,top+2.7,z0+0.5+Math.min(3.4,d*0.42)],PLASTER,0.72);}
  {const [a,b]=span(0.56,0.97),pz0=Math.max(z0+0.6,z1-Math.min(3.6,d*0.5)),pz1=z1-0.35;for(const x of [a,b-0.14])for(const z of [pz0,pz1-0.14])box([x,top,z,x+0.14,top+2.5,z+0.14],METAL,0.84);
    for(const z of [pz0,pz1-0.14])box([a,top+2.5,z,b,top+2.66,z+0.14],METAL,0.86);for(let x=a+0.1;x<b-0.05;x+=0.34)box([x,top+2.66,pz0-0.15,x+0.08,top+2.8,pz1+0.15],WOOD,0.88);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('aH',new THREE.Float32BufferAttribute(A,4));return g;
}
export const HU={uBuild:{value:1}};
const VERT='float hk=clamp((uBuild-aH.y)/0.11,0.0,1.0); hk=1.0-pow(1.0-hk,2.5); transformed.y=mix(aH.z,transformed.y,hk); if(hk<=0.0) transformed=vec3(0.0,-3.0,0.0);';
export const houseMaterial=()=>dress(new THREE.MeshLambertMaterial({color:'#fff'}),'house',{uniforms:HU,vertHead:'attribute vec4 aH; varying float vM; varying vec3 vO; uniform float uBuild;',vert:'vM=aH.x; vO=position; '+VERT,
  head:'varying float vM; varying vec3 vO;',frag:surface(`float m=floor(vM+0.5); vec3 an=abs(vWn); vec2 q=an.y>0.5?vO.xz:vec2(abs(normalize(vWn).y)>0.5?vO.x:(vO.x+vO.z),vO.y); float px=max(fwidth(vO.y),length(fwidth(vO.xz)));
    vec4 a=texture2D(uNz,q*0.09+0.2), b=texture2D(uNz,q*0.75), c=texture2D(uNz,q*2.7); vec3 k;
    if(m<0.5) k=vec3(0.70,0.655,0.575)*(0.92+0.14*a.g)*(0.965+0.07*c.b);
    else if(m<1.5){ float r=floor(q.y/0.30); vec2 t=vec2(q.x/0.62+0.5*mod(r,2.0)+h1(vec2(r,3.0))*0.3,q.y/0.30); vec2 e=abs(fract(t)-0.5); float j=max(smoothstep(0.5-0.022-px,0.5-0.012,e.x),smoothstep(0.5-0.045-px*2.0,0.5-0.025,e.y))*(1.0-smoothstep(0.05,0.16,px)); k=vec3(0.50,0.395,0.27)*(0.80+0.36*h1(floor(t)))*(0.85+0.3*b.b); k*=1.0-0.45*j; }
    else if(m<2.5) k=vec3(0.29,0.155,0.075)*(0.72+0.6*texture2D(uNz,vec2(q.x*3.0,q.y*0.35)).g);
    else if(m<3.5){ vec3 rf=reflect(V,vWn); float vn=max(-dot(V,vWn),0.0); float fz=0.07+0.93*pow(1.0-vn,5.0); k=vec3(0.03,0.034,0.038); float rm=h1(floor(vec2(q.x/1.7,q.y/3.35))+3.0);
      float fy=fract((vO.y-0.3)/3.35); vec3 inn=mix(vec3(0.030,0.027,0.024),vec3(0.16,0.115,0.070),rm*0.6)*(0.45+0.9*fy)*(0.8+0.25*sin(q.x*38.0)*step(0.5,rm)); glowK+=inn*(1.0-fz)*0.9+skyCol(rf)*fz+uSunCol*pow(max(dot(rf,uSun),0.0),700.0)*2.0+vec3(1.0,0.62,0.30)*(0.10+0.95*uLamp)*(0.35+0.65*rm)*(1.0-fz); sunK=0.3; }
    else if(m<4.5) k=vec3(0.40,0.385,0.36)*(0.80+0.34*a.g)*(0.92+0.16*c.g);
    else if(m<5.5) k=vec3(0.055,0.052,0.05);
    else if(m<6.5) k=mix(vec3(0.075,0.125,0.030),vec3(0.13,0.185,0.05),b.g)*(0.65+0.7*c.b);
    else if(m<7.5){ vec2 t=vO.xz/0.6; vec2 e=abs(fract(t)-0.5); k=vec3(0.52,0.47,0.40)*(0.90+0.16*h1(floor(t)))*(1.0-0.3*smoothstep(0.485-px,0.495,max(e.x,e.y))*(1.0-smoothstep(0.08,0.25,px))); }
    else if(m>8.5){ vec3 rf=reflect(V,vWn); float fz=0.12+0.88*pow(1.0-max(-dot(V,vWn),0.0),4.0); k=vec3(0.09,0.105,0.10)*(0.8+0.5*fract(vO.y/3.35)); glowK+=skyCol(rf)*fz*0.5; aoK=0.8; sunK=0.5; }
    else k=mix(vec3(0.045,0.075,0.022),vec3(0.11,0.15,0.045),b.g)*(0.55+0.8*c.b);
    diffuseColor.rgb=k; if(vWn.y<-0.5) aoK=0.55; else if(m<4.5) aoK=mix(0.62,1.0,smoothstep(0.0,1.8,vO.y));`,SKIN.house)});
export const houseDepth=()=>{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.customProgramCacheKey=()=>'aqo-house-depth';m.onBeforeCompile=s=>{Object.assign(s.uniforms,HU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aH; uniform float uBuild;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+VERT);};return m;};
