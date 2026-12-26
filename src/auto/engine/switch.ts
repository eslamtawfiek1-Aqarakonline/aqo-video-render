// Picture engine of a PlotAuto video, written in plot.json by gen_plot.py --visual (README, «Picture engine v2»).
//   (nothing) = the present engine   v2 = new streets, buildings, trees, light and materials, same camera
//   cinema    = v2 + the camera, light plan and scenes of cinema.ts
// Only the realistic style has it: the drawn styles keep their own look.
import {META} from '../mapAuto';
import {CLASSIC} from '../look';
export const V2:boolean=CLASSIC&&(META.visual==='v2'||META.visual==='cinema');
export const CINEMA:boolean=CLASSIC&&META.visual==='cinema';
