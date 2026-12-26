// One light for the whole world: sun, sky, haze, exposure and colour grade. Every material of the engine is «dressed» here,
// so a street, a facade and a tree always agree about where the sun is and what the air between them looks like.
import * as THREE from 'three';
import {R, PLOT, FACE} from '../mapAuto';
import {SKIN} from './skin';

const rng=(seed:number)=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
// tiling noise, four grains in four channels: r = soft clouds, g = medium, b = fine, a = single grains
function noiseTexture(){
  const S=256,R=rng(77),d=new Uint8Array(S*S*4);
  const layer=(cell:number)=>{const n=S/cell,g=new Float32Array(n*n).map(()=>R());return (x:number,y:number)=>{const u=x/cell,v=y/cell,i=Math.floor(u),j=Math.floor(v);let a=u-i,b=v-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
    const q=(p:number,r:number)=>g[(r%n)*n+(p%n)];return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b;};};
  const L=[64,32,16,8,4,2].map(layer);const mix=(x:number,y:number,k:number[])=>{let s=0,t=0;k.forEach((w,i)=>{if(w){s+=L[i](x,y)*w;t+=w;}});return s/t;};
  for(let y=0;y<S;y++)for(let x=0;x<S;x++)d.set([mix(x,y,[8,4,2,1,0,0]),mix(x,y,[0,0,8,4,2,1]),mix(x,y,[0,0,0,0,3,2]),R()].map((v,i)=>255*Math.min(1,Math.max(0,i<3?(v-0.5)*1.7+0.5:v))),(y*S+x)*4);
  const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=1;t.needsUpdate=true;return t;
}
const C=(r:number,g:number,b:number)=>new THREE.Color().setRGB(r,g,b);
// shared by reference: one write per frame moves the whole world
export const U={
  uSun:{value:new THREE.Vector3(0,1,0)}, uSunCol:{value:C(1,1,1)}, uTop:{value:C(.1,.25,.6)}, uHor:{value:C(.6,.7,.8)}, uHaze:{value:C(.6,.65,.7)}, uGlow:{value:C(.5,.3,.1)},
  uDens:{value:0.00016}, uNight:{value:0}, uLamp:{value:0}, uF:{value:0}, uNz:{value:noiseTexture()}, uCover:{value:0.47}, uEdge:{value:R},
  uAmb:{value:C(1,1,1)}, uRl:{value:0}, uMid:{value:new THREE.Vector2(PLOT.cx,PLOT.cz)}, uFace:{value:new THREE.Vector3(FACE[0],0,FACE[1])},
};
// the light plan: D = 0 clear late morning, 0.55 golden hour, 1 the sun on the horizon. N = after sunset, the blue hour (never black)
export type Light={D:number;N:number;az:number;el?:number};
const KEY=SKIN.key||[ // elevation, sun colour * power, sky top, horizon, haze, glow around the sun, ambient sky, ambient ground, ambient power, haze density
  {d:0,   el:0.86,sun:[4.5,4.15,3.6], top:[.040,.175,.62],hor:[.42,.63,.92],haze:[.52,.64,.78],glow:[.20,.17,.12],as:[.56,.74,1.0],ag:[.56,.47,.35],ai:1.55,k:.00010},
  {d:.55, el:0.44,sun:[5.9,4.55,2.95],top:[.036,.170,.63],hor:[.48,.64,.86],haze:[.62,.65,.68],glow:[.70,.46,.20],as:[.46,.66,1.0],ag:[.58,.44,.30],ai:1.30,k:.00010},
  {d:.8,  el:0.22,sun:[6.0,3.55,1.65],top:[.050,.175,.60],hor:[.92,.70,.48],haze:[.80,.60,.42],glow:[1.25,.60,.18],as:[.46,.60,1.0],ag:[.56,.37,.23],ai:1.15,k:.00012},
  {d:1,   el:0.075,sun:[3.6,1.45,.45],top:[.070,.140,.42],hor:[1.0,.52,.24],haze:[.72,.42,.28],glow:[1.4,.50,.11],as:[.48,.55,.95],ag:[.42,.27,.20],ai:1.05,k:.00014},
];
const NIGHT=SKIN.night||{top:[.016,.055,.210],hor:[.155,.235,.470],haze:[.085,.140,.290],glow:[.85,.30,.06],as:[.50,.58,.92],ag:[.26,.21,.20],ai:1.02,k:.00010};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t, mix3=(a:number[],b:number[],t:number)=>a.map((v,i)=>mix(v,b[i],t));
export function lightAt(L:Light){
  let i=0;while(i<KEY.length-2&&L.D>KEY[i+1].d)i++;const a=KEY[i],b=KEY[i+1],t=Math.min(1,Math.max(0,(L.D-a.d)/(b.d-a.d)));
  const n=Math.min(1,Math.max(0,L.N)),el=mix(L.el??mix(a.el,b.el,t),0.05,n);
  const c=(k:'top'|'hor'|'haze'|'glow'|'as'|'ag')=>mix3(mix3(a[k],b[k],t),(NIGHT as any)[k],Math.min(1,n*1.6));
  return {dir:new THREE.Vector3(Math.cos(L.az)*Math.cos(el),Math.sin(el),Math.sin(L.az)*Math.cos(el)),sun:mix3(mix3(a.sun,b.sun,t),[0,0,0],Math.min(1,n*1.6)),
    top:c('top'),hor:c('hor'),haze:c('haze'),glow:c('glow'),as:c('as'),ag:c('ag'),ai:mix(mix(a.ai,b.ai,t),NIGHT.ai,n),k:mix(mix(a.k,b.k,t),NIGHT.k,n),n};
}
export function setLight(L:Light,f:number){
  const l=lightAt(L);U.uSun.value.copy(l.dir);U.uSunCol.value.setRGB(l.sun[0],l.sun[1],l.sun[2]);U.uTop.value.setRGB(l.top[0],l.top[1],l.top[2]);U.uHor.value.setRGB(l.hor[0],l.hor[1],l.hor[2]);
  U.uHaze.value.setRGB(l.haze[0],l.haze[1],l.haze[2]);U.uGlow.value.setRGB(l.glow[0],l.glow[1],l.glow[2]);U.uDens.value=l.k;U.uNight.value=l.n;U.uLamp.value=Math.min(1,Math.max(0,l.n-0.04)*2.6);U.uF.value=f;U.uAmb.value.setRGB(l.as[0]*l.ai,l.as[1]*l.ai,l.as[2]*l.ai);return l;
}
export const GLSL=`
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uHaze; uniform vec3 uGlow; uniform float uDens; uniform float uNight; uniform float uLamp; uniform float uF; uniform float uCover; uniform float uEdge; uniform sampler2D uNz; uniform vec3 uAmb; uniform float uRl; uniform vec2 uMid; uniform vec3 uFace;
vec3 rawK=vec3(0.0); float rawM=0.0; // a colour that is finished already and skips the grade
// software rendering works out both sides of an «if» for every pixel; a loop that never starts is really skipped
#define WHEN(c) for(int qk=0;qk<1&&(c);qk++)
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
${SKIN.sky||`vec3 skyCol(vec3 d){ float h=max(d.y,0.0); float s=max(dot(d,uSun),0.0); vec3 c=mix(uHor,uTop,1.0-exp(-h*3.6)); c=mix(uHaze,c,smoothstep(-0.02,0.16,d.y)); return c+uGlow*(pow(s,5.0)*0.35+pow(s,60.0)*0.5)*(1.0-smoothstep(0.35,0.9,h)*0.6); }`}
// air: denser near the ground, warmer toward the sun
vec3 air(vec3 c,vec3 w){ vec3 v=w-cameraPosition; float L=length(v); vec3 d=v/max(L,0.001); float a=cameraPosition.y/230.0,b=max(w.y,0.0)/230.0; float m=abs(a-b)<0.001?exp(-a):(exp(-b)-exp(-a))/(a-b);
  float q=L/8500.0; float k=1.0-exp(-uDens*L*m-q*q*q); float s=max(dot(d,uSun),0.0);
  // the edge of the map dissolves into the sky behind it, so the horizon is never a cut
  c=mix(c,uHaze+uGlow*0.4*s*s*s*s,k*0.97); float e=smoothstep(0.70,0.985,max(abs(w.x),abs(w.z))/uEdge);
  WHEN(e>0.0){ c=mix(c,skyCol(normalize(vec3(d.x,max(d.y,0.0),d.z))),e); } return c; }
`;
const RAW='#include <tonemapping_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,rawK,rawM);';
// the clouds pass over the city: soft shade that moves with the wind
const CLOUDS='{ float cs=texture2D(uNz,(vW.xz+vec2(uF*0.9,uF*0.35))*0.00055).r; sunK*=1.0-0.62*smoothstep(0.54,0.70,cs)*(1.0-smoothstep(0.75,1.0,uGlow.r)); } ';
const VARY='varying vec3 vW; varying vec3 vWn;';
// the sun's shadow with a smooth edge from four samples instead of the seventeen and more of the library: half the time of a street picture
const SHADOW=(()=>{const c=THREE.ShaderChunk.shadowmap_pars_fragment,a=c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'),b=c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');if(a<0||b<a)return c;
  return c.slice(0,a)+`#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    vec2 ts=1.0/shadowMapSize, sp=shadowCoord.xy*shadowMapSize-0.5, sf=fract(sp), sb=(floor(sp)+0.5)*ts; sf=sf*sf*(3.0-2.0*sf);
    shadow=mix(mix(texture2DCompare(shadowMap,sb,shadowCoord.z),texture2DCompare(shadowMap,sb+vec2(ts.x,0.0),shadowCoord.z),sf.x),mix(texture2DCompare(shadowMap,sb+vec2(0.0,ts.y),shadowCoord.z),texture2DCompare(shadowMap,sb+ts,shadowCoord.z),sf.x),sf.y);
  `+c.slice(b);})();
