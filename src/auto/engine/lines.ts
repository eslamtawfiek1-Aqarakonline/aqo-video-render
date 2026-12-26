// Thin, exact lines (plot edge, dimensions, volume frame): a set width on screen at any distance, never thinner than asked in metres
// close by, drawn on from start to end. No glow, no neon.
import * as THREE from 'three';
export type Seg=[number,number,number,number,number,number];
const all=new Set<THREE.ShaderMaterial>();
export function fatLines(segs:Seg[],o:{color?:string;px?:number;m?:number;loop?:boolean}={}){
  const A:number[]=[],B:number[]=[],K:number[]=[];let len=0;const total=segs.reduce((s,q)=>s+Math.hypot(q[3]-q[0],q[4]-q[1],q[5]-q[2]),0)||1;
  for(const q of segs){const l=Math.hypot(q[3]-q[0],q[4]-q[1],q[5]-q[2]);const a=q.slice(0,3),b=q.slice(3);for(const [e,s] of [[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]]){A.push(...a);B.push(...b);K.push(e,s,(len+e*l)/total);}len+=l;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(A,3));g.setAttribute('bP',new THREE.Float32BufferAttribute(B,3));g.setAttribute('kP',new THREE.Float32BufferAttribute(K,3));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{c:{value:new THREE.Color(o.color||'#ffe9c4')},px:{value:o.px??3},mt:{value:o.m??0.16},p:{value:1},o:{value:1},y:{value:1},vp:{value:new THREE.Vector2(1080,1920)}},
    vertexShader:`attribute vec3 bP; attribute vec3 kP; uniform float px; uniform float mt; uniform vec2 vp; uniform float y; varying float s; varying float e;
      void main(){ vec3 A=position,B=bP; A.y*=y; B.y*=y; vec4 a=projectionMatrix*modelViewMatrix*vec4(A,1.0), b=projectionMatrix*modelViewMatrix*vec4(B,1.0);
        float n=0.5; if(a.w<n&&b.w>n) a=mix(a,b,(n-a.w)/(b.w-a.w)); if(b.w<n&&a.w>n) b=mix(b,a,(n-b.w)/(a.w-b.w)); // a line that passes behind the camera
        vec2 d=(b.xy/b.w-a.xy/a.w)*vp; d=length(d)<1e-4?vec2(1.0,0.0):normalize(d); vec4 q=kP.x<0.5?a:b; float w=max(px,mt*projectionMatrix[1][1]*vp.y*0.5/q.w)*0.5+0.7;
        q.xy+=(vec2(-d.y,d.x)*kP.y*w+d*(kP.x*2.0-1.0)*w*0.6)*2.0/vp*q.w; gl_Position=q; s=kP.z; e=kP.y*w; }`,
    fragmentShader:'uniform vec3 c; uniform float p; uniform float o; varying float s; varying float e; void main(){ if(s>p||p<=0.0) discard; gl_FragColor=vec4(c,o);\n#include <colorspace_fragment>\n}'});
  all.add(m);return {g,m};
}
export const setLineView=(w:number,h:number)=>all.forEach(m=>m.uniforms.vp.value.set(w,h));
