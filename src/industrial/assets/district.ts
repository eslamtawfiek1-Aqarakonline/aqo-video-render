// The buildings of an industrial zone as the city map has them: same outline, place and height. How they are finished is general
// (sheds with sheet walls, block bases, plain roofs), different from one to the next, quiet, and never presented as the property.
import * as THREE from 'three';
import {dress} from '../../auto/engine/atmos';
type V2=[number,number];
const area=(p:V2[])=>p.reduce((s,q,i)=>{const r=p[(i+1)%p.length];return s+q[0]*r[1]-r[0]*q[1];},0)/2;
const rnd=(p:V2[])=>{const s=Math.sin(p[0][0]*12.9898+p[0][1]*78.233)*43758.5453;return s-Math.floor(s);};
export function districtGeometry(list:any[]){
  const P:number[]=[],N:number[]=[],W:number[]=[],S:number[]=[];
  const tri=(a:number[],b:number[],c:number[],n:number[],wa:number[],wb:number[],wc:number[],s:number[])=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];if((u[1]*v[2]-u[2]*v[1])*n[0]+(u[2]*v[0]-u[0]*v[2])*n[1]+(u[0]*v[1]-u[1]*v[0])*n[2]<0){[b,c]=[c,b];[wb,wc]=[wc,wb];}
    P.push(...a,...b,...c);for(const w of [wa,wb,wc]){N.push(...n);W.push(...w);S.push(...s);}};
  const quad=(a:number[],b:number[],c:number[],d:number[],n:number[],w:number[][],s:number[])=>{tri(a,b,c,n,w[0],w[1],w[2],s);tri(a,c,d,n,w[0],w[2],w[3],s);};
  for(const b of list){let p:V2[]=b.p.filter((q:V2,i:number)=>{const r=b.p[(i+1)%b.p.length];return Math.hypot(q[0]-r[0],q[1]-r[1])>0.4;});if(p.length<3)continue;if(area(p)<0)p=p.slice().reverse();
    const A=area(p),seed=rnd(p),big=A>420?1:0,h=big?Math.max(5.5,Math.min(b.h||6,11)):A<60?3.4:Math.min(b.h||6,seed<0.5?3.8:7.0),s=[seed,big];
    const L=p.map((q,i)=>{const r=p[(i+1)%p.length];return Math.hypot(r[0]-q[0],r[1]-q[1]);});
    const gable=big&&p.length===4&&A/(((L[0]+L[2])/2)*((L[1]+L[3])/2))>0.9&&seed<0.72;const k=gable?(L[0]<L[1]?0:1):-1; // the ridge runs along the longer side
    const rise=gable?Math.min(2.6,Math.min(L[0],L[1])*0.055):0,par=gable?0:0.7;
    const mid=gable?[0,1].map(j=>{const a=p[(k+2*j)%4],c=p[(k+2*j+1)%4];return [(a[0]+c[0])/2,(a[1]+c[1])/2];}):[];
    p.forEach((q,i)=>{const r=p[(i+1)%p.length],l=L[i],n=[(r[1]-q[1])/l,0,-(r[0]-q[0])/l],t=h+par;quad([q[0],0,q[1]],[r[0],0,r[1]],[r[0],t,r[1]],[q[0],t,q[1]],n,[[0,l,h,0],[l,l,h,0],[l,l,h,0],[0,l,h,0]],s);
      if(gable&&(i===k||i===k+2)){const e=mid[i===k?0:1];tri([q[0],t,q[1]],[r[0],t,r[1]],[e[0],t+rise,e[1]],n,[0,l,h,0],[l,l,h,0],[l/2,l,h,0],s);}});
    if(gable){const g=(i:number,o:number[])=>{const a=p[i],c=p[(i+1)%4],m0=mid[o[0]],m1=mid[o[1]];const l=L[i],sp=L[k]/2,n0=[(c[1]-a[1])/l,0,-(c[0]-a[0])/l],q=Math.hypot(rise,sp),n=[n0[0]*rise/q,sp/q,n0[2]*rise/q];quad([a[0],h,a[1]],[c[0],h,c[1]],[m1[0],h+rise,m1[1]],[m0[0],h+rise,m0[1]],n,[[0,l,h,1],[l,l,h,1],[l,q,h,1],[0,q,h,1]],s);};g(k+1,[0,1]);g((k+3)%4,[1,0]);}
    else for(const [i,j,m] of THREE.ShapeUtils.triangulateShape(p.map(q=>new THREE.Vector2(q[0],-q[1])),[]))tri([p[i][0],h,p[i][1]],[p[j][0],h,p[j][1]],[p[m][0],h,p[m][1]],[0,1,0],[p[i][0],1,h,2],[p[j][0],1,h,2],[p[m][0],1,h,2],s);
  }
  const g=new THREE.BufferGeometry();const at=(k:string,v:number[],n:number)=>g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));at('position',P,3);at('normal',N,3);at('aW',W,4);at('aS',S,2);return g;
}
// in the opening the buildings rise where the plan has turned into the real place
export const GROW='if(uPlan>0.001){ float k=1.0-smoothstep(uPlanR-70.0,uPlanR+4.0,length(position.xz-uP)); transformed.y*=max(0.004,mix(1.0,k,uPlan)); }';
export const districtMaterial=(uniforms:Record<string,{value:any}>)=>dress(new THREE.MeshLambertMaterial({color:'#fff',side:THREE.DoubleSide}),'ind-district',{uniforms,vertHead:'attribute vec4 aW; attribute vec2 aS; varying vec4 vA; varying vec2 vS; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;',vert:'vA=aW; vS=aS; '+GROW,
  head:`varying vec4 vA; varying vec2 vS; uniform float uPlan; uniform float uPlanR; uniform vec2 uP;
  vec3 tone(float k){ return k<0.22?vec3(0.62,0.59,0.53):k<0.40?vec3(0.55,0.47,0.36):k<0.58?vec3(0.47,0.48,0.475):k<0.72?vec3(0.66,0.62,0.54):k<0.84?vec3(0.30,0.36,0.40):vec3(0.57,0.52,0.45); }`,
  frag:`float sd=vS.x, big=vS.y, kd=floor(vA.w+0.5); float u=vA.x, y=vW.y, H=vA.z, len=vA.y; float px=max(fwidth(vW.y),length(fwidth(vW.xz))); vec4 a=texture2D(uNz,vec2(u,y)*0.05+sd*9.0), b=texture2D(uNz,vec2(u,y)*0.6+sd); vec3 t0=tone(sd), t1=tone(fract(sd*7.7+0.31)); vec3 k=t0*(0.88+0.2*a.g)*(0.95+0.1*b.b);
  if(kd<0.5){ float ph=big>0.5?1.4+2.0*step(0.6,fract(sd*3.7)):0.0; float rb=sin(u*31.4); k*=1.0+0.07*rb*big*(1.0-smoothstep(0.03,0.09,px))*step(ph,y); k=mix(k,vec3(0.50,0.44,0.36)*(0.86+0.25*b.g),(1.0-smoothstep(ph-0.02,ph+0.02,y))*big);
    if(big>0.5&&fract(sd*5.3)>0.6) k=mix(k,t1,smoothstep(H-1.35,H-1.30,y)*0.85); // a band of another colour under the roof
    float nb=max(1.0,floor(len/(big>0.5?6.0:3.6)+0.5)), bw=len/nb, bi=floor(clamp(u/bw,0.0,nb-0.01)), x=u-(bi+0.5)*bw; float nf=big>0.5?1.0:max(1.0,floor(H/3.3+0.5)), fh=H/nf, fi=floor(y/fh), yy=y-fi*fh;
    float hb=h1(vec2(bi+3.0*fi,floor(sd*971.0))); float hole=0.0; float aa=max(px*0.6,0.01);
    if(big>0.5){ float y0=H-2.3; hole=step(0.35,fract(sd*11.0))*(1.0-smoothstep(-aa,aa,abs(x)-bw*0.40))*(1.0-smoothstep(-aa,aa,abs(y-y0)-0.45)); float dr=step(0.80,hb)*(1.0-smoothstep(-aa,aa,abs(x)-min(2.0,bw*0.36)))*(1.0-smoothstep(-aa,aa,y-min(4.2,H*0.62))); k=mix(k,vec3(0.36,0.375,0.38)*(0.85+0.15*sin(y*60.0)*(1.0-smoothstep(0.02,0.06,px))),dr); hole*=1.0-dr; }
    else hole=(1.0-smoothstep(-aa,aa,abs(x)-0.65))*(1.0-smoothstep(-aa,aa,abs(yy-1.75)-0.65))*step(2.2,len);
    hole*=step(y,H); vec3 rf=reflect(V,normalize(vWn)); k=mix(k,vec3(0.05,0.058,0.064),hole*0.92); glowK+=skyCol(rf)*0.16*hole+uLamp*hole*step(0.6,hb)*vec3(1.0,0.72,0.42)*0.8;
    k=mix(k,vec3(0.45,0.37,0.27),0.28*(1.0-smoothstep(0.0,1.6,y))); aoK=mix(0.55,1.0,smoothstep(0.0,3.0,y)); }
  else if(kd<1.5){ k=mix(vec3(0.52,0.53,0.52),t0*0.95,step(0.45,fract(sd*2.3)))*(0.86+0.22*a.g); k*=1.0+0.05*sin(u*25.0)*(1.0-smoothstep(0.03,0.10,px)); float sk=(1.0-smoothstep(0.5,0.56+px,abs(mod(u+sd*9.0,12.0)-6.0)))*step(0.5,fract(sd*13.0)); k=mix(k,vec3(0.56,0.62,0.63),sk*0.6); k=mix(k,vec3(0.45,0.38,0.28),0.25*smoothstep(0.4,0.8,a.r)); }
  else { vec4 r=texture2D(uNz,vW.xz*0.09+sd); k=vec3(0.47,0.42,0.35)*(0.72+0.45*r.g); aoK=0.9; }
  diffuseColor.rgb=k; if(uPlan>0.001){ float on=uPlan*smoothstep(uPlanR,uPlanR+8.0,length(vW.xz-uP)); diffuseColor.rgb*=1.0-on; glowK=mix(glowK,vec3(0.95,0.88,0.78)*(vWn.y>0.5?1.03:0.8),on); }`});
