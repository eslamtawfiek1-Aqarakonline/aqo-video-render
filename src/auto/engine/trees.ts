// Trees and palms of the map as leaf masses: rounded lobes with a ragged leafy edge, dark inside and light on top. Instanced, two
// levels of detail (full near the plot, two lobes far away).
import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {dress} from './atmos';
import {SKIN, surface} from './skin';
const R0=(seed:number)=>()=>{seed=Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0;return ((seed^seed>>>14)>>>0)/4294967296;};
// aK: x = 0 bark, 1 leaf; y = how deep in the crown (0 dark, 1 outside)
const tag=(g0:THREE.BufferGeometry,leaf:number,depth:(x:number,y:number,z:number)=>number)=>{const g=g0.index?g0.toNonIndexed():g0;const p=g.attributes.position,a=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){a[i*2]=leaf;a[i*2+1]=depth(p.getX(i),p.getY(i),p.getZ(i));}g.setAttribute('aK',new THREE.BufferAttribute(a,2));g.deleteAttribute('uv');return g;};
function crown(lobes:number[][],det:number,seed:number){const r=R0(seed);const top=Math.max(...lobes.map(l=>l[1]+l[3])),bot=Math.min(...lobes.map(l=>l[1]-l[3]));
  return lobes.map(([x,y,z,s])=>{const g=new THREE.IcosahedronGeometry(1,det);const p=g.attributes.position,n=g.attributes.normal;const f=[r()*6,r()*6,r()*6];
    for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i);const w=1+0.13*Math.sin(a*4.1+f[0])*Math.sin(b*3.7+f[1])+0.10*Math.sin(c*5.3+f[2]);const X=x+a*s*w,Y=y+b*s*w*0.86,Z=z+c*s*w;p.setXYZ(i,X,Y,Z);
      const q=new THREE.Vector3(a*0.55+X*0.16,b*0.6+(Y-(top+bot)/2)*0.16,c*0.55+Z*0.16).normalize();n.setXYZ(i,q.x,q.y,q.z);}
    return tag(g,1,(X,Y,Z)=>Math.min(1,Math.max(0,0.25+0.85*(Y-bot)/(top-bot)+0.12*Math.hypot(X,Z)-0.15)));});}
