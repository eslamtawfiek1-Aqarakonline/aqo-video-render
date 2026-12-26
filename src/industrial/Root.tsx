import React from 'react';
import {Composition} from 'remotion';
import {IndustrialFilm} from './IndustrialFilm';
import {IndustrialSound} from './IndustrialSound';
import {FILM} from './film';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/900.css';
import '@fontsource/changa/500.css';
import '@fontsource/changa/700.css';
export const Root:React.FC=()=><>
  <Composition id="IndustrialFilm" component={IndustrialFilm} durationInFrames={FILM.end} fps={30} width={1080} height={1920}/>
  <Composition id="IndustrialSound" component={IndustrialSound} durationInFrames={FILM.end} fps={30} width={108} height={192}/>
</>;
