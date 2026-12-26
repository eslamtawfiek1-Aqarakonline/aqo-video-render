// The property's own axes: x along the front (to the right seen from the street), z from the middle of the land toward the street.
import {FACE_ROT, FRONT_MID, FACE, META, PLOT_PTS} from '../auto/mapAuto';
export type V3=[number,number,number];
export const LAND={w:META.front as number,d:META.depth as number};
const cos=Math.cos(FACE_ROT),sin=Math.sin(FACE_ROT);
// measured from the middle of the front line, so an uneven parcel still has its building set back from the street correctly
export const MID:[number,number]=[FRONT_MID[0]-FACE[0]*LAND.d/2,FRONT_MID[1]-FACE[1]*LAND.d/2];
export const world=(x:number,y:number,z:number):V3=>[MID[0]+x*cos+z*sin,y,MID[1]-x*sin+z*cos];
export const local=(X:number,Z:number):[number,number]=>[(X-MID[0])*cos-(Z-MID[1])*sin,(X-MID[0])*sin+(Z-MID[1])*cos];
export const CORNERS:[number,number][]=PLOT_PTS.map(p=>local(p[0],p[1]));
export {FACE_ROT};
