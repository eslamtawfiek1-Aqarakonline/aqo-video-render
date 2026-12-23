import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {SceneAuto} from './SceneAuto';
import {STILLS} from './stills';
// frame N = start image N for the AI clips (rendered by run-job.mjs when a «نص أوتوماتيك» job has no clips yet)
export const PlotStill:React.FC=()=>{
  const f=useCurrentFrame();
  return <AbsoluteFill style={{background:'#000'}}>
    <ThreeCanvas width={1080} height={1920} camera={{fov:52,position:[0,500,500]}} gl={{antialias:true,preserveDrawingBuffer:true}} shadows>
      <SceneAuto still={STILLS[Math.min(STILLS.length-1,f)]}/></ThreeCanvas>
  </AbsoluteFill>;
};
