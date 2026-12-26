// The world of the new engine: sky, one sun with one shadow, ground, city, trees and the illustrative house. SceneAuto keeps what
// is written over it (labels, area number, routes, services).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {BUILDINGS, TREES, PLOT, FACE_ROT} from '../mapAuto';
import {Ground, GU} from './ground';
import {cityGeometry, cityMaterial} from './buildings';
import {forest} from './trees';
import {houseGeometry, houseMaterial, houseDepth, HU} from './house';
import {Light, setLight, skyMaterial, installGrade, U} from './atmos';
import {setLineView} from './lines';
installGrade();

export type WorldState={light:Light;pos:number[];tgt:number[];rise:number;plan:number;planR:number;house:number;exposure?:number};
const RISE={uRise:{value:1}};
const lx=new THREE.Vector3(),ly=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
let shadowKey='';
export const World:React.FC<{f:number;s:WorldState}>=({f,s})=>{
  const {gl,scene,size}=useThree();
  const o=useMemo(()=>{const un={...RISE,uPlan:GU.uPlan,uPlanR:GU.uPlanR,uP:GU.uP};
    const sun=new THREE.DirectionalLight('#fff',1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;const hemi=new THREE.HemisphereLight('#fff','#fff',1);
    const cm=cityMaterial(un),cells=new Map<string,any[]>();for(const b of BUILDINGS){const k=Math.floor(b.p[0][0]/400)+','+Math.floor(b.p[0][1]/400);(cells.get(k)||cells.set(k,[]).get(k)!).push(b);} // squares: only what is in the picture is worked on
    const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dm.customProgramCacheKey=()=>'aqo-city-depth';dm.onBeforeCompile=q=>{Object.assign(q.uniforms,un,{uF:U.uF});
      q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aS; uniform float uF; uniform float uRise; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;').replace('#include <begin_vertex>',`#include <begin_vertex>
        float gk=clamp((uF-aS.y)/34.0,0.0,1.0); gk=1.0-pow(1.0-gk,3.0); transformed.y*=mix(1.0,max(gk,0.001),uRise); if(uPlan>0.001) transformed.y*=mix(1.0,max(0.02,1.0-smoothstep(uPlanR-60.0,uPlanR+4.0,length(position.xz-uP))),uPlan);`);};
    const city=[...cells.values()].map(L=>{const m=new THREE.Mesh(cityGeometry(L,PLOT.cx,PLOT.cz),cm);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=dm;m.renderOrder=-28;return m;});
    const house=new THREE.Mesh(houseGeometry(),houseMaterial());house.customDepthMaterial=houseDepth();house.castShadow=house.receiveShadow=true;house.position.set(PLOT.cx,0.14,PLOT.cz);house.rotation.y=FACE_ROT;house.frustumCulled=false;house.renderOrder=-30;
    return {sun,hemi,city,house,trees:forest(TREES,PLOT.cx,PLOT.cz,un),sky:skyMaterial()};},[]);
  const l=setLight(s.light,f);RISE.uRise.value=s.rise;GU.uPlan.value=s.plan;GU.uPlanR.value=s.planR;HU.uBuild.value=s.house;o.house.visible=s.house>0.001;
  setLineView(size.width,size.height);
  gl.toneMapping=THREE.CustomToneMapping;gl.toneMappingExposure=(s.exposure??1.22)*(1+0.55*l.n);gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.shadowMap.autoUpdate=false;
  scene.fog=new THREE.Fog(new THREE.Color(l.haze[0],l.haze[1],l.haze[2]),2500,14000); // for the marks and lines that are not dressed
  // the shadow follows what the camera looks at, moved in whole shadow pixels so edges never crawl
  o.sun.color.setRGB(l.sun[0],l.sun[1],l.sun[2]);const day=l.sun[0]>0.02;o.sun.castShadow=day;o.sun.intensity=1;
  o.hemi.color.setRGB(l.as[0],l.as[1],l.as[2]);o.hemi.groundColor.setRGB(l.ag[0],l.ag[1],l.ag[2]);o.hemi.intensity=l.ai*1.25;
  if(day){const dist=Math.hypot(s.pos[0]-s.tgt[0],s.pos[1]-s.tgt[1],s.pos[2]-s.tgt[2]);let half=64;while(half<dist*0.95&&half<620)half*=1.45;const tx=2*half/2048;
    lx.crossVectors(UP,l.dir).normalize();ly.crossVectors(l.dir,lx);const c=new THREE.Vector3(s.tgt[0],0,s.tgt[2]);const a=Math.round(c.dot(lx)/tx)*tx,b=Math.round(c.dot(ly)/tx)*tx;c.copy(lx).multiplyScalar(a).addScaledVector(ly,b);
    c.addScaledVector(l.dir,-c.y/l.dir.y);o.sun.target.position.copy(c);o.sun.position.copy(c).addScaledVector(l.dir,1500);o.sun.target.updateMatrixWorld();
    const k=o.sun.shadow.camera;k.left=-half;k.right=half;k.top=half;k.bottom=-half;k.near=100;k.far=3200;k.updateProjectionMatrix();o.sun.shadow.normalBias=tx*1.6;o.sun.shadow.radius=1.4;
    const growing=(s.rise>0&&f<150)||s.plan>0.001;const key=[half,a.toFixed(2),b.toFixed(2),l.dir.x.toFixed(5),l.dir.y.toFixed(5),s.house.toFixed(4),growing?f:''].join();
    gl.shadowMap.needsUpdate=key!==shadowKey||!o.sun.shadow.map;shadowKey=key;} // nothing moved: last frame's shadow is still right
  return <>
    <mesh scale={12000} position={[s.pos[0],0,s.pos[2]]} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[1,48,24]}/><primitive object={o.sky} attach="material"/></mesh>
    <primitive object={o.sun}/><primitive object={o.sun.target}/><primitive object={o.hemi}/>
    <Ground/>
    {o.city.map((c,i)=><primitive key={'c'+i} object={c}/>)}
    {o.trees.map((t,i)=><primitive key={i} object={t}/>)}
    <primitive object={o.house}/>
  </>;
};
