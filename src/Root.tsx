import React from 'react';
import {Composition} from 'remotion';
import {Video} from './Video';
import {Hybrid} from './Hybrid';
import {VideoAuto} from './auto/VideoAuto';
import {WidePanel} from './WidePanel';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/900.css';
import '@fontsource/cairo/500.css';
export const FPS = 30;
export const Root: React.FC = () => (<>
  <Composition id="Plot98" component={Video} durationInFrames={1500} fps={FPS} width={1080} height={1920} />
    <Composition id="Hybrid98" component={Hybrid} durationInFrames={1380} fps={FPS} width={1080} height={1920} />
  <Composition id="PlotAuto" component={VideoAuto} durationInFrames={1950} fps={FPS} width={1080} height={1920} />
  <Composition id="WidePanel" component={WidePanel} durationInFrames={1} fps={FPS} width={1920} height={1080} />
</>);
