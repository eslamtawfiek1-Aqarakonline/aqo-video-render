// The city's buildings: same footprint, place and height as the map data gives them. What changes is how they are built: walls know
// their own length, so windows line up with the facade whatever its angle; windows are set back in the wall (the depth is worked out
// per pixel, no extra geometry); parapets, stair rooms and water tanks on the roofs; real balconies on the buildings around the plot.
import * as THREE from 'three';
import {dress} from './atmos';
import {SKIN, GROW, surface} from './skin';

export const FLOOR=3.2, BAY=3.5;
export const NEAR_R=360; // m from the plot: balconies and roof tanks are real geometry
type V2=[number,number];
class Mesh{ // position, normal, wall (along, wall length, height of the wall, kind), seed + start frame
  P:number[]=[];N:number[]=[];W:number[]=[];S:number[]=[];
  tri(a:number[],b:number[],c:number[],n:number[],w:number[][],s:number[]){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    if((u[1]*v[2]-u[2]*v[1])*n[0]+(u[2]*v[0]-u[0]*v[2])*n[1]+(u[0]*v[1]-u[1]*v[0])*n[2]<0){const t=b;b=c;c=t;w=[w[0],w[2],w[1]];} // always faces the way its normal says
    this.P.push(...a,...b,...c);for(let i=0;i<3;i++){this.N.push(...n);this.W.push(...w[i]);this.S.push(...s);}}
  quad(a:number[],b:number[],c:number[],d:number[],n:number[],wa:number[],wb:number[],s:number[]){this.tri(a,b,c,n,[wa,wb,wb],s);this.tri(a,c,d,n,[wa,wb,wa],s);}
  // box around (x,z), turned so that its x axis runs along t
  box(x:number,y:number,z:number,sx:number,sy:number,sz:number,t:V2,kind:number,s:number[]){const n:V2=[t[1],-t[0]];const p=(i:number,j:number,k:number)=>[x+t[0]*i*sx/2+n[0]*k*sz/2,y+j*sy,z+t[1]*i*sx/2+n[1]*k*sz/2];const w=[0,0,0,kind];
    const f=(a:number[],b:number[],c:number[],d:number[],q:number[])=>this.quad(a,b,c,d,q,w,w,s);
    f(p(-1,0,1),p(1,0,1),p(1,1,1),p(-1,1,1),[n[0],0,n[1]]);f(p(1,0,-1),p(-1,0,-1),p(-1,1,-1),p(1,1,-1),[-n[0],0,-n[1]]);
    f(p(1,0,1),p(1,0,-1),p(1,1,-1),p(1,1,1),[t[0],0,t[1]]);f(p(-1,0,-1),p(-1,0,1),p(-1,1,1),p(-1,1,-1),[-t[0],0,-t[1]]);
    f(p(-1,1,1),p(1,1,1),p(1,1,-1),p(-1,1,-1),[0,1,0]);if(y>1)f(p(-1,0,-1),p(1,0,-1),p(1,0,1),p(-1,0,1),[0,-1,0]);}
  geo(){const g=new THREE.BufferGeometry();const a=(k:string,v:number[],n:number)=>g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));a('position',this.P,3);a('normal',this.N,3);a('aW',this.W,4);a('aS',this.S,2);return g;}
}
const area=(p:V2[])=>p.reduce((s,q,i)=>{const r=p[(i+1)%p.length];return s+q[0]*r[1]-r[0]*q[1];},0)/2;
// the polygon moved inward by d (mitred corners)
export function inset(p:V2[],d:number):V2[]{const n=p.length;return p.map((q,i)=>{const a=p[(i+n-1)%n],b=p[(i+1)%n];const u=[q[0]-a[0],q[1]-a[1]],v=[b[0]-q[0],b[1]-q[1]];const lu=Math.hypot(u[0],u[1])||1,lv=Math.hypot(v[0],v[1])||1;
  const m=[-(u[1]/lu+v[1]/lv),u[0]/lu+v[0]/lv],c=Math.max(0.35,(m[0]*m[0]+m[1]*m[1])/2);return [q[0]+m[0]*d/c,q[1]+m[1]*d/c] as V2;});}
