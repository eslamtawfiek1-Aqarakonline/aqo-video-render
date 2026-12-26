import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {dress} from './atmos';
import {SKIN, surface} from './skin';
// the area number: pale cut stone, warm inside its shade so it reads from the front at any hour
// the car on the way to the main road: painted body, dark glass, no glow
export function carGeometry(){
  const side=(p:number[][],w:number,b:number)=>{const s=new THREE.Shape();p.forEach((q,i)=>i?s.lineTo(q[0],q[1]):s.moveTo(q[0],q[1]));s.closePath();return new THREE.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2}).translate(0,0,-w/2+b).rotateY(-Math.PI/2);};
  const body=side([[-2.1,0.42],[-2.15,0.95],[-1.75,1.08],[0.95,1.02],[2.05,0.82],[2.15,0.42]],1.78,0.09),cab=side([[-1.65,1.05],[-1.05,1.50],[0.10,1.52],[0.95,1.04]],1.56,0.10);
  const wheels=[-1.32,1.35].flatMap(z=>[-0.82,0.82].map(x=>new THREE.CylinderGeometry(0.33,0.33,0.2,16).rotateZ(Math.PI/2).translate(x,0.33,z).toNonIndexed()));
  return mergeGeometries([body,cab,...wheels].map(g=>{const q=g.index?g.toNonIndexed():g;q.deleteAttribute('uv');return q;}))!;}
export const carMaterial=()=>{const m=dress(new THREE.MeshLambertMaterial({color:'#fff',transparent:true}),'car',{vertHead:'varying float vY;',vert:'vY=position.y;',head:'varying float vY;',frag:surface('vec3 rf=reflect(V,normalize(vWn)); float g=step(1.12,vY)*step(vY,1.46)*step(abs(vWn.y),0.9); diffuseColor.rgb=mix(vec3(0.62,0.61,0.58),vec3(0.03,0.035,0.04),g); if(vY<0.44) diffuseColor.rgb=vec3(0.025); glowK=skyCol(rf)*(0.05+0.25*g);',SKIN.car)});return m;};
export const numberMaterial=()=>dress(new THREE.MeshLambertMaterial({color:'#fff'}),'number',{frag:surface('vec4 a=texture2D(uNz,vec2(vW.x+vW.z,vW.y)*0.35), b=texture2D(uNz,vec2(vW.x-vW.z,vW.y)*2.2); diffuseColor.rgb=vec3(0.78,0.71,0.60)*(0.90+0.18*a.g)*(0.94+0.12*b.b); glowK=vec3(0.24,0.19,0.13)*(0.6+0.4*uNight);',SKIN.number)});
