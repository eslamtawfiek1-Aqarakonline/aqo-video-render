// «أكبر منطقة خدمات»: the land itself is lit on the map (fill + running outline) and simple models of its services rise on it.
// The models are an illustration like the other new buildings (the note at the bottom of the video says so).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Easing} from 'remotion';
import {ZONE, LANDMARKS} from './mapAuto';
import {T, clamp, svcStart, svcLen, slotAt} from './timelineAuto';
import {LK, CLASSIC} from './look';

const Z=LANDMARKS.findIndex((l:any)=>l.key==='zone');
export const ZONE_FROM=Z<0?1e9:Math.round(svcStart(Z)+svcLen(Z)*slotAt(Z).go[0]);
type B={p:[number,number,number];s:[number,number,number];c?:string;kind?:'dome'|'cyl'|'cone'};
const W='#f4efe4', S='#dfd2ba', G='#3b6f8f', R='#c0563b', GREEN='#6fae4f';
const MODEL:Record<string,B[]>={
  mosque:[{p:[0,4,0],s:[18,8,18]},{p:[0,8.6,0],s:[11,1.2,11],c:S},{p:[0,9,0],s:[6,6,6],c:'#3f9a86',kind:'dome'},{p:[8.4,13,8.4],s:[1.3,26,1.3],kind:'cyl'},{p:[8.4,19,8.4],s:[2,1,2],c:S,kind:'cyl'},{p:[8.4,28,8.4],s:[1.6,4,1.6],c:'#3f9a86',kind:'cone'},{p:[0,2.6,9.1],s:[4,5.2,0.4],c:'#7a5a3c'}],
  school:[{p:[0,5.5,-6],s:[30,11,9]},{p:[-10.5,5.5,4],s:[9,11,12],c:S},{p:[4,0.2,6],s:[18,0.4,12],c:R},{p:[0,7.4,-1.4],s:[27,1.6,0.3],c:G},{p:[0,3.6,-1.4],s:[27,1.6,0.3],c:G},{p:[14,6,10],s:[0.3,12,0.3],kind:'cyl'},{p:[12.4,11,10],s:[3,1.8,0.2],c:R}],
  mall:[{p:[0,6,0],s:[30,12,20],c:S},{p:[0,5.4,10.2],s:[24,8,0.6],c:G},{p:[0,13,0],s:[16,2,12]},{p:[0,10.8,10.6],s:[14,2,0.6],c:R}],
  hospital:[{p:[-6,9,0],s:[14,18,16]},{p:[8,5,0],s:[14,10,16],c:S},{p:[-6,14,8.2],s:[1.6,5,0.4],c:'#d8322f'},{p:[-6,14,8.2],s:[5,1.6,0.4],c:'#d8322f'},{p:[8,5.4,8.2],s:[11,1.8,0.3],c:G}],
  nursery:[{p:[-4,3,0],s:[14,6,12],c:'#f5cf6b'},{p:[-4,7,0],s:[8,4,8],c:R,kind:'cone'},{p:[8,0.2,0],s:[9,0.4,12],c:GREEN},{p:[8,1.4,2],s:[1,2.6,5],c:G}],
};
const geoOf=(b:B)=>b.kind==='dome'?new THREE.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2):b.kind==='cyl'?new THREE.CylinderGeometry(1,1,1,12):b.kind==='cone'?new THREE.ConeGeometry(1,1,12):new THREE.BoxGeometry(1,1,1);

export const Zone:React.FC<{f:number;N:number;face:number}>=({f,N,face})=>{
  const g=useMemo(()=>{
    if(!ZONE||ZONE.poly.length<3||Z<0)return null;
    const sh=new THREE.Shape();ZONE.poly.forEach((p,i)=>i?sh.lineTo(p[0],-p[1]):sh.moveTo(p[0],-p[1]));sh.closePath();
    const fill=new THREE.ShapeGeometry(sh);fill.rotateX(-Math.PI/2);
    // outline as a flat ribbon with a running light
    const P=[...ZONE.poly,ZONE.poly[0]];const v:number[]=[],u:number[]=[];let len=0;const w=2.4;
    for(let i=0;i<P.length-1;i++){const [x0,z0]=P[i],[x1,z1]=P[i+1];const l=Math.hypot(x1-x0,z1-z0);if(l<0.1)continue;const nx=-(z1-z0)/l*w/2,nz=(x1-x0)/l*w/2;
      const q=[[x0+nx,z0+nz,len],[x0-nx,z0-nz,len],[x1+nx,z1+nz,len+l],[x1+nx,z1+nz,len+l],[x0-nx,z0-nz,len],[x1-nx,z1-nz,len+l]];for(const [x,z,s] of q){v.push(x,0,z);u.push(s,0);}len+=l;}
    const line=new THREE.BufferGeometry();line.setAttribute('position',new THREE.Float32BufferAttribute(v,3));line.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));
    const k=new THREE.Color(CLASSIC?'#ffd36b':LK.accent).convertLinearToSRGB();
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,uniforms:{p:{value:0},t:{value:0},o:{value:0},len:{value:len}},
      vertexShader:'varying float s; void main(){s=uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`varying float s; uniform float p; uniform float t; uniform float o; uniform float len; void main(){ if(s>p*len) discard; float run=pow(0.5+0.5*sin((s-t*70.0)/26.0),4.0); gl_FragColor=vec4(vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})*(0.8+0.5*run),o);}`});
    const sites=ZONE.sites.map(s=>({...s,parts:(MODEL[s.k]||[]).map(b=>({...b,geo:geoOf(b)}))}));
    return {fill,line,mat,sites};},[]);
  if(!g||f<ZONE_FROM||f>T.outro+40)return null;
  const a=ZONE_FROM,end=svcStart(Z)+svcLen(Z);
  const calm=1-0.6*clamp(f,end,end+25), out=1-clamp(f,T.outro,T.outro+30); // stays lit, softer, while the other services are shown
  g.mat.uniforms.p.value=clamp(f,a,a+34,Easing.inOut(Easing.cubic));g.mat.uniforms.t.value=f/30;g.mat.uniforms.o.value=0.95*calm*out;
  const pulse=0.5+0.5*Math.sin((f-a)/9);
  return <group>
    <mesh geometry={g.fill} position={[0,0.7,0]}><meshBasicMaterial color={CLASSIC?'#ffc83d':LK.accent} transparent opacity={clamp(f,a+8,a+36)*(0.13+0.06*pulse)*calm*out} depthWrite={false} toneMapped={false}/></mesh>
    <mesh geometry={g.line} position={[0,1.3,0]} material={g.mat}/>
    {g.sites.map((s,i)=>{const k=clamp(f,a+14+i*6,a+38+i*6,Easing.out(Easing.back(1.5)));if(k<=0.001)return null;
      return <group key={i} position={[s.x,0,s.z]} rotation-y={face} scale={[1.15,1.15*k,1.15]}>
        {s.parts.map((b,j)=><mesh key={j} geometry={b.geo} position={b.p} scale={b.s} castShadow receiveShadow>{LK.unlit?<meshBasicMaterial color={b.c||W} toneMapped={false}/>:<meshStandardMaterial color={b.c||W} roughness={0.8} emissive={b.c||'#ffdf9e'} emissiveIntensity={0.12+0.5*N}/>}</mesh>)}
      </group>;})}
  </group>;};
