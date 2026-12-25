// Everything that is heard: music (lowered under the voice), the hit of the area number, the voice lines.
// VideoAuto plays it in the studio; the job renders it ONCE for the whole video (composition PlotSound) and puts it on the joined
// picture. The picture is rendered in parts, and sound cut into parts gets a tiny hole at every join and slides later each time.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {T} from './timelineAuto';
import {VOICE, musicVolume} from '../props';

// the score is 50 s long with a real ending. It is stretched a little (0.72x-1x, same pitch); a shorter video starts later in the
// score, a longer one plays it twice with a crossfade, so every length closes on the real ending
const SCORE=50*30-3;
const Music:React.FC=()=>{
  const need=T.end, rate=Math.min(1,Math.max(0.72,SCORE/need)), have=Math.floor(SCORE/rate);
  if(have>=need)return <Audio src={staticFile('score.mp3')} startFrom={Math.max(0,Math.floor(SCORE-need*rate))} playbackRate={rate} volume={(fr)=>musicVolume(fr)*(need*rate<SCORE-30?Math.min(1,fr/12):1)}/>;
  const X=60, at=need-have+X; // the second pass ends with the video; X frames of crossfade
  return <>
    <Sequence from={0} durationInFrames={at} layout="none"><Audio src={staticFile('score.mp3')} playbackRate={rate} volume={(fr)=>musicVolume(fr)*Math.min(1,(at-fr)/X)}/></Sequence>
    <Sequence from={at-X} layout="none"><Audio src={staticFile('score.mp3')} playbackRate={rate} volume={(fr)=>musicVolume(fr+at-X)*Math.min(1,fr/X)}/></Sequence>
  </>;};
export const Sound:React.FC=()=><>
  <Music/>
  {/* the area number lands: soft whoosh + hit (the whoosh starts 0.35 s before the landing) */}
  <Sequence from={Math.max(0,T.numbers+18-11)} durationInFrames={45} layout="none"><Audio src={staticFile('sfx/drop_hit.wav')} volume={0.55}/></Sequence>
  {VOICE.map((v,k)=><Sequence key={'v'+k} from={v.from} durationInFrames={v.frames} layout="none"><Audio src={staticFile(v.src)} playbackRate={v.rate} volume={1}/></Sequence>)}
</>;
export const PlotSound:React.FC=()=><AbsoluteFill style={{background:'#000'}}><Sound/></AbsoluteFill>;
