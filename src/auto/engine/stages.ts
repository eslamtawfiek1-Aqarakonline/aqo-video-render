// When the illustrative house stands on the land (0..1). The scene builds it and the words «تصور معماري توضيحي» follow the same numbers.
import {T, clamp} from '../timelineAuto';
import {CINEMA} from './switch';
// it stays while the camera rises (cinema) and is gone before the services begin: the land itself is empty
export const houseGrow=(f:number)=>{const len=T.junction-T.orbit,A=T.routes-T.junction;return clamp(f,T.orbit+(CINEMA?0.10:0.06)*len,T.orbit+0.60*len,(x)=>x)*(1-(CINEMA?clamp(f,T.junction+0.62*A,T.junction+0.95*A):clamp(f,T.junction-2,T.junction+30)));};
