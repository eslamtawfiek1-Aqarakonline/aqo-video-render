// What is drawn on the land in the new engine: the exact plot edge as a thin line of light, dimension lines like an architect's
// sheet, the frame of the building volume, the corner and the facade direction. All of it comes from the plot's own outline.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Easing} from 'remotion';
import {PLOT_PTS, FACE, FRONT_MID, CORNER} from '../mapAuto';
import {T, clamp} from '../timelineAuto';
import {CINEMA} from './switch';
import {fatLines, Seg} from './lines';
import {HOUSE, toWorld} from './house';
import {Y, loop, EDGE, DIMS} from './outline';
import {LK} from '../look';
// realistic: a line of light. Model: red thread and navy pencil. Sheet: yellow marker. Cartoon: thick red and white
const MK=({model:{edge:'#c23f1d',px:4.2,m:0.30,fill:'#c8502c',fo:0.20,cur:0,dims:'#173254',vol:'#c8502c',c1:'#c8502c',c2:'#173254'},blueprint:{edge:'#ffe14d',px:4.4,m:0.26,fill:'#ffe14d',fo:0.24,cur:0.22,dims:'#ffe14d',vol:'#ffffff',c1:'#ffe14d',c2:'#ffffff'},
  flat:{edge:'#ffffff',px:7,m:0.40,fill:'#ffd60a',fo:0.55,cur:0,dims:'#1f1b4d',vol:'#ff2e63',c1:'#ff2e63',c2:'#ffffff'}} as any)[LK.id]||{edge:'#fff0d2',px:3.4,m:0.20,fill:'#ffd9a0',fo:0.16,cur:0.42,dims:'#ffffff',vol:'#ffe2b0',c1:'#ffd58a',c2:'#ffe9c4'};

