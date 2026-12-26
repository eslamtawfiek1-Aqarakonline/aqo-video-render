// What is heard: the factory's music (50 s with a real ending, so a shorter film starts later in it) and a few quiet sounds that follow
// what is seen: the shutter goes up, a measured line snaps to its end, air when the picture changes.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {FILM, SC, is3D} from './film';
import {DIMS} from './stage/Marks';
import {wiped} from './stage/rig';
const SCORE=50*30-3;
const Fx:React.FC<{at:number;n:string;v:number}>=({at,n,v})=><Sequence from={Math.max(0,Math.round(at))} durationInFrames={70} layout="none"><Audio src={staticFile(`sfx/ind_${n}.wav`)} volume={v}/></Sequence>;
export const IndustrialSound:React.FC=()=>{const need=FILM.end,rate=Math.min(1,Math.max(0.72,SCORE/need));const hall=SC.find(s=>s.id==='interior');
  return <AbsoluteFill style={{background:'#000'}}>
    <Audio src={staticFile('score.mp3')} startFrom={Math.max(0,Math.floor(SCORE-need*rate))} playbackRate={rate} volume={(f)=>0.85*Math.min(1,f/12)}/>
    {FILM.opening==='plan'&&<Fx at={40} n="sweep" v={0.30}/>}
    {hall&&<Fx at={hall.at-80} n="shutter" v={0.22}/>}
    {SC.slice(0,-1).map((s,i)=>wiped(i)||is3D(s)!==is3D(SC[i+1])?<Fx key={i} at={SC[i+1].at-12} n="sweep" v={0.22}/>:null)}
    {DIMS.map((d,i)=><Fx key={'d'+i} at={SC[d.scene].at+38+d.order*13} n="tick" v={0.12}/>)}
  </AbsoluteFill>;};
