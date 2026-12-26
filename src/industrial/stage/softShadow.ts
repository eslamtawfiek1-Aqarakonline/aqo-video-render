// Shadow edges of the industrial films: at the height these films are shot from, a low sun draws the shadow map's own steps on walls and
// floors. Sixteen samples (a box three shadow pixels wide, weighted at its rim) turn the steps into one soft edge. Applied to the
// materials of this scene only; the engine's own filter in atmos.ts is not changed for the land films.
import * as THREE from 'three';
const OLD=/shadow=mix\(mix\(texture2DCompare\(shadowMap,sb,shadowCoord\.z\)[\s\S]*?sf\.y\);/;
const NEW=(()=>{const t=(i:number,j:number)=>`texture2DCompare(shadowMap,sb+ts*vec2(${i}.0,${j}.0),shadowCoord.z)`;const row=(j:number)=>`((1.0-sq.x)*${t(-1,j)}+${t(0,j)}+${t(1,j)}+sq.x*${t(2,j)})`;
  return `vec2 sq=fract(sp); shadow=((1.0-sq.y)*${row(-1)}+${row(0)}+${row(1)}+sq.y*${row(2)})/9.0;`;})();
export function softShadows(scene:THREE.Object3D){scene.traverse(o=>{for(const m of [(o as any).material].flat())if(m&&m.isMeshLambertMaterial&&!m.userData.soft){m.userData.soft=1;const first=m.onBeforeCompile,key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+'-soft';
  m.onBeforeCompile=(s:any,r:any)=>{first.call(m,s,r);s.fragmentShader=s.fragmentShader.replace(OLD,NEW);};m.needsUpdate=true;}});}
