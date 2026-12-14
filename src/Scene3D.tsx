import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame, Easing, staticFile, delayRender, continueRender} from 'remotion';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fontJson from 'three/examples/fonts/helvetiker_bold.typeface.json';
import {TREES, VILLAS} from './map';
import {PLOT, PLOT_PTS, FRONT_MID, SE, NE, JUNCTION, P6869, RIYADA, RAWDA, LANDMARKS, BUILDINGS, r3, R} from './map';
import {radialTexture, labelTexture, pinTexture} from './textures';
import {T, clamp, camAt} from './timeline';

const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const rng=(seed:number)=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const font=new FontLoader().parse(fontJson as any);

function loadTex(name:string){const h=delayRender('tex '+name);const t=new THREE.TextureLoader().load(staticFile(name),()=>continueRender(h),undefined,()=>continueRender(h));
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
const texFar=loadTex('ground_far.png'), texNear=loadTex('ground_near.png');
const dayFar=loadTex('day_far.png'), dayNear=loadTex('day_near.png');
export const dusk=(f:number)=>clamp(f,820,960,Easing.inOut(Easing.sin));
export const night=(f:number)=>clamp(f,940,1060,Easing.inOut(Easing.sin));
const mixC=(a:string,b:string,c:string,d:number,n:number)=>new THREE.Color(a).lerp(new THREE.Color(b),d).lerp(new THREE.Color(c),n);

function buildingMaterial(){
  const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:0.9,metalness:0.0});
  const u={uGrow:{value:1},uNight:{value:0},uF:{value:0}};
  m.onBeforeCompile=(s)=>{
    s.uniforms.uGrow=u.uGrow;s.uniforms.uF=u.uF;s.uniforms.uNight=u.uNight;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uGrow; uniform float uF; attribute float rt; attribute float bc; varying float vBC;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n float gk=clamp((uF-rt)/26.0,0.0,1.0); float c1=1.9; float gb=1.0+(c1+1.0)*pow(gk-1.0,3.0)+c1*pow(gk-1.0,2.0); transformed.y*=max(0.001,gk<=0.0?0.0:gb);')
      .replace('#include <project_vertex>','#include <project_vertex>\n vec4 wpX = modelMatrix * vec4(transformed,1.0); vWP=wpX.xyz; vWN=normalize(mat3(modelMatrix)*objectNormal); vBC=bc;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vBC; uniform float uNight;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float wallF = 1.0-step(0.5,abs(vWN.y));
        float u = abs(vWN.z)>abs(vWN.x) ? vWP.x : vWP.z;
        float fl = vWP.y/3.2;
        vec2 cell = vec2(floor(u/3.4), floor(fl)) + floor(vWP.xz/30.0)*7.0;
        float wx = step(0.25,fract(u/3.4))*step(fract(u/3.4),0.75);
        float wy = step(0.35,fract(fl))*step(fract(fl),0.8)*step(1.0,fl);
        float win = wallF*wx*wy;
        vec3 pal = vBC<0.25? vec3(0.93,0.87,0.74) : vBC<0.45? vec3(0.86,0.76,0.6) : vBC<0.6? vec3(0.84,0.66,0.52) : vBC<0.8? vec3(0.95,0.93,0.89) : vec3(0.9,0.82,0.58);
        pal = mix(pal, vec3(0.55,0.62,0.78), uNight*0.6);
        float roof = step(0.5,vWN.y);
        diffuseColor.rgb = mix(pal, vec3(0.8,0.77,0.72), roof*0.6);
        float band = step(0.82,fract(fl))*step(1.0,fl)*wallF*0.12;
        diffuseColor.rgb *= (1.0-band) * mix(0.7,1.0,smoothstep(0.0,6.0,vWP.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.22,0.3,0.38),vec3(0.06,0.08,0.13),uNight), win*0.85);
        float lit = step(0.45,hh(cell));
        vec3 wc = mix(vec3(1.0,0.74,0.42), vec3(0.8,0.9,1.0), step(0.7,hh(cell+3.1)));`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance += win*lit*wc*1.6*uNight;`);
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
  return <group position={[PLOT.cx,0,PLOT.cz]} rotation-y={Math.PI/4}>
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

