// A few birds cross the picture three times in the video: when the camera comes down, in the sky behind the house, over the last view.
// They belong to the air, not to the map: they fly beside the camera and never stand for anything on the land.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {T, camAt} from '../timelineAuto';
import {LK, lensFov} from '../look';
import {SKIN} from './skin';
import {CINEMA} from './switch';
const LEN=T.junction-T.orbit;
// from, to (frames), height in the frame (-1..1), distance m, direction
const PASS=[[T.plotIn-150,T.plotIn-20,0.10,52,1],[T.orbit+Math.round(0.38*LEN),T.orbit+Math.round(0.38*LEN)+135,0.50,70,-1],[T.overview+18,T.overview+150,0.30,64,1]].filter(p=>LK.id!=='blueprint'||p[0]>T.overview);
const N=9, ON=CINEMA&&(!SKIN.key||LK.id==='flat'||LK.id==='blueprint');
export const Birds:React.FC<{f:number;camera:THREE.Camera}>=({f,camera})=>{
  const b=useMemo(()=>{if(!ON)return null;const P:number[]=[],A:number[]=[]; // body + two wings of two pieces; A = how far out on the wing, which bird
    for(let i=0;i<N;i++){const t=(x:number,z:number,w:number)=>{P.push(x,0,z);A.push(w,i);};
      for(const e of [-1,1]){t(0,-0.13,0);t(0,0.15,0);t(e*0.34,0.02,0.34);t(0,-0.13,0);t(e*0.34,0.02,0.34);t(e*0.34,-0.13,0.34);t(e*0.34,-0.13,0.34);t(e*0.34,0.02,0.34);t(e*0.80,0.13,0.80);}
      t(-0.05,-0.30,0);t(0.05,-0.30,0);t(0,0.40,0);t(0,-0.32,0);t(-0.045,0.02,0);t(0.045,0.02,0);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aB',new THREE.Float32BufferAttribute(A,2));
    const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,uniforms:{f:{value:0},c:{value:new THREE.Color(LK.id==='flat'?'#ffffff':'#2a2828')},d:{value:1}},
      vertexShader:`attribute vec2 aB; uniform float f; uniform float d; varying float vK; float h(float x){return fract(sin(x*91.7)*4375.5);}
        void main(){ float i=aB.y, s=h(i+1.0); float ph=f*(0.42+0.10*s)+i*2.1; float glide=smoothstep(0.2,0.8,sin(f*0.045+i*1.3)); float a=mix(sin(ph)*0.75,0.16,glide)*(aB.x>0.5?1.25:1.0);
          vec3 p=position; p.y+=aB.x*a; p.x*=1.0-0.25*abs(a)*aB.x; p*=0.85+0.4*s; float q=d*1.35; p=vec3(p.x*cos(q)+p.z*sin(q),p.y,-p.x*sin(q)+p.z*cos(q));
          p+=vec3((h(i+3.0)-0.5)*9.0,(h(i+5.0)-0.5)*4.0+0.35*sin(f*0.05+i),(h(i+7.0)-0.5)*7.0); vK=0.75+0.35*a; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
      fragmentShader:'uniform vec3 c; varying float vK; void main(){ gl_FragColor=vec4(c*vK,1.0);\n#include <colorspace_fragment>\n}'});
    return {g,m};},[]);
  const p=ON&&PASS.find(q=>f>=q[0]&&f<=q[1]);if(!b||!p)return null;
  const [a,z,y,dist,dir]=p,u=(f-a)/(z-a),mid=camAt(Math.round((a+z)/2));const ty=Math.tan(lensFov(mid.fov||50)*Math.PI/360),W=dist*ty*0.5625+6;
  b.m.uniforms.f.value=f;b.m.uniforms.d.value=dir;
  const o=new THREE.Vector3((-W+2*W*u)*dir,(y+0.10*Math.sin(u*2.6))*dist*ty,-dist).applyQuaternion(camera.quaternion).add(camera.position);
  return <mesh geometry={b.g} material={b.m} position={o} quaternion={camera.quaternion.clone()} frustumCulled={false} renderOrder={-9}/>;
};
