import {getInputProps} from 'remotion';
const p:any=getInputProps()||{};
export const PHONES:string[]=Array.isArray(p.phones)&&p.phones.length?p.phones.map(String).slice(0,3):['01095092519','01042447989'];
// voice-over clips (public/voice/...) with start frame, length in frames and playback rate — written by scripts/voice.mjs
export type VoiceClip={src:string;from:number;frames:number;rate:number};
export const VOICE:VoiceClip[]=Array.isArray(p.voice)?p.voice.filter((v:any)=>v&&v.src&&v.frames>0):[];
// music volume at frame f: lowered under the voice, back up in the gaps (smooth 8-frame ramps)
export const musicVolume=(f:number)=>{let d=1;for(const v of VOICE){const a=v.from-8,b=v.from+v.frames+8;
  if(f>=a&&f<=b){const k=Math.min(1,(f-a)/8,(b-f)/8);d=Math.min(d,1-0.72*Math.max(0,k));}}return d;};
