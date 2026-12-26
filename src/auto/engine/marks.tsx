// What is drawn on the land in the new engine: the exact plot edge as a thin line of light, dimension lines like an architect's
// sheet, the frame of the building volume, the corner and the facade direction. All of it comes from the plot's own outline.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Easing} from 'remotion';
import {PLOT, PLOT_PTS, FACE, FRONT_MID, CORNER} from '../mapAuto';
import {T, clamp} from '../timelineAuto';
import {CINEMA} from './switch';
import {fatLines, Seg} from './lines';
import {HOUSE, toWorld} from './house';

const Y=0.32;
const loop=(p:number[][],y:number):Seg[]=>p.map((a,i)=>{const b=p[(i+1)%p.length];return [a[0],y,a[1],b[0],y,b[1]] as Seg;});
const L:React.FC<{g:{g:THREE.BufferGeometry;m:THREE.ShaderMaterial};p?:number;o?:number;y?:number;top?:boolean}>=({g,p=1,o=1,y=1,top})=>{if(o<=0.002||p<=0)return null;g.m.uniforms.p.value=p;g.m.uniforms.o.value=o;g.m.uniforms.y.value=y;g.m.depthTest=!top;return <mesh geometry={g.g} material={g.m} frustumCulled={false} renderOrder={12}/>;};
export const PlotMarks:React.FC<{f:number}>=({f})=>{
  const k=useMemo(()=>{
    const edge=fatLines(loop(PLOT_PTS,Y),{color:'#fff0d2',px:3.4,m:0.20});
    // soft light standing on the edge, 1.5 m high
    const P:number[]=[],U:number[]=[];PLOT_PTS.forEach((a,i)=>{const b=PLOT_PTS[(i+1)%PLOT_PTS.length];P.push(a[0],0,a[1],b[0],0,b[1],b[0],1,b[1],a[0],0,a[1],b[0],1,b[1],a[0],1,a[1]);U.push(0,0,0,0,0,1,0,0,0,1,0,1);});
    const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));cg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    const cm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{o:{value:0},h:{value:1.5}},vertexShader:'uniform float h; varying float v; void main(){v=uv.y; vec3 p=position; p.y=p.y*h+0.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',fragmentShader:'uniform float o; varying float v; void main(){float a=(1.0-v)*(1.0-v); gl_FragColor=vec4(vec3(1.0,0.78,0.46)*a*o,1.0);}'});
    const sh=new THREE.Shape();PLOT_PTS.forEach((p,i)=>i?sh.lineTo(p[0],-p[1]):sh.moveTo(p[0],-p[1]));sh.closePath();const fill=new THREE.ShapeGeometry(sh);fill.rotateX(-Math.PI/2);
    // dimension lines 2.4 m outside the front and the side
    const dims=[[0,1],[PLOT_PTS.length-1,0]].map(([i,j])=>{const a=PLOT_PTS[i],b=PLOT_PTS[j];const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=[(b[0]-a[0])/l,(b[1]-a[1])/l];let n=[-t[1],t[0]];if((a[0]+b[0])/2*n[0]+(a[1]+b[1])/2*n[1]<PLOT.cx*n[0]+PLOT.cz*n[1])n=[-n[0],-n[1]];
      const at=(p:number[],d:number)=>[p[0]+n[0]*d,p[1]+n[1]*d];const A=at(a,2.4),B=at(b,2.4);const s=(p:number[],q:number[]):Seg=>[p[0],Y,p[1],q[0],Y,q[1]];
      const tick=(p:number[]):Seg=>s([p[0]-(t[0]+n[0])*0.55,p[1]-(t[1]+n[1])*0.55],[p[0]+(t[0]+n[0])*0.55,p[1]+(t[1]+n[1])*0.55]);
      return fatLines([s(A,B),s(at(a,0.5),at(a,3.0)),s(at(b,0.5),at(b,3.0)),tick(A),tick(B)],{color:'#ffffff',px:2.2,m:0.07});});
    // the volume the house will fill
    const H=HOUSE,c=[[H.x0,H.z0],[H.x1,H.z0],[H.x1,H.z1],[H.x0,H.z1]].map(q=>toWorld(q[0],q[1]));const top=H.floors*H.fh+0.3;const vol:Seg[]=[...loop(c,Y),...c.map(q=>[q[0],Y,q[1],q[0],top,q[1]] as Seg)];for(let i=1;i<=H.floors;i++)vol.push(...loop(c,0.3+i*H.fh));
    const volume=fatLines(vol,{color:'#ffe2b0',px:2.4,m:0.05});
    const corner=CORNER&&(()=>{const th=Math.atan2(CORNER.dz,CORNER.dx);const arc=(r:number)=>Array.from({length:28},(_,i)=>{const q=(j:number)=>th-1.45+2.9*j/28;return [CORNER.x+Math.cos(q(i))*r,Y,CORNER.z+Math.sin(q(i))*r,CORNER.x+Math.cos(q(i+1))*r,Y,CORNER.z+Math.sin(q(i+1))*r] as Seg;});return [fatLines(arc(4.6),{color:'#ffd58a',px:4,m:0.22}),fatLines(arc(6.0),{color:'#ffe9c4',px:2,m:0.08})];})();
    const S=[-FACE[1],FACE[0]];const chev=[0,1,2].map(i=>{const o=3.2+i*2.1,w=1.9;const at=(s:number,d:number)=>[FRONT_MID[0]+S[0]*s+FACE[0]*d,FRONT_MID[1]+S[1]*s+FACE[1]*d];const a=at(-w,o),b=at(0,o+1.2),c2=at(w,o);return fatLines([[a[0],Y,a[1],b[0],Y,b[1]],[b[0],Y,b[1],c2[0],Y,c2[1]]],{color:'#ffd58a',px:3.4,m:0.24});});
    return {edge,cg,cm,fill,dims,volume,corner,chev};},[]);
  const on=clamp(f,T.boxUp-14,T.boxUp+34,Easing.inOut(Easing.cubic));if(on<=0)return null;
  const inHouse=clamp(f,T.orbit+10,T.orbit+40)*(1-clamp(f,T.junction,T.junction+25));
  const dimO=clamp(f,T.boxUp+25,T.boxUp+40)*(1-clamp(f,T.numbers-14,T.numbers-4));
  const cur=clamp(f,T.boxUp+10,T.boxUp+50)*(1-0.75*inHouse);k.cm.uniforms.o.value=0.42*cur;k.cm.uniforms.h.value=1.7;
  const v0=T.orbit-4,vol=clamp(f,v0,v0+34,Easing.inOut(Easing.cubic)),vo=1-clamp(f,v0+Math.round((T.junction-T.orbit)*0.42),v0+Math.round((T.junction-T.orbit)*0.56));
  const cO=clamp(f,T.boxUp+45,T.boxUp+60)*(1-clamp(f,T.routes,T.routes+30))*(1-0.6*inHouse);
  return <>
    <mesh geometry={k.fill} position={[0,0.24,0]} renderOrder={11}><meshBasicMaterial color="#ffd9a0" transparent opacity={0.16*on*(1-inHouse)} depthWrite={false} toneMapped={false}/></mesh>
    <mesh geometry={k.cg} material={k.cm} renderOrder={11} frustumCulled={false}/>
    <L g={k.edge} p={on} o={1-0.25*inHouse}/>
    {k.dims.map((d,i)=><L key={i} g={d} p={clamp(f,T.boxUp+22+i*8,T.boxUp+44+i*8)} o={0.9*dimO}/>)}
    {CINEMA&&f>=v0&&<L g={k.volume} p={vol} o={0.85*vo}/>}
    {k.corner&&k.corner.map((c,i)=><L key={'c'+i} g={c} p={clamp(f,T.boxUp+45+i*8,T.boxUp+75+i*8)} o={(i?0.6:1)*cO}/>)}
    {!CINEMA&&f>T.orbit+10&&f<T.junction+20&&k.chev.map((c,i)=><L key={'v'+i} g={c} o={clamp(f,T.orbit+12,T.orbit+28)*(1-clamp(f,T.junction,T.junction+18))*(0.35+0.65*Math.max(0,Math.cos((f-T.orbit)/11-i*0.9)))}/>)}
  </>;
};
