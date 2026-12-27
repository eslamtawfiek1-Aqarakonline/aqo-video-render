import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame, Easing, staticFile, delayRender, continueRender} from 'remotion';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fontJson from 'three/examples/fonts/helvetiker_bold.typeface.json';
import {ZONE, TREES, PLOT, PLOT_PTS, FRONT_MID, FACE, FACE_ROT, DISTRICT, LANDMARKS, BUILDINGS, R, META, NEAR, ROAD_LINES, INTRO, CORNER, GARDEN, ROUTE} from './mapAuto';
import {radialTexture, labelTexture as labelTex0, pinTexture} from '../textures';
import {T, clamp, camAt, lineProgress, svcPhase, slotAt, INTRO_O, sizeAt, PF} from './timelineAuto';
const VILLAS:any[]=[];
import {HEAD, svcStart, svcLen} from './timelineAuto';
import {Zone} from './Zone';
import {ACTIVE, directedLight} from './director';
import {LK, CLASSIC, LENS, lensFov} from './look';
import {styledBuildings, styledTrees, clip} from './lookScene';
import {V2, CINEMA} from './engine/switch';
import {World} from './engine/World';
import {Birds} from './engine/birds';
import {PlotMarks} from './engine/marks';
import {SUN_AZ, NUM_W} from './engine/cinema';
import {houseGrow, realR} from './engine/stages';
import {numberMaterial, carMaterial, carGeometry} from './engine/number';
const V0=new THREE.Vector3();
import type {Still} from './stills';
const HEADX=HEAD[0], HEADZ=HEAD[1];
const SE=FACE;
const labelTexture=(o:Parameters<typeof labelTex0>[0])=>labelTex0({...o,theme:LK.label});
const BL=LK.glow?THREE.AdditiveBlending:THREE.NormalBlending; // light effects vanish on a light background
const GL=(o:number)=>o*LK.glow1;
const vec=(c:string)=>{const k=new THREE.Color(c).convertLinearToSRGB();return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`;}; // shader colour, as written
const VS:[number,number,number]=[Math.min(1.6,Math.max(0.5,(META.front||20)/20)),1,Math.min(1.8,Math.max(0.5,(META.depth||35)/35))];

// route plot -> main road (Islam, Dec 17: always shown as a moving light / car): a lit trail that grows behind the car
export const ROUTE_A=T.junction+(CINEMA?Math.round(0.4*(T.routes-T.junction)):6), // cinema: once the camera has risen above the house
   ROUTE_B=T.routes+30;
export const routeP=(f:number)=>clamp(f,ROUTE_A,ROUTE_B,Easing.inOut(Easing.sin));
// area number: falls from the sky and lands on the plot (impact = flash + soft hit + light dust)
export const DROP_AT=T.numbers, LAND=T.numbers+18;
const rng=(seed:number)=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const font=new FontLoader().parse(fontJson as any);

function loadTex(name:string){const h=delayRender('tex '+name);const t=new THREE.TextureLoader().load(staticFile(name),()=>continueRender(h),undefined,()=>continueRender(h));
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
const texFar=CLASSIC&&!V2?loadTex('auto/night_far.jpg'):null, texNear=CLASSIC&&!V2?loadTex('auto/night_near.jpg'):null; // other styles have no night map
const dayFar=V2?null:loadTex('auto/day_far.jpg'), dayNear=V2?null:loadTex('auto/day_near.jpg'); // the new engine draws the ground itself
const PHOTO_TEX=LANDMARKS.map((l:any)=>l.photo&&!l.photo_card?loadTex(l.photo):null); // «ملف القطعة» photos are flat cards (VideoAuto) // load before the first frame
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const duskClassic=(f:number)=>clamp(f,T.junction-90,T.routes,Easing.inOut(Easing.sin));
const introNight=(f:number)=>INTRO==='night'&&!CINEMA?1-clamp(f,T.plotIn-70,T.plotIn+10,Easing.inOut(Easing.sin)):0;
const nightClassic=(f:number)=>Math.max(clamp(f,T.junction-10,T.routes+40,Easing.inOut(Easing.sin)),INTRO==='night'&&!CINEMA?1-clamp(f,T.plotIn-70,T.plotIn+10,Easing.inOut(Easing.sin)):0);
// the director's light (نهار/ساعة ذهبية/غروب/ليل) replaces the classic day->night; the night intro still opens at night
export const dusk=(f:number)=>!CLASSIC&&!V2?0:ACTIVE?Math.max(directedLight(f).D,introNight(f)):duskClassic(f);
export const night=(f:number)=>!CLASSIC&&!V2?0:ACTIVE?Math.max(directedLight(f).N,introNight(f)):nightClassic(f);
// night intro: city lights switch on in a wave that travels with the camera toward the plot
export const revealR=(f:number)=>INTRO==='night'&&!CINEMA&&f<T.plotIn+20?lerp(1250,3600,clamp(f,0,T.plotIn-30,Easing.inOut(Easing.quad))):1e7; // the first frame already shows a lit city (it is the cover picture too)
function nightMat(map:THREE.Texture){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false, // depth is tested: this ground layer is drawn after the buildings and used to wipe them out at night
  uniforms:{map:{value:map},uOp:{value:0},uB:{value:1.5},uO:{value:new THREE.Vector2(INTRO_O[0],INTRO_O[1])},uR:{value:1e7}},
  vertexShader:'varying vec2 vUv; varying vec3 vW; void main(){vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'uniform sampler2D map; uniform float uOp; uniform float uB; uniform vec2 uO; uniform float uR; varying vec2 vUv; varying vec3 vW; void main(){ vec3 c=texture2D(map,vUv).rgb; float d=distance(vW.xz,uO); float lit=1.0-smoothstep(uR-160.0,uR,d); float edge=(1.0-smoothstep(0.0,120.0,abs(d-uR+60.0)))*step(d,uR+40.0); gl_FragColor=vec4(c*mix(uB*0.55,uB,lit)+vec3(1.0,0.78,0.4)*edge*0.8, uOp);}'});}
const mixC=(a:string,b:string,c:string,d:number,n:number)=>new THREE.Color(a).lerp(new THREE.Color(b),d).lerp(new THREE.Color(c),n);

function buildingMaterial(){
  const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:0.9,metalness:0.0});
  const u={uGrow:{value:1},uNight:{value:0},uF:{value:0},uR:{value:1e7},uO:{value:new THREE.Vector2(INTRO_O[0],INTRO_O[1])}};
  m.onBeforeCompile=(s)=>{
    s.uniforms.uGrow=u.uGrow;s.uniforms.uF=u.uF;s.uniforms.uNight=u.uNight;s.uniforms.uR=u.uR;s.uniforms.uO=u.uO;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uGrow; uniform float uF; attribute float rt; attribute float bc; varying float vBC;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n float gk=clamp((uF-rt)/26.0,0.0,1.0); float c1=1.9; float gb=1.0+(c1+1.0)*pow(gk-1.0,3.0)+c1*pow(gk-1.0,2.0); transformed.y*=max(0.001,gk<=0.0?0.0:gb);')
      .replace('#include <project_vertex>','#include <project_vertex>\n vec4 wpX = modelMatrix * vec4(transformed,1.0); vWP=wpX.xyz; vWN=normalize(mat3(modelMatrix)*objectNormal); vBC=bc;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vBC; uniform float uNight; uniform float uR; uniform vec2 uO;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float wallF = 1.0-step(0.5,abs(vWN.y));
        float u = abs(vWN.z)>abs(vWN.x) ? vWP.x : vWP.z;
        float fl = vWP.y/3.2;
        vec2 cell = vec2(floor(u/3.4), floor(fl)) + floor(vWP.xz/30.0)*7.0;
        float wx = step(0.25,fract(u/3.4))*step(fract(u/3.4),0.75);
        float wy = step(0.35,fract(fl))*step(fract(fl),0.8)*step(1.0,fl);
        float trim = step(vBC,-0.5);
        float pil = step(0.93,fract(u/10.2))*wallF*0.10;
        float win = wallF*wx*wy*(1.0-trim);
        vec3 pal = vBC<0.25? vec3(0.93,0.87,0.74) : vBC<0.45? vec3(0.86,0.76,0.6) : vBC<0.6? vec3(0.84,0.66,0.52) : vBC<0.8? vec3(0.95,0.93,0.89) : vec3(0.9,0.82,0.58);
        pal = mix(pal, vec3(0.55,0.62,0.78), uNight*0.6);
        float roof = step(0.5,vWN.y);
        diffuseColor.rgb = mix(pal, vec3(0.8,0.77,0.72), roof*0.6);
        diffuseColor.rgb *= 1.0-pil;
        float gf = wallF*(1.0-step(3.6,vWP.y))*step(0.5,vBC)*(1.0-trim);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28,0.3,0.33), gf*0.7);
        float band = step(0.82,fract(fl))*step(1.0,fl)*wallF*0.12;
        diffuseColor.rgb *= (1.0-band) * mix(0.7,1.0,smoothstep(0.0,6.0,vWP.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.22,0.3,0.38),vec3(0.06,0.08,0.13),uNight), win*0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.95,0.94,0.91),vec3(0.5,0.55,0.66),uNight), trim);
        float lit = step(0.45,hh(cell))*(1.0-step(uR-60.0*hh(cell+7.0),distance(vWP.xz,uO)));
        vec3 wc = mix(vec3(1.0,0.74,0.42), vec3(0.8,0.9,1.0), step(0.7,hh(cell+3.1)));`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance += win*lit*wc*1.6*uNight + pal*0.045*uNight; // moonlight: never a pitch black box`);
  };
  return {m,u};
}

