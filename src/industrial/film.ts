// The film as the director wrote it (scripts/industrial/director.mjs -> film.json): which scenes, how long, in what light, with which
// verified facts. The components below only show it; none of them decides what is true.
import raw from './film.json';
import type {Volume} from './assets/hall';
import type {Mood} from './light';
export type Metric={k:string;label:string;v:number|string;unit?:string;approx?:boolean;d?:number;wide?:boolean};
export type Photo={src:string;w:number;h:number;kind:string;label?:string;focus?:[number,number]};
export type Scene={id:'site'|'street'|'around'|'boundary'|'structure'|'facade'|'dimensions'|'interior'|'photo'|'details'|'access'|'route'|'specs'|'hero';at:number;len:number;light:Mood;
  kicker?:string;title?:string;sub?:string;activity?:string;note?:string;metrics?:Metric[];photos?:Photo[];side?:1|-1;move?:number;seed?:number;page?:number;from?:string};
export type Clip={src:string;from:number;frames:number;rate:number};
export type Film={end:number;outro:number;demo:boolean;type:string;typeName:string;level:number;tier:string;name:string;place:string;detail:'documented'|'mass'|'concept'|null;
  volumes:Volume[];main:number;fence?:{h:number}|null;gates:{u:number;w:number}[];yard?:boolean;scenes:Scene[];key:Metric[];dims:Record<string,Metric>;wayTo?:string;phones:string[];opening:'plan'|'air';zone?:string;unitName?:string;deal?:string;activity?:string;note?:string;voice?:Clip[];speech?:[number,number][];music?:string};
export const FILM=raw as unknown as Film;
export const SC=FILM.scenes;
export const sceneAt=(f:number)=>{let i=0;while(i<SC.length-1&&f>=SC[i+1].at)i++;return i;};
export const is3D=(s:Scene)=>s.id!=='photo'&&s.id!=='details';
