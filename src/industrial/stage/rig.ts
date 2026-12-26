// The state of the picture at a frame: light, the plan that turns real, the cladding that arrives, the door that opens, and which
// parts of the film are 3D at all. The rules for how one scene becomes the next are here, in one place.
import {FILM, SC, sceneAt, is3D} from '../film';
import {light, Mood} from '../light';
import {camera, seg, ease, MAIN, BRIDGE} from './camera';
import {LAND} from '../frame';
import type {Stage} from './World';
const clamp01=(t:number)=>Math.min(1,Math.max(0,t));
export const MATCH=18;  // frames in which a photo grows out of the drawing, or closes back into it
export const WIPE=11;   // half the length of a panel wipe
const byId=(id:string)=>SC.find(s=>s.id===id);
// two 3D scenes that follow each other are one camera move; out of the hall the film cuts behind a panel
export const bridged=(i:number)=>!!SC[i+1]&&is3D(SC[i])&&is3D(SC[i+1])&&SC[i].id!=='interior';
export const wiped=(i:number)=>!!SC[i+1]&&!bridged(i)&&is3D(SC[i])===is3D(SC[i+1]);
// the frame whose 3D picture is shown: photos hold the last (or first) one while they grow and close; null = no 3D is drawn at all
export function frame3D(f:number):number|null{if(f>=FILM.outro)return f<FILM.outro+22?FILM.outro-1:null;const i=sceneAt(f),s=SC[i];if(is3D(s))return f;
  const prev=SC[i-1],next=SC[i+1];if(prev&&is3D(prev)&&f<s.at+MATCH+1)return s.at-1;if(next&&is3D(next)&&f>=next.at-MATCH-1)return next.at;return null;}
const interior=byId('interior'),structure=byId('structure');
export const doorAt=(f:number)=>interior?seg(f,interior.at-78,interior.at-20):0;
function cutAt(f:number):number|null{if(!structure||!MAIN)return null;const n=SC[SC.indexOf(structure)+1];const D=LAND.d/2+4,h=BRIDGE/2;const off=ease((f-(structure.at-h-6))/(BRIDGE+10)),on=ease((f-(structure.at+structure.len*0.80))/(structure.len*0.20+(n?n.len*0.42:0)));if(off<=0||on>=1)return null;return -D+2*D*(off<1?off:1-on);}
export function stage(f:number):Stage{const i=sceneAt(f),s=SC[i],prev=SC[i-1],next=SC[i+1];const cam=camera(f);
  let a:Mood=s.light,b:Mood=s.light,t=0;const h=BRIDGE/2;
  if(next&&bridged(i)&&f>next.at-h){b=next.light;t=next.id==='interior'?clamp01((f-(next.at-8))/34):clamp01((f-(next.at-h))/(2*h));}
  else if(prev&&bridged(i-1)&&f<s.at+Math.max(h,26)){a=prev.light;b=s.light;t=s.id==='interior'?clamp01((f-(s.at-8))/34):clamp01((f-(s.at-h))/(2*h));}
  const plan0=FILM.opening==='plan'?1-seg(f,96,112):0,R=FILM.opening==='plan'?8+(LAND.d+LAND.w)*0.7*seg(f,16,46)+2600*Math.pow(clamp01((f-40)/62),2.2):0;
  return {cam,light:light(a,b,ease(t),f),plan:plan0,planR:R,show:FILM.volumes.length?1:0,cut:cutAt(f),door:doorAt(f),inside:s.id==='interior'&&f>s.at-4?1:0};}
