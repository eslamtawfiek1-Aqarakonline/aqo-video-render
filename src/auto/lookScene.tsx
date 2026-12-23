// Buildings and trees of the drawn styles (look.ts): scale model, drawing sheet, poster map.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {LK} from './look';

// everything between the long lens and the place the classic camera would stand is cut away (set every frame in SceneAuto)
export const clip=new THREE.Plane(new THREE.Vector3(0,1,0),1e6);
const GROW='float gk=clamp((uF-rt)/26.0,0.0,1.0); float gb=1.0+2.9*pow(gk-1.0,3.0)+1.9*pow(gk-1.0,2.0); transformed.y*=gk<=0.0?0.001:gb;'; // rise one after the other (rt = start frame)
const V_HEAD='#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vBC; uniform float uF; attribute float rt; attribute float bc;';
const V_POS='#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.0)).xyz; vWN=normalize(mat3(modelMatrix)*normal); vBC=bc;';
const F_HEAD='#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vBC;';
const WIN=`float wallF=1.0-step(0.5,abs(vWN.y)); float uu=abs(vWN.z)>abs(vWN.x)?vWP.x:vWP.z; float fl=vWP.y/3.2; float trim=step(vBC,-0.5);
  float win=wallF*(1.0-trim)*step(0.28,fract(uu/3.4))*step(fract(uu/3.4),0.72)*step(0.35,fract(fl))*step(fract(fl),0.78)*step(1.0,fl);`;
// bc = -1 cornice, 0..1 building tone (same attributes as the classic mesh)
const COLOR:Record<string,string>={
  // matte card: windows only engraved, roofs a touch brighter
  model:`${WIN} diffuseColor.rgb=mix(vec3(0.93,0.90,0.84),vec3(0.98,0.965,0.93),step(0.5,vWN.y)); diffuseColor.rgb*=1.0-0.13*win; diffuseColor.rgb*=mix(0.86,1.0,smoothstep(0.0,5.0,vWP.y));`,
  // hidden-line drawing: faces in the paper colour, just enough tone to read the volume
  blueprint:'float sh=vWN.y>0.5?1.0:abs(vWN.x)>abs(vWN.z)?0.72:0.5; diffuseColor.rgb=mix(vec3(0.004,0.035,0.13),vec3(0.018,0.10,0.30),sh);',
  // poster: four flat colours, three tones (roof / light side / dark side)
  flat:`${WIN} vec3 p=vBC<0.0?vec3(1.0,1.0,1.0):vBC<0.3?vec3(1.0,0.42,0.30):vBC<0.5?vec3(1.0,0.62,0.10):vBC<0.72?vec3(0.16,0.50,0.90):vec3(1.0,0.93,0.80);
    float sh=vWN.y>0.5?1.0:(vWN.x*0.8+vWN.z*0.6)>0.0?0.80:0.52; diffuseColor.rgb=mix(p,vec3(1.0),vWN.y>0.5?0.35:0.0)*sh; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.05,0.04,0.17),win*0.55);`,
};
export function styledBuildings(list:any[]){
  const m:THREE.Material=LK.unlit?new THREE.MeshBasicMaterial({color:'#fff',toneMapped:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}):new THREE.MeshStandardMaterial({color:'#fff',roughness:1});
  m.clippingPlanes=[clip];
  const u={uGrow:{value:1},uNight:{value:0},uF:{value:0},uR:{value:1e7},uO:{value:new THREE.Vector2()}};
  m.onBeforeCompile=(s)=>{
    s.uniforms.uF=u.uF;
    s.vertexShader=s.vertexShader.replace('#include <common>',V_HEAD).replace('#include <begin_vertex>','#include <begin_vertex>\n'+GROW).replace('#include <project_vertex>',V_POS);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',F_HEAD).replace('#include <color_fragment>','#include <color_fragment>\n'+COLOR[LK.id]);
  };
  // drawing sheet: every building edge in white ink
  let lines:THREE.Group|null=null;
  if(LK.id==='blueprint'){
    const P:number[]=[],T:number[]=[];const seg=(a:number[],b:number[],rt:number)=>{P.push(...a,...b);T.push(rt,rt);};
    for(const b of list){const n=b.p.length,rt=b.rt??55;for(let i=0;i<n;i++){const A=b.p[i],B=b.p[(i+1)%n];
      seg([A[0],b.h+0.4,A[1]],[B[0],b.h+0.4,B[1]],rt);seg([A[0],0.2,A[1]],[A[0],b.h+0.4,A[1]],rt);seg([A[0],0.2,A[1]],[B[0],0.2,B[1]],rt);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('rt',new THREE.Float32BufferAttribute(T,1));
    // WebGL lines are always 1 px: three copies, one pixel apart, make a pen stroke
    lines=new THREE.Group();
    for(const [ox,oy] of [[0,0],[1.1,0],[0,1.1]]){
      const L=new THREE.LineSegments(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,clipping:true,clippingPlanes:[clip],uniforms:{uF:u.uF,uO:{value:new THREE.Vector2(ox/540,oy/960)}},
        vertexShader:`#include <clipping_planes_pars_vertex>
          uniform float uF; uniform vec2 uO; attribute float rt; varying float vK; void main(){vec3 transformed=position; ${GROW} vK=gk; vec4 mvPosition=modelViewMatrix*vec4(transformed,1.0); gl_Position=projectionMatrix*mvPosition; gl_Position.xy+=uO*gl_Position.w;
          #include <clipping_planes_vertex>
          }`,
        fragmentShader:`#include <clipping_planes_pars_fragment>
          varying float vK; void main(){
          #include <clipping_planes_fragment>
          gl_FragColor=vec4(0.86,0.93,1.0,0.8*vK);}`}));
      L.frustumCulled=false;lines.add(L);}
  }
  return {m,u,lines};
}

