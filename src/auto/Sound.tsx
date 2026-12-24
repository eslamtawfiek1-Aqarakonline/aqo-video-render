// Everything that is heard: music (lowered under the voice), the hit of the area number, the voice lines.
// VideoAuto plays it in the studio; the job renders it ONCE for the whole video (composition PlotSound) and puts it on the joined
// picture. The picture is rendered in parts, and sound cut into parts gets a tiny hole at every join and slides later each time.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {T} from './timelineAuto';
import {VOICE, musicVolume} from '../props';

export const Sound:React.FC=()=><>
  <Audio src={staticFile('score.mp3')} playbackRate={50/(T.end/30)} volume={(fr)=>musicVolume(fr)}/>
  {/* the area number lands: soft whoosh + hit (the whoosh starts 0.35 s before the landing) */}
  <Sequence from={Math.max(0,T.numbers+18-11)} durationInFrames={45} layout="none"><Audio src={staticFile('sfx/drop_hit.wav')} volume={0.55}/></Sequence>
  {VOICE.map((v,k)=><Sequence key={'v'+k} from={v.from} durationInFrames={v.frames} layout="none"><Audio src={staticFile(v.src)} playbackRate={v.rate} volume={1}/></Sequence>)}
</>;
export const PlotSound:React.FC=()=><AbsoluteFill style={{background:'#000'}}><Sound/></AbsoluteFill>;
