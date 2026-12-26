// What a style is made of, for the one engine all styles share (streets, buildings, house, camera are the same everywhere):
//   realistic  = the materials written in ground / buildings / trees / house / atmos
//   model      = a real scale model on a table, lit by a studio window, small lamps inside at the end
//   blueprint  = the engineer's sheet drawn in ink; the real place grows out of it from the plot
//   flat       = a painted cartoon film: two tones of light, coloured shade, round clouds
// A skin gives GLSL pieces; dress() in atmos.ts puts them in the materials.
import {LK, CLASSIC} from '../look';
import {MODEL} from './skinModel';
import {BLUE} from './skinBlue';
import {TOON} from './skinToon';
export type Key={d:number;el:number;sun:number[];top:number[];hor:number[];haze:number[];glow:number[];as:number[];ag:number[];ai:number;k:number};
export type Skin={
  key?:Key[];night?:Omit<Key,'d'|'el'|'sun'>; // light plan (atmos.ts KEY / NIGHT when missing)
  sky?:string;        // vec3 skyCol(vec3 dir): what is behind everything, also what glass reflects
  dome?:string;       // colour of the sky picture itself, from c = skyCol(d)
  decl?:string;       // helpers and globals for every material
  lit?:string;        // after the light of three.js
  out?:string;        // the finished colour: may fill rawK (already graded) and rawM (how much of it)
  ground?:string;city?:string;leaf?:string;palm?:string;house?:string;number?:string;car?:string;curb?:string;land?:string; // surface colours
  wrap?:boolean;      // the realistic surface is still there under the skin (blueprint)
  grow?:string;       // how a building arrives, k = 0..1
  exposure?:number;
};
export const SKIN:Skin=CLASSIC?{}:LK.id==='model'?MODEL:LK.id==='blueprint'?BLUE:TOON;
// a skin's surface instead of the realistic one, or (wrap) the realistic one inside the real part and the skin's outside it
export const surface=(real:string,own?:string)=>!own?real:SKIN.wrap?`WHEN(rl>0.0){${real}} WHEN(rl<1.0){${own}}`:own;
export const GROW=SKIN.grow||'transformed.y*=max(0.02,k);';
