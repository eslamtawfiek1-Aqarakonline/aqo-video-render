import * as THREE from 'three';
import {staticFile, delayRender, continueRender} from 'remotion';
// a picture that holds numbers, not colours
export function loadData(name:string){const h=delayRender('data '+name);const t=new THREE.TextureLoader().load(staticFile(name),()=>continueRender(h),undefined,()=>continueRender(h));
  t.colorSpace=THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;return t;}
