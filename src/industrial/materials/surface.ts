// The industrial materials, all in one shader so a wall, a roof and a floor agree about light and air. Every pattern is measured in
// metres (aU), at its true size: a sheet has a rib every 20 cm, a block is 40 x 20 cm, a shutter slat 9 cm. When a rib becomes smaller
// than a pixel it fades into its average, so nothing shimmers. The seed makes two buildings of the same material differ a little.
import * as THREE from 'three';
import {dress, U} from '../../auto/engine/atmos';
import {FACE_ROT} from '../../auto/mapAuto';
// shared by every industrial mesh. uCut: how far the cladding has arrived along the depth (metres, local z). uHall: size of the hall the camera is in
export const IU={uCut:{value:1e4},uCutOn:{value:0},uHall:{value:new THREE.Vector4(20,40,7,9)},uHallAt:{value:new THREE.Vector3(0,0,0)},uBay:{value:new THREE.Vector4(6,1,0,0)},uDoor:{value:new THREE.Vector4(0,4.5,4.5,0)},uIn:{value:0},uRot:{value:new THREE.Vector2(Math.cos(FACE_ROT),Math.sin(FACE_ROT))}};
const COLORS=`vec3 paint(float c){ // painted sheet, walls and steel. 0 warm white, 1 sand, 2 light grey, 3 amber, 4 graphite, 5 block, 6 steel blue, 7 beige
  return c<0.5?vec3(0.66,0.64,0.59):c<1.5?vec3(0.56,0.48,0.37):c<2.5?vec3(0.44,0.46,0.47):c<3.5?vec3(0.62,0.33,0.07):c<4.5?vec3(0.040,0.052,0.062):c<5.5?vec3(0.50,0.45,0.38):c<6.5?vec3(0.115,0.165,0.205):vec3(0.60,0.53,0.43); }`;
