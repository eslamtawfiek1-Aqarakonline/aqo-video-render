// «الماكيت»: basswood land, dark card streets, white museum board buildings with cut windows, dried moss trees, walnut and
// acrylic for his house. One metre is one millimetre on the table, so grain and fibres are drawn at that size.
import type {Skin} from './skin';
import {CELL} from './glsl';
const WOOD='float gr=texture2D(uNz,vec2(vW.x*0.010+vW.z*0.0008,vW.z*0.27)).g; float gf=texture2D(uNz,vec2(vW.x*0.045,vW.z*1.3)).b;';
export const MODEL:Skin={
  exposure:1.12,
  key:[
    {d:0,  el:0.80,sun:[3.3,3.05,2.65],top:[.74,.71,.66],hor:[.55,.50,.44],haze:[.58,.53,.46],glow:[1.5,1.4,1.2],as:[.90,.92,1.0],ag:[.72,.62,.50],ai:1.45,k:.00016},
    {d:.55,el:0.52,sun:[4.3,3.45,2.45],top:[.66,.61,.54],hor:[.50,.43,.35],haze:[.52,.455,.375],glow:[1.9,1.55,1.05],as:[.80,.84,1.0],ag:[.66,.54,.42],ai:1.15,k:.00016},
    {d:.8, el:0.40,sun:[4.7,3.20,1.95],top:[.55,.48,.41],hor:[.42,.34,.265],haze:[.44,.365,.29],glow:[2.0,1.4,.80],as:[.72,.76,1.0],ag:[.60,.46,.34],ai:1.0,k:.00017},
    {d:1,  el:0.30,sun:[3.4,2.00,1.05],top:[.24,.20,.175],hor:[.19,.15,.12],haze:[.20,.16,.13],glow:[1.3,.80,.40],as:[.60,.64,.95],ag:[.50,.38,.28],ai:.9,k:.00018}],
  night:{top:[.020,.022,.034],hor:[.045,.038,.038],haze:[.050,.042,.042],glow:[.16,.13,.12],as:[.55,.62,1.0],ag:[.30,.24,.20],ai:.42,k:.00017},
  // the studio around the table, far out of focus: a wall, a tall window where the light comes from, shelves
  sky:`vec3 skyCol(vec3 d){ float a=atan(d.z,d.x); vec3 c=mix(uHor,uTop,smoothstep(-0.12,0.75,d.y)); float b=a-atan(uSun.z,uSun.x); b=abs(b-6.28318*floor(b/6.28318+0.5));
    float win=(1.0-smoothstep(0.16,0.42,b))*smoothstep(0.02,0.20,d.y)*(1.0-smoothstep(0.55,0.95,d.y)); c+=uGlow*win*0.42; c+=uGlow*0.10*exp(-b*b*1.6)*(1.0-smoothstep(0.2,1.0,abs(d.y-0.25)));
    float s=sin(a*7.0)*0.5+sin(a*17.0+1.7)*0.35; c*=1.0-0.20*smoothstep(0.0,0.8,s)*smoothstep(-0.02,0.06,d.y)*(1.0-smoothstep(0.08,0.24,d.y)); c+=uGlow*0.10*smoothstep(0.5,0.9,sin(a*9.0+0.8))*smoothstep(0.10,0.20,d.y)*(1.0-smoothstep(0.24,0.38,d.y)); return c; }`,
  dome:'',
  ground:`${WOOD}
    #ifndef STREET
    vec3 bw=mix(vec3(0.50,0.355,0.215),vec3(0.67,0.505,0.325),gr*0.75+gf*0.25)*(0.93+0.14*n0.r); bw=mix(bw,bw*0.80,smoothstep(0.62,0.80,gf)*0.5*(1.0-smoothstep(0.2,1.2,px)));
    // parcels: burnt in by the laser, a thin brown line with a scorched edge
    float bl=max(0.10,px*0.75); float burn=(1.0-smoothstep(bl,bl+aa*1.6,ld))*step(0.5,sd); bw=mix(bw,vec3(0.155,0.085,0.040),burn*mix(0.80,0.50,smoothstep(0.1,1.2,px))); bw*=1.0-0.13*exp(-ld*2.6)*step(0.5,sd)*(1.0-smoothstep(0.2,1.5,px));
    // gardens: green flock, thick and a little uneven
    vec3 fl=mix(vec3(0.120,0.165,0.050),vec3(0.235,0.275,0.095),n3.b*0.7+n2.r*0.3)*(0.75+0.5*n3.g); bw=mix(bw,fl,smoothstep(0.42,0.58,F.w+(n3.g-0.5)*0.3)*smoothstep(1.4,2.0,sd));
    // the pavement is a second sheet: a paler strip with its own cut edge
    vec3 pv=vec3(0.665,0.590,0.480)*(0.94+0.10*n3.b); float wd=2.5; vec3 land=mix(pv,bw,smoothstep(wd-aa,wd+aa,sd)); land*=1.0-0.35*exp(-abs(sd-wd-0.15)*6.0)*(1.0-smoothstep(0.15,0.7,px));
    land=mix(vec3(0.30,0.190,0.110),land,smoothstep(0.10-aa*0.4,0.16+aa*0.6,sd));
    #endif
    #ifndef RAISED
    vec3 asp=vec3(0.112,0.108,0.106)*(0.90+0.20*n3.b)*(0.94+0.12*n1.r); asp*=1.0-0.45*exp(-max(-sd,0.0)*1.1);
    #endif
    #ifdef RAISED
      vec3 g0=land;
    #elif defined(STREET)
      vec3 g0=asp;
    #else
      float rd=smoothstep(aa*0.6,-aa*0.6,sd); vec3 g0=mix(land,asp,rd);
    #endif
    aoK=1.0-0.66*F.z; diffuseColor.rgb=g0*(1.0-0.16*F.z);
    // the opening: the drawing under tracing paper, before the pieces are put on it
    WHEN(uPlan>0.001){ float r=length(w-uP); float on=uPlan*smoothstep(uPlanR-20.0,uPlanR+20.0,r); vec3 pp=vec3(0.70,0.655,0.58)*(0.95+0.10*n3.b); float lw=max(0.14,px*0.9);
      pp=mix(pp,vec3(0.36,0.30,0.24),0.7*(1.0-smoothstep(lw*0.5,lw*1.3,ld))*step(0.0,sd)); pp=mix(pp,vec3(0.10,0.09,0.09),0.9*(1.0-smoothstep(lw*0.8,lw*1.9,abs(sd)))); diffuseColor.rgb=mix(diffuseColor.rgb,pp,on); }`,
  curb:'vec4 n=texture2D(uNz,vec2(vW.x+vW.z,vW.y*2.0)*0.6); diffuseColor.rgb=vec3(0.24,0.145,0.080)*(0.8+0.4*n.g); aoK=0.8;',
  land:'vec4 n=texture2D(uNz,vW.xz*0.0011); diffuseColor.rgb=vec3(0.30,0.20,0.12)*(0.8+0.4*n.r);',
  city:`${CELL}
    vec4 nz=texture2D(uNz,vW.xz*0.5+vW.y*0.3+seed*5.0); float ty=fract(seed*8.3); // white board, a few in pale wood
    vec3 wb=ty<0.80?vec3(0.80,0.775,0.725):vec3(0.62,0.475,0.315); wb*=(0.945+0.10*fract(seed*17.0))*(0.975+0.05*nz.b); vec3 cut=ty<0.80?vec3(0.33,0.25,0.17):vec3(0.20,0.115,0.055); diffuseColor.rgb=wb;
    float det=1.0-smoothstep(0.16,0.85,px);
    if(kind<0.5){
      // floors: the building is cut in layers, one sheet per floor
      float ly=abs(p.y); ly=min(ly,fh-p.y); diffuseColor.rgb*=1.0-0.30*(1.0-smoothstep(0.03,0.03+max(px,0.02)*1.4,ly))*det;
      // the board's brown cut edge at the corners
      diffuseColor.rgb=mix(diffuseColor.rgb,cut,(1.0-smoothstep(0.05,0.05+max(px,0.02),min(u,len-u)))*0.55*det);
      // windows cut through: the thickness of the board, warm-white acrylic behind
      float vn=max(-dot(V,vWn),0.10); vec3 T=vec3(-vWn.z,0.0,vWn.x); vec2 vt=vec2(dot(V,T),V.y)/vn; vec2 qq=p+vt*0.34; vec2 dq=abs(qq-c)-hs; float pane=(1.0-smoothstep(-aa,aa,dq.x))*(1.0-smoothstep(-aa,aa,dq.y));
      vec3 in0=vec3(0.115,0.118,0.125); float bar=1.0-smoothstep(0.05,0.05+px,abs(qq.x-c.x)); in0=mix(in0,wb*0.6,bar*0.8); vec3 op=mix(mix(cut,wb,0.35)*(qq.y>c.y+hs.y?0.45:0.85),in0,pane);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(wb*0.62,op,det),hole*0.94); aoK=mix(1.0,0.75,hole); sunK=mix(1.0,0.55,hole*det);
      vec3 rf=reflect(V,vWn); glowK+=skyCol(rf)*hole*pane*(1.0-bar)*(0.05+0.45*pow(1.0-vn,4.0))*det;
      float on=step(0.30,hw); glowK+=uLamp*on*hole*mix(1.0,pane,det)*vec3(1.0,0.60,0.27)*(0.75+0.75*hw); // small lamps inside
      aoK*=mix(0.58,1.0,smoothstep(0.0,3.0,y));
    } else if(kind<1.5){ if(vWn.y>0.5){ diffuseColor.rgb=wb*0.965; } else aoK=0.8; }
    else if(kind>2.5&&kind<3.5){ diffuseColor.rgb=wb*1.02; }
    else if(kind>4.5){ diffuseColor.rgb=vec3(0.62,0.475,0.315); }
    glowK+=uLamp*vec3(1.0,0.58,0.26)*0.035*(1.0-smoothstep(0.0,6.0,y));`,
  // moss balls in greens and dry ochre
  leaf:`vec4 a=texture2D(uNz,vW.xz*0.5+vW.y*vec2(0.31,0.27)+vI), b=texture2D(uNz,vec2(vW.x+vW.z*0.6,vW.y+0.45*(vW.x-vW.z))*1.7+vI*3.0); float dist=length(vW-cameraPosition);
    if(vK.x>0.5){ float rim=abs(dot(normalize(vWn),V)); if(dist<300.0&&rim<0.42*b.g) discard; vec3 g=vI<0.50?vec3(0.165,0.205,0.075):vI<0.78?vec3(0.235,0.245,0.110):vI<0.92?vec3(0.40,0.275,0.090):vec3(0.36,0.155,0.075);
      diffuseColor.rgb=g*(0.55+0.95*b.g)*(0.85+0.3*a.g); aoK=0.45+0.55*vK.y; }
    else diffuseColor.rgb=vec3(0.24,0.16,0.09);`,
  palm:`vec4 b=texture2D(uNz,vW.xz*1.4); if(vK.x>1.5) diffuseColor.rgb=mix(vec3(0.11,0.145,0.055),vec3(0.27,0.29,0.12),vK.y)*(0.8+0.4*b.g); else diffuseColor.rgb=vec3(0.30,0.20,0.115)*(0.8+0.4*b.g); aoK=0.5+0.5*vK.y;`,
  // his house is the precious piece: walnut, maple, clear acrylic
  house:`float m=floor(vM+0.5); float px=max(fwidth(vO.y),length(fwidth(vO.xz))); vec2 q=abs(vWn.y)>0.5?vO.xz:vec2(vO.x+vO.z,vO.y); float g1=texture2D(uNz,vec2(q.x*0.06,q.y*1.7)).g, g2=texture2D(uNz,vec2(q.x*0.2,q.y*5.0)).b; vec3 k;
    vec3 wal=mix(vec3(0.105,0.050,0.024),vec3(0.27,0.145,0.075),g1*0.8+g2*0.2), map=mix(vec3(0.60,0.42,0.255),vec3(0.76,0.58,0.385),g1*0.8+g2*0.2);
    if(m<0.5) k=vec3(0.86,0.835,0.785)*(0.97+0.05*g2); else if(m<1.5) k=wal; else if(m<2.5) k=map;
    else if(m<3.5||m>8.5){ vec3 rf=reflect(V,vWn); float fz=0.08+0.92*pow(1.0-max(-dot(V,vWn),0.0),5.0); k=vec3(0.20,0.235,0.25)*(m>8.5?1.5:0.8); glowK+=skyCol(rf)*fz+uSunCol*pow(max(dot(rf,uSun),0.0),500.0)*1.5+vec3(1.0,0.60,0.28)*(0.04+0.95*uLamp)*(1.0-fz); sunK=0.6; }
    else if(m<4.5) k=map*0.96; else if(m<5.5) k=vec3(0.50,0.345,0.13); else if(m<6.5) k=vec3(0.18,0.235,0.075)*(0.7+0.6*g2); else if(m<7.5) k=vec3(0.74,0.68,0.58); else k=vec3(0.115,0.16,0.055)*(0.6+0.8*g2);
    diffuseColor.rgb=k; if(vWn.y<-0.5) aoK=0.55; else aoK=mix(0.62,1.0,smoothstep(0.0,1.8,vO.y));`,
  number:'float g1=texture2D(uNz,vec2((vW.x+vW.z)*0.05,vW.y*1.1)).g; diffuseColor.rgb=mix(vec3(0.030,0.062,0.125),vec3(0.048,0.092,0.175),g1); glowK=vec3(0.004,0.009,0.020)+skyCol(reflect(V,normalize(vWn)))*0.05;',
  car:'float g=step(1.12,vY)*step(vY,1.46)*step(abs(vWn.y),0.9); diffuseColor.rgb=mix(vec3(0.62,0.16,0.07),vec3(0.06,0.06,0.065),g); if(vY<0.44) diffuseColor.rgb=vec3(0.05);',
  // the pieces come down onto their place
  grow:'if(k<=0.001) transformed=vec3(position.x,-9.0,position.z); else transformed.y+=pow(1.0-k,2.2)*85.0;',
};
