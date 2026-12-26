// «المخطط الهندسي»: white ink on blue paper, with weight in the lines and hatching for shade. Around the plot, inside uRl metres, the
// drawing has become the real place; the last picture of the video is real to the horizon.
import type {Skin} from './skin';
import {CELL, hex} from './glsl';
const PAP=hex('#12509c'), STREET=hex('#0b3a7c'), DEEP=hex('#06224d'), INK=hex('#eef5ff');
export const BLUE:Skin={
  wrap:true,
  decl:`float hatchK=0.8; float rl=0.0; float ink=0.0; vec3 pap=vec3(0.0);
    float realAt(vec2 w){ float r=min(length(w-uMid),3300.0); // past the map it follows the last streets
  return uRl<0.5?0.0:1.0-smoothstep(uRl*0.985-0.6,uRl,r); }
    float pen(float d,float w,float a){ return 1.0-smoothstep(w,w+a,abs(d)); }
    // hatching that keeps the same distance between its lines on the screen, whatever the height of the camera
    float hatch(float t,float px){ float l=log2(max(px*7.0,0.55)); float f=fract(l), s=exp2(floor(l)); float a=pen(abs(fract(t/s)-0.5)-0.5,px*0.45/s,px*0.9/s), b=pen(abs(fract(t/(2.0*s))-0.5)-0.5,px*0.45/(2.0*s),px*0.9/(2.0*s)); return mix(a,b,smoothstep(0.5,1.0,f)); }`,
  dome:`float rr=uRl<0.5?0.0:smoothstep(1500.0,4200.0,uRl); vec3 bl=mix(${DEEP}*1.25,${DEEP}*0.55,smoothstep(0.0,0.6,d.y)); float az=atan(d.z,d.x)*57.2958, el=asin(clamp(d.y,-1.0,1.0))*57.2958;
    float gl=max(pen(fract(az/5.0+0.5)-0.5,0.004,0.010),pen(fract(el/5.0+0.5)-0.5,0.004,0.010)); bl=mix(bl,${INK},0.10*gl*smoothstep(0.0,0.10,d.y)); rawK=bl; rawM=1.0-rr;`,
  lit:`float dG=max(diffuseColor.g,1e-3); float lt=reflectedLight.directDiffuse.g*3.14159/max(uSunCol.g*dG,1e-3); reflectedLight.indirectDiffuse*=aoK; reflectedLight.directDiffuse*=sunK; totalEmissiveRadiance+=glowK;`,
  out:`rawM=1.0-rl; WHEN(rl<1.0){ float px=max(fwidth(vW.y),length(fwidth(vW.xz))); float sh=1.0-smoothstep(0.05,0.25,lt); float D=length(vW-cameraPosition);
      float fib=texture2D(uNz,vW.xz*0.05+vW.y*0.05).b; vec3 c=pap*(0.93+0.14*fib)*(1.0-0.20*sh); c=mix(c,${INK},0.34*sh*hatch((vW.x+vW.z*0.6+vW.y*1.1)*0.80,px)*hatchK); c=mix(c,${INK},clamp(ink,0.0,1.0));
      float q=D/5200.0; c=mix(c,${DEEP}*1.25,1.0-exp(-D*0.00020-q*q*q)); float e=smoothstep(0.70,0.985,max(abs(vW.x),abs(vW.z))/uEdge); rawK=mix(c,${DEEP}*1.25,e); }
    // where the drawing turns real: a bright pen line running outward
    float rr0=length(vW.xz-uMid); float rim=uRl<0.5?0.0:exp(-abs(rr0-uRl)/(0.35+uRl*0.006)); rawK+=vec3(1.0,0.80,0.36)*rim*0.9; WHEN(rl>0.0){ outgoingLight+=vec3(1.0,0.72,0.30)*rim*1.2; outgoingLight=air(outgoingLight,vW); }`,
  ground:`vec2 w=vW.xz; vec4 F=field(w); float sd=F.x, ld=F.y; float px=max(length(dFdx(w)),length(dFdy(w))); vec4 n2=texture2D(uNz,w*0.17);
    #ifdef RAISED
      if(sd<0.0) discard;
    #endif
    #ifdef STREET
      if(sd>0.4) discard;
    #endif
    diffuseColor.rgb=vec3(1.0); hatchK=0.8; float street=smoothstep(0.2,-0.2,sd); pap=mix(${PAP},${STREET},street);
    // sheet grid: 10 and 50 m
    vec2 g=abs(fract(w/10.0+0.5)-0.5)*10.0, G=abs(fract(w/50.0+0.5)-0.5)*50.0; ink=0.11*pen(min(g.x,g.y),px*0.35,px)*(1.0-smoothstep(0.8,2.2,px))+0.13*pen(min(G.x,G.y),px*0.45,px)*(1.0-smoothstep(3.0,8.0,px));
    float a=max(px,0.02); float curb=pen(sd-0.1,max(0.13,px*0.75),a); float pave=pen(sd-2.6,max(0.05,px*0.4),a)*step(0.38,fract((w.x+w.y)*0.22))*(1.0-smoothstep(0.35,1.0,px)); float par=pen(ld,max(0.07,px*0.5),a)*step(0.5,sd);
    ink=max(ink,curb*(0.86+0.14*n2.g)); ink=max(ink,0.35*pave); ink=max(ink,par*mix(0.62,0.38,smoothstep(0.3,1.6,px)));
    // gardens: the draughtsman's grass marks
    WHEN(F.w>0.4){ pap=mix(pap,${hex('#17689a')},0.7); vec2 t=w/3.2; vec2 id=floor(t); vec2 o=fract(t)-0.5-0.3*(vec2(h1(id),h1(id+7.0))-0.5); float bl=min(min(length(vec2(o.x,o.y-clamp(o.y,-0.12,0.16))),length(vec2(o.x-0.35*(o.y+0.12),o.y-clamp(o.y,-0.12,0.10))-vec2(0.02,0.0))),length(vec2(o.x+0.35*(o.y+0.12),o.y-clamp(o.y,-0.12,0.10)))); ink=max(ink,0.55*pen(bl,0.012,px*0.32)*(1.0-smoothstep(0.35,1.0,px))); }
    pap*=1.0-0.22*F.z;`,
  curb:`diffuseColor.rgb=vec3(1.0); pap=${PAP}; ink=0.55; hatchK=0.0;`,
  land:`diffuseColor.rgb=vec3(1.0); pap=${PAP}; hatchK=0.0;`,
  city:`${CELL} diffuseColor.rgb=vec3(1.0); hatchK=1.0; float a=max(px,0.015); pap=vWn.y>0.5?${hex('#2c74c8')}:mix(${hex('#1b5cb0')},${hex('#1550a0')},step(0.5,fract(seed*7.0)));
    if(kind<0.5){ ink=0.95*pen(edgeD,max(0.05,px*0.55),a); ink=max(ink,0.95*pen(y-0.05,max(0.06,px*0.6),a)); float dt=1.0-smoothstep(0.20,0.60,px); ink=max(ink,0.34*dt*pen(min(p.y,fh-p.y),max(0.02,px*0.35),a)*step(0.5,y));
      ink=max(ink,0.85*dt*inWall*pen(rimD,max(0.03,px*0.45),a)); float fin=1.0-smoothstep(0.06,0.18,px); ink=max(ink,0.55*fin*hole*max(pen(p.x-c.x,0.02,a),pen(p.y-c.y-0.25,0.02,a))); pap=mix(pap,${hex('#0d3f86')},hole*0.75); // glass
      ink=max(ink,0.5*(1.0-dt)*hole*(1.0-smoothstep(0.6,1.8,px)));
      pap=mix(pap,${hex('#ffe3a0')},uLamp*hole*step(0.4,hw)*0.9); }
    else if(kind<1.5&&vWn.y>0.5){ hatchK=0.6; }
    else if(kind<2.5){ ink=0.55; } else if(kind<3.5){ ink=0.16; }`,
  leaf:`diffuseColor.rgb=vec3(1.0); hatchK=0.0; vec4 b=texture2D(uNz,vec2(vW.x+vW.z*0.6,vW.y)*0.55+vI*3.0); float rim=abs(dot(normalize(vWn),V)); pap=mix(${hex('#1a62a8')},${hex('#2f86c4')},vK.y); if(vK.x<0.5){ ink=0.8; } else ink=max(1.0-smoothstep(0.30,0.46,rim+(b.g-0.5)*0.25),0.35*(1.0-smoothstep(0.02,0.05,abs(b.g-0.5))));`,
  palm:`diffuseColor.rgb=vec3(1.0); hatchK=0.0; pap=${hex('#2f86c4')}; ink=vK.x>1.5?0.45+0.4*vK.y:0.7;`,
  number:`diffuseColor.rgb=vec3(1.0); hatchK=0.9; pap=mix(${hex('#5a9be6')},${hex('#f4f9ff')},smoothstep(0.55,0.85,abs(dot(normalize(vWn),uFace)))); ink=0.0;`,
  car:`diffuseColor.rgb=vec3(1.0); hatchK=0.0; pap=mix(${hex('#ffe14d')},${hex('#0b3a7c')},step(1.12,vY)*step(vY,1.46)*step(abs(vWn.y),0.9)); if(vY<0.44) pap=${hex('#06224d')};`,
};