export const Scene3D:React.FC=()=>{
  const f=useCurrentFrame();
  const {camera,scene,gl}=useThree();

  const bm=useMemo(()=>buildingMaterial(),[]);
  const buildings=useMemo(()=>{const gs=[...BUILDINGS,...VILLAS].map((b:any)=>{try{const g=extrudeGeo(b.p as any,b.h).toNonIndexed();const n=g.attributes.position.count;g.setAttribute('bc',new THREE.Float32BufferAttribute(new Array(n).fill(b.c),1));g.setAttribute('rt',new THREE.Float32BufferAttribute(new Array(n).fill(b.rt??55),1));return g;}catch(e){return null;}}).filter(Boolean) as THREE.BufferGeometry[];
    gs.forEach(g=>{g.deleteAttribute('uv');});const g=mergeGeometries(gs,false)!;g.computeVertexNormals();return g;},[]);
  const trees=useMemo(()=>{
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
  const sunTgt=useMemo(()=>new THREE.Object3D(),[]);
  const glow=useMemo(()=>radialTexture('rgba(255,200,80,1)','rgba(255,140,0,0)'),[]);
  const dot=useMemo(()=>radialTexture('rgba(255,255,255,1)','rgba(255,255,255,0)'),[]);
  const pin=useMemo(()=>pinTexture('98'),[]);
  const lmLabels=useMemo(()=>LANDMARKS.map(l=>labelTexture({title:l.name,sub:l.km,icon:l.icon})),[]);
  const roadLabel=useMemo(()=>labelTexture({title:'طريق الأكسدة',accent:'#5ad1ff'}),[]);
  const faceLabel=useMemo(()=>labelTexture({title:'الواجهة جنوبية شرقية',accent:'#ffc83d'}),[]);
  const d20=useMemo(()=>labelTexture({title:'20 م',accent:'#ffffff'}),[]);
  const d35=useMemo(()=>labelTexture({title:'35 م',accent:'#ffffff'}),[]);
  const lb6869=useMemo(()=>labelTexture({title:'قطع 68 و 69',accent:'#ffc83d'}),[]);
  const lbRiy=useMemo(()=>labelTexture({title:'جامعة الريادة',sub:'حسب OpenStreetMap',icon:'🎓',accent:'#7ee08a'}),[]);
  const lbJ=useMemo(()=>labelTexture({title:'تقاطع الروضة والبنفسج والخدمات',accent:'#5ad1ff'}),[]);
  const rawdaGeo=useMemo(()=>flatGeo(RAWDA as any),[]);
  const rawdaLine=useMemo(()=>{const pts=[...RAWDA,RAWDA[0]].map(p=>new THREE.Vector3(p[0],1.2,p[1]));return new THREE.BufferGeometry().setFromPoints(pts);},[]);
  const plotShape=useMemo(()=>shapeOf(PLOT_PTS as any),[]);
  const plotFlat=useMemo(()=>flatGeo(PLOT_PTS as any),[]);
  const lbRawda=useMemo(()=>labelTexture({title:'حي الروضة',accent:'#ffc83d',big:true}),[]);

  // 700 m² numbers
  const numGeo=useMemo(()=>{const g=new TextGeometry('700',{font,size:8,depth:3,curveSegments:6,bevelEnabled:true,bevelThickness:0.35,bevelSize:0.25,bevelSegments:2});g.computeBoundingBox();const bb=g.boundingBox!;g.translate(-(bb.max.x+bb.min.x)/2,0,-1.5);return g;},[]);
  const mGeo=useMemo(()=>new TextGeometry('m',{font,size:4.6,depth:2.2,curveSegments:6,bevelEnabled:true,bevelThickness:0.25,bevelSize:0.2,bevelSegments:2}),[]);
  const twoGeo=useMemo(()=>new TextGeometry('2',{font,size:2.4,depth:1.5,curveSegments:6,bevelEnabled:false}),[]);
  const concrete=useMemo(()=>{const R1=rng(11);const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.fillStyle='#c9c2b5';g.fillRect(0,0,256,256);for(let i=0;i<5000;i++){const v=150+R1()*90;g.fillStyle=`rgba(${v},${v-4},${v-10},0.35)`;g.fillRect(R1()*256,R1()*256,1+R1()*2,1+R1()*2);}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(0.15,0.15);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:0.95});},[]);
  const dust=useMemo(()=>{const R1=rng(22);const N=500;const p=new Float32Array(N*3);const v:number[][]=[];for(let i=0;i<N;i++){const a=R1()*Math.PI*2,s=2+R1()*9;v.push([Math.cos(a)*s,1+R1()*4,Math.sin(a)*s]);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));return {g,v,N};},[]);
  const dustTex=useMemo(()=>radialTexture('rgba(205,180,140,0.9)','rgba(205,180,140,0)'),[]);
  // cars on R3: lanes offsets 18..38 (NE-bound) and 46..66 (SW-bound)
  const cars=useMemo(()=>{const R1=rng(33);const N=220;const g=new THREE.BufferGeometry();const p=new Float32Array(N*3);const c=new Float32Array(N*3);const meta:number[][]=[];
    for(let i=0;i<N;i++){const dir=i%2?1:-1;const o=dir>0?18+R1()*19:47+R1()*19;meta.push([o,R1()*5200-2600,dir*(13+R1()*8)]);
      c.set(dir>0?[1,0.25,0.2]:[1,0.95,0.8],i*3);}
    g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));return {g,meta,N};},[]);
  const lamps=useMemo(()=>{const pts:number[]=[];for(let a=-2700;a<3600;a+=32){for(const o of [15,42,69]){const q=r3(a,o);pts.push(q[0],8,q[1]);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));return g;},[]);
  const routes=useMemo(()=>LANDMARKS.map(l=>{const a=new THREE.Vector3(PLOT.cx,14,PLOT.cz),b=new THREE.Vector3(l.x,18,l.z);const d=a.distanceTo(b);
    const mid=a.clone().lerp(b,0.5);mid.y=d*0.22;const curve=new THREE.QuadraticBezierCurve3(a,mid,b);
    const geo=new THREE.TubeGeometry(curve,160,Math.max(2.2,d*0.0035),8,false);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{p:{value:0},len:{value:d}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 vUv; uniform float p; uniform float len; void main(){ if(vUv.x>p) discard; float dash=step(0.45,fract(vUv.x*len/38.0)); float head=smoothstep(p-0.06,p,vUv.x); vec3 c=mix(vec3(1.0,0.78,0.25),vec3(1.0,1.0,0.9),head); gl_FragColor=vec4(c*(0.35+0.85*dash),1.0);}'});
    return {geo,mat};}),[]);
  // R3 glow path from plot to junction (along the road)
  const r3Path=useMemo(()=>{const a0=(FRONT_MID[0]-FRONT_MID[1])/Math.SQRT2*0+((FRONT_MID[0])+(-FRONT_MID[1]))/Math.SQRT2; const a1=(JUNCTION[0]+(-JUNCTION[1]))/Math.SQRT2;
    const pts:THREE.Vector3[]=[];for(let i=0;i<=40;i++){const q=r3(lerp(a0,a1,i/40),17);pts.push(new THREE.Vector3(q[0],1.5,q[1]));}
    const curve=new THREE.CatmullRomCurve3(pts);const geo=new THREE.TubeGeometry(curve,120,1.6,8,false);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{p:{value:0}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 vUv; uniform float p; void main(){ if(vUv.x>p) discard; float dash=step(0.4,fract(vUv.x*14.0)); gl_FragColor=vec4(vec3(0.35,0.82,1.0)*(0.4+0.9*dash),1.0);}'});
    return {geo,mat};},[]);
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
  const {pos,tgt}=camAt(f);
  camera.position.set(pos[0],pos[1],pos[2]);camera.lookAt(tgt[0],tgt[1],tgt[2]);
  const cam=camera as THREE.PerspectiveCamera;cam.far=14000;cam.near=1;cam.updateProjectionMatrix();
  const D=dusk(f), N=night(f);
  scene.fog=new THREE.Fog(mixC('#cfdcea','#e9a985','#141a30',D,N),1800+600*N,9000-1500*N);
  gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.0+0.25*N;
  gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;
  bm.u.uNight.value=N;
  const sunA=lerp(Math.PI/4,Math.PI*0.97,D); const sunEl=lerp(0.9,0.1,D);
  const sunDir=new THREE.Vector3(Math.cos(sunA)*Math.cos(sunEl),Math.sin(sunEl),Math.sin(sunA)*Math.cos(sunEl));
  sky.uniforms.uD.value=D;sky.uniforms.uN.value=N;sky.uniforms.uSun.value.copy(sunDir);
  const sunI=lerp(lerp(2.6,1.6,D),0.0,N);

  const mapIn=clamp(f,0,50);
  bm.u.uGrow.value=1;bm.u.uF.value=f;
  const rawdaO=clamp(f,T.rawda,T.rawda+30)*(1-clamp(f,T.plotIn-20,T.plotIn+10));
  const cp=cars.g.attributes.position as THREE.BufferAttribute;
  cars.meta.forEach((m,i)=>{let a=m[1]+m[2]*f/30;a=((a+2600)%5200+5200)%5200-2600;const q=r3(a,m[0]);cp.setXYZ(i,q[0],1.2,q[1]);});cp.needsUpdate=true;

  const boxH=12*clamp(f,T.boxUp,T.boxUp+40,Easing.out(Easing.back(1.4)));
  const boxO=f<T.numbers?1:f<T.orbit-20?0.25:f<T.junction?0.12:1;
  const ring=clamp(f,T.plotIn-10,T.plotIn+30)*(1-clamp(f,T.boxUp+20,T.boxUp+50));
  const pulse=(f%30)/30;
  const nr=clamp(f,T.numbers,T.numbers+26,Easing.out(Easing.back(1.1)));
  const nOut=clamp(f,T.orbit-10,T.orbit+20);
  const numY=-13+nr*13-nOut*15;
  const shake=f>T.numbers&&f<T.numbers+40?Math.sin(f*2.3)*0.25*(1-(f-T.numbers)/40):0;
  const dp=dust.g.attributes.position as THREE.BufferAttribute;const dt=Math.max(0,(f-(T.numbers+8))/30);
  dust.v.forEach((v,i)=>{dp.setXYZ(i,PLOT.cx+v[0]*dt*1.6,Math.max(0.3,v[1]*dt*1.5-0.6*dt*dt*2),PLOT.cz+v[2]*dt*1.6);});dp.needsUpdate=true;
  const dustO=f<T.numbers+8?0:Math.max(0,1-(f-T.numbers-8)/80);
  const dimO=clamp(f,T.numbers+40,T.numbers+60)*(1-clamp(f,T.orbit-5,T.orbit+10));
  routes.forEach((r,i)=>{const s=T.routes+30+i*T.routeEach;r.mat.uniforms.p.value=clamp(f,s,s+45,Easing.inOut(Easing.quad));});
  r3Path.mat.uniforms.p.value=clamp(f,T.junction-10,T.junction+50);
  const jO=clamp(f,T.junction+30,T.junction+50)*(1-clamp(f,T.routes,T.routes+20));
  const sprite=(key:string,p:[number,number,number],lab:{tex:THREE.Texture;aspect:number},sc:number,o:number,center?:THREE.Vector2)=>o>0.001&&<sprite key={key} position={p} center={center||new THREE.Vector2(0.5,0.5)} scale={[sc*lab.aspect,sc,1]}><spriteMaterial fog={false} map={lab.tex} sizeAttenuation={false} depthTest={false} transparent opacity={o} toneMapped={false}/></sprite>;

  // facade arrow points SE from frontage midpoint
  const arrowRot=Math.atan2(SE[0],SE[1]);
  const fmid:[number,number,number]=[FRONT_MID[0]+SE[0]*6,1.3,FRONT_MID[1]+SE[1]*6];
  const A=PLOT_PTS[0],Dp=PLOT_PTS[1],B=PLOT_PTS[3];
  return <>
    <mesh scale={11000} renderOrder={-10}><sphereGeometry args={[1,32,16]}/><primitive object={sky} attach="material"/></mesh>
    <primitive object={sunTgt} position={[PLOT.cx,0,PLOT.cz]}/>
    <hemisphereLight args={[mixC('#cfe0ff','#ffc9a0','#8fa8ff',D,N),mixC('#b9a27c','#7a5a50','#141420',D,N),lerp(1.1,0.7,N)]}/>
    <directionalLight position={[PLOT.cx+sunDir.x*800,sunDir.y*800,PLOT.cz+sunDir.z*800]} target={sunTgt} intensity={sunI} color={mixC('#fff3e0','#ffa060','#ffffff',D,0)} castShadow={sunI>0.05}
      shadow-mapSize={[2048,2048]} shadow-camera-left={-450} shadow-camera-right={450} shadow-camera-top={450} shadow-camera-bottom={-450} shadow-camera-near={10} shadow-camera-far={2500} shadow-bias={-0.0005}/>
    <directionalLight position={[PLOT.cx-600,500,PLOT.cz+300]} intensity={0.9*N} color="#a8b8ff"/>
    <directionalLight position={[PLOT.cx+400,300,PLOT.cz-500]} intensity={0.35*N} color="#ffc98a"/>
    {/* ground: real map */}
    <mesh renderOrder={-9} rotation-x={-Math.PI/2} position={[0,-0.1,0]} receiveShadow><planeGeometry args={[2*R,2*R]}/><meshLambertMaterial map={dayFar} color={new THREE.Color(mapIn,mapIn,mapIn)} depthWrite={false}/></mesh>
    <mesh renderOrder={-8} rotation-x={-Math.PI/2} position={[-140,0,160]} receiveShadow><planeGeometry args={[1040,1040]}/><meshLambertMaterial map={dayNear} color={new THREE.Color(mapIn,mapIn,mapIn)} depthWrite={false}/></mesh>
    {N>0.001&&<mesh renderOrder={-7} rotation-x={-Math.PI/2} position={[0,-0.1,0]}><planeGeometry args={[2*R,2*R]}/><meshBasicMaterial map={texFar} color={new THREE.Color(1.5,1.5,1.5)} toneMapped={false} transparent opacity={N} depthWrite={false} depthTest={false}/></mesh>}
    {N>0.001&&<mesh renderOrder={-6} rotation-x={-Math.PI/2} position={[-140,0,160]}><planeGeometry args={[1040,1040]}/><meshBasicMaterial map={texNear} color={new THREE.Color(1.5,1.5,1.5)} toneMapped={false} transparent opacity={N} depthWrite={false} depthTest={false}/></mesh>}
    <mesh geometry={buildings} material={bm.m} castShadow receiveShadow/>
    <group scale={[1,Math.max(0.001,clamp(f,65,145,Easing.out(Easing.back(1.3)))),1]}>{trees.map((t,i)=><primitive key={i} object={t}/>)}</group>
    {/* Rawda highlight */}
    {rawdaO>0.001&&<>
      <mesh geometry={rawdaGeo} position={[0,0.8,0]}><meshBasicMaterial color="#ffc23d" transparent opacity={0.24*rawdaO} depthWrite={false} toneMapped={false}/></mesh>
      <line geometry={rawdaLine}><lineBasicMaterial color="#ffd66b" transparent opacity={rawdaO} toneMapped={false}/></line>
      
    </>}
    {/* lights */}
    {N>0.01&&<points geometry={lamps}><pointsMaterial map={dot} size={8} color="#ffcf8a" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={N}/></points>}
    {N>0.01&&<points geometry={cars.g}><pointsMaterial map={dot} size={6} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={N}/></points>}
    {/* target rings */}
    {ring>0.001&&[0,1,2].map(k=>{const s=((pulse+k/3)%1);return <mesh key={k} rotation-x={-Math.PI/2} position={[PLOT.cx,0.8,PLOT.cz]} scale={10+s*55}><ringGeometry args={[0.92,1,64]}/><meshBasicMaterial color="#ff5a3c" transparent opacity={ring*(1-s)} depthWrite={false} toneMapped={false}/></mesh>;})}
    {/* golden box = real plot 98 polygon */}
    {boxH>0.05&&<group>
      <mesh rotation-x={-Math.PI/2}><extrudeGeometry args={[plotShape,{depth:boxH,bevelEnabled:false}]}/><meshBasicMaterial color="#ffb21a" transparent opacity={lerp(0.5,0.32,N)*boxO} depthWrite={false} toneMapped={false} blending={N>0.5?THREE.AdditiveBlending:THREE.NormalBlending}/></mesh>
      <lineSegments rotation-x={-Math.PI/2}><edgesGeometry args={[new THREE.ExtrudeGeometry(plotShape,{depth:boxH,bevelEnabled:false})]}/><lineBasicMaterial color="#ffe08a" toneMapped={false}/></lineSegments>
      <mesh geometry={plotFlat} position={[0,0.9,0]} renderOrder={-5}><meshBasicMaterial color="#ffc23d" transparent opacity={0.55*(1-0.85*clamp(f,T.orbit,T.orbit+20)*(1-clamp(f,T.junction-10,T.junction+10)))} depthTest={false} toneMapped={false} depthWrite={false}/></mesh>
      <mesh rotation-x={-Math.PI/2} position={[PLOT.cx,1,PLOT.cz]}><planeGeometry args={[130,130]}/><meshBasicMaterial map={glow} transparent opacity={0.65*boxO} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/></mesh>
      <mesh geometry={plotFlat} position={[0,((f*0.25)%1)*boxH+0.5,0]}><meshBasicMaterial color="#fff2b0" transparent opacity={0.25*boxO} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide}/></mesh>
    </group>}
    {f>T.boxUp+20&&f<T.numbers&&<sprite position={[PLOT.cx,boxH+4,PLOT.cz]} center={new THREE.Vector2(0.5,0)} scale={[0.07*pin.aspect*clamp(f,T.boxUp+20,T.boxUp+35,Easing.out(Easing.back(2))),0.07,1]}><spriteMaterial fog={false} map={pin.tex} sizeAttenuation={false} depthTest={false} toneMapped={false}/></sprite>}
    <Villa f={f} a={T.orbit+10} b={T.junction} D={D} N={N}/>
    {f>T.orbit+60&&f<T.junction&&sprite('villa',[PLOT.cx,24,PLOT.cz],villaLbl,0.04,clamp(f,T.orbit+60,T.orbit+75)*(1-clamp(f,T.junction-15,T.junction)))}
    {/* 700 m² facing south-east (toward the road) */}
    {f>=T.numbers&&f<T.orbit+25&&<group position={[PLOT.cx+shake,numY,PLOT.cz]} rotation-y={Math.PI/4}>
      <mesh geometry={numGeo} material={concrete} position={[-3,0,0]}/>
      <mesh geometry={mGeo} material={concrete} position={[9.6,0,-0.4]}/>
      <mesh geometry={twoGeo} material={concrete} position={[13.9,4.2,-0.2]}/>
    </group>}
    <points geometry={dust.g} visible={dustO>0}><pointsMaterial map={dustTex} size={7} transparent opacity={dustO*0.8} depthWrite={false}/></points>
    {/* dimensions */}
    {sprite('d20',[(A[0]+Dp[0])/2+SE[0]*4,2,(A[1]+Dp[1])/2+SE[1]*4],d20,0.04,dimO)}
    {sprite('d35',[(A[0]+B[0])/2-NE[0]*4,2,(A[1]+B[1])/2-NE[1]*4],d35,0.04,dimO)}
    {/* orbit: facade + road */}
    {f>T.orbit+10&&f<T.junction+20&&<>
      {false&&sprite('face',[fmid[0]+SE[0]*6,16,fmid[2]+SE[1]*6],faceLabel,0.05,clamp(f,T.orbit+10,T.orbit+25))}
      <group position={[FRONT_MID[0]+SE[0]*(10+3*Math.sin(f/6)),1.6,FRONT_MID[1]+SE[1]*(10+3*Math.sin(f/6))]} rotation-y={Math.atan2(SE[0],SE[1])} scale={clamp(f,T.orbit+5,T.orbit+25,Easing.out(Easing.back(2)))}>
        <mesh rotation-x={-Math.PI/2} position={[0,0,4]}><planeGeometry args={[6,12]}/><meshBasicMaterial color="#ffd24a" toneMapped={false} side={THREE.DoubleSide}/></mesh>
        <mesh rotation-x={-Math.PI/2} position={[0,0.05,14]}><shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-8,0),new THREE.Vector2(8,0),new THREE.Vector2(0,-11)])]}/><meshBasicMaterial color="#ffd24a" toneMapped={false} side={THREE.DoubleSide}/></mesh>
        <mesh rotation-x={-Math.PI/2} position={[0,-0.05,8]}><planeGeometry args={[30,34]}/><meshBasicMaterial map={glow} transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/></mesh>
      </group>
      {f>T.orbit+50&&sprite('road',[r3(-90,42)[0],6,r3(-90,42)[1]],roadLabel,0.05,clamp(f,T.orbit+50,T.orbit+65))}
    </>}
    {/* junction: 68/69 + Riyada */}
    {f>=T.junction-10&&f<T.routes+20&&<>
      <mesh geometry={r3Path.geo} material={r3Path.mat}/>
      {jO>0.001&&<>
        <mesh rotation-x={-Math.PI/2} position={[P6869[0],1.2,P6869[1]]}><planeGeometry args={[90,90]}/><meshBasicMaterial map={glow} transparent opacity={0.8*jO} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/></mesh>
        {sprite('6869',[P6869[0],10,P6869[1]],lb6869,0.042,jO,new THREE.Vector2(0.5,-0.2))}
        <mesh position={[RIYADA[0],40,RIYADA[1]]}><cylinderGeometry args={[5,9,80,16,1,true]}/><meshBasicMaterial color="#7ee08a" transparent opacity={0.4*jO} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false}/></mesh>
        <mesh rotation-x={-Math.PI/2} position={[RIYADA[0],1.3,RIYADA[1]]}><planeGeometry args={[150,150]}/><meshBasicMaterial map={glow} color="#7ee08a" transparent opacity={0.8*jO} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/></mesh>
        {sprite('riy',[RIYADA[0],2,RIYADA[1]],lbRiy,0.06,jO,new THREE.Vector2(0.5,1.3))}
        {sprite('jun',[JUNCTION[0],4,JUNCTION[1]],lbJ,0.034,jO*clamp(f,T.junction+60,T.junction+75),new THREE.Vector2(0.5,-0.6))}
      </>}
    </>}
    {/* routes + landmarks */}
    {f>=T.routes&&routes.map((r,i)=>{const l=LANDMARKS[i];const s=T.routes+30+i*T.routeEach;const o=clamp(f,s+35,s+50);return <group key={i}>
      <mesh geometry={r.geo} material={r.mat}/>
      <mesh position={[l.x,60,l.z]}><cylinderGeometry args={[6,10,120,16,1,true]}/><meshBasicMaterial color="#ffd36b" transparent opacity={0.35*o} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false}/></mesh>
      <mesh rotation-x={-Math.PI/2} position={[l.x,1.5,l.z]}><planeGeometry args={[220,220]}/><meshBasicMaterial map={glow} transparent opacity={0.8*o} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/></mesh>
      {sprite('lm'+i,[l.x,10,l.z],lmLabels[i],0.085*o,o,new THREE.Vector2(0.5,1.15))}
    </group>;})}
    {f>=T.junction-10&&<sprite position={[PLOT.cx,boxH+4,PLOT.cz]} center={new THREE.Vector2(0.5,0)} scale={[0.05*pin.aspect,0.05,1]}><spriteMaterial fog={false} map={pin.tex} sizeAttenuation={false} depthTest={false} toneMapped={false}/></sprite>}
  </>;
};
