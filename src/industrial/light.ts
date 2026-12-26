// The light of the industrial films. Values for the one light system of the engine (atmos.ts U): five kinds of day, one sun for the
// whole film, so two scenes that follow each other never disagree about where the light comes from.
import * as THREE from 'three';
import {U} from '../auto/engine/atmos';
import {FACE_ANG} from '../auto/mapAuto';
type L={el:number;sun:number[];top:number[];hor:number[];haze:number[];glow:number[];as:number[];ag:number[];ai:number;k:number;cover:number;ex:number};
export const PRESET:Record<'daylight'|'golden'|'overcast'|'interior'|'night',L>={
  daylight:{el:0.62,sun:[5.9,5.0,3.75],top:[.036,.150,.47],hor:[.40,.57,.80],haze:[.50,.58,.66],glow:[.30,.22,.12],as:[.50,.68,.96],ag:[.58,.48,.35],ai:1.16,k:.00007,cover:.44,ex:1.20},
  golden:  {el:0.34,sun:[6.1,3.95,2.05],top:[.060,.155,.42],hor:[.86,.68,.49],haze:[.78,.62,.46],glow:[1.0,.52,.18],as:[.60,.64,.78],ag:[.58,.41,.27],ai:1.22,k:.00014,cover:.42,ex:1.18},
  overcast:{el:0.95,sun:[1.25,1.20,1.12],top:[.30,.36,.42],hor:[.66,.69,.71],haze:[.66,.68,.69],glow:[.05,.05,.04],as:[.86,.92,1.0],ag:[.58,.53,.46],ai:2.10,k:.00018,cover:.80,ex:1.12},
  interior:{el:0.62,sun:[5.9,5.0,3.75],top:[.036,.150,.47],hor:[.40,.57,.80],haze:[.50,.58,.66],glow:[.30,.22,.12],as:[.56,.68,.90],ag:[.58,.48,.35],ai:1.16,k:.00004,cover:.44,ex:1.22},
  night:   {el:0.05,sun:[0,0,0],top:[.016,.045,.130],hor:[.13,.19,.33],haze:[.075,.11,.20],glow:[.60,.26,.07],as:[.46,.54,.80],ag:[.28,.23,.20],ai:1.0,k:.00012,cover:.36,ex:1.8},
};
export type Mood=keyof typeof PRESET;
// A true place for the sun: in Egypt it goes from north-east (summer morning) through south to north-west. The nearest one to a raking light on the front
export const SUN_AZ=(()=>{const lo=-0.40,hi=Math.PI+0.40,n=(a:number)=>{while(a<-Math.PI/2)a+=2*Math.PI;while(a>=1.5*Math.PI)a-=2*Math.PI;return a;};let best=0,cost=9;for(let i=0;i<=80;i++){const a=lo+(hi-lo)*i/80;let d=Math.abs(n(a)-n(FACE_ANG));d=Math.min(d,2*Math.PI-d);const c=Math.abs(d-0.75);if(c<cost){cost=c;best=a;}}return best;})();
const mix=(a:number,b:number,t:number)=>a+(b-a)*t,m3=(a:number[],b:number[],t:number)=>a.map((v,i)=>mix(v,b[i],t));
export type Now={dir:THREE.Vector3;sun:number[];as:number[];ag:number[];ai:number;haze:number[];ex:number};
export function light(a:Mood,b:Mood,t:number,f:number):Now{const A=PRESET[a],B=PRESET[b];const c=(k:'sun'|'top'|'hor'|'haze'|'glow'|'as'|'ag')=>m3(A[k],B[k],t);const el=mix(A.el,B.el,t),v=(q:number[])=>({r:q[0],g:q[1],b:q[2]});
  const dir=new THREE.Vector3(Math.cos(SUN_AZ)*Math.cos(el),Math.sin(el),Math.sin(SUN_AZ)*Math.cos(el));const s=c('sun'),as=c('as'),ai=mix(A.ai,B.ai,t),haze=c('haze'),n=a==='night'?1-t:b==='night'?t:0;
  U.uSun.value.copy(dir);const set=(u:{value:THREE.Color},q:number[])=>{const k=v(q);u.value.setRGB(k.r,k.g,k.b);};set(U.uSunCol,s);set(U.uTop,c('top'));set(U.uHor,c('hor'));set(U.uHaze,haze);set(U.uGlow,c('glow'));set(U.uAmb,as.map(q=>q*ai));
  U.uDens.value=mix(A.k,B.k,t);U.uNight.value=n;U.uLamp.value=n;U.uF.value=f;U.uCover.value=mix(A.cover,B.cover,t);
  return {dir,sun:s,as,ag:c('ag'),ai,haze,ex:mix(A.ex,B.ex,t)};}