export const seedOf=(p:V2[])=>{const s=Math.sin(p[0][0]*12.9898+p[0][1]*78.233)*43758.5453;return s-Math.floor(s);};
// facade rhythm, the same numbers as the shader below
export const rhythm=(len:number,h:number)=>{const nf=Math.max(1,Math.floor(h/FLOOR+0.5)),nb=Math.max(1,Math.floor(len/BAY+0.5));return {nf,fh:h/nf,nb,bw:len/nb};};
export const hasBalcony=(seed:number,bay:number,nb:number,len:number)=>len>9&&nb>=3&&(bay+Math.floor(seed*3))%3===1;

export function cityGeometry(list:any[],px:number,pz:number){
  const m=new Mesh();
  for(const b of list){let p:V2[]=b.p.filter((q:V2,i:number)=>{const r=b.p[(i+1)%b.p.length];return Math.hypot(q[0]-r[0],q[1]-r[1])>0.15;});if(p.length<3)continue;
    if(area(p)<0)p=p.slice().reverse(); // x east, z south: positive area = outward normal on the right of the walk
    const seed=seedOf(p),h=b.h,rt=b.rt??55,s=[seed,rt];const cx=p.reduce((a,q)=>a+q[0],0)/p.length,cz=p.reduce((a,q)=>a+q[1],0)/p.length;const dist=Math.hypot(cx-px,cz-pz),near=dist<NEAR_R;
    const PAR=0.95,th=0.22,top=h+PAR,inn=inset(p,th);
    let big=0,bl=0;
    p.forEach((q,i)=>{const r=p[(i+1)%p.length];const l=Math.hypot(r[0]-q[0],r[1]-q[1]),t:V2=[(r[0]-q[0])/l,(r[1]-q[1])/l],n=[t[1],0,-t[0]];if(l>bl){bl=l;big=i;}
      m.quad([q[0],0,q[1]],[r[0],0,r[1]],[r[0],top,r[1]],[q[0],top,q[1]],n,[0,l,h,0],[l,l,h,0],s);
      const a=inn[i],c=inn[(i+1)%p.length];
      m.quad([c[0],h,c[1]],[a[0],h,a[1]],[a[0],top,a[1]],[c[0],top,c[1]],[-n[0],0,-n[2]],[0,l,h,1],[l,l,h,1],s);
      m.quad([q[0],top,q[1]],[r[0],top,r[1]],[c[0],top,c[1]],[a[0],top,a[1]],[0,1,0],[0,l,h,2],[l,l,h,2],s);
      if(near&&l>9){const R=rhythm(l,h);for(let k=0;k<R.nb;k++){if(!hasBalcony(seed,k,R.nb,l))continue;const u=(k+0.5)*R.bw,D=1.15,w=Math.min(R.bw*0.94,3.4),x=q[0]+t[0]*u+n[0]*D/2,z=q[1]+t[1]*u+n[2]*D/2;
        for(let j=1;j<R.nf;j++){const y=j*R.fh;m.box(x,y-0.16,z,w,0.16,D,t,2,s);const fx=x+n[0]*(D/2-0.05),fz=z+n[2]*(D/2-0.05);m.box(fx,y,fz,w,0.92,0.1,t,3,s);
          for(const e of [-1,1])m.box(x+t[0]*e*(w/2-0.05),y,z+t[1]*e*(w/2-0.05),0.1,0.92,D-0.1,t,3,s);}}}
    });
    const tr=THREE.ShapeUtils.triangulateShape(inn.map(q=>new THREE.Vector2(q[0],-q[1])),[]);for(const [i,j,k] of tr){const A=[inn[i][0],h,inn[i][1]],B=[inn[j][0],h,inn[j][1]],Cc=[inn[k][0],h,inn[k][1]];const w=[0,0,h,1];
      const cr=(B[0]-A[0])*(Cc[2]-A[2])-(B[2]-A[2])*(Cc[0]-A[0]);if(cr<0)m.tri(A,B,Cc,[0,1,0],[w,w,w],s);else m.tri(A,Cc,B,[0,1,0],[w,w,w],s);}
    const ext=Math.max(...p.map(q=>Math.hypot(q[0]-cx,q[1]-cz)));
    if(ext>6&&h>5){const q=p[big],r=p[(big+1)%p.length],t:V2=[(r[0]-q[0])/bl,(r[1]-q[1])/bl];const w=Math.min(4.4,ext*0.45);
      m.box(cx,h,cz,w,2.75,w*0.85,t,4,s);m.box(cx,h+2.75,cz,w+0.5,0.18,w*0.85+0.5,t,2,s);
      if(near&&ext>7){const o=[cx+t[0]*(w/2+1.3),cz+t[1]*(w/2+1.3)];m.box(o[0],h,o[1],1.9,0.55,1.1,t,2,s);for(const e of [-0.48,0.48])m.box(o[0]+t[0]*e,h+0.55,o[1]+t[1]*e,0.82,1.05,0.82,t,5,s);}}
  }
  return m.geo();
}
const HEAD=`varying vec4 vA; varying vec2 vS; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;
vec3 wallCol(float k){ return k<0.20?vec3(0.64,0.555,0.425):k<0.36?vec3(0.56,0.43,0.30):k<0.50?vec3(0.73,0.675,0.575):k<0.62?vec3(0.50,0.385,0.275):k<0.74?vec3(0.79,0.755,0.68):k<0.86?vec3(0.62,0.50,0.365):k<0.94?vec3(0.60,0.52,0.42):vec3(0.42,0.245,0.165); }
float box2(vec2 p,vec2 c,vec2 h,float a){vec2 q=abs(p-c)-h;return (1.0-smoothstep(-a,a,q.x))*(1.0-smoothstep(-a,a,q.y));}`;
const FRAG=`
  float seed=vS.x, kind=floor(vA.w+0.5); vec3 col=wallCol(seed); vec3 col2=wallCol(fract(seed*7.31+0.17)); float px=max(fwidth(vW.y),length(fwidth(vW.xz)));
  vec3 T=vec3(-vWn.z,0.0,vWn.x); float u=vA.x, y=vW.y, H=vA.z, len=vA.y;
  vec4 nz=texture2D(uNz,vec2(dot(vW,T)*0.13+seed*9.0,vW.y*0.11)); vec4 nf4=texture2D(uNz,vec2(dot(vW,T),vW.y)*0.9);
  vec3 wall=col*(0.92+0.16*nz.r)*(0.95+0.10*nf4.b);
  if(kind<0.5){
    float nf=max(1.0,floor(H/3.2+0.5)), fh=H/nf, nb=max(1.0,floor(len/3.5+0.5)), bw=len/nb; float bi=floor(clamp(u/bw,0.0,nb-0.01)), fi=floor(y/fh); vec2 p=vec2(u-(bi+0.5)*bw,y-fi*fh);
    float st=fract(seed*13.7); float mid=floor(nb*0.5);
    if(st>0.55&&nb>2.5&&bi==mid) wall=mix(wall,col2*(0.88+0.24*nz.r),0.8);                       // a vertical band in a second colour
    if(st<0.4) wall=mix(wall,vec3(0.68,0.62,0.52),(1.0-smoothstep(0.10,0.10+px,p.y))*step(0.5,fi)*0.75); // a string course at every floor
    if(fract(seed*5.1)>0.45) wall=mix(wall,vec3(0.36,0.27,0.18)*(0.8+0.4*step(0.5,fract(y*2.2+0.5*step(0.5,fract(u*0.9))))),(1.0-smoothstep(0.95,0.95+px,y))*0.8); // stone base
    wall=mix(wall,vec3(0.68,0.63,0.55),smoothstep(H-0.02,H+0.03,y)*(1.0-smoothstep(H+0.18,H+0.22,y))*0.85);
    wall*=1.0-0.16*smoothstep(0.55,0.8,nz.g)*smoothstep(H-2.5,H+0.9,y);                            // rain marks under the parapet
    float inWall=step(y,H)*step(2.3,len);
    bool bal=len>9.0&&nb>2.5&&mod(bi+floor(seed*3.0),3.0)==1.0&&fi>0.5; float hb=h1(vec2(bi,floor(seed*977.0)));
    vec2 hs=bal?vec2(min(bw*0.32,0.95),1.1):(hb<0.22&&nb>2.5)?vec2(0.36,0.42):vec2(min(bw*0.30,0.74),0.70); vec2 c=vec2(0.0,bal?1.13:(hb<0.22&&nb>2.5)?1.95:1.72);
    if(fi<0.5&&bi==mid&&nb>1.5){hs=vec2(min(bw*0.33,0.85),1.2);c.y=1.2;}
    float a=max(px*0.6,0.006); float hole=box2(p,c,hs,a)*inWall; float vn=max(-dot(V,vWn),0.10); const float DP=0.22; vec2 vt=vec2(dot(V,T),V.y)/vn;
    float det=1.0-smoothstep(0.22,0.60,px);
    // around the opening: a painted surround on some buildings, a sill, the stain below it
    float sur=box2(p,c,hs+0.13,a)*(1.0-hole)*inWall; if(fract(seed*3.3)>0.5) wall=mix(wall,vec3(0.70,0.65,0.57),sur*0.8*det);
    float sill=box2(p,vec2(c.x,c.y-hs.y-0.05),vec2(hs.x+0.12,0.055),a)*inWall; wall=mix(wall,vec3(0.66,0.61,0.53),sill*det*(bal?0.0:1.0));
    wall*=1.0-0.20*box2(p,vec2(c.x,c.y-hs.y-0.35),vec2(hs.x*0.9,0.28),0.18)*inWall*det*(bal?0.0:1.0);
    // looking into the opening: the ray meets the pane DP behind the wall, or the side of the opening first
    vec2 q=p+vt*DP; vec2 dq=abs(q-c)-hs; float pane=(1.0-smoothstep(-a,a,dq.x))*(1.0-smoothstep(-a,a,dq.y));
    vec3 side=wall*(q.y>c.y+hs.y?0.42:q.y<c.y-hs.y?0.95:0.68);
    float fr=max(max(smoothstep(-0.075-a,-0.075+a,dq.x),smoothstep(-0.075-a,-0.075+a,dq.y)),1.0-smoothstep(0.028-a,0.028+a,abs(q.x-c.x)));
    vec3 fcol=fract(seed*9.7)<0.35?vec3(0.62,0.60,0.56):fract(seed*9.7)<0.7?vec3(0.16,0.09,0.05):vec3(0.06,0.06,0.065);
    float hw=h1(vec2(bi*3.1+fi*17.3,floor(seed*613.0)+floor(dot(vWn,vec3(3.0,0.0,7.0))))); float cur=step(0.45,hw)*smoothstep(hs.x*(hw-0.35),hs.x*(hw-0.35)+0.05,abs(q.x-c.x)); float shut=step(0.86,hw)*(1.0-step(fi,0.5));
    vec3 inside=mix(vec3(0.018,0.022,0.028),vec3(0.30,0.25,0.19)*(0.8+0.3*sin(q.x*42.0)),cur*0.8); inside=mix(inside,vec3(0.24,0.135,0.07)*(0.65+0.5*step(0.4,fract(q.y*11.0))),shut);
    vec3 rf=reflect(V,vWn); float fz=0.05+0.95*pow(1.0-vn,5.0); float gl=pane*(1.0-fr)*(1.0-shut)*hole;
    vec2 sh=vec2(dot(uSun,T),uSun.y)/max(dot(uSun,vWn),0.06); vec2 e=q+sh*DP; float lit=box2(e,c,hs,0.03);
    vec3 op=mix(side,mix(inside,fcol,fr),pane);
    vec3 far=mix(wall,vec3(0.10,0.105,0.115),0.80);
    diffuseColor.rgb=mix(wall,mix(far,op,det),hole); sunK=mix(1.0,mix(0.45,lit*mix(0.55,1.0,pane),det),hole); aoK=mix(1.0,mix(0.55,0.72,pane),hole);
    glowK+=skyCol(rf)*fz*0.85*mix(hole*0.35,gl,det)+uSunCol*pow(max(dot(rf,uSun),0.0),420.0)*1.6*gl;
    float on=step(0.56,fract(hw*7.7)); vec3 wc=mix(vec3(1.0,0.60,0.26),vec3(1.0,0.80,0.55),step(0.6,fract(hw*3.7))); glowK+=uLamp*on*wc*mix(hole*1.7,pane*(1.0-fr)*hole*(0.42+0.55*fract(hw*11.0))*(1.0-0.45*cur),det);
    aoK*=mix(0.52,1.0,smoothstep(0.0,2.6,y)); aoK*=1.0-0.30*(1.0-smoothstep(0.0,0.5,abs(y-H-0.02)))*step(y,H);
    if(bal) aoK*=0.80;
  } else if(kind<1.5){ vec4 r=texture2D(uNz,vW.xz*0.12+seed); bool flat_=vWn.y>0.5; diffuseColor.rgb=flat_?mix(vec3(0.42,0.375,0.315),vec3(0.52,0.44,0.34),step(0.5,fract(seed*4.4)))*(0.72+0.5*r.g):wall; aoK=flat_?0.88:0.8; }
  else if(kind<2.5){ diffuseColor.rgb=vec3(0.60,0.555,0.48)*(0.85+0.25*nz.g); if(vWn.y<-0.5) aoK=0.55; }
  else if(kind<3.5){ bool rail=fract(seed*2.9)>0.5; diffuseColor.rgb=rail?mix(vec3(0.60,0.555,0.48),col2,0.35)*(0.9+0.2*nz.g):wall*1.03; }
  else if(kind<4.5){ diffuseColor.rgb=mix(col,vec3(0.6,0.54,0.45),0.35)*(0.86+0.28*nz.r); }
  else { diffuseColor.rgb=vec3(0.72,0.72,0.70); }
  if(uPlan>0.001){ float ed=uPlanR; float on=uPlan*smoothstep(ed,ed+8.0,length(vW.xz-uP)); diffuseColor.rgb*=1.0-on; glowK=mix(glowK,vec3(0.95,0.88,0.78)*(vWn.y>0.5?1.05:0.72+0.22*max(dot(vWn,uSun),0.0)),on); }
`;
// how a building arrives: a wave from the plot outward (opening of the cinema version), or one after the other
export const RISE=`float gk=clamp((uF-aS.y)/34.0,0.0,1.0); gk=1.0-pow(1.0-gk,3.0); transformed.y*=mix(1.0,max(gk,0.001),uRise);
      if(uPlan>0.001){ float k=1.0-smoothstep(uPlanR-60.0,uPlanR+4.0,length(position.xz-uP)); if(uPlan<1.0) k=mix(1.0,k,uPlan); ${GROW} }`;
export function cityMaterial(uniforms:Record<string,{value:any}>){
  return dress(new THREE.MeshLambertMaterial({color:'#fff'}),'city',{uniforms,vertHead:'attribute vec4 aW; attribute vec2 aS; varying vec4 vA; varying vec2 vS; uniform float uRise; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;',
    vert:`vA=aW; vS=aS; ${RISE}`,head:HEAD,frag:surface(FRAG,SKIN.city)});
}
