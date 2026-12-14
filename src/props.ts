import {getInputProps} from 'remotion';
const p:any=getInputProps()||{};
export const PHONES:string[]=Array.isArray(p.phones)&&p.phones.length?p.phones.map(String).slice(0,3):['01095092519','01042447989'];
