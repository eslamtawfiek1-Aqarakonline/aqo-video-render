// When the illustrative house stands on the land (0..1). The scene builds it and the words «تصور معماري توضيحي» follow the same numbers.
import {T, clamp} from '../timelineAuto';
import {CINEMA} from './switch';
import {LK} from '../look';
// it stays while the camera rises (cinema) and is gone before the services begin: the land itself is empty
export const houseGrow=(f:number)=>{const len=T.junction-T.orbit,A=T.routes-T.junction;return clamp(f,T.orbit+(CINEMA?0.10:0.06)*len,T.orbit+0.60*len,(x)=>x)*(1-(CINEMA?clamp(f,T.junction+0.62*A,T.junction+0.95*A):clamp(f,T.junction-2,T.junction+30)));};
// blueprint: how far around the plot the drawing has become the real place (m). It opens with the house, stays as a small real island
// on the sheet while the services are shown, and covers the whole city in the last picture.
const soft=(t:number)=>t*t*(3-2*t);
export const realR=(f:number)=>{if(!CINEMA||LK.id!=='blueprint'||f<T.orbit-6)return 0;const len=T.junction-T.orbit,A=T.routes-T.junction;
  const open=6+34*clamp(f,T.orbit-6,T.orbit+0.12*len,soft)+75*clamp(f,T.orbit+0.10*len,T.orbit+0.75*len,soft);const isle=open-55*clamp(f,T.junction+0.2*A,T.routes,soft);
  return isle*Math.pow(6000/60,clamp(f,T.overview+6,T.overview+6+0.62*(T.outro-T.overview),soft));};
