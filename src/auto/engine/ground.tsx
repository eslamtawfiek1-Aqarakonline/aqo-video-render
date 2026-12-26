// The ground, drawn from distances (scripts/plot/env_maps.py): asphalt, curb, pavement tiles, sand, parcel lines and gardens stay
// sharp at any height. Close to the plot the curb is a real 15 cm step.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {NEAR, R, PLOT} from '../mapAuto';
import data from '../plot.json';
import {dress} from './atmos';
import {SKIN, surface} from './skin';
import {loadData} from './load';
import {V2} from './switch';

const near=V2?loadData('auto/env_near.png'):null, far=V2?loadData('auto/env_far.png'):null;
export const STEP=0.15; // curb height
const CURB_R=165;
export const GU={uNear:{value:near},uFar:{value:far},uC:{value:new THREE.Vector4(NEAR.x,NEAR.z,NEAR.half,R)},uPlan:{value:0},uPlanR:{value:0},uP:{value:new THREE.Vector2(PLOT.cx,PLOT.cz)}};

const HEAD=`
uniform sampler2D uNear; uniform sampler2D uFar; uniform vec4 uC; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;
// x = metres from the curb (+ land), y = metres from a parcel line, z = shade of the buildings, w = garden
vec4 field(vec2 w){ vec2 f=vec2(w.x,-w.y)/(2.0*uC.w)+0.5; vec3 b=texture2D(uFar,f).rgb*255.0; vec4 o=vec4((b.x-128.0)*0.5,b.y*0.25,0.0,b.z/255.0);
  vec2 l=vec2(w.x-uC.x,-(w.y-uC.y)); float e=max(abs(l.x),abs(l.y)); if(e<uC.z){ vec3 a=texture2D(uNear,l/(2.0*uC.z)+0.5).rgb*255.0; float k=smoothstep(uC.z,uC.z-30.0,e);
    float sd=(a.x-128.0)*0.125; if(abs(sd)>14.0) sd=mix(sd,o.x,smoothstep(14.0,15.5,abs(sd))); o.x=mix(o.x,sd,k); o.y=mix(o.y,a.y*0.0625,k); o.z=a.z/255.0*k; } return o; }
`;
const PRE=`
  vec2 w=vW.xz; vec4 F=field(w); float sd=F.x, ld=F.y; float px=max(length(dFdx(w)),length(dFdy(w)));
  #ifdef RAISED
    if(sd<0.0) discard;
  #endif
  #ifdef STREET
    if(sd>0.4) discard;
  #endif
  vec4 n0=texture2D(uNz,w*0.0031), n1=texture2D(uNz,w*0.021+0.37), n2=texture2D(uNz,w*0.17), n3=texture2D(uNz,w*0.83+0.11);
  float aa=max(px*0.8,0.015);
`;
const REAL=`
  #ifndef RAISED
  // asphalt: old and new patches, the darker band where tyres run, dust blown to the edges, fine cracks
  float d=-sd; vec3 asp=vec3(0.112,0.114,0.118)*(0.78+0.5*n1.r)*(0.90+0.24*n2.g)*(0.80+0.42*n3.b);
  vec2 tr=(vec2(2.0,3.7)-d)/0.55; tr*=tr; asp*=1.0-0.15*exp(-tr.x)-0.12*exp(-tr.y);
  float crk=smoothstep(0.020,0.0,abs(n1.g-0.5))*smoothstep(0.45,0.75,n0.g)*(1.0-smoothstep(0.05,0.35,px)); asp*=1.0-0.16*crk;
  vec3 dust=vec3(0.37,0.285,0.19); asp=mix(asp,dust,0.55*exp(-max(d,0.0)/0.40)*smoothstep(0.35,0.9,n2.r+0.3*n3.g)+0.10*n1.b*n0.r);
  asp*=1.0-0.42*exp(-max(d,0.0)*7.0);
  #endif
  #ifndef STREET
  float hi=smoothstep(0.6,2.2,px); // from high up the grain of the sand must not show as a pattern
  // land: sand with stones, wheel marks and small differences between one piece of land and the next
  vec3 snd=mix(vec3(0.375,0.290,0.195),vec3(0.520,0.425,0.305),smoothstep(0.25,0.8,n0.r*0.6+mix(n1.r,0.5,hi)*0.5)); snd*=(0.86+0.28*n2.g)*(0.88+0.24*n3.b);
  snd=mix(snd,vec3(0.285,0.225,0.155),0.22*(1.0-hi)*smoothstep(0.55,0.85,n1.g)); snd=mix(snd,vec3(0.55,0.47,0.37),0.6*smoothstep(0.80,0.93,n3.a)*(1.0-smoothstep(0.03,0.16,px)));
  float shrub=smoothstep(0.80,0.90,n1.b)*smoothstep(0.55,0.75,n0.g); snd=mix(snd,vec3(0.13,0.135,0.065),shrub*0.35*(1.0-hi));
  float pl=(1.0-smoothstep(0.12,0.17+aa*1.2,ld))*step(0.6,sd); snd=mix(snd,vec3(0.60,0.55,0.47),pl*mix(0.48,0.34,smoothstep(0.1,1.0,px)));
  // gardens
  vec3 grs=mix(vec3(0.060,0.130,0.026),vec3(0.125,0.205,0.046),n1.g*0.7+n2.r*0.5)*(0.72+0.5*n3.b); snd=mix(snd,grs,smoothstep(0.42,0.58,F.w+(n2.g-0.5)*0.25)*smoothstep(1.6,2.2,sd));
  // pavement: tiles laid along the curb, sand drifting over their back edge
  vec3 pav=vec3(0.41,0.365,0.305)*(0.84+0.32*n1.g)*(0.90+0.2*n3.b); float wide=2.55+0.35*(n2.g-0.5);
  WHEN(px<0.11&&sd>0.0&&sd<3.4){ float e=1.6; vec2 g=vec2(field(w+vec2(e,0.0)).x-field(w-vec2(e,0.0)).x,field(w+vec2(0.0,e)).x-field(w-vec2(0.0,e)).x); float an=floor(atan(g.y,g.x)/0.1309+0.5)*0.1309; g=vec2(cos(an),sin(an)); // laid straight, turning in small steps round a corner
    vec2 t=vec2(dot(w-uP,vec2(-g.y,g.x)),sd)/0.40; vec2 c=floor(t); vec2 q=abs(fract(t)-0.5); float j=smoothstep(0.5-0.045,0.5-0.015,max(q.x,q.y)); float f=1.0-smoothstep(0.03,0.11,px);
    pav*=1.0-f*0.34*j; pav*=1.0+f*0.16*(h1(c)-0.5); pav=mix(pav,vec3(0.36,0.20,0.135),f*0.42*step(1.0,c.y)*step(c.y,1.0)); }
  vec3 land=mix(pav,snd,smoothstep(wide-0.12-aa,wide+0.12+aa,sd+(n2.r-0.5)*0.9));
  vec3 crb=vec3(0.50,0.475,0.43)*(0.85+0.3*n3.g); land=mix(crb,land,smoothstep(0.20-aa*0.5,0.20+aa*0.5,sd));
  #endif
  #ifdef RAISED
    float rd=0.0; vec3 g0=land;
  #elif defined(STREET)
    float rd=1.0; vec3 g0=asp;
  #else
    float rd=smoothstep(aa*0.6,-aa*0.6,sd); vec3 g0=mix(land,asp,rd);
  #endif
  aoK=1.0-0.62*F.z; g0*=1.0-0.18*F.z; diffuseColor.rgb=g0;
  // evening: shop fronts and lamps warm the streets without showing where a lamp stands (the map does not say)
  glowK+=uLamp*vec3(1.0,0.56,0.24)*(rd*(0.12+0.08*smoothstep(0.3,0.8,n0.g))+0.055*exp(-max(sd,0.0)/3.5)*(1.0-rd)+0.10*F.z*F.z);
  // the architect's plan the opening starts from: reality spreads over it from the plot
  WHEN(uPlan>0.001){ float r=length(w-uP); float ed=uPlanR+(n1.r-0.5)*uPlanR*0.22; float on=uPlan*smoothstep(ed-aa*2.0,ed+aa*2.0+6.0,r);
    vec3 pp=vec3(0.80,0.755,0.68)*(0.965+0.07*n2.b); pp=mix(pp,vec3(0.90,0.875,0.83),rd); float ln=max(0.16,px*0.95);
    pp=mix(pp,vec3(0.50,0.42,0.33),0.75*(1.0-smoothstep(ln*0.55,ln*1.3,ld))*(1.0-rd)); pp=mix(pp,vec3(0.60,0.66,0.47),0.55*smoothstep(0.4,0.6,F.w)*(1.0-rd)); pp=mix(pp,vec3(0.13,0.12,0.12),0.9*(1.0-smoothstep(ln*0.8,ln*1.9,abs(sd))));
    vec3 lit=pp*1.30; diffuseColor.rgb*=1.0-on; glowK=mix(glowK,lit,on); float rim=exp(-abs(r-ed)/(uPlanR*0.02+1.5))*uPlan*step(8.0,uPlanR); glowK+=vec3(1.0,0.62,0.25)*0.5*rim; }
`;
const FRAG=SKIN.wrap?surface(PRE+REAL,SKIN.ground):PRE+(SKIN.ground||REAL);
export const Ground:React.FC=()=>{
  const g=useMemo(()=>{
    const base=dress(new THREE.MeshLambertMaterial({color:'#fff'}),'ground',{head:HEAD,frag:FRAG,uniforms:GU});
    const up=dress(new THREE.MeshLambertMaterial({color:'#fff'}),'ground-up',{head:'#define RAISED\n'+HEAD,frag:FRAG,uniforms:GU});
    const low=dress(new THREE.MeshLambertMaterial({color:'#fff'}),'ground-street',{head:'#define STREET\n'+HEAD,frag:FRAG,uniforms:GU});
    // the map around the square with the raised land: nothing is drawn twice
    const X=GU.uP.value.x,Z=GU.uP.value.y,q=CURB_R,ring=mergeGeometries([[-R,X-q,-R,R],[X+q,R,-R,R],[X-q,X+q,-R,Z-q],[X-q,X+q,Z+q,R]].map(([a,b,c,d])=>new THREE.PlaneGeometry(b-a,d-c).rotateX(-Math.PI/2).translate((a+b)/2,0,(c+d)/2)))!;
    // the face of the curb
    const P:number[]=[],N:number[]=[];
    for(const L of ((data as any).env?.curb||[]) as number[][][])for(let i=0;i<L.length-1;i++){const [x0,y0]=L[i],[x1,y1]=L[i+1];const z0=-y0,z1=-y1;const l=Math.hypot(x1-x0,z1-z0);if(l<0.02)continue;
      const nx=-(z1-z0)/l,nz=(x1-x0)/l;P.push(x0,0,z0,x1,0,z1,x1,STEP,z1,x0,0,z0,x1,STEP,z1,x0,STEP,z0);for(let k=0;k<6;k++)N.push(nx,0,nz);}
    const c=new THREE.BufferGeometry();c.setAttribute('position',new THREE.Float32BufferAttribute(P,3));c.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    const cm=dress(new THREE.MeshLambertMaterial({color:'#fff',side:THREE.DoubleSide}),'curb',{frag:surface('vec4 n=texture2D(uNz,vec2(vW.x+vW.z,vW.y*2.0)*0.6); diffuseColor.rgb=vec3(0.46,0.44,0.40)*(0.75+0.4*n.g)*mix(0.7,1.0,vW.y/0.15); aoK=0.8;',SKIN.curb)});
    const edge=dress(new THREE.MeshLambertMaterial({color:'#fff'}),'far-land',{frag:surface('vec4 n=texture2D(uNz,vW.xz*0.0011); diffuseColor.rgb=mix(vec3(0.375,0.290,0.195),vec3(0.520,0.425,0.305),n.r);',SKIN.land)});
    return {base,up,low,ring,c,cm,edge,step:P.length>0};},[]);
  const S=CURB_R*2;
  return <>
    <mesh geometry={g.ring} receiveShadow material={g.base} renderOrder={-11}/>
    <mesh rotation-x={-Math.PI/2} position={[GU.uP.value.x,0,GU.uP.value.y]} receiveShadow material={g.low} renderOrder={-12}><planeGeometry args={[S,S]}/></mesh>
    <mesh rotation-x={-Math.PI/2} position={[GU.uP.value.x,STEP,GU.uP.value.y]} receiveShadow material={g.up} renderOrder={-13}><planeGeometry args={[S,S]}/></mesh>
    {g.step&&<mesh geometry={g.c} material={g.cm} receiveShadow renderOrder={-14}/>}
    {/* the land goes on to the horizon */}
    <mesh rotation-x={-Math.PI/2} position={[0,-1.5,0]} renderOrder={-11} material={g.edge}><ringGeometry args={[R*0.98,R*7,48]}/></mesh>
  </>;
};