const small=(g:THREE.BufferGeometry)=>mergeVertices(g,1e-3); // shared corners are worked out once
const TREE=()=>small(mergeGeometries([tag(new THREE.CylinderGeometry(0.13,0.22,3.2,6).translate(0,1.6,0),0,()=>1),...crown([[0,4.7,0,1.75],[1.15,4.1,0.35,1.2],[-0.95,4.25,0.75,1.25],[0.1,4.05,-1.15,1.2],[0.25,5.75,0.1,1.15]],1,5)])!);
const TREE_MID=()=>small(mergeGeometries(crown([[0,4.6,0,2.05],[0.35,5.5,0.2,1.35]],1,9))!);
const TREE_FAR=()=>small(mergeGeometries(crown([[0.05,4.75,0.05,2.3]],1,9))!);
function palm(n:number,seg:number){const r=R0(31);const gs=[tag(new THREE.CylinderGeometry(0.17,0.27,7.6,6,3).translate(0,3.8,0),0,()=>1)];
  for(let k=0;k<n;k++){const az=k*2.39996+r()*0.3,el=0.95-1.35*(k/n),L=3.1+r()*0.5;const P:number[]=[];const at=(t:number)=>{const a=el-t*1.25;let x=0,y=0;const m=6;for(let i=0;i<m;i++){const b=el-(t*(i+0.5)/m)*1.25;x+=Math.cos(b)*t*L/m;y+=Math.sin(b)*t*L/m;}return [x,y,0.40*Math.sin(Math.PI*Math.min(1,0.12+t*0.9)),a];};
    const N:number[]=[];for(let i=0;i<seg;i++){const [x0,y0,w0]=at(i/seg),[x1,y1,w1]=at((i+1)/seg);for(const e of [-1,1]){const d=0.35;const q=[[x0,y0,0],[x1,y1,0],[x1,y1-w1*d,e*w1],[x0,y0,0],[x1,y1-w1*d,e*w1],[x0,y0-w0*d,e*w0]];for(const v of q){P.push(...v);N.push(0.25,0.95,e*0.25);}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.rotateY(az).translate(0,7.6,0);
    gs.push(tag(g,2,(X,Y,Z)=>Math.min(1,0.35+Math.hypot(X,Z)*0.25)));}
  return mergeGeometries(gs)!;}
export function forest(trees:number[][],px:number,pz:number,uniforms:Record<string,{value:any}>,density=1){
  const mat=(name:string,leafy:boolean)=>dress(new THREE.MeshLambertMaterial({color:'#fff',side:leafy?THREE.FrontSide:THREE.DoubleSide}),name,{uniforms,
    vertHead:'attribute vec2 aK; varying vec2 vK; varying float vI; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;',
    vert:`vK=aK; vec3 ip=vec3(instanceMatrix[3][0],0.0,instanceMatrix[3][2]); vI=fract(sin(dot(ip.xz,vec2(12.9898,78.233)))*43758.5453); transformed.x+=sin(uF*0.045+vI*6.3+position.y*0.4)*0.012*position.y; if(uPlan>0.001) transformed*=mix(1.0,max(0.001,1.0-smoothstep(uPlanR-50.0,uPlanR,length(ip.xz-uP))),uPlan);`,
    head:'varying vec2 vK; varying float vI;',
    frag:surface(`vec4 a=texture2D(uNz,vW.xz*0.34+vW.y*vec2(0.21,0.17)+vI), b=texture2D(uNz,vec2(vW.x+vW.z*0.6,vW.y+0.45*(vW.x-vW.z))*0.8+vI*3.0); float dist=length(vW-cameraPosition);
      if(vK.x>0.5&&vK.x<1.5){ float rim=abs(dot(normalize(vWn),V)); float cut=(b.g*0.65+a.b*0.35); if(dist<420.0&&rim<0.52*cut) discard;
        vec3 g=mix(vec3(0.026,0.050,0.017),vec3(0.090,0.135,0.040),vK.y*0.75+0.25*a.g); g=mix(g,vec3(0.095,0.098,0.050),step(0.72,vI)*0.45); g*=0.62+0.75*b.g; diffuseColor.rgb=g*(0.8+0.4*vI); aoK=0.35+0.65*vK.y; sunK=0.35+0.75*vK.y*(0.55+0.7*b.b);
        glowK+=uSunCol*vec3(0.026,0.032,0.007)*pow(max(dot(V,uSun),0.0),3.0)*vK.y*b.g; }
      else if(vK.x>1.5){ float leaf=b.b; if(dist<260.0&&leaf<0.30) discard; diffuseColor.rgb=mix(vec3(0.035,0.052,0.020),vec3(0.100,0.118,0.048),vK.y)*(0.7+0.5*b.g); aoK=0.45+0.5*vK.y; glowK+=uSunCol*vec3(0.03,0.035,0.008)*pow(max(dot(V,uSun),0.0),3.0); }
      else diffuseColor.rgb=vec3(0.20,0.145,0.095)*(0.6+0.7*b.g);`,leafy?SKIN.leaf:SKIN.palm)});
  const leaf=mat('tree',true),pal=mat('palm',false);const o=new THREE.Object3D();const out:THREE.InstancedMesh[]=[];
  // in squares of the map, so what is behind the camera costs nothing
  const CELL=450;
  const mk=(all:number[][],geo:THREE.BufferGeometry,m:THREE.Material,shadow:boolean)=>{const cells=new Map<string,number[][]>();for(const t of all){const k=Math.floor(t[0]/CELL)+','+Math.floor(t[1]/CELL);(cells.get(k)||cells.set(k,[]).get(k)!).push(t);}
    for(const L of cells.values()){const im=new THREE.InstancedMesh(geo,m,L.length);L.forEach((t,i)=>{o.position.set(t[0],0,-t[1]);o.rotation.set(0,(t[0]*13.7+t[1]*7.1)%6.28,0);o.scale.set(t[3],t[3]*(0.88+0.3*Math.abs((t[0]*3.1+t[1])%1)),t[3]);o.updateMatrix();im.setMatrixAt(i,o.matrix);});
      im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();im.castShadow=shadow;im.receiveShadow=false;im.renderOrder=-29;out.push(im);}};
  const d=(t:number[])=>Math.hypot(t[0]-px,-t[1]-pz);const A=trees.filter(t=>t[2]===0),B=trees.filter(t=>t[2]===1);void density;
  mk(A.filter(t=>d(t)<300),TREE(),leaf,true);mk(A.filter(t=>d(t)>=300&&d(t)<800),TREE_MID(),leaf,true);mk(A.filter(t=>d(t)>=800),TREE_FAR(),leaf,false);
  mk(B.filter(t=>d(t)<350),palm(15,4),pal,true);mk(B.filter(t=>d(t)>=350),palm(8,2),pal,false);
  return out;
}
