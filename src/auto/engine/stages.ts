// When the illustrative house stands on the land (0..1). The scene builds it and the words «تصور معماري توضيحي» follow the same numbers.
import {T, clamp} from '../timelineAuto';
import {CINEMA} from './switch';
export const houseGrow=(f:number)=>{const len=T.junction-T.orbit;return clamp(f,T.orbit+(CINEMA?0.10:0.06)*len,T.orbit+0.60*len,(x)=>x)*(1-clamp(f,T.junction-2,T.junction+30));};
