// The visual style («خط الإنتاج») of a PlotAuto video, chosen by scripts/look.mjs and written in plot.json by gen_plot.py.
// Everything that makes one style look different from another is here: lens, sky, buildings, colours, fonts. The 2D cards
// and openings of each style are in kits.tsx. `classic` = the realistic cinematic video.
import {META} from './mapAuto';
import type {LabelTheme} from '../textures';
import {V2} from './engine/switch';
export type LookId='classic'|'model'|'blueprint'|'flat';
export type Look={
  id:LookId;
  fov:number;            // lens: 52 = classic; smaller = longer lens (miniature / isometric feel) from further away
  unlit:boolean;         // ground shows the exact drawn colours (no sun, no shadows)
  font:string; bold:number; soft:number; // font family and weights
  accent:string; accent2:string; ink:string; paper:string; // main colour, second colour, text, card
  sky:[string,string];   // horizon, top (not classic)
  fog:string;
  glow:boolean;          // additive light effects (only read on dark backgrounds)
  plot:{fill:string;edge:string;ring:string;arrow:string};
  line:[string,string];  // animated lines: body, head
  road:string;           // main road highlight
  number:string;         // the falling area number ('' = concrete)
  pin:string;
  label?:LabelTheme;
  glow1:number;          // strength of the light pools
  outro:{bg:string;ink:string;soft:string;accent:string;onAccent:string;logo:string};
};
const LOOKS:Record<LookId,Look>={
  classic:{id:'classic',fov:52,unlit:false,font:'Cairo',bold:900,soft:700,accent:'#ffc83d',accent2:'#ffb21a',ink:'#fff',paper:'rgba(8,14,28,0.8)',
    sky:['',''],fog:'',glow:true,plot:{fill:'#ffb21a',edge:'#ffe08a',ring:'#ff5a3c',arrow:'#ffd24a'},line:['#ffc740','#ffffe6'],road:'#59f2d9',number:'',pin:'#e8242f',glow1:1,
    outro:{bg:'',ink:'#fff',soft:'#dbe4f5',accent:'#ffc83d',onAccent:'#0b1222',logo:'islam_logo.png'}},
  model:{id:'model',fov:28,unlit:false,font:'El Messiri',bold:700,soft:500,accent:'#c8502c',accent2:'#173254',ink:'#173254',paper:'#fffdf8',
    sky:['#efe9dd','#d9d2c4'],fog:'#ebe5d9',glow:false,plot:{fill:'#d9592f',edge:'#a63c1a',ring:'#c8502c',arrow:'#c8502c'},line:['#c8502c','#173254'],road:'#138675',number:'#c8502c',pin:'#c8502c',glow1:0.4,
    label:{font:'El Messiri',bold:700,soft:700,bg:'rgba(255,253,248,0.96)',border:'#c9bda6',ink:'#173254',sub:'#c8502c',radius:12,line:4},
    outro:{bg:'linear-gradient(180deg,#fbf8f1 0%,#ebe4d6 100%)',ink:'#173254',soft:'#5b6b80',accent:'#c8502c',onAccent:'#fff',logo:'islam_logo_light.png'}},
  blueprint:{id:'blueprint',fov:38,unlit:true,font:'Changa',bold:700,soft:500,accent:'#ffe14d',accent2:'#ffffff',ink:'#ffffff',paper:'rgba(13,52,106,0.92)',
    sky:['#103e7a','#0c3266'],fog:'#103e7a',glow:true,plot:{fill:'#ffe14d',edge:'#fff6b8',ring:'#ffe14d',arrow:'#ffe14d'},line:['#ffe14d','#ffffff'],road:'#ff9d5c',number:'#ffffff',pin:'#e0452b',glow1:0.3,
    label:{font:'Changa',bold:700,soft:500,bg:'rgba(13,52,106,0.94)',border:'#ffffff',ink:'#ffffff',sub:'#ffe14d',radius:0,line:5},
    outro:{bg:'linear-gradient(180deg,#134a90 0%,#0b2f62 100%)',ink:'#fff',soft:'#bcd6f7',accent:'#ffe14d',onAccent:'#0d346a',logo:'islam_logo.png'}},
  flat:{id:'flat',fov:16,unlit:true,font:'Lalezar',bold:400,soft:400,accent:'#ff2e63',accent2:'#ffd60a',ink:'#1f1b4d',paper:'#ffffff',
    sky:['#8fe3f5','#38b6e8'],fog:'#a8e6f2',glow:false,plot:{fill:'#ff2e63',edge:'#ffffff',ring:'#ff2e63',arrow:'#ff2e63'},line:['#ff2e63','#1f1b4d'],road:'#ffd60a',number:'#ff2e63',pin:'#ff2e63',glow1:0.35,
    label:{font:'Lalezar',bold:400,soft:400,bg:'#ffffff',border:'#1f1b4d',ink:'#1f1b4d',sub:'#ff2e63',radius:60,line:9},
    outro:{bg:'linear-gradient(160deg,#2a2468 0%,#1f1b4d 60%)',ink:'#fff',soft:'#c9c5ff',accent:'#ffd60a',onAccent:'#1f1b4d',logo:'islam_logo.png'}},
};
export const LK:Look=LOOKS[(META.look as LookId)]||LOOKS.classic;
export const CLASSIC=LK.id==='classic';
// the longer lens stands further back so the framing stays exactly what the camera move asked for
const tan=(deg:number)=>Math.tan(deg*Math.PI/360);
// (the new engine works out its own distances and uses the same lens for every style)
export const LENS=V2?1:tan(52)/tan(LK.fov);
export const lensFov=(fov:number)=>Math.atan(tan(fov)/LENS)*360/Math.PI;
