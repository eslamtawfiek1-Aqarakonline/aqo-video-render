// Kinds of Egyptian industrial buildings, as defaults for what a property file may leave out. Sizes, heights and openings always come from the file.
import type {Volume} from './hall';
export const PRESETS:Record<string,Partial<Volume>>={
  hangar:   {structure:'steel',clad:'panel',color:0,trim:4,plinth:1.2,bay:6},                 // هنجر جمالون: sheet walls over a block base
  factory:  {structure:'steel',clad:'panel',color:1,trim:4,plinth:2.2,bay:6,parapet:0},       // عنبر إنتاج
  warehouse:{structure:'steel',clad:'panel',color:2,trim:4,plinth:2.4,bay:7},                 // مخزن
  concrete: {structure:'concrete',clad:'plaster',color:1,trim:4,parapet:0.9},                 // مبنى خرساني
  workshop: {structure:'concrete',clad:'masonry',color:1,trim:4,parapet:0.6},                 // ورشة / وحدة صغيرة
  office:   {structure:'concrete',clad:'plaster',color:0,trim:4,parapet:1.0,floors:2},        // مبنى إداري
};
export const complete=(v:any):Volume=>({openings:[],...(PRESETS[v.preset]||PRESETS.hangar),...v});