function shapeOf(pts:[number,number][]){const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],-p[1]):s.moveTo(p[0],-p[1]));s.closePath();return s;}
// shape in (x, -z) plane then rotate -90° about X so it lies on ground with y up
function flatGeo(pts:[number,number][]){const g=new THREE.ShapeGeometry(shapeOf(pts));g.rotateX(-Math.PI/2);return g;}
function extrudeGeo(pts:[number,number][],h:number){const g=new THREE.ExtrudeGeometry(shapeOf(pts),{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);return g;}


const Villa:React.FC<{f:number;a:number;b:number;D:number;N:number}>=({f,a,b,D,N})=>{
  if(f<a||f>b+15)return null;
  const g=(k:number)=>Math.max(0.001,clamp(f,a+k*10,a+k*10+30,Easing.out(Easing.back(1.2))));
  const out=1-clamp(f,b-5,b+15);
  const white='#f3efe7', wood='#9a6a43', glassE=new THREE.Color('#ffc078').multiplyScalar(0.3+D*1.2+N*1.5);
  const B=(p:[number,number,number],sz:[number,number,number],c:string,k:number,em?:THREE.Color)=>{const s=g(k)*out;return <mesh castShadow receiveShadow position={[p[0],p[1]*s,p[2]]} scale={[1,s,1]}><boxGeometry args={sz}/><meshStandardMaterial color={c} roughness={em?0.15:0.8} metalness={em?0.5:0} emissive={em||'#000'} /></mesh>;};
  return <group position={[PLOT.cx,0,PLOT.cz]} rotation-y={FACE_ROT} scale={VS}>
    {B([0,0.05,0],[19.6,0.1,34.6],'#7fae5a',0)}
    {B([-9.8,0.7,0],[0.3,1.4,35],white,0)}{B([9.8,0.7,0],[0.3,1.4,35],white,0)}{B([0,0.7,-17.4],[19.6,1.4,0.3],white,0)}
    {B([-6.5,0.7,17.4],[6.6,1.4,0.3],white,0)}{B([6.5,0.7,17.4],[6.6,1.4,0.3],white,0)}
    {B([0,0.06,13],[4,0.12,9],'#cfc6b6',0)}
    {B([0,1.9,1],[15,3.8,13],white,1)}
    {B([0,1.9,7.56],[11,2.8,0.15],'#1d2b38',2,glassE)}
    {B([0.6,5.6,2.6],[16.4,3.6,11.4],white,3)}
    {B([-3,5.6,8.36],[8,2.6,0.15],'#1d2b38',4,glassE)}
    {B([5.2,5.6,8.4],[4.6,3.6,0.25],wood,4)}
    {B([0.6,7.55,2.6],[17,0.35,12],'#e6e0d4',5)}
    {B([-3,8.6,-1],[6,1.8,5],white,5)}
    {B([-4,0.15,-11],[6,0.3,9],'#3fb5e0',6,new THREE.Color('#0a3a55'))}
  </group>;};

// ---------- «غير ملتصق»: the extra land beside the corner, dressed as a private garden ----------
// lawn with a stone border, a low hedge on the free sides, two palms, round shrubs, warm ground lights at dusk
const Garden:React.FC<{f:number;D:number;N:number;a:number}>=({f,D,N,a})=>{
  const g=useMemo(()=>{
    if(GARDEN.length<4)return null;
    const cx=GARDEN.reduce((s,p)=>s+p[0],0)/4, cz=GARDEN.reduce((s,p)=>s+p[1],0)/4;
    const shrink=(k:number)=>GARDEN.map(p=>[cx+(p[0]-cx)*k,cz+(p[1]-cz)*k] as [number,number]);
    const stone=flatGeo(GARDEN as any), lawn=flatGeo(shrink(0.84) as any);
    // lawn texture: mowing stripes
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d')!;
    for(let i=0;i<8;i++){x.fillStyle=i%2?'#6fae4f':'#5f9e44';x.fillRect(i*16,0,16,128);}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(0.25,0.25);t.colorSpace=THREE.SRGBColorSpace;
    const hedges:{p:[number,number,number];l:number;r:number}[]=[];const lights:[number,number][]=[];
    [[1,2],[2,3],[3,0]].forEach(([i,j])=>{const A=GARDEN[i],B=GARDEN[j];const l=Math.hypot(B[0]-A[0],B[1]-A[1]);
      hedges.push({p:[(A[0]+B[0])/2,0.55,(A[1]+B[1])/2],l,r:-Math.atan2(B[1]-A[1],B[0]-A[0])});
      for(let s=1.5;s<l-1;s+=3.2){const u=s/l;const px=A[0]+(B[0]-A[0])*u, pz=A[1]+(B[1]-A[1])*u;lights.push([cx+(px-cx)*0.9,cz+(pz-cz)*0.9]);}});
    const inset=(i:number,k:number)=>[cx+(GARDEN[i][0]-cx)*k,cz+(GARDEN[i][1]-cz)*k] as [number,number];
    const palms=[inset(2,0.62),inset(3,0.62)], shrubs=[inset(1,0.55),[cx,cz] as [number,number],inset(0,0.55)];
    return {stone,lawn,lawnMat:new THREE.MeshStandardMaterial({map:t,roughness:0.95}),hedges,lights,palms,shrubs,c:[cx,cz]};},[]);
  if(!g||f<a)return null;
  const grow=(k:number)=>Math.max(0.001,clamp(f,a+k*8,a+k*8+26,Easing.out(Easing.back(1.5))));
  const lawnIn=clamp(f,a,a+30,Easing.out(Easing.cubic));
  const lit=Math.max(D,N);
  return <group>
    <mesh geometry={g.stone} position={[0,0.1,0]} receiveShadow><meshStandardMaterial color="#d8cdb8" roughness={0.9} transparent opacity={lawnIn}/></mesh>
    <mesh geometry={g.lawn} position={[0,0.18,0]} receiveShadow material={g.lawnMat} scale={[1,1,1]}/>
    {g.hedges.map((h,i)=><mesh key={'h'+i} castShadow position={[h.p[0],h.p[1]*grow(1),h.p[2]]} rotation-y={h.r} scale={[1,grow(1),1]}><boxGeometry args={[h.l,1.1,0.8]}/><meshStandardMaterial color="#2f6b2f" roughness={1}/></mesh>)}
    {g.palms.map((p,i)=><group key={'p'+i} position={[p[0],0,p[1]]} scale={grow(2+i)}>
      <mesh castShadow position={[0,3.4,0]}><cylinderGeometry args={[0.2,0.32,6.8,6]}/><meshStandardMaterial color="#8a6a48" roughness={1}/></mesh>
      {[0,1,2,3,4,5,6].map(k=><mesh key={k} castShadow position={[0,6.8,0]} rotation-y={k*Math.PI*2/7+i}><group rotation-x={0.45}><mesh position={[0,0,1.7]}><boxGeometry args={[0.55,0.12,3.4]}/><meshStandardMaterial color="#3f8a36" roughness={1}/></mesh></group></mesh>)}
    </group>)}
    {g.shrubs.map((p,i)=><mesh key={'s'+i} castShadow position={[p[0],0.9*grow(3),p[1]]} scale={grow(3)}><icosahedronGeometry args={[0.95,1]}/><meshStandardMaterial color={i===1?'#c8578a':'#4f9a3f'} roughness={1} flatShading/></mesh>)}
    {lit>0.02&&g.lights.map((p,i)=><mesh key={'l'+i} position={[p[0],0.35,p[1]]}><sphereGeometry args={[0.22,8,6]}/><meshBasicMaterial color="#ffd08a" toneMapped={false} transparent opacity={lit}/></mesh>)}
  </group>;};
// ---------- the corner: a glowing golden half circle drawn around the corner point ----------
const CornerMark:React.FC<{f:number;a:number;b:number;glow:THREE.Texture}>=({f,a,b,glow})=>{
  if(!CORNER||f<a||f>b)return null;
  const th=Math.atan2(-CORNER.dz,CORNER.dx); // ring plane angle of the outward direction
  const p=clamp(f,a,a+30,Easing.inOut(Easing.cubic)), o=1-clamp(f,b-20,b);
  const echo=((f-a)%45)/45;
  return <group position={[CORNER.x,0,CORNER.z]}>
    <mesh rotation-x={-Math.PI/2} position={[0,1.2,0]}><ringGeometry args={[6.2,7.4,64,1,th-Math.PI/2*p,Math.PI*p]}/><meshBasicMaterial color={LK.accent} toneMapped={false} transparent opacity={o} side={THREE.DoubleSide} depthWrite={false}/></mesh>
    <mesh rotation-x={-Math.PI/2} position={[0,1.1,0]}><ringGeometry args={[4.6,9.2,64,1,th-Math.PI/2*p,Math.PI*p]}/><meshBasicMaterial color="#ffb21a" toneMapped={false} transparent opacity={0.28*o} blending={BL} side={THREE.DoubleSide} depthWrite={false}/></mesh>
    {p>0.99&&<mesh rotation-x={-Math.PI/2} position={[0,1.0,0]} scale={1+echo*1.6}><ringGeometry args={[6.4,7.0,64,1,th-Math.PI/2,Math.PI]}/><meshBasicMaterial color="#ffe08a" toneMapped={false} transparent opacity={0.7*(1-echo)*o} side={THREE.DoubleSide} depthWrite={false}/></mesh>}
    <mesh rotation-x={-Math.PI/2} position={[0,1.3,0]}><planeGeometry args={[30,30]}/><meshBasicMaterial map={glow} transparent opacity={0.9*p*o} depthWrite={false} blending={BL} toneMapped={false}/></mesh>
    <mesh position={[0,4*p,0]}><cylinderGeometry args={[0.35,0.35,8*p+0.01,10]}/><meshBasicMaterial color={CLASSIC?'#fff2b0':LK.accent2} toneMapped={false} transparent opacity={0.85*o*(1-clamp(f,T.numbers-10,T.numbers)*(1-clamp(f,T.orbit-5,T.orbit+15)))}/></mesh>
  </group>;};

// labels never sit under / over the red pin: where a label goes is decided once, for the moment it is read, and stays there
const EYE=new THREE.PerspectiveCamera(52,1080/1920,1,60000), E0=new THREE.Vector3();
function labelSpot(f:number,p:[number,number,number],w:number,h:number,pinTop:number,pinH:number,pinA:number,first:[number,number]):THREE.Vector2{
  const {pos,tgt,fov}=camAt(f);EYE.fov=lensFov(fov||52);EYE.position.set(tgt[0]+(pos[0]-tgt[0])*LENS,tgt[1]+(pos[1]-tgt[1])*LENS,tgt[2]+(pos[2]-tgt[2])*LENS);
  EYE.lookAt(tgt[0],tgt[1],tgt[2]);EYE.updateMatrixWorld();EYE.updateProjectionMatrix();
  const k=EYE.projectionMatrix.elements, kx=k[0]/LENS, ky=k[5]/LENS;
  const at=(q:number[])=>{E0.set(q[0],q[1],q[2]).project(EYE);return [E0.x,E0.y];};
  const [x,y]=at(p),[px,py]=at([PLOT.cx,pinTop,PLOT.cz]);const pw=pinH*pinA*kx/2+0.03, ph=pinH*ky+0.02;
  const W=w*kx,H=h*ky;
  const cost=(c:[number,number])=>{const x0=x-c[0]*W,y0=y-c[1]*H;const ox=Math.max(0,Math.min(x0+W,px+pw)-Math.max(x0,px-pw)),oy=Math.max(0,Math.min(y0+H,py+ph)-Math.max(y0,py-0.03));
    return ox*oy*50+Math.max(0,x0+W-0.96)+Math.max(0,-0.96-x0);};
  const all:[number,number][]=[first,[0.5,-0.25],[0.5,1.3],[-0.12,0.5],[1.12,0.5],[-0.1,1.2],[1.1,1.2],[0.5,1.9]];
  let best=all[0];for(const c of all)if(cost(c)<cost(best)-1e-4)best=c;
  return new THREE.Vector2(best[0],best[1]);
}

// still = a clean picture for the AI clips: fixed moment, own camera and light, no labels or marks
export const SceneAuto:React.FC<{still?:Still}>=({still})=>{
  const frame=useCurrentFrame();const f=still?still.f:frame;
  const {camera,scene,gl}=useThree();

  const carM=useMemo(()=>V2?carMaterial():null,[]);
  const world=React.useRef<React.ComponentProps<typeof World>['s']|null>(null);
  const styled=useMemo(()=>CLASSIC||V2?null:styledBuildings([...BUILDINGS,...VILLAS]),[]);
  const bm=useMemo(()=>styled||buildingMaterial(),[]);
  const nmFar=useMemo(()=>texFar&&nightMat(texFar),[]), nmNear=useMemo(()=>texNear&&nightMat(texNear),[]);
  const clouds=useMemo(()=>{if(INTRO!=='clouds'||CINEMA)return null;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;const R1=rng(5);
    for(let i=0;i<26;i++){const x=60+R1()*136,y=70+R1()*116,r=30+R1()*50;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,0.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}
    const tex=new THREE.CanvasTexture(c);const R2=rng(9);const list:{p:[number,number,number];s:number;r:number}[]=[];
    for(let i=0;i<45;i++){const t=R2();list.push({p:[PLOT.cx-HEADX*(1100-800*t)+(R2()-0.5)*1900,1500+R2()*1000,PLOT.cz-HEADZ*(1100-800*t)+(R2()-0.5)*1900],s:380+R2()*520,r:R2()*6.28});}
    return {tex,list};},[]);
  const roadTubes=useMemo(()=>ROAD_LINES.map(L=>{const pts=L.filter((p,i)=>i===0||Math.hypot(p[0]-L[i-1][0],p[1]-L[i-1][1])>2).map(p=>new THREE.Vector3(p[0],1.6,p[1]));if(pts.length<2)return null;
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal',0.2);const len=curve.getLength();const geo=new THREE.TubeGeometry(curve,Math.min(600,Math.max(40,Math.round(len/6))),V2?0.8:2.2,6,false);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:BL,uniforms:{p:{value:0},t:{value:0},len:{value:len}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 vUv; uniform float p; uniform float t; uniform float len; void main(){ float x=vUv.x*len; float flow=0.5+0.5*sin((x-t*90.0)/14.0); '+(LK.glow?`gl_FragColor=vec4(${V2&&CLASSIC?'vec3(0.62,0.40,0.16)':CLASSIC?'vec3(0.35,0.95,0.85)':vec(LK.road)}*(0.45+0.9*flow)*p,1.0);}`:`gl_FragColor=vec4(${vec(LK.road)},(0.55+0.45*flow)*p);}`)});
    return {geo,mat};}).filter(Boolean) as {geo:THREE.BufferGeometry;mat:THREE.ShaderMaterial}[],[]);
  const route=useMemo(()=>{const pts=ROUTE.filter((p,i)=>i===0||Math.hypot(p[0]-ROUTE[i-1][0],p[1]-ROUTE[i-1][1])>1.5).map(p=>new THREE.Vector3(p[0],V2?0.32:1.8,p[1]));if(pts.length<2)return null;
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal',0.3);const len=curve.getLength();
    const geo=new THREE.TubeGeometry(curve,Math.min(500,Math.max(40,Math.round(len/3))),V2?0.5:2.6,8,false);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:BL,toneMapped:false,uniforms:{p:{value:0},t:{value:0},len:{value:len},o:{value:1}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 vUv; uniform float p; uniform float t; uniform float len; uniform float o; void main(){ if(vUv.x>p) discard; float x=vUv.x*len; float flow=0.5+0.5*sin((x+t*60.0)/9.0); float head=smoothstep(p-24.0/len,p,vUv.x); '+(CLASSIC?'vec3 c=mix(vec3(1.0,0.72,0.2),vec3(1.0,0.97,0.85),head);':`vec3 c=mix(${vec(LK.line[0])},${vec(LK.line[1])},head);`)+(LK.glow?' gl_FragColor=vec4(c*(0.5+0.7*flow+1.2*head)*o,1.0);}':' gl_FragColor=vec4(c,(0.7+0.3*flow)*o);}')});
    // a small car: body + cabin + two headlights
    const body=new THREE.BoxGeometry(2.0,1.0,4.4).translate(0,0.9,0), cab=new THREE.BoxGeometry(1.8,0.8,2.2).translate(0,1.8,-0.2);
    return {curve,len,geo,mat,car:V2?carGeometry():mergeGeometries([body,cab])!};},[]);
  const photoMats=useMemo(()=>LANDMARKS.map((l:any)=>{const tex=PHOTO_TEX[LANDMARKS.indexOf(l)];if(!tex)return null;
    return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,uniforms:{map:{value:tex},uP:{value:0},uO:{value:0}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform sampler2D map; uniform float uP; uniform float uO; varying vec2 vUv; void main(){ float yy=1.0-vUv.y; if(yy>uP) discard; vec3 c=texture2D(map,vUv).rgb; float scan=1.0-smoothstep(0.0,0.035,uP-yy); float grid=step(0.92,fract(vUv.x*24.0))+step(0.92,fract(vUv.y*18.0)); vec3 holo=vec3(0.45,0.85,1.0)*(0.35+0.4*grid); float k=smoothstep(0.75,1.0,uP); vec3 col=mix(holo+c*0.35,c,k)+vec3(1.0,0.85,0.5)*scan*1.4; float frame=step(vUv.x,0.012)+step(0.988,vUv.x)+step(vUv.y,0.012)+step(0.988,vUv.y); col=mix(col,vec3(1.0,0.8,0.25),min(1.0,frame)); gl_FragColor=vec4(col,uO);}'});}),[]);
  const buildings=useMemo(()=>{if(V2)return null as any;
    const tag=(g:THREE.BufferGeometry,c:number,rt:number)=>{g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count;g.setAttribute('bc',new THREE.Float32BufferAttribute(new Array(n).fill(c),1));g.setAttribute('rt',new THREE.Float32BufferAttribute(new Array(n).fill(rt),1));if(g.attributes.uv)g.deleteAttribute('uv');if(g.attributes.normal)g.deleteAttribute('normal');return g;};
    const gs:THREE.BufferGeometry[]=[];
    [...BUILDINGS,...VILLAS].forEach((b:any)=>{try{
      const rt=b.rt??55;gs.push(tag(extrudeGeo(b.p as any,b.h),b.c,rt));
      // white cornice around the roof + a small stair room: reads as a real Egyptian apartment block, not a plain box
      const cx=b.p.reduce((s:number,p:number[])=>s+p[0],0)/b.p.length, cz=b.p.reduce((s:number,p:number[])=>s+p[1],0)/b.p.length;
      const big=b.p.map((p:number[])=>[cx+(p[0]-cx)*1.035,cz+(p[1]-cz)*1.035]);
      gs.push(tag(extrudeGeo(big,0.55).translate(0,b.h-0.2,0),-1,rt));
      const ext=Math.max(...b.p.map((p:number[])=>Math.hypot(p[0]-cx,p[1]-cz)));
      if(ext>6&&b.h>5){const w=Math.min(4.2,ext*0.45);gs.push(tag(new THREE.BoxGeometry(w,2.7,w*0.8).translate(cx,b.h+1.35,cz),((b.c*7.3)%1)*0.99,rt+4));
        gs.push(tag(new THREE.BoxGeometry(w+0.4,0.3,w*0.8+0.4).translate(cx,b.h+2.75,cz),-1,rt+4));}
    }catch(e){}});
    const g=mergeGeometries(gs,false)!;g.computeVertexNormals();return g;},[]);
  const trees=useMemo(()=>{if(V2)return [];
    if(!CLASSIC)return styledTrees(TREES);
    const col=(g:THREE.BufferGeometry,c:string)=>{const g2=g.toNonIndexed();const cc=new THREE.Color(c);const n=g2.attributes.position.count;const a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([cc.r,cc.g,cc.b],i*3);g2.setAttribute('color',new THREE.BufferAttribute(a,3));g2.deleteAttribute('uv');return g2;};
    const trunk=col(new THREE.CylinderGeometry(0.22,0.32,3.2,5).translate(0,1.6,0),'#6b4a2f');
    const c1=col(new THREE.IcosahedronGeometry(2.3,0).scale(1,0.85,1).translate(0,4.3,0),'#4f8a3a');
    const c2=col(new THREE.IcosahedronGeometry(1.6,0).translate(0.9,5.6,0.4),'#64a046');
    const tg=mergeGeometries([trunk,c1,c2])!;tg.computeVertexNormals();
    const pt=col(new THREE.CylinderGeometry(0.22,0.35,8,5).translate(0,4,0),'#8a6a48');
    const leaves=[0,1,2,3,4,5,6].map(k=>col(new THREE.BoxGeometry(0.5,0.12,3.6).translate(0,0,1.8).rotateX(0.5).rotateY(k*Math.PI*2/7).translate(0,8,0),'#3f7d34'));
    const pg=mergeGeometries([pt,...leaves])!;pg.computeVertexNormals();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:0.95});
    const mk=(k:number,geo:THREE.BufferGeometry)=>{const L=TREES.filter(t=>t[2]===k);const im=new THREE.InstancedMesh(geo,mat,L.length);const o=new THREE.Object3D();const c=new THREE.Color();
      L.forEach((t,i)=>{o.position.set(t[0],0,-t[1]);o.rotation.y=(t[0]*13.7+t[1]*7.1)%6.28;o.scale.setScalar(t[3]);o.updateMatrix();im.setMatrixAt(i,o.matrix);const v=0.8+((t[0]*3.3+t[1]*1.7)%1+1)%1*0.4;im.setColorAt(i,c.setRGB(v,v*(0.95+0.1*((t[1]%1+1)%1)),v*0.9));});
      im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.frustumCulled=false;im.castShadow=true;return im;};
    return [mk(0,tg),mk(1,pg)];},[]);
  const villaLbl=useMemo(()=>labelTexture({title:'تصور توضيحي لفيلا على القطعة',accent:'#ffffff'}),[]);
  const cornerLbl=useMemo(()=>labelTexture({title:'ناصية',big:true}),[]);
  const gardenLbl=useMemo(()=>labelTexture({title:'مساحة إضافية كحديقة',icon:'🌿'}),[]);
  const sunTgt=useMemo(()=>new THREE.Object3D(),[]);
  const glow=useMemo(()=>CLASSIC?radialTexture('rgba(255,200,80,1)','rgba(255,140,0,0)'):radialTexture(LK.accent,LK.accent+'00'),[]);
  const dot=useMemo(()=>radialTexture('rgba(255,255,255,1)','rgba(255,255,255,0)'),[]);
  const pin=useMemo(()=>pinTexture(META.show_plot===false?'':String(META.plot),LK.pin,LK.font,LK.bold),[]);
  const lmLabels=useMemo(()=>LANDMARKS.map(l=>labelTexture({title:l.name,sub:l.km,icon:l.icon})),[]);
  const d20=useMemo(()=>labelTexture({title:`${Math.round(META.front)} م`,accent:'#ffffff'}),[]);
  const d35=useMemo(()=>labelTexture({title:`${Math.round(META.depth)} م`,accent:'#ffffff'}),[]);
  const RAWDA=DISTRICT;const rawdaGeo=useMemo(()=>RAWDA.length>2?flatGeo(RAWDA as any):null,[]);
  const rawdaLine=useMemo(()=>{if(RAWDA.length<3)return null;const pts=[...RAWDA,RAWDA[0]].map(p=>new THREE.Vector3(p[0],1.2,p[1]));return new THREE.BufferGeometry().setFromPoints(pts);},[]);
  const plotShape=useMemo(()=>shapeOf(PLOT_PTS as any),[]);
  const plotFlat=useMemo(()=>flatGeo(PLOT_PTS as any),[]);

  // label places (see labelSpot)
  const lmSpot=useMemo(()=>LANDMARKS.map((l:any,i:number)=>{const s=slotAt(i);return labelSpot(Math.round(svcStart(i)+svcLen(i)*(s.go[1]+s.hold)/2),[l.x,10,l.z],0.085*lmLabels[i].aspect,0.085,20,0.05,pin.aspect,l.key==='zone'&&ZONE?[0.5,-1.8]:[0.5,1.15]);}),[]); // the zone's label stands above its buildings
  const A=PLOT_PTS[0],Dp=PLOT_PTS[1],B=PLOT_PTS[PLOT_PTS.length-1];
  const dimAt=useMemo(()=>{const mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2,dx=mx-PLOT.cx,dz=mz-PLOT.cz,l=Math.hypot(dx,dz)||1;
    const p:[number,number,number][]=[[(A[0]+Dp[0])/2+SE[0]*4,2,(A[1]+Dp[1])/2+SE[1]*4],[mx+dx/l*4,2,mz+dz/l*4]];const at=Math.round((T.boxUp+T.numbers)/2)+8;
    return p.map((q,i)=>({p:q,spot:labelSpot(at,q,0.04*[d20,d35][i].aspect,0.04,34,0.07,pin.aspect,[0.5,0.5])}));},[]); // never under the pin
  const cornerSpot=useMemo(()=>CORNER?labelSpot(T.numbers-22,[CORNER.x+CORNER.dx*15,3,CORNER.z+CORNER.dz*15],0.05*cornerLbl.aspect,0.05,34,0.07,pin.aspect,[0.5,0]):undefined,[]);

  // 700 m² numbers
  const numGeo=useMemo(()=>{const g=new TextGeometry(String(META.area),{font,size:8,depth:3,curveSegments:6,bevelEnabled:true,bevelThickness:0.35,bevelSize:0.25,bevelSegments:2});g.computeBoundingBox();const bb=g.boundingBox!;g.translate(-(bb.max.x+bb.min.x)/2,0,-1.5);g.userData.w=bb.max.x-bb.min.x;return g;},[]);
  const mGeo=useMemo(()=>new TextGeometry('m',{font,size:4.6,depth:2.2,curveSegments:6,bevelEnabled:true,bevelThickness:0.25,bevelSize:0.2,bevelSegments:2}),[]);
  const twoGeo=useMemo(()=>new TextGeometry('2',{font,size:2.4,depth:1.5,curveSegments:6,bevelEnabled:false}),[]);
  const concrete=useMemo(()=>{const R1=rng(11);const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.fillStyle='#c9c2b5';g.fillRect(0,0,256,256);for(let i=0;i<5000;i++){const v=150+R1()*90;g.fillStyle=`rgba(${v},${v-4},${v-10},0.35)`;g.fillRect(R1()*256,R1()*256,1+R1()*2,1+R1()*2);}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(0.15,0.15);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:0.95});},[]);
  const numMat=useMemo(()=>LK.number?new THREE.MeshStandardMaterial({color:LK.number,roughness:0.7,emissive:LK.number,emissiveIntensity:0.45}):V2?numberMaterial():concrete,[]);
  const dust=useMemo(()=>{const R1=rng(22);const N=500;const p=new Float32Array(N*3);const v:number[][]=[];for(let i=0;i<N;i++){const a=R1()*Math.PI*2,s=2+R1()*9;v.push([Math.cos(a)*s,1+R1()*4,Math.sin(a)*s]);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));return {g,v,N};},[]);
  const dustTex=useMemo(()=>radialTexture('rgba(205,180,140,0.9)','rgba(205,180,140,0)'),[]);
  const routes=useMemo(()=>LANDMARKS.map(l=>{const a=new THREE.Vector3(PLOT.cx,14,PLOT.cz),b=new THREE.Vector3(l.x,18,l.z);const d=a.distanceTo(b);
    const mid=a.clone().lerp(b,0.5);mid.y=Math.min(d*0.14,260);const curve=new THREE.QuadraticBezierCurve3(a,mid,b);
    const geo=new THREE.TubeGeometry(curve,160,Math.min(5,Math.max(2.2,d*0.0035))*(CINEMA?0.28:V2?0.45:1),8,false);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:BL,uniforms:{p:{value:0},len:{value:d}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 vUv; uniform float p; uniform float len; void main(){ if(vUv.x>p) discard; float dash=step(0.45,fract(vUv.x*len/38.0)); float head=smoothstep(p-0.06,p,vUv.x); '+(CLASSIC?'vec3 c=mix(vec3(1.0,0.78,0.25),vec3(1.0,1.0,0.9),head);':`vec3 c=mix(${vec(LK.line[0])},${vec(LK.line[1])},head);`)+(LK.glow?' gl_FragColor=vec4(c*(0.35+0.85*dash),1.0);}':' gl_FragColor=vec4(c,0.2+0.8*dash);}')});
    return {geo,mat};}),[]);
  const sky=useMemo(()=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vP; void main(){vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    uniforms:{uD:{value:0},uN:{value:0},uSun:{value:new THREE.Vector3(0,1,0)}},
    fragmentShader:`varying vec3 vP; uniform float uD; uniform float uN; uniform vec3 uSun; void main(){ float h=vP.y;
      vec3 hor=mix(mix(vec3(0.86,0.9,0.95),vec3(1.0,0.62,0.36),uD),vec3(0.16,0.14,0.26),uN);
      vec3 mid=mix(mix(vec3(0.55,0.74,0.93),vec3(0.86,0.45,0.48),uD),vec3(0.05,0.09,0.2),uN);
      vec3 top=mix(mix(vec3(0.24,0.48,0.82),vec3(0.2,0.24,0.5),uD),vec3(0.01,0.025,0.07),uN);
      vec3 c = h<0.0? hor : mix(mix(hor,mid,smoothstep(0.0,0.14,h)),top,smoothstep(0.14,0.65,h));
      float sd=max(0.0,dot(normalize(vP),normalize(uSun))); c+= (1.0-uN)*(pow(sd,900.0)*3.0+pow(sd,24.0)*0.35*mix(vec3(1.0,0.95,0.8),vec3(1.0,0.55,0.25),uD));
      gl_FragColor=vec4(c,1.0);}`}),[]);

  // ---------- per-frame ----------
  const {pos,tgt,fov}:{pos:number[];tgt:number[];fov?:number}=still?still.cam:camAt(f);
  const cam=camera as THREE.PerspectiveCamera;
  // longer lens: same framing from further back; buildings and trees are cut where the original camera stood, so nothing in between hides the plot
  const d0=Math.hypot(pos[0]-tgt[0],pos[1]-tgt[1],pos[2]-tgt[2]), extra=(LENS-1)*d0;
  camera.position.set(tgt[0]+(pos[0]-tgt[0])*LENS,tgt[1]+(pos[1]-tgt[1])*LENS,tgt[2]+(pos[2]-tgt[2])*LENS);camera.lookAt(tgt[0],tgt[1],tgt[2]);
  cam.far=14000*LENS;cam.near=1+extra*0.5;clip.normal.set(tgt[0]-pos[0],tgt[1]-pos[1],tgt[2]-pos[2]).normalize();clip.constant=-clip.normal.dot(V0.set(pos[0],pos[1],pos[2]));gl.localClippingEnabled=!CLASSIC&&!V2;cam.fov=lensFov(fov||52);cam.updateProjectionMatrix();
  const D=still?still.D:dusk(f), N=still?still.N:night(f);
  if(V2){/* World sets the air, the sun and the exposure */}
  else if(!CLASSIC)scene.fog=new THREE.Fog(LK.fog,extra+2200,extra+9000);
  else scene.fog=new THREE.Fog(mixC('#cfdcea','#e9a985','#141a30',D,N),1800+600*N+(INTRO==='night'&&f<T.plotIn?2600:0),9000-1500*N+(INTRO==='night'&&f<T.plotIn?4000:0));
  if(!V2){gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.0+0.25*N;if(!CLASSIC)gl.toneMapping=THREE.NoToneMapping; // drawn colours stay as chosen
  gl.shadowMap.enabled=!LK.unlit;gl.shadowMap.type=THREE.PCFSoftShadowMap;}
  bm.u.uNight.value=N;const rR=revealR(f);bm.u.uR.value=rR;
  [nmFar,nmNear].forEach(m=>{if(!m)return;m.uniforms.uOp.value=N;m.uniforms.uR.value=rR;m.uniforms.uB.value=INTRO==='night'&&f<T.plotIn?4.2:1.5;});
  roadTubes.forEach(r=>{r.mat.uniforms.t.value=f/30;r.mat.uniforms.p.value=clamp(f,T.junction-10,T.junction+30)*(1-clamp(f,T.routes+20,T.routes+60));});
  const sunA=lerp(Math.PI/4,Math.PI*0.97,D); const sunEl=lerp(0.9,0.1,D);
  const sunDir=new THREE.Vector3(Math.cos(sunA)*Math.cos(sunEl),Math.sin(sunEl),Math.sin(sunA)*Math.cos(sunEl));
  sky.uniforms.uD.value=D;sky.uniforms.uN.value=N;sky.uniforms.uSun.value.copy(sunDir);
  const sunI=lerp(lerp(2.6,1.6,D),0.0,N);

  const mapIn=CLASSIC?clamp(f,0,50):1;
  bm.u.uGrow.value=1;bm.u.uF.value=f;
  const rawdaO=clamp(f,T.rawda,T.rawda+30)*(1-clamp(f,T.plotIn-20,T.plotIn+10));

  const boxH=12*clamp(f,T.boxUp,T.boxUp+40,Easing.out(Easing.back(1.4)));
  const boxO=still?1:f<T.numbers?1:f<T.orbit-20?0.25:f<T.junction?0.12:1;
  const ring=clamp(f,T.plotIn-10,T.plotIn+30)*(1-clamp(f,T.boxUp+20,T.boxUp+50));
  const pulse=(f%30)/30;
  // the number falls (gravity) from 46 m and lands at LAND with a small settle bounce, then sinks away at the orbit
  const fall=clamp(f,DROP_AT,LAND,Easing.in(Easing.quad));const settle=f>LAND?Math.max(0,Math.sin((f-LAND)/7*Math.PI))*Math.exp(-(f-LAND)/6)*1.6:0;
  const nOut=clamp(f,T.orbit-10,T.orbit+20);
  const numY=46*(1-fall)+settle-nOut*15;
  const shake=0; // no tremor when the area number lands (factory rule: no shake in any video)
  const dp=dust.g.attributes.position as THREE.BufferAttribute;const dt=Math.max(0,(f-LAND)/30);
  dust.v.forEach((v,i)=>{dp.setXYZ(i,PLOT.cx+v[0]*dt*1.6,Math.max(0.3,v[1]*dt*1.5-0.6*dt*dt*2),PLOT.cz+v[2]*dt*1.6);});dp.needsUpdate=true;
  const dustO=f<LAND?0:Math.max(0,1-(f-LAND)/70)*0.55; // light dust: the voice-over runs over this part
  if(route){route.mat.uniforms.p.value=routeP(f);route.mat.uniforms.t.value=f/30;route.mat.uniforms.o.value=1-clamp(f,T.routes+50,T.routes+80);}
  // lengths are written on the plot's edges while it is seen from above; once the area number stands on the plot they would cover it (the card says them then)
  const dimO=clamp(f,T.boxUp+25,T.boxUp+40)*(1-clamp(f,T.numbers-14,T.numbers-4));
  routes.forEach((r,i)=>{r.mat.uniforms.p.value=f<T.routes?0:lineProgress(f,i);});
  const jO=clamp(f,T.junction+30,T.junction+50)*(1-clamp(f,T.routes,T.routes+20));
  const sprite=(key:string,p:[number,number,number],lab:{tex:THREE.Texture;aspect:number},sc:number,o:number,center?:THREE.Vector2)=>!still&&o>0.001&&<sprite renderOrder={20} key={key} position={p} center={center||new THREE.Vector2(0.5,0.5)} scale={[sc*lab.aspect/LENS,sc/LENS,1]}><spriteMaterial fog={false} map={lab.tex} sizeAttenuation={false} depthTest={false} transparent opacity={o} toneMapped={false}/></sprite>;

  // facade arrow points SE from frontage midpoint
  const arrowRot=Math.atan2(SE[0],SE[1]);
  const fmid:[number,number,number]=[FRONT_MID[0]+SE[0]*6,1.3,FRONT_MID[1]+SE[1]*6];
  if(V2){// the house goes up while the camera travels, and leaves the land clear again for the map part
    const grow=still?(still.villa?1:0):houseGrow(f);const plan=CINEMA&&!still?1-clamp(f,T.plotIn-6,T.plotIn+4):0; // opening: the plan becomes the city, from the plot outward
    world.current={light:{D:CINEMA?D:D*0.86,N,az:SUN_AZ},pos:[camera.position.x,camera.position.y,camera.position.z],tgt,rise:CINEMA||still?0:1,plan,planR:210+3400*Math.pow(clamp(f,14,T.plotIn-8,(x)=>x),2.1),house:grow,real:still?0:realR(f)};}
  const deco=V2?0.3:1; // rings, beams and pools of light stay in the background of the new picture
  return <>
    {V2&&world.current&&<World f={f} s={world.current}/>}
    {V2&&!still&&<PlotMarks f={f}/>}
    {CINEMA&&!still&&<Birds f={f} camera={camera}/>}
    {!V2&&<>
    {CLASSIC?<mesh scale={11000} renderOrder={-10}><sphereGeometry args={[1,32,16]}/><primitive object={sky} attach="material"/></mesh>
      :<color attach="background" args={[LK.sky[0]]}/>}
    <primitive object={sunTgt} position={[PLOT.cx,0,PLOT.cz]}/>
    <hemisphereLight args={CLASSIC?[mixC('#cfe0ff','#ffc9a0','#8fa8ff',D,N),mixC('#b9a27c','#7a5a50','#141420',D,N),lerp(1.1,0.7,N)]:['#ffffff','#e4d9c6',2.1]}/>
    <directionalLight position={[PLOT.cx+sunDir.x*800,sunDir.y*800,PLOT.cz+sunDir.z*800]} target={sunTgt} intensity={CLASSIC?sunI:1.35} color={mixC('#fff3e0','#ffa060','#ffffff',D,0)} castShadow={sunI>0.05}
      shadow-mapSize={[2048,2048]} shadow-camera-left={-450} shadow-camera-right={450} shadow-camera-top={450} shadow-camera-bottom={-450} shadow-camera-near={10} shadow-camera-far={2500} shadow-bias={-0.0005}/>
    <directionalLight position={[PLOT.cx-600,500,PLOT.cz+300]} intensity={0.9*N} color="#a8b8ff"/>
    <directionalLight position={[PLOT.cx+400,300,PLOT.cz-500]} intensity={0.35*N} color="#ffc98a"/>
    {/* ground: real map */}
    <mesh renderOrder={-9} rotation-x={-Math.PI/2} position={[0,-0.1,0]} receiveShadow><planeGeometry args={[2*R,2*R]}/>{LK.unlit?<meshBasicMaterial map={dayFar} toneMapped={false} depthWrite={false}/>:<meshLambertMaterial map={dayFar} color={new THREE.Color(mapIn,mapIn,mapIn)} depthWrite={false}/>}</mesh>
    <mesh renderOrder={-8} rotation-x={-Math.PI/2} position={[NEAR.x,0,NEAR.z]} receiveShadow><planeGeometry args={[2*NEAR.half,2*NEAR.half]}/>{LK.unlit?<meshBasicMaterial map={dayNear} toneMapped={false} depthWrite={false}/>:<meshLambertMaterial map={dayNear} color={new THREE.Color(mapIn,mapIn,mapIn)} depthWrite={false}/>}</mesh>
    {N>0.001&&nmFar&&<mesh renderOrder={-7} rotation-x={-Math.PI/2} position={[0,-0.1,0]} material={nmFar}><planeGeometry args={[2*R,2*R]}/></mesh>}
    {N>0.001&&nmNear&&<mesh renderOrder={-6} rotation-x={-Math.PI/2} position={[NEAR.x,0,NEAR.z]} material={nmNear}><planeGeometry args={[2*NEAR.half,2*NEAR.half]}/></mesh>}
    <mesh geometry={buildings} material={bm.m} castShadow receiveShadow/>
    </>}
    {styled?.lines&&<primitive object={styled.lines}/>}
    <group scale={[1,Math.max(0.001,clamp(f,65,145,Easing.out(Easing.back(1.3)))),1]}>{trees.map((t,i)=><primitive key={i} object={t}/>)}</group>
    {/* Rawda highlight */}
    {rawdaO>0.001&&rawdaGeo&&rawdaLine&&<>
      <mesh geometry={rawdaGeo} position={[0,0.8,0]}><meshBasicMaterial color="#fff4d6" transparent opacity={0.10*rawdaO} depthWrite={false} toneMapped={false}/></mesh>
      <line geometry={rawdaLine}><lineBasicMaterial color="#ffd66b" transparent opacity={rawdaO} toneMapped={false}/></line>
      
    </>}
    {/* lights */}
    {/* target rings */}
    {!V2&&ring>0.001&&[0,1,2].map(k=>{const s=((pulse+k/3)%1);return <mesh key={k} rotation-x={-Math.PI/2} position={[PLOT.cx,0.8,PLOT.cz]} scale={10+s*55}><ringGeometry args={[0.92,1,64]}/><meshBasicMaterial color={LK.plot.ring} transparent opacity={ring*(1-s)} depthWrite={false} toneMapped={false}/></mesh>;})}
    {/* golden box = the plot's real polygon */}
    {!V2&&boxH>0.05&&(!still||still.box)&&<group>
      <mesh rotation-x={-Math.PI/2}><extrudeGeometry args={[plotShape,{depth:boxH,bevelEnabled:false}]}/><meshBasicMaterial color={LK.plot.fill} transparent opacity={(CLASSIC?lerp(0.5,0.32,N):0.6)*boxO} depthWrite={false} toneMapped={false} blending={CLASSIC&&N>0.5?THREE.AdditiveBlending:THREE.NormalBlending}/></mesh>
      <lineSegments rotation-x={-Math.PI/2}><edgesGeometry args={[new THREE.ExtrudeGeometry(plotShape,{depth:boxH,bevelEnabled:false})]}/><lineBasicMaterial color={LK.plot.edge} toneMapped={false}/></lineSegments>
      <mesh geometry={plotFlat} position={[0,0.9,0]} renderOrder={-5}><meshBasicMaterial color={CLASSIC?'#ffc23d':LK.plot.fill} transparent opacity={0.55*(1-0.85*clamp(f,T.orbit,T.orbit+20)*(1-clamp(f,T.junction-10,T.junction+10)))} depthTest={false} toneMapped={false} depthWrite={false}/></mesh>
      <mesh rotation-x={-Math.PI/2} position={[PLOT.cx,1,PLOT.cz]}><planeGeometry args={[130,130]}/><meshBasicMaterial map={glow} transparent opacity={GL(0.65)*boxO} depthWrite={false} blending={BL} toneMapped={false}/></mesh>
      <mesh geometry={plotFlat} position={[0,((f*0.25)%1)*boxH+0.5,0]}><meshBasicMaterial color="#fff2b0" transparent opacity={0.25*boxO} depthWrite={false} blending={BL} toneMapped={false} side={THREE.DoubleSide}/></mesh>
    </group>}
    {f>T.boxUp+20&&f<T.numbers&&!CINEMA&&<sprite renderOrder={21} position={[PLOT.cx,boxH+4,PLOT.cz]} center={new THREE.Vector2(0.5,0)} scale={[0.07/LENS*pin.aspect*clamp(f,T.boxUp+20,T.boxUp+35,Easing.out(Easing.back(2))),0.07/LENS,1]}><spriteMaterial fog={false} map={pin.tex} sizeAttenuation={false} depthTest={false} toneMapped={false}/></sprite>}
    {!V2&&(!still||still.villa)&&<Villa f={f} a={T.orbit+10} b={T.junction} D={D} N={N}/>}
    {GARDEN.length>3&&(!still||still.villa)&&<Garden f={f} D={D} N={N} a={T.orbit+30*PF}/>}
    {!still&&!V2&&<CornerMark f={f} a={T.boxUp+45} b={T.routes+30} glow={glow}/>}
    {CORNER&&f>T.boxUp+60&&f<T.numbers+5&&sprite('corner',[CORNER.x+CORNER.dx*15,3,CORNER.z+CORNER.dz*15],cornerLbl,0.05,clamp(f,T.boxUp+60,T.boxUp+75)*(1-clamp(f,T.numbers-10,T.numbers+5)),cornerSpot)}
    {GARDEN.length>3&&f>T.orbit+55*PF&&f<T.junction&&sprite('garden',[(GARDEN[0][0]+GARDEN[1][0]+GARDEN[2][0]+GARDEN[3][0])/4,8,(GARDEN[0][1]+GARDEN[1][1]+GARDEN[2][1]+GARDEN[3][1])/4],gardenLbl,0.042,clamp(f,T.orbit+55*PF,T.orbit+55*PF+15)*(1-clamp(f,T.junction-15,T.junction)),new THREE.Vector2(0.5,0))}
    {(()=>{const v0=T.orbit+(CORNER?135:60)*PF;return !V2&&f>v0&&f<T.junction&&sprite('villa',[PLOT.cx,24,PLOT.cz],villaLbl,0.04,clamp(f,v0,v0+15)*(1-clamp(f,T.junction-15,T.junction)));})()}
    {/* 700 m² facing south-east (toward the road) */}
    {f>=T.numbers&&f<T.orbit+25&&<group position={[PLOT.cx+shake,numY,PLOT.cz]} rotation-y={FACE_ROT} scale={Math.min(1,(CINEMA?NUM_W:26)/(numGeo.userData.w+9))}>
      <mesh geometry={numGeo} material={numMat} position={[-3,0,0]}/>
      <mesh geometry={mGeo} material={numMat} position={[numGeo.userData.w/2-3+1.4,0,-0.4]}/>
      <mesh geometry={twoGeo} material={numMat} position={[numGeo.userData.w/2-3+5.7,4.2,-0.2]}/>
    </group>}
    <points geometry={dust.g} visible={CLASSIC&&dustO>0}><pointsMaterial map={dustTex} size={6} transparent opacity={dustO} depthWrite={false}/></points>
    {f>=LAND-1&&f<LAND+24&&<mesh rotation-x={-Math.PI/2} position={[PLOT.cx,1.1,PLOT.cz]} scale={8+(f-LAND)*2.2}><ringGeometry args={[0.9,1,64]}/><meshBasicMaterial color="#fff2c8" transparent opacity={0.6*(1-(f-LAND)/24)} depthWrite={false} toneMapped={false}/></mesh>}
    {route&&f>=ROUTE_A&&f<T.routes+80&&(()=>{const p=Math.max(0.0001,routeP(f));const at=route.curve.getPointAt(Math.min(1,p));const tg=route.curve.getTangentAt(Math.min(1,p));const o=1-clamp(f,T.routes+50,T.routes+80);
      return <group>
        <mesh geometry={route.geo} material={route.mat}/>
        <group position={[at.x,0,at.z]} rotation-y={Math.atan2(tg.x,tg.z)}>
          {V2&&carM?<mesh geometry={route.car} material={carM} castShadow={false}/>:<mesh geometry={route.car}><meshStandardMaterial color="#f4f1ea" emissive="#ffd36b" emissiveIntensity={0.35+0.65*N} roughness={0.4} metalness={0.3} transparent opacity={o}/></mesh>}
          {!V2&&[-0.6,0.6].map(x=><mesh key={x} position={[x,0.9,2.25]}><sphereGeometry args={[0.22,8,6]}/><meshBasicMaterial color="#fffbe8" toneMapped={false} transparent opacity={o}/></mesh>)}
          <mesh rotation-x={-Math.PI/2} position={[0,0.3,7]}><planeGeometry args={[9,16]}/><meshBasicMaterial map={glow} transparent opacity={GL(0.8)*o} depthWrite={false} blending={BL} toneMapped={false}/></mesh>
        </group>
        <sprite position={[at.x,3,at.z]} scale={[0.055/LENS,0.055/LENS,1]}><spriteMaterial map={dot} fog={false} sizeAttenuation={false} depthTest={false} transparent opacity={0.95*o} toneMapped={false} color="#fff3c0"/></sprite>
      </group>;})()}
    {/* dimensions */}
    {dimAt.map((d,i)=>sprite('dim'+i,d.p,[d20,d35][i],0.04,dimO,d.spot))}
    {/* orbit: facade + road */}
    {!still&&!V2&&f>T.orbit+10&&f<T.junction+20&&<>
      <group position={[FRONT_MID[0]+SE[0]*(10+3*Math.sin(f/6)),1.6,FRONT_MID[1]+SE[1]*(10+3*Math.sin(f/6))]} rotation-y={Math.atan2(SE[0],SE[1])} scale={clamp(f,T.orbit+5,T.orbit+25,Easing.out(Easing.back(2)))}>
        <mesh rotation-x={-Math.PI/2} position={[0,0,4]}><planeGeometry args={[6,12]}/><meshBasicMaterial color={LK.plot.arrow} toneMapped={false} side={THREE.DoubleSide}/></mesh>
        <mesh rotation-x={-Math.PI/2} position={[0,0.05,14]}><shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-8,0),new THREE.Vector2(8,0),new THREE.Vector2(0,-11)])]}/><meshBasicMaterial color={LK.plot.arrow} toneMapped={false} side={THREE.DoubleSide}/></mesh>
        <mesh rotation-x={-Math.PI/2} position={[0,-0.05,8]}><planeGeometry args={[30,34]}/><meshBasicMaterial map={glow} transparent opacity={0.8} depthWrite={false} blending={BL} toneMapped={false}/></mesh>
      </group>
    </>}
    {clouds&&f<150&&clouds.list.map((c,i)=><sprite key={'c'+i} position={c.p} scale={[c.s,c.s*0.62,1]}><spriteMaterial map={clouds.tex} transparent opacity={0.6*(1-clamp(f,100,140))} depthWrite={false} fog={false} rotation={c.r}/></sprite>)}
    {roadTubes.map((r,i)=>r.mat.uniforms.p.value>0.001&&<mesh key={'rd'+i} geometry={r.geo} material={r.mat}/>)}
    {f>=T.routes&&photoMats.map((m,i)=>{if(!m)return null;const l=LANDMARKS[i];const ph=svcPhase(f,i);if(ph<slotAt(i).go[1]-0.04||ph>1.05)return null;
      m.uniforms.uP.value=clamp(ph,slotAt(i).go[1]-0.03,slotAt(i).go[1]+0.12,Easing.inOut(Easing.cubic));m.uniforms.uO.value=1-clamp(ph,0.95,1.04);
      const hgt=sizeAt(i).h*0.3, wid=hgt*(l.photo_ar||1.4);
      return <mesh key={'ph'+i} material={m} position={[l.x,hgt*0.5+4,l.z]} quaternion={camera.quaternion.clone()}><planeGeometry args={[wid,hgt]}/></mesh>;})}
    {!still&&<Zone f={f} N={N} face={Math.atan2(-HEADX,-HEADZ)}/>}
    {/* routes + landmarks */}
    {f>=T.routes&&routes.map((r,i)=>{const l=LANDMARKS[i];const ph=svcPhase(f,i);const o=clamp(ph,slotAt(i).go[1]-0.06,slotAt(i).go[1]+0.04,Easing.out(Easing.cubic));
      const mine=ph>=slotAt(i).go[1]-0.06&&ph<1.02;const lo=mine?o*(1-clamp(ph,slotAt(i).hold,slotAt(i).hold+0.06)):0; /* gone before the camera leaves: it used to slide over the logo */const pop=0.085*(0.6+0.4*clamp(ph,slotAt(i).go[1]-0.04,slotAt(i).go[1]+0.06,Easing.out(Easing.back(2.2))));
      const ring=((f%40)/40);return <group key={i}>
      <mesh geometry={r.geo} material={r.mat}/>
      {!CINEMA&&<mesh position={[l.x,60,l.z]}><cylinderGeometry args={V2?[0.6,1.6,120,12,1,true]:[6,10,120,16,1,true]}/><meshBasicMaterial color={CLASSIC?'#ffd36b':LK.accent} transparent opacity={0.35*deco*(CLASSIC?1:0.6)*o} depthWrite={false} blending={BL} side={THREE.DoubleSide} toneMapped={false}/></mesh>}
      <mesh rotation-x={-Math.PI/2} position={[l.x,1.5,l.z]}><planeGeometry args={[220,220]}/><meshBasicMaterial map={glow} transparent opacity={GL(0.8)*deco*o} depthWrite={false} blending={BL} toneMapped={false}/></mesh>
      {mine&&<mesh rotation-x={-Math.PI/2} position={[l.x,2,l.z]} scale={20+ring*60}><ringGeometry args={[0.9,1,64]}/><meshBasicMaterial color={CLASSIC?'#ffd36b':LK.accent} transparent opacity={lo*(1-ring)} depthWrite={false} toneMapped={false}/></mesh>}
      {sprite('lm'+i,[l.x,10,l.z],lmLabels[i],pop,lo,lmSpot[i])}
    </group>;})}
    {f>=T.junction+(V2?34:-10)&&!(CINEMA&&f>T.overview+50)&&<sprite renderOrder={21} position={[PLOT.cx,boxH+4,PLOT.cz]} center={new THREE.Vector2(0.5,0)} scale={[0.05/LENS*pin.aspect,0.05/LENS,1]}><spriteMaterial fog={false} map={pin.tex} sizeAttenuation={false} depthTest={false} toneMapped={false} transparent opacity={CINEMA?1-clamp(f,T.overview+25,T.overview+50):1}/></sprite>}
  </>;
};
