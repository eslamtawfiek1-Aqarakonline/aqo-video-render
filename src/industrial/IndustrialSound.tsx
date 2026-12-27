// What is heard: the voice (when there is one), the music that steps back under it, and a few quiet sounds that follow what is seen: the
// shutter goes up, a measured line snaps to its end, air when the picture changes. The music is the factory's (50 s with a real ending: a
// shorter film starts later in it, a longer one plays it twice with a crossfade) or the person's own file, already cut to the film's length.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {FILM, SC, is3D} from './film';
import {DIMS} from './stage/Marks';
import {wiped} from './stage/rig';
const SCORE=50*30-3, SPOKEN=FILM.speech||[];
// 0 = nobody speaks, 1 = the voice is on. It goes down just before the first word and comes back slowly
export const voiceOn=(f:number)=>{let k=0;for(const [a,b] of SPOKEN)k=Math.max(k,Math.min(1,Math.max(0,(f-a+10)/10),Math.max(0,(b+20-f)/20)));return k*k*(3-2*k);};
const under=(f:number)=>1-0.72*voiceOn(f);
const Fx:React.FC<{at:number;n:string;v:number}>=({at,n,v})=>{const from=Math.max(0,Math.round(at));return <Sequence from={from} durationInFrames={70} layout="none"><Audio src={staticFile(`sfx/ind_${n}.wav`)} volume={(f)=>v*(1-0.45*voiceOn(f+from))}/></Sequence>;};
const Music:React.FC=()=>{const need=FILM.end;if(FILM.music)return <Audio src={staticFile(FILM.music)} volume={(f)=>0.85*under(f)}/>;
  const rate=Math.min(1,Math.max(0.72,SCORE/need)),have=Math.floor(SCORE/rate);
  if(have>=need)return <Audio src={staticFile('score.mp3')} startFrom={Math.max(0,Math.floor(SCORE-need*rate))} playbackRate={rate} volume={(f)=>0.85*Math.min(1,f/12)*under(f)}/>;
  const X=60,at=need-have+X; // the second pass ends with the film
  return <><Sequence from={0} durationInFrames={at} layout="none"><Audio src={staticFile('score.mp3')} playbackRate={rate} volume={(f)=>0.85*Math.min(1,f/12,(at-f)/X)*under(f)}/></Sequence>
    <Sequence from={at-X} layout="none"><Audio src={staticFile('score.mp3')} playbackRate={rate} volume={(f)=>0.85*Math.min(1,f/X)*under(f+at-X)}/></Sequence></>;};
export const IndustrialSound:React.FC=()=>{const hall=SC.find(s=>s.id==='interior');
  return <AbsoluteFill style={{background:'#000'}}>
    <Music/>
    {(FILM.voice||[]).map((v,i)=><Sequence key={'v'+i} from={v.from} durationInFrames={v.frames} layout="none"><Audio src={staticFile(v.src)} playbackRate={v.rate} volume={1}/></Sequence>)}
    {FILM.opening==='plan'&&<Fx at={40} n="sweep" v={0.30}/>}
    {hall&&<Fx at={hall.at-80} n="shutter" v={0.22}/>}
    {SC.slice(0,-1).map((s,i)=>wiped(i)||is3D(s)!==is3D(SC[i+1])?<Fx key={i} at={SC[i+1].at-12} n="sweep" v={0.22}/>:null)}
    {DIMS.map((d,i)=><Fx key={'d'+i} at={SC[d.scene].at+38+d.order*13} n="tick" v={0.12}/>)}
  </AbsoluteFill>;};
