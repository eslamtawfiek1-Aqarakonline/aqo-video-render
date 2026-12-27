// «الكرتوني»: an animated film. Clean painted colours, light in two tones with violet shade, ink on the edges of the buildings, round
// clouds, everything a little springy. At the end the sky turns violet, the stars come out and the windows light up.
import type {Skin} from './skin';
import {CELL, hex} from './glsl';
export const TOON:Skin={
  key:[
    {d:0,  el:0.86,sun:[.52,.47,.30],top:[.055,.33,.86],hor:[.46,.86,1.0],haze:[.60,.88,1.0],glow:[.25,.20,.08],as:[.52,.54,.80],ag:[.5,.5,.5],ai:1,k:.00010},
    {d:.55,el:0.52,sun:[.62,.47,.20],top:[.060,.31,.90],hor:[.62,.88,.98],haze:[.78,.88,.90],glow:[.45,.30,.10],as:[.52,.50,.80],ag:[.5,.5,.5],ai:1,k:.00011},
    {d:.8, el:0.36,sun:[.72,.40,.14],top:[.085,.25,.80],hor:[1.0,.74,.46],haze:[.98,.74,.52],glow:[.75,.32,.08],as:[.46,.40,.74],ag:[.5,.5,.5],ai:1,k:.00012},
    {d:1,  el:0.20,sun:[.62,.26,.10],top:[.12,.10,.48],hor:[1.0,.36,.26],haze:[.86,.38,.36],glow:[.85,.26,.08],as:[.40,.30,.66],ag:[.5,.5,.5],ai:1,k:.00013}],
  night:{top:[.030,.035,.26],hor:[.95,.30,.38],haze:[.36,.17,.50],glow:[.70,.24,.10],as:[.36,.32,.76],ag:[.5,.5,.5],ai:1,k:.00011},
  sky:`vec3 skyCol(vec3 d){ float h=max(d.y,0.0); vec3 c=mix(uHor,uTop,1.0-exp(-h*3.2)); float s=max(dot(d,uSun),0.0); return c+uGlow*(pow(s,6.0)*0.4+0.6*smoothstep(0.9965,0.9972,s)); }`,
  dome:`// round clouds in three tones, their feet cut flat
    WHEN(d.y>0.0){ vec2 q=vec2(atan(d.z,d.x)*1.9+uF*0.00035,d.y*3.4/(0.55+d.y)); vec2 lo=vec2(0.0,0.045); float a=texture2D(uNz,q*vec2(0.16,0.30)).r*0.60+texture2D(uNz,q*vec2(0.42,0.62)).r*0.28+texture2D(uNz,q*0.95).r*0.14, b=texture2D(uNz,(q+lo)*vec2(0.16,0.30)).r*0.60+texture2D(uNz,(q+lo)*vec2(0.42,0.62)).r*0.28+texture2D(uNz,(q+lo)*0.95).r*0.14;
      float k=smoothstep(0.560,0.575,a)*smoothstep(0.02,0.07,d.y); vec3 cl=mix(mix(uHor,uTop,0.25)*0.50+uAmb*0.62,vec3(1.10)*uAmb+uSunCol*1.15,smoothstep(-0.012,0.030,a-b)); cl=mix(cl,uHor+uGlow*0.4,uNight*0.55); c=mix(c,cl,k*0.95); }
    vec2 sp=vec2(atan(d.z,d.x)*40.0,d.y*52.0); vec2 si=floor(sp); float st=h1(si); vec2 so=fract(sp)-0.5; c+=vec3(1.0,0.95,0.8)*uNight*1.5*step(0.955,st)*(1.0-smoothstep(0.03,0.13,length(so)))*(0.6+0.4*sin(uF*0.12+st*90.0))*smoothstep(0.08,0.3,d.y); rawK=c; rawM=1.0;`,
  lit:`float lt=reflectedLight.directDiffuse.g*3.14159/max(uSunCol.g,1e-3)*sunK; float t1=smoothstep(0.03,0.10,lt), t2=smoothstep(0.62,0.70,lt);
    rawK=alb*(uAmb*mix(vec3(0.60,0.50,0.74),vec3(1.0),aoK)+uSunCol*(t1*0.86+t2*0.16))+glowK; reflectedLight.directDiffuse=vec3(0.0);`,
  out:'rawK=air(rawK,vW); rawM=1.0;',
  decl:'vec3 alb=vec3(1.0);',
  ground:`
    #ifndef STREET
    float br=texture2D(uNz,vec2(w.x*0.010+w.y*0.004,w.y*0.045)).r; vec3 snd=mix(${hex('#ffcd7e')},${hex('#ffe0a0')},smoothstep(0.44,0.56,mix(br,n0.r,smoothstep(0.25,1.2,px))*0.6+n0.r*0.4)); snd=mix(snd,${hex('#f6b968')},0.55*smoothstep(0.62,0.66,n1.g)*(1.0-smoothstep(1.0,3.0,px)));
    float lw=max(0.16,px*0.8); float pl=(1.0-smoothstep(lw,lw+aa*1.4,ld))*step(0.6,sd); snd=mix(snd,${hex('#fff2cf')},pl*mix(0.95,0.60,smoothstep(0.3,1.8,px)));
    vec3 grs=mix(${hex('#3fb54a')},${hex('#7ddb4f')},smoothstep(0.47,0.53,n1.g*0.6+n2.r*0.4)); vec2 gt=w/1.7; vec2 gi=floor(gt); grs=mix(grs,${hex('#b8f06a')},step(0.72,h1(gi))*(1.0-smoothstep(0.10,0.16,length((fract(gt)-0.5)*vec2(1.0,0.45))))*(1.0-smoothstep(0.2,0.6,px)));
    snd=mix(snd,grs,smoothstep(0.46,0.54,F.w)*smoothstep(1.6,2.0,sd));
    vec3 pav=${hex('#ffd9bd')}; WHEN(px<0.25&&sd>0.3&&sd<3.0){ vec2 t=abs(fract(w/0.9)-0.5); pav=mix(pav,${hex('#f0b795')},0.7*smoothstep(0.455,0.475,max(t.x,t.y))*(1.0-smoothstep(0.06,0.25,px))); }
    vec3 land=mix(pav,snd,smoothstep(2.5-aa,2.5+aa,sd)); land=mix(vec3(1.0),land,smoothstep(0.42-aa*0.5,0.42+aa*0.5,sd));
    #endif
    #ifndef RAISED
    vec3 asp=mix(${hex('#8b92c4')},${hex('#99a0cf')},smoothstep(0.46,0.54,n0.r*0.5+n1.r*0.5)); asp=mix(asp,${hex('#6d73ab')},1.0-smoothstep(0.45,0.55,-sd));
    #endif
    #ifdef RAISED
      vec3 g0=land;
    #elif defined(STREET)
      vec3 g0=asp;
    #else
      float rd=smoothstep(aa*0.6,-aa*0.6,sd); vec3 g0=mix(land,asp,rd);
    #endif
    alb=g0; diffuseColor.rgb=vec3(1.0); aoK=1.0-0.75*smoothstep(0.15,0.75,F.z); glowK+=uLamp*vec3(1.0,0.55,0.20)*(0.30*F.z+0.10*exp(-max(sd,0.0)/4.0));
    WHEN(uPlan>0.001){ float r=length(w-uP); float rim=exp(-abs(r-uPlanR)/(uPlanR*0.015+1.5))*uPlan; alb=mix(alb,vec3(1.0),rim*0.6); }`,
  curb:`diffuseColor.rgb=vec3(1.0); alb=${hex('#fff6e8')};`,
  land:`diffuseColor.rgb=vec3(1.0); alb=${hex('#ffc878')};`,
  city:`${CELL} diffuseColor.rgb=vec3(1.0); float t=fract(seed*1.7+0.03);
    vec3 w0=t<0.17?${hex('#ff9a7d')}:t<0.33?${hex('#ffd873')}:t<0.48?${hex('#fff0d2')}:t<0.62?${hex('#8fdcc6')}:t<0.76?${hex('#8cc6ff')}:t<0.90?${hex('#ffb98f')}:${hex('#c8b4ff')};
    vec3 inkC=${hex('#3a2a66')}; alb=w0; float det=1.0-smoothstep(0.16,0.55,px), a=max(px,0.012);
    if(kind<0.5){
      alb=mix(alb,w0*vec3(0.86,0.80,0.92),0.9*(1.0-smoothstep(1.0,1.0+a,y)));                              // base
      alb=mix(alb,vec3(1.0,0.99,0.95),(1.0-smoothstep(0.14,0.14+a,p.y))*step(0.5,fi)*0.9*mix(0.6,1.0,det)); // white band on every floor
      alb=mix(alb,vec3(1.0,0.99,0.95),step(H+0.55,y));
      float fr=inWall*(1.0-smoothstep(0.17,0.17+a,rimD)); alb=mix(alb,vec3(1.0),fr*mix(0.75,1.0,det));
      vec3 gls=mix(${hex('#2f8fe0')},${hex('#8fe3ff')},smoothstep(-hs.y,hs.y,p.y-c.y)); float shn=p.x-c.x-(p.y-c.y)*0.55+0.25; gls=mix(gls,vec3(1.0),0.75*(smoothstep(-0.10,-0.10+a,shn)*(1.0-smoothstep(0.10,0.10+a,shn))));
      gls=mix(gls,${hex('#ffd25e')},uLamp*step(0.28,hw)); float bar=1.0-smoothstep(0.045,0.045+a,abs(p.x-c.x)); gls=mix(gls,vec3(1.0),bar*det); alb=mix(alb,gls,hole); glowK+=uLamp*step(0.28,hw)*hole*vec3(0.75,0.42,0.10); sunK=1.0;
      // a small awning over some windows
      float aw=step(0.80,hw)*step(0.5,fi)*(bal?0.0:1.0)*inWall*box2(p,vec2(c.x,c.y+hs.y+0.02),vec2(hs.x+0.26,0.24),a); alb=mix(alb,mix(${hex('#ff4f6d')},vec3(1.0),step(0.5,fract(p.x*2.6))),aw*det);
      alb=mix(alb,inkC,(1.0-smoothstep(max(0.045,px*0.7),max(0.045,px*0.7)+a,min(edgeD,y)))*mix(0.85,0.45,smoothstep(0.3,1.6,px)));
      aoK=mix(0.35,1.0,smoothstep(0.0,2.4,y)); if(bal) aoK*=0.75; }
    else if(kind<1.5){ alb=vWn.y>0.5?mix(w0,vec3(1.0,0.95,0.86),0.62):w0*0.92; }
    else if(kind<2.5) alb=vec3(1.0,0.985,0.95); else if(kind<3.5) alb=mix(vec3(1.0),w0,0.25); else if(kind<4.5) alb=mix(w0,vec3(1.0),0.25); else alb=${hex('#6fc8ff')};`,
  leaf:`diffuseColor.rgb=vec3(1.0); vec4 b=texture2D(uNz,vec2(vW.x+vW.z*0.6,vW.y+0.4*(vW.x-vW.z))*0.42+vI*3.0); if(vK.x>0.5){ vec3 g=vI<0.55?${hex('#35b24c')}:vI<0.85?${hex('#59c94a')}:${hex('#9adf4a')}; float k=dot(normalize(vWn),normalize(uSun+vec3(0.0,0.35,0.0)))+(b.g-0.5)*0.55; alb=g*mix(vec3(0.62,0.66,0.92),vec3(1.0),smoothstep(-0.02,0.06,k)); alb=mix(alb,${hex('#d6f77a')},0.7*smoothstep(0.62,0.68,k)); sunK=0.75; aoK=0.6+0.4*vK.y; float rim=abs(dot(normalize(vWn),V)); alb=mix(alb,${hex('#1f6b4a')},0.7*(1.0-smoothstep(0.16,0.24,rim))); }
    else alb=${hex('#a5643f')};`,
  palm:`diffuseColor.rgb=vec3(1.0); alb=vK.x>1.5?mix(${hex('#2a9d50')},${hex('#8be04f')},smoothstep(0.45,0.55,vK.y)):${hex('#c58550')};`,
  house:`diffuseColor.rgb=vec3(1.0); float m=floor(vM+0.5); vec2 q=abs(vWn.y)>0.5?vO.xz:vec2(vO.x+vO.z,vO.y); float px=max(fwidth(vO.y),length(fwidth(vO.xz))); vec3 k;
    if(m<0.5) k=${hex('#fff8ea')}; else if(m<1.5){ float r=floor(q.y/0.42); vec2 t=vec2(q.x/0.95+0.5*mod(r,2.0),q.y/0.42); vec2 e=abs(fract(t)-0.5); k=mix(${hex('#ff9d5c')},${hex('#ffb87a')},step(0.5,h1(floor(t)))); k=mix(k,${hex('#d9703a')},smoothstep(0.465,0.485,max(e.x,e.y))*(1.0-smoothstep(0.08,0.3,px))); }
    else if(m<2.5) k=${hex('#b8643a')}*(0.85+0.3*step(0.5,fract(q.x*2.2))); else if(m<3.5){ float s=fract((q.x*0.6+q.y)*0.30); k=mix(${hex('#2f8fe0')},${hex('#8fe3ff')},fract((vO.y-0.3)/3.35)); k=mix(k,vec3(1.0),0.7*step(0.42,s)*step(s,0.52)); k=mix(k,${hex('#ffd25e')},uLamp); glowK+=uLamp*vec3(0.75,0.42,0.10); }
    else if(m<4.5) k=${hex('#e6def5')}; else if(m<5.5) k=${hex('#4a3f7a')}; else if(m<6.5) k=${hex('#6fd64f')}; else if(m<7.5){ vec2 e=abs(fract(vO.xz/0.9)-0.5); k=mix(${hex('#ffe6c8')},${hex('#f0bf98')},smoothstep(0.46,0.48,max(e.x,e.y))); } else if(m<8.5) k=${hex('#2fa650')}; else k=${hex('#bfeaff')};
    alb=k; aoK=vWn.y<-0.5?0.4:mix(0.55,1.0,smoothstep(0.0,1.6,vO.y));`,
  number:`diffuseColor.rgb=vec3(1.0); float fr=smoothstep(0.55,0.75,abs(dot(normalize(vWn),uFace))); alb=mix(${hex('#c4124a')},${hex('#ff2e63')},fr); glowK=alb*0.25;`,
  car:`diffuseColor.rgb=vec3(1.0); float g=step(1.12,vY)*step(vY,1.46)*step(abs(vWn.y),0.9); alb=mix(${hex('#ff2e63')},${hex('#9fe8ff')},g); if(vY<0.44) alb=${hex('#2a2150')};`,
  // springs up and settles
  grow:'transformed.y*=max(0.02,k<=0.0?0.0:1.0-exp(-5.5*k)*cos(k*9.5)*(1.0-k));',
};