// frag: GLSL that sets diffuseColor.rgb, and may set aoK (sky light), sunK (sun light) and add to glowK (light of its own)
export function dress<M extends THREE.Material>(m:M,name:string,o:{vertHead?:string;vert?:string;head?:string;frag:string;uniforms?:Record<string,{value:any}>}):M{
  (m as any).fog=false;m.customProgramCacheKey=()=>'aqo-'+name;const pre=SKIN.wrap?'rl=realAt(vW.xz);':'';
  m.onBeforeCompile=(s)=>{
    Object.assign(s.uniforms,U,o.uniforms||{});
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nuniform float uF; ${VARY}\n${o.vertHead||''}`).replace('#include <begin_vertex>',`#include <begin_vertex>\n${o.vert||''}`)
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 wq=vec4(transformed,1.0); vec3 wn=objectNormal;
        #ifdef USE_INSTANCING
          wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
        #endif
        vW=(modelMatrix*wq).xyz; vWn=normalize(mat3(modelMatrix)*wn);`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\n${VARY}\n${GLSL}\n${SKIN.decl||''}\n${o.head||''}`)
      .replace('#include <shadowmap_pars_fragment>',SHADOW).replace('#include <color_fragment>',`#include <color_fragment>\n float aoK=1.0; float sunK=1.0; vec3 glowK=vec3(0.0); vec3 V=normalize(vW-cameraPosition);\n${pre}{${o.frag}}`)
      .replace('#include <aomap_fragment>',SKIN.lit||CLOUDS+'reflectedLight.indirectDiffuse*=aoK; reflectedLight.directDiffuse*=sunK; totalEmissiveRadiance+=glowK;')
      .replace('#include <opaque_fragment>',(SKIN.out||'outgoingLight=air(outgoingLight,vW);')+'\n#include <opaque_fragment>')
      .replace('#include <tonemapping_fragment>',RAW);
  };
  return m;
}
// natural photographic grade: AgX keeps the colour of bright things, then a little contrast, warmth in the light and blue in the shade
export function installGrade(){
  THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping( vec3 color ){
    color=AgXToneMapping(color); float l=dot(color,vec3(0.2126,0.7152,0.0722));
    color=max(vec3(0.0),mix(vec3(l),color,1.36)); color=pow(color,vec3(1.36))*1.36; l=clamp(dot(color,vec3(0.2126,0.7152,0.0722)),0.0,1.0);
    color*=mix(vec3(0.955,0.99,1.06),vec3(1.03,1.0,0.955),smoothstep(0.02,0.45,l)); return clamp(color,0.0,1.0); }`);
}
export const skyMaterial=()=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{...U},
  vertexShader:'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`varying vec3 vP; ${GLSL} ${SKIN.decl||''} void main(){ vec3 d=normalize(vP); vec3 c=skyCol(d); float s=max(dot(d,uSun),0.0);
    ${SKIN.dome??''}
    ${SKIN.dome!==undefined&&!SKIN.wrap?'':`// heaps of white cloud with a lit side and a grey foot, thin veils above them; they drift slowly
    if(d.y>0.012){ vec2 q=d.xz/(d.y+0.20)*0.95+vec2(uF*0.00022,uF*0.00008), so=normalize(uSun.xz+1e-4)*0.045;
      float a=texture2D(uNz,q*0.085).r*0.56+texture2D(uNz,q*0.24+0.3).r*0.26+texture2D(uNz,q*0.62).g*0.13+texture2D(uNz,q*1.9).b*0.05, b=texture2D(uNz,(q+so)*0.085).r*0.56+texture2D(uNz,(q+so)*0.24+0.3).r*0.26+texture2D(uNz,(q+so)*0.62).g*0.13+texture2D(uNz,(q+so)*1.9).b*0.05;
      float e=1.0-uCover, k=smoothstep(e-0.02,e+0.13,a)*smoothstep(0.012,0.10,d.y), th=smoothstep(e,e+0.30,a); float sl=clamp(0.62+(a-b)*7.0-th*0.42,0.0,1.0);
      vec3 day=uSunCol*0.235+uTop*0.30, sh=mix(uHor,uTop,0.35)*0.72+uHaze*0.18; vec3 cl=mix(sh,day,sl)+uGlow*(0.10+pow(s,6.0)*0.9)*(1.0-th*0.6); cl=mix(cl,uHor*0.55+uGlow*0.30*sl+uTop*0.6,uNight);
      float ve=smoothstep(0.50,0.85,texture2D(uNz,d.xz/(d.y+0.12)*vec2(0.035,0.11)+0.6).r)*0.28*smoothstep(0.05,0.3,d.y); c=mix(c,day*0.9+uHor*0.2,ve*(1.0-uNight*0.6)); c=mix(c,cl,k*0.94); }
    c+=uSunCol*(smoothstep(0.99985,0.99996,s)*6.0+pow(s,1800.0)*1.2)*(1.0-uNight);`} gl_FragColor=vec4(c,1.0);
    ${RAW}
    #include <colorspace_fragment>
  }`});
