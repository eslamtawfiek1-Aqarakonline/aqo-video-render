// Picture engine of a PlotAuto video, written in plot.json by gen_plot.py --visual (README, «Picture engine v2»).
//   (nothing) = the present engine   v2 = new streets, buildings, trees, light and materials, same camera
//   cinema    = v2 + the camera, light plan and scenes of cinema.ts
// Every style is drawn by it: skin.ts holds what makes one look different from another.
import {META} from '../mapAuto';
export const V2:boolean=(META.visual==='v2'||META.visual==='cinema');
export const CINEMA:boolean=META.visual==='cinema';
