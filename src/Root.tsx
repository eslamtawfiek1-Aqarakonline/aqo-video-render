import React from 'react';
import {Composition} from 'remotion';
import {Video} from './Video';
import {Hybrid} from './Hybrid';
import {VideoAuto} from './auto/VideoAuto';
import {PlotSound} from './auto/Sound';
import {PlotStill} from './auto/PlotStill';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/900.css';
import '@fontsource/cairo/500.css';
import '@fontsource/el-messiri/500.css';
import '@fontsource/el-messiri/700.css';
import '@fontsource/changa/500.css';
import '@fontsource/changa/700.css';
import '@fontsource/lalezar/400.css';
import TM from './auto/timing.json';
export const FPS = 30;
const END = (TM as any).end as number; // set by scripts/duration.mjs
export const Root: React.FC = () => (<>
  <Composition id="Plot98" component={Video} durationInFrames={1500} fps={FPS} width={1080} height={1920} />
    <Composition id="Hybrid98" component={Hybrid} durationInFrames={1380} fps={FPS} width={1080} height={1920} />
  <Composition id="PlotAuto" component={VideoAuto} durationInFrames={END} fps={FPS} width={1080} height={1920} />
  <Composition id="PlotSound" component={PlotSound} durationInFrames={END} fps={FPS} width={108} height={192} />
  <Composition id="PlotStill" component={PlotStill} durationInFrames={3} fps={FPS} width={1080} height={1920} />
</>);