const L:React.FC<{g:{g:THREE.BufferGeometry;m:THREE.ShaderMaterial};p?:number;o?:number;y?:number;top?:boolean}>=({g,p=1,o=1,y=1,top})=>{if(o<=0.002||p<=0)return null;g.m.uniforms.p.value=p;g.m.uniforms.o.value=o;g.m.uniforms.y.value=y;g.m.depthTest=!top;return <mesh geometry={g.g} material={g.m} frustumCulled={false} renderOrder={12}/>;};
export const PlotMarks:React.FC<{f:number}>=({f})=>{
  const k=useMemo(()=>{
    const edge=fatLines(EDGE,{color:MK.edge,px:MK.px,m:MK.m});
    // soft light standing on the edge, 1.5 m high
    const P:number[]=[],U:number[]=[];PLOT_PTS.forEach((a,i)=>{const b=PLOT_PTS[(i+1)%PLOT_PTS.length];P.push(a[0],0,a[1],b[0],0,b[1],b[0],1,b[1],a[0],0,a[1],b[0],1,b[1],a[0],1,a[1]);U.push(0,0,0,0,0,1,0,0,0,1,0,1);});
    const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));cg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    const cm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{o:{value:0},h:{value:1.5}},vertexShader:'uniform float h; varying float v; void main(){v=uv.y; vec3 p=position; p.y=p.y*h+0.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',fragmentShader:'uniform float o; varying float v; void main(){float a=(1.0-v)*(1.0-v); gl_FragColor=vec4(vec3(1.0,0.78,0.46)*a*o,1.0);}'});
    const sh=new THREE.Shape();PLOT_PTS.forEach((p,i)=>i?sh.lineTo(p[0],-p[1]):sh.moveTo(p[0],-p[1]));sh.closePath();const fill=new THREE.ShapeGeometry(sh);fill.rotateX(-Math.PI/2);
    const dims=DIMS.map(q=>fatLines(q,{color:MK.dims,px:LK.id==='flat'?3.6:2.4,m:0.07}));
    // the volume the house will fill
    const H=HOUSE,c=[[H.x0,H.z0],[H.x1,H.z0],[H.x1,H.z1],[H.x0,H.z1]].map(q=>toWorld(q[0],q[1]));const top=H.floors*H.fh+0.3;const vol:Seg[]=[...loop(c,Y),...c.map(q=>[q[0],Y,q[1],q[0],top,q[1]] as Seg)];for(let i=1;i<=H.floors;i++)vol.push(...loop(c,0.3+i*H.fh));
    const volume=fatLines(vol,{color:MK.vol,px:LK.id==='flat'?4:2.4,m:0.05});
    const corner=CORNER&&(()=>{const th=Math.atan2(CORNER.dz,CORNER.dx);const arc=(r:number)=>Array.from({length:28},(_,i)=>{const q=(j:number)=>th-1.45+2.9*j/28;return [CORNER.x+Math.cos(q(i))*r,Y,CORNER.z+Math.sin(q(i))*r,CORNER.x+Math.cos(q(i+1))*r,Y,CORNER.z+Math.sin(q(i+1))*r] as Seg;});return [fatLines(arc(4.6),{color:MK.c1,px:4,m:0.22}),fatLines(arc(6.0),{color:MK.c2,px:2.4,m:0.08})];})();
    const S=[-FACE[1],FACE[0]];const chev=[0,1,2].map(i=>{const o=3.2+i*2.1,w=1.9;const at=(s:number,d:number)=>[FRONT_MID[0]+S[0]*s+FACE[0]*d,FRONT_MID[1]+S[1]*s+FACE[1]*d];const a=at(-w,o),b=at(0,o+1.2),c2=at(w,o);return fatLines([[a[0],Y,a[1],b[0],Y,b[1]],[b[0],Y,b[1],c2[0],Y,c2[1]]],{color:MK.c1,px:3.4,m:0.24});});
    return {edge,cg,cm,fill,dims,volume,corner,chev};},[]);
  const on=clamp(f,T.boxUp-14,T.boxUp+34,Easing.inOut(Easing.cubic));if(on<=0)return null;
  const inHouse=clamp(f,T.orbit+10,T.orbit+40)*(1-clamp(f,T.junction,T.junction+25));
  const dimO=clamp(f,T.boxUp+25,T.boxUp+40)*(1-clamp(f,T.numbers-14,T.numbers-4));
  const cur=clamp(f,T.boxUp+10,T.boxUp+50)*(1-0.75*inHouse);k.cm.uniforms.o.value=MK.cur*cur;k.cm.uniforms.h.value=1.7;
  const v0=T.orbit-4,vol=clamp(f,v0,v0+34,Easing.inOut(Easing.cubic)),vo=1-clamp(f,v0+Math.round((T.junction-T.orbit)*0.42),v0+Math.round((T.junction-T.orbit)*0.56));
  const cO=clamp(f,T.boxUp+45,T.boxUp+60)*(1-clamp(f,T.routes,T.routes+30))*(1-0.6*inHouse);
  return <>
    <mesh geometry={k.fill} position={[0,0.24,0]} renderOrder={11}><meshBasicMaterial color={MK.fill} transparent opacity={MK.fo*on*(1-inHouse)} depthWrite={false} toneMapped={false}/></mesh>
    <mesh geometry={k.cg} material={k.cm} renderOrder={11} frustumCulled={false}/>
    <L g={k.edge} p={on} o={1-0.25*inHouse}/>
    {k.dims.map((d,i)=><L key={i} g={d} p={clamp(f,T.boxUp+22+i*8,T.boxUp+44+i*8)} o={0.9*dimO}/>)}
    {CINEMA&&f>=v0&&<L g={k.volume} p={vol} o={0.85*vo}/>}
    {k.corner&&k.corner.map((c,i)=><L key={'c'+i} g={c} p={clamp(f,T.boxUp+45+i*8,T.boxUp+75+i*8)} o={(i?0.6:1)*cO}/>)}
    {!CINEMA&&f>T.orbit+10&&f<T.junction+20&&k.chev.map((c,i)=><L key={'v'+i} g={c} o={clamp(f,T.orbit+12,T.orbit+28)*(1-clamp(f,T.junction,T.junction+18))*(0.35+0.65*Math.max(0,Math.cos((f-T.orbit)/11-i*0.9)))}/>)}
  </>;
};