const HEAD=`varying vec4 vM; varying vec2 vU; varying vec3 vO; uniform float uCut; uniform float uCutOn; uniform vec4 uHall; uniform vec3 uHallAt; uniform vec4 uBay; uniform vec4 uDoor; uniform float uIn; uniform vec2 uRot;
vec3 Nw=vec3(0.0,1.0,0.0); float specK=0.0; float roK=0.6;
${COLORS}
float rib(float x,float p,float w){ x=fract(x/p); return smoothstep(0.5-w,0.5,x)*(1.0-smoothstep(0.5,0.5+w,x)); }
// light that comes in through the roof sheets above a place: brighter under each one, evener near the floor
float roofLight(vec3 o){ float a=uBay.z>0.5?o.x-uHallAt.x:o.z-uHallAt.z; float w=cos(6.2832*(a/uBay.x+0.5*uBay.w)); float h=clamp(o.y/uHall.z,0.0,1.0); return uBay.y*(0.62+(0.10+0.30*h*h)*-w)+(1.0-uBay.y)*0.16; }
float doorLight(vec3 o){ vec3 d=vec3(o.x-uDoor.x,(o.y-uDoor.z*0.5)*0.7,uHallAt.z+uHall.y*0.5-o.z); return uDoor.w*uDoor.y*uDoor.z/(6.0+dot(d,d))*1.1; }
`;
const FRAG=`
  float m=floor(vM.x+0.5), sd=vM.y, fl=floor(vM.z+0.5), ins=mod(fl,2.0), isSkin=step(1.5,fl), ci=vM.w; vec2 q=vU; vec2 dx=dFdx(q),dy=dFdy(q); float px=max(length(dx),length(dy));
  if(uCutOn>0.5&&isSkin>0.5&&vO.z<uCut) discard;
  Nw=normalize(vWn); vec3 px3=dFdx(vW),py3=dFdy(vW); vec3 Tu=px3*dy.y-py3*dx.y, Tv=py3*dx.x-px3*dy.x; float dt=dx.x*dy.y-dx.y*dy.x; Tu=normalize(Tu*sign(dt)+1e-7); Tv=normalize(Tv*sign(dt)+1e-7);
  vec4 a=texture2D(uNz,q*0.045+sd*7.0), b=texture2D(uNz,q*0.31+sd*3.0), c=texture2D(uNz,q*1.7); vec3 k=vec3(0.5); float refl=0.0, f0=0.04; vec3 glow=vec3(0.0); float ao=1.0;
  if(m<0.5){ // cast concrete: soft clouds, the lines of the forms every 1.2 m
    k=mix(vec3(0.36,0.355,0.34),vec3(0.46,0.445,0.415),ci*0.6)*(0.80+0.34*a.g)*(0.92+0.16*c.b); float j=max(rib(q.y+0.6,1.2,0.012),rib(q.x,2.4,0.006)); k*=1.0-0.28*j*(1.0-smoothstep(0.02,0.10,px)); roK=0.85; }
  else if(m<1.5){ // block wall
    float r=floor(q.y/0.20); vec2 t=vec2(q.x/0.40+0.5*mod(r,2.0),q.y/0.20); vec2 e=abs(fract(t)-0.5); float j=max(smoothstep(0.5-0.030,0.5-0.012,e.x),smoothstep(0.5-0.060,0.5-0.025,e.y))*(1.0-smoothstep(0.02,0.09,px)); k=paint(ci)*(0.86+0.24*h1(floor(t)+sd)*(1.0-smoothstep(0.05,0.3,px)))*(0.86+0.24*b.g); k*=1.0-0.30*j; roK=0.9; }
  else if(m<2.5||(m>2.5&&m<3.5)){ // ribbed sheet: walls (ribs upright) and roof (ribs run down the slope)
    float pt=m<2.5?0.20:0.25; float x=fract(q.x/pt); float s=smoothstep(0.24,0.30,x)*(1.0-smoothstep(0.38,0.44,x))-smoothstep(0.62,0.68,x)*(1.0-smoothstep(0.76,0.82,x)); float f=1.0-smoothstep(0.022,0.075,px); Nw=normalize(Nw-Tu*s*0.62*f);
    k=(ins>0.5?vec3(0.60,0.60,0.575):paint(ci)*(m>2.5?0.92:1.0))*(0.93+0.12*a.r)*(0.97+0.06*b.g); k*=1.0-0.13*f*smoothstep(0.42,0.5,abs(x-0.5)*0.9+0.05)-0.05*(1.0-f);
    float lap=rib(q.x+sd,1.0,0.018)*(1.0-smoothstep(0.02,0.12,px)); k*=1.0-0.22*lap; float sc=(1.0-ins)*rib(q.y+0.3,1.7,0.014)*step(0.44,x)*step(x,0.56)*(1.0-smoothstep(0.010,0.03,px)); k*=1.0-0.45*sc;
    if(ins<0.5){ float dust=m>2.5?0.30*smoothstep(0.35,0.75,a.g):0.24*(1.0-smoothstep(0.0,2.6,vO.y))*(0.5+b.r); k=mix(k,vec3(0.44,0.37,0.27),dust); if(m<2.5) k*=1.0-0.10*smoothstep(0.55,0.8,texture2D(uNz,vec2(q.x*0.7,q.y*0.05)).g); }
    roK=0.42; specK=0.5; f0=0.05; refl=0.30; }
  else if(m<4.5){ // translucent roof sheet
    if(ins>0.5){ glow=(uAmb*0.78+uSunCol*max(uSun.y,0.0)*0.62)*(0.88+0.2*b.g)*(1.0-0.30*rib(q.x,0.25,0.12)*(1.0-smoothstep(0.03,0.1,px))); k=vec3(0.0); } else { k=vec3(0.47,0.53,0.55)*(0.9+0.2*b.g); refl=0.7; roK=0.3; specK=0.8; } }
  else if(m<5.5){ float sp=h1(floor(q*vec2(26.0,26.0)+c.rg*2.5)); k=vec3(0.33,0.345,0.355)*(0.86+0.20*sp*(1.0-smoothstep(0.02,0.08,px)))*(0.9+0.2*b.g); refl=0.55; f0=0.35; roK=0.38; specK=1.0; }
  else if(m<6.5){ k=(ci>0.5&&ci<1.5?vec3(0.30,0.325,0.34):paint(ci))*(0.90+0.16*b.g); refl=0.35; f0=0.05; roK=0.40; specK=0.6; }
  else if(m<7.5){ float room=h1(floor(q/vec2(3.0,3.4))+sd); k=vec3(0.0); glow=mix(vec3(0.012,0.015,0.018),vec3(0.07,0.062,0.048),room*0.5)*(ins>0.5?0.0:1.0); refl=1.7; f0=0.11; roK=0.05; if(ins>0.5){ glow=(uAmb*0.62+uHaze*0.5); refl=0.0; } }
  else if(m<8.5){ // epoxy: one poured surface, joints at the columns, a little wear where people walk
    k=(ci<0.5?vec3(0.235,0.255,0.265):paint(ci)*0.6)*(0.92+0.14*a.g)*(0.97+0.06*c.g); float j=max(rib(q.x,6.0,0.0012),rib(q.y,6.0,0.0012)); k*=1.0-0.35*j*(1.0-smoothstep(0.01,0.06,px)); refl=1.0; f0=0.05; roK=0.14+0.16*smoothstep(0.4,0.8,a.r); specK=1.4; Nw=normalize(Nw+vec3(a.g-0.5,0.0,a.r-0.5)*0.012); }
  else if(m<9.5){ float y=fract(q.y/0.09); float f=1.0-smoothstep(0.010,0.035,px); Nw=normalize(Nw-Tv*(y-0.5)*1.05*f); k=vec3(0.44,0.455,0.46)*(0.90+0.14*a.g)*(1.0-0.35*f*smoothstep(0.86,0.98,y)); k*=1.0-0.35*(1.0-smoothstep(0.10,0.13,q.y)); refl=0.35; f0=0.10; roK=0.38; specK=0.8; }
  else if(m<10.5){ k=vec3(0.020,0.020,0.021); roK=0.9; }
  else if(m<11.5){ // power-floated slab, cut every 4 m
    k=mix(vec3(0.345,0.335,0.31),vec3(0.43,0.415,0.38),ci*0.5)*(0.80+0.30*a.g)*(0.90+0.20*c.b); float j=max(rib(q.x,4.0,0.003),rib(q.y,4.0,0.003)); k*=1.0-0.42*j*(1.0-smoothstep(0.02,0.16,px)); k*=1.0-0.14*smoothstep(0.62,0.85,b.r); refl=ins*0.45; roK=0.45; specK=0.4*ins; if(ins<0.5) k=mix(k,vec3(0.44,0.36,0.25),0.22*smoothstep(0.45,0.8,a.r)); }
  else if(m<12.5){ k=(ins>0.5?vec3(0.58,0.57,0.54):paint(ci))*(0.90+0.16*a.g)*(0.96+0.08*c.b); if(ins<0.5) k*=1.0-0.06*smoothstep(0.50,0.85,texture2D(uNz,vec2(q.x*0.16,q.y*0.05)+sd).r)-0.10*(1.0-smoothstep(0.0,0.7,vO.y))*b.g; roK=0.9; }
  else if(m<13.5){ // the volume only: a plain model, never a facade
    float g=max(rib(q.x,1.0*5.0,0.004),rib(q.y,5.0*0.7,0.006))*(1.0-smoothstep(0.1,0.5,px)); k=vec3(0.60,0.585,0.55)*(1.0-0.30*g); roK=0.8; float e=pow(1.0-abs(dot(V,Nw)),3.0); glow+=vec3(0.62,0.33,0.09)*e*0.25; }
  else k=vec3(0.24,0.14,0.075)*(0.7+0.6*texture2D(uNz,vec2(q.x*0.3,q.y*3.0)).g);
  vec3 R=reflect(V,Nw); float fr=f0+(1.0-f0)*pow(1.0-max(-dot(V,Nw),0.0),5.0);
  if(ins<0.5){ ao=mix(0.60,1.0,smoothstep(0.0,2.4,vO.y)); if(Nw.y<-0.5) ao*=0.55; glow+=skyCol(R)*refl*fr*mix(0.9,0.55,roK)*(m>6.5&&m<7.5?1.0:ao); }
  else { // inside: the light of the roof sheets and of the open door, worked out for every point; no grey fog of light from nowhere
    float L=roofLight(vO), Dr=doorLight(vO); float up=Nw.y>0.5?(m>7.5&&m<8.5?0.55:0.72):Nw.y<-0.5?0.50:0.80; vec3 day=uAmb*0.50+uSunCol*0.13; ao=0.0; float cr=1.0; if(m<2.5||m>11.5) cr=mix(0.72,1.0,smoothstep(0.0,1.5,vO.y)); vec2 ed=uHall.xy*0.5-abs(vO.xz-uHallAt.xz); if(Nw.y>0.5) cr*=mix(0.62,1.0,smoothstep(0.0,1.6,min(ed.x,ed.y)));
    glow+=k*day*(L*up*cr+Dr*(0.45+0.8*max(dot(Nw,vec3(uRot.y,0.0,uRot.x)),0.0)+0.5*max(Nw.y,0.0)));
    if(refl>0.0){ // what a polished floor or a steel face shows: roof sheets, door, walls
      vec3 rl=vec3(R.x*uRot.x-R.z*uRot.y,R.y,R.x*uRot.y+R.z*uRot.x); vec3 seen=day*0.30; float bl=roK*2.2;
      if(rl.y>0.02){ float t=(uHall.z*1.08-vO.y)/rl.y; vec3 h=vO+rl*t; vec2 lim=uHall.xy*0.5; vec2 g=abs(h.xz-uHallAt.xz); float inside=step(g.x,lim.x)*step(g.y,lim.y); float al=uBay.z>0.5?h.x-uHallAt.x:h.z-uHallAt.z, cw=(uBay.z>0.5?g.y/lim.y:g.x/lim.x); float ph=abs(fract(al/uBay.x+0.5*uBay.w)-0.5)*uBay.x; float w=0.62, s=bl*t*0.10+0.04; float on=uBay.y*(1.0-smoothstep(w-s,w+s,ph))*w/(w+s*0.6)*smoothstep(0.10,0.16+s*0.1,cw)*(1.0-smoothstep(0.84,0.90+s*0.1,cw)); seen=mix(seen,(uAmb*0.78+uSunCol*max(uSun.y,0.0)*0.62)*0.95,on*inside); }
      if(rl.z>0.02){ float t=(uHallAt.z+uHall.y*0.5-vO.z)/rl.z; vec3 h=vO+rl*t; float s=0.10+bl*t*0.10; float on=(1.0-smoothstep(uDoor.y*0.5-s,uDoor.y*0.5+s,abs(h.x-uDoor.x)))*(1.0-smoothstep(uDoor.z-s,uDoor.z+s,h.y)); seen=mix(seen,uHaze*1.15+uAmb*0.4,on*uDoor.w); }
      glow+=seen*refl*mix(min(fr*1.7+0.05,0.55),1.0,m>4.5&&m<5.5?0.35:0.0); } }
  diffuseColor.rgb=k; aoK=ao; sunK=smoothstep(0.0,0.04,dot(normalize(vWn),uSun)); glowK+=glow; // a rib never catches a sun that stands behind its own sheet
  if(uCutOn>0.5&&isSkin>0.5){ float e=vO.z-uCut; glowK+=vec3(1.0,0.52,0.14)*1.5*(1.0-smoothstep(0.04+px*0.5,0.12+px*1.5,e)); } // the edge that uncovers the building
`;
const VH='attribute vec4 aM; attribute vec2 aU; varying vec4 vM; varying vec2 vU; varying vec3 vO; ';
export function surface(name='solid',o:THREE.MeshLambertMaterialParameters={}){
  const m=dress(new THREE.MeshLambertMaterial({color:'#fff',...o}),'ind-'+name,{uniforms:IU,vertHead:VH,vert:'vM=aM; vU=aU; vO=position;',head:HEAD,frag:FRAG});
  const first=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{first.call(m,s,r);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*Nw);')
      // the shine of the sun, kept out of the shade by the light that three.js has already shadowed
      .replace('totalEmissiveRadiance+=glowK;',`totalEmissiveRadiance+=glowK; if(specK>0.0){ vec3 Hh=normalize(uSun-V); float nh=max(dot(Nw,Hh),0.0), nl=max(dot(Nw,uSun),0.0); float al=roK*roK, d2=nh*nh*(al*al-1.0)+1.0; float D=al*al/(3.1416*d2*d2+1e-5); float sh=nl>0.01?clamp(dot(reflectedLight.directDiffuse,vec3(1.0))/(dot(diffuseColor.rgb*uSunCol,vec3(1.0))*nl*0.3183+1e-4),0.0,1.0):0.0; totalEmissiveRadiance+=uSunCol*min(D*0.04*nl,2.5)*specK*sh; }`);};
  return m;
}
export function depth(){const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});m.customProgramCacheKey=()=>'aqo-ind-depth';m.onBeforeCompile=s=>{Object.assign(s.uniforms,IU);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aM; varying vec2 vZ;').replace('#include <begin_vertex>','#include <begin_vertex>\n vZ=vec2(position.z,step(1.5,floor(aM.z+0.5)));');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vZ; uniform float uCut; uniform float uCutOn;').replace('void main() {','void main() { if(uCutOn>0.5&&vZ.y>0.5&&vZ.x<uCut) discard;');};return m;}
void U;