export function styledTrees(trees:number[][]){
  const paint=(g0:THREE.BufferGeometry,c:string,top?:string)=>{const g=g0.toNonIndexed();const a=new THREE.Color(c),b=new THREE.Color(top||c);const p=g.attributes.position,n=p.count;const arr=new Float32Array(n*3);g.computeBoundingBox();const y0=g.boundingBox!.min.y,y1=g.boundingBox!.max.y;
    for(let i=0;i<n;i++){const k=top?(p.getY(i)-y0)/(y1-y0||1):0;arr.set([a.r+(b.r-a.r)*k,a.g+(b.g-a.g)*k,a.b+(b.b-a.b)*k],i*3);}g.setAttribute('color',new THREE.BufferAttribute(arr,3));g.deleteAttribute('uv');return g;};
  let geo:THREE.BufferGeometry,mat:THREE.Material;
  if(LK.id==='blueprint'){ // the plan symbol of a tree: a circle with a cross
    geo=mergeGeometries([paint(new THREE.RingGeometry(2.0,2.35,14).rotateX(-Math.PI/2),'#a9cdf5'),paint(new THREE.PlaneGeometry(3.4,0.3).rotateX(-Math.PI/2),'#a9cdf5'),paint(new THREE.PlaneGeometry(0.3,3.4).rotateX(-Math.PI/2),'#a9cdf5')])!.translate(0,0.5,0);
    mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,transparent:true,opacity:0.6,depthWrite:false});
  }else if(LK.id==='flat'){
    geo=mergeGeometries([paint(new THREE.CylinderGeometry(0.35,0.35,3,5).translate(0,1.5,0),'#8a4b2f'),paint(new THREE.IcosahedronGeometry(2.7,1).translate(0,4.8,0),'#1f9d55','#7be08a')])!;
    mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  }else{ // sponge balls on pins
    geo=mergeGeometries([paint(new THREE.CylinderGeometry(0.14,0.14,3,4).translate(0,1.5,0),'#b9a98c'),paint(new THREE.IcosahedronGeometry(2.4,1).translate(0,4.2,0),'#93a77c','#b9c8a2')])!;
    geo.computeVertexNormals();mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  }
  mat.clippingPlanes=[clip];
  const im=new THREE.InstancedMesh(geo,mat,trees.length);const o=new THREE.Object3D();
  trees.forEach((t,i)=>{o.position.set(t[0],0,-t[1]);o.scale.setScalar(t[3]);o.updateMatrix();im.setMatrixAt(i,o.matrix);});
  im.instanceMatrix.needsUpdate=true;im.frustumCulled=false;im.castShadow=LK.id==='model';return [im];
}
