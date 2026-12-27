// The place: the city map around the property (streets, green, neighbouring buildings) and the property itself. Reuses the ground, trees,
// sky and light system of the picture engine; adds the industrial district and the industrial buildings.
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {BUILDINGS, TREES, PLOT} from '../../auto/mapAuto';
import {Ground, GU} from '../../auto/engine/ground';
import {forest} from '../../auto/engine/trees';
import {skyMaterial, installGrade} from '../../auto/engine/atmos';
import {setLineView} from '../../auto/engine/lines';
import {districtGeometry, districtMaterial, GROW} from '../assets/district';
import {buildVolume, roofY} from '../assets/hall';
import {complete} from '../assets/presets';
import {Geo, MAT} from '../assets/mesh';
import {yardOf} from '../assets/yard';
import {surface, depth, IU} from '../materials/surface';
import {FILM} from '../film';
import {FACE_ROT, MID} from '../frame';
import {softShadows} from './softShadow';
import type {Now} from '../light';
import type {Pose} from '../../auto/engine/fit';
installGrade();
export type Stage={cam:Pose;light:Now;plan:number;planR:number;show:number;cut:number|null;door:number;inside:number};
const lx=new THREE.Vector3(),ly=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);let shadowKey='';
export const VOLUMES=FILM.volumes.map(complete);
export const World:React.FC<{f:number;s:Stage}>=({f,s})=>{
  const {gl,scene,size,camera}=useThree();
  const o=useMemo(()=>{const un={uPlan:GU.uPlan,uPlanR:GU.uPlanR,uP:GU.uP};
    const sun=new THREE.DirectionalLight('#fff',1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;const hemi=new THREE.HemisphereLight('#fff','#fff',1);
    const cm=districtMaterial(un),dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});dm.customProgramCacheKey=()=>'aqo-ind-district-depth';
    dm.onBeforeCompile=q=>{Object.assign(q.uniforms,un);q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nuniform float uPlan; uniform float uPlanR; uniform vec2 uP;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+GROW);};
    const cells=new Map<string,any[]>();for(const b of BUILDINGS){const k=Math.floor(b.p[0][0]/400)+','+Math.floor(b.p[0][1]/400);(cells.get(k)||cells.set(k,[]).get(k)!).push(b);}
    const city=[...cells.values()].map(L=>{const m=new THREE.Mesh(districtGeometry(L),cm);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=dm;m.renderOrder=-28;return m;});
    // the property, in its own axes
    const own=new THREE.Group();own.position.set(MID[0],0.16,MID[1]);own.rotation.y=FACE_ROT;const sm=surface('solid'),lm=surface('light',{side:THREE.FrontSide}),dp=depth();
    const add=(g:Geo,x:number,z:number,m:THREE.Material,shade=true)=>{if(g.empty)return null;const q=g.geometry();q.translate(x,0,z);const t=new THREE.Mesh(q,m);t.castShadow=shade;t.receiveShadow=true;t.customDepthMaterial=dp;t.frustumCulled=false;t.renderOrder=-30;own.add(t);return t;};
    let door:THREE.Mesh|null=null;let hall={w:20,d:40,eave:7,ridge:9,x:0,z:0,bay:6,odd:0,along:0,sky:0,dx:0,dw:4,dh:4};
    VOLUMES.forEach((v,i)=>{if(FILM.detail!=='documented'&&!(FILM.detail==='concept'&&v.openings.length)){const g=new Geo();const p={m:MAT.MASS,s:0.5};const t=(v.ridge??v.eave);g.box(-v.w/2,0,-v.d/2,v.w/2,v.eave+(v.parapet||0),v.d/2,p,true);
        if(t>v.eave){const al=v.ridgeAlong==='front';const P=(a:number,b:number,y:number):[number,number,number]=>al?[b,y,a]:[a,y,b];const hs=(al?v.d:v.w)/2,hr=(al?v.w:v.d)/2;for(const e of [1,-1]){const q=[P(e*hs,-hr,v.eave),P(e*hs,hr,v.eave),P(0,hr,t),P(0,-hr,t)];if((e>0)===al)q.reverse();g.quad(q[3],q[2],q[1],q[0],p,[[0,0],[2*hr,0],[2*hr,hs],[0,hs]]);const r=[P(-hs,e*hr,v.eave),P(hs,e*hr,v.eave),P(0,e*hr,t),P(0,e*hr,t)];if((e>0)===al)r.splice(0,2,r[1],r[0]);g.quad(r[0],r[1],r[2],r[3],p,[[-hs,v.eave],[hs,v.eave],[0,t],[0,t]]);}}
        add(g,v.x,v.z,sm);return;}
      const b=buildVolume(v);add(b.shell,v.x,v.z,sm);add(b.roofLight,v.x,v.z,lm,false);
      const d=add(b.door,v.x,v.z,sm);if(i===FILM.main||VOLUMES.length===1){door=d;hall={w:v.w,d:v.d,eave:v.eave,ridge:v.ridge??v.eave,x:v.x,z:v.z,bay:b.bay,odd:b.bays%2,along:v.ridgeAlong==='front'?1:0,sky:v.skylights?1:0,dx:b.main?.side==='front'?b.main.x:v.x,dw:b.main?.w??0,dh:b.main?.h??0};}});
    const y=yardOf(FILM,VOLUMES);add(y,0,0,sm);
    IU.uHall.value.set(hall.w,hall.d,(hall.eave+hall.ridge)/2,hall.ridge);IU.uHallAt.value.set(hall.x,0,hall.z);IU.uBay.value.set(hall.bay,hall.sky,hall.along,hall.odd?1:0);
    return {sun,hemi,city,own,door:door as THREE.Mesh|null,hall,trees:forest(TREES,PLOT.cx,PLOT.cz,un),sky:skyMaterial()};},[]);
  useLayoutEffect(()=>softShadows(scene),[scene]);
  const l=s.light;GU.uPlan.value=s.plan;GU.uPlanR.value=s.planR;o.own.visible=s.show>0.001;IU.uCutOn.value=s.cut===null?0:1;IU.uCut.value=s.cut??1e4;
  if(o.door)o.door.position.y=s.door*(o.hall.dh-0.35);if(o.door)o.door.visible=true;IU.uDoor.value.set(o.hall.dx,o.hall.dw,o.hall.dh*Math.max(0.02,s.door),o.hall.dw?s.door:0);
  setLineView(size.width,size.height);
  gl.toneMapping=THREE.CustomToneMapping;gl.toneMappingExposure=l.ex;gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.shadowMap.autoUpdate=false;
  scene.fog=null;const c=camera as THREE.PerspectiveCamera;c.fov=s.cam.fov||38;c.near=s.inside?0.25:Math.max(0.5,Math.min(20,s.cam.pos[1]*0.12));c.far=20000;c.position.set(...s.cam.pos);c.up.copy(UP);c.lookAt(...s.cam.tgt);c.updateProjectionMatrix();c.updateMatrixWorld();
  o.sun.color.setRGB(l.sun[0],l.sun[1],l.sun[2]);const day=l.sun[0]>0.02;o.sun.castShadow=day;o.sun.intensity=1;o.hemi.color.setRGB(l.as[0],l.as[1],l.as[2]);o.hemi.groundColor.setRGB(l.ag[0],l.ag[1],l.ag[2]);o.hemi.intensity=l.ai*1.25;
  if(day){const {pos,tgt}=s.cam;const dist=Math.hypot(pos[0]-tgt[0],pos[1]-tgt[1],pos[2]-tgt[2]);let half=48;while(half<dist*0.62&&half<620)half*=1.45;const tx=2*half/2048;
    lx.crossVectors(UP,l.dir).normalize();ly.crossVectors(l.dir,lx);const q=new THREE.Vector3(tgt[0],0,tgt[2]);const a=Math.round(q.dot(lx)/tx)*tx,b=Math.round(q.dot(ly)/tx)*tx;q.copy(lx).multiplyScalar(a).addScaledVector(ly,b);q.addScaledVector(l.dir,-q.y/l.dir.y);
    o.sun.target.position.copy(q);o.sun.position.copy(q).addScaledVector(l.dir,1500);o.sun.target.updateMatrixWorld();const k=o.sun.shadow.camera;k.left=-half;k.right=half;k.top=half;k.bottom=-half;k.near=100;k.far=3200;k.updateProjectionMatrix();o.sun.shadow.normalBias=tx*1.4;o.sun.shadow.radius=1.4;
    const key=[half,a.toFixed(2),b.toFixed(2),l.dir.x.toFixed(5),l.dir.y.toFixed(5),s.cut===null?'':s.cut.toFixed(2),s.door.toFixed(3),s.plan>0.001?f:'',s.show>0.001].join();gl.shadowMap.needsUpdate=key!==shadowKey||!o.sun.shadow.map;shadowKey=key;}
  return <>
    <mesh scale={12000} position={[s.cam.pos[0],0,s.cam.pos[2]]} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[1,48,24]}/><primitive object={o.sky} attach="material"/></mesh>
    <primitive object={o.sun}/><primitive object={o.sun.target}/><primitive object={o.hemi}/>
    <Ground/>
    {o.city.map((c2,i)=><primitive key={'c'+i} object={c2}/>)}
    {o.trees.map((t,i)=><primitive key={i} object={t}/>)}
    <primitive object={o.own}/>
  </>;
};
void roofY;
