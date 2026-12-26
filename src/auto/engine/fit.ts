// Camera arithmetic: how far, from which side and how high, worked out from the thing that has to be in the picture and from what
// stands around it. No distance in cinema.ts is written for one plot.
import {PLOT, FACE, BUILDINGS, TREES} from '../mapAuto';
export type V=[number,number,number];
export type Pose={pos:V;tgt:V;fov?:number};
const ASPECT=1080/1920;
export const dirOf=(az:number,pitch:number):V=>[Math.cos(az)*Math.cos(pitch),Math.sin(pitch),Math.sin(az)*Math.cos(pitch)]; // from the subject to the camera
// smallest distance at which every point is inside the middle `w` x `h` of the frame, looking at tgt from direction (az, pitch)
export function fitDist(pts:V[],tgt:V,az:number,pitch:number,fov:number,w=0.8,h=0.6){
  const d=dirOf(az,pitch),r:V=[-Math.sin(az),0,Math.cos(az)],u:V=[-Math.cos(az)*Math.sin(pitch),Math.cos(pitch),-Math.sin(az)*Math.sin(pitch)];const ty=Math.tan(fov*Math.PI/360),tx=ty*ASPECT;let D=1;
  for(const p of pts){const q=[p[0]-tgt[0],p[1]-tgt[1],p[2]-tgt[2]];const dot=(a:V)=>q[0]*a[0]+q[1]*a[1]+q[2]*a[2];const z=dot(d);D=Math.max(D,Math.abs(dot(r))/(tx*w)+z,Math.abs(dot(u))/(ty*h)+z);}
  return D;
}
export const from=(tgt:V,az:number,pitch:number,D:number,fov:number):Pose=>{const d=dirOf(az,pitch);return {pos:[tgt[0]+d[0]*D,tgt[1]+d[1]*D,tgt[2]+d[2]*D],tgt,fov};};
const near=(BUILDINGS as any[]).filter(b=>Math.hypot(b.p[0][0]-PLOT.cx,b.p[0][1]-PLOT.cz)<420);
const inside=(x:number,z:number,p:number[][])=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c;};
// how much of the view is lost: 1 = something stands in front of the point
function blocked(a:V,b:V){const L=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.ceil(L/1.5);for(const q of near){const cx=q.p[0][0],cz=q.p[0][1];const t=((cx-a[0])*(b[0]-a[0])+(cz-a[2])*(b[2]-a[2]))/(L*L||1);if(t<-0.5||t>1.5||Math.abs((cx-a[0])*(b[2]-a[2])-(cz-a[2])*(b[0]-a[0]))/(L||1)>45)continue;
    for(let i=0;i<n*0.97;i++){const k=i/n;const y=a[1]+(b[1]-a[1])*k;if(y<q.h+1&&inside(a[0]+(b[0]-a[0])*k,a[2]+(b[2]-a[2])*k,q.p))return true;}}return false;}
const trees=(TREES as number[][]).map(t=>[t[0],-t[1],t[3],t[2]]).filter(t=>Math.hypot(t[0]-PLOT.cx,t[1]-PLOT.cz)<140);
// trees close to the lens hide everything; one far from it only a little
function leaves(a:V,b:V){let s=0;const L=Math.hypot(b[0]-a[0],b[2]-a[2])||1;for(const t of trees){const k=((t[0]-a[0])*(b[0]-a[0])+(t[1]-a[2])*(b[2]-a[2]))/(L*L);const e=Math.hypot(t[0]-a[0],t[1]-a[2]);const top=6.8*t[2];if(e<4.5&&a[1]<top+1.5)s+=3;if(k<0.02||k>0.97)continue;const o=Math.abs((t[0]-a[0])*(b[2]-a[2])-(t[1]-a[2])*(b[0]-a[0]))/L;const y=a[1]+(b[1]-a[1])*k;if(o<2.6*t[2]&&y<top&&y>1.8*t[2])s+=0.10+0.7*(1-k);}return s;}
export function hidden(p:Pose,pts:V[]){let s=0;for(const q of pts)s+=(blocked(p.pos,q)?1:0)+Math.min(1,leaves(p.pos,q));for(const b of near)if(p.pos[1]<b.h+2&&inside(p.pos[0],p.pos[2],b.p))s+=99;return s/pts.length;}
// the best of a few azimuths around the wished one
export function clearAz(wish:number,span:number,make:(az:number)=>Pose,pts:V[],prefer=0.35){let best=wish,cost=1e9;for(let i=0;i<=16;i++){const az=wish+((i%2?1:-1)*Math.ceil(i/2)/8)*span;const c=hidden(make(az),pts)+prefer*Math.abs(az-wish)/Math.max(0.01,span);if(c<cost-1e-6){cost=c;best=az;}}return {az:best,cost};}
// the camera path never goes through a building: where it would, it climbs before and comes down after
export function lift(p:Pose,posAt:(k:number)=>V):Pose{if(p.pos[1]>26)return p;let y=p.pos[1];for(let k=-26;k<=26;k++){const q=k?posAt(k):p.pos;const w=0.5+0.5*Math.cos(Math.PI*k/27);for(const b of near)if(q[1]<b.h+3&&inside(q[0],q[2],b.p))y=Math.max(y,p.pos[1]+(b.h+3-q[1])*w);}
  return {...p,pos:[p.pos[0],Math.max(1.6,y),p.pos[2]]};}
export const FAZ=Math.atan2(FACE[1],FACE[0]); // azimuth the facade looks to

// from one view to another the way the eye finds easiest: far places are reached by rising, crossing and coming down at one even pace,
// near ones by a plain glide (van Wijk & Nuij, «Smooth and efficient zooming and panning»). k = 0..1 is the way covered.
export function travel(a:Pose,b:Pose,k:number,RHO=1.25):Pose{
  const o=(p:Pose)=>p.pos.map((v,i)=>v-p.tgt[i]) as V,oa=o(a),ob=o(b),w0=Math.hypot(...oa),w1=Math.hypot(...ob);
  const D=Math.hypot(b.tgt[0]-a.tgt[0],b.tgt[2]-a.tgt[2]),q=RHO*RHO;let w:number,x:number;
  if(D<1e-3*w0){w=w0*Math.pow(w1/w0,k);x=k;}
  else{const B=(e:number)=>{const c=(w1*w1-w0*w0+(e?-1:1)*q*q*D*D)/(2*(e?w1:w0)*q*D);return Math.log(Math.sqrt(c*c+1)-c);};const r0=B(0),S=(B(1)-r0)/RHO,s=k*S;
    w=w0*Math.cosh(r0)/Math.cosh(RHO*s+r0);x=(w0*(Math.cosh(r0)*Math.tanh(RHO*s+r0)-Math.sinh(r0))/q)/D;}
  const t=a.tgt.map((v,i)=>v+(b.tgt[i]-v)*x) as V;
  const az0=Math.atan2(oa[2],oa[0]);let da=Math.atan2(ob[2],ob[0])-az0;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
  const p0=Math.asin(oa[1]/w0),pt=p0+(Math.asin(ob[1]/w1)-p0)*k,az=az0+da*k;
  return {pos:[t[0]+Math.cos(az)*Math.cos(pt)*w,t[1]+Math.sin(pt)*w,t[2]+Math.sin(az)*Math.cos(pt)*w],tgt:t,fov:(a.fov||52)+((b.fov||52)-(a.fov||52))*k};
}
// an even pace with a soft start and end (a fifth of the time each)
export const pace=(t:number,a=0.2)=>{t=Math.min(1,Math.max(0,t));const v=1/(1-a);return t<a?v*t*t/(2*a):t>1-a?1-v*(1-t)*(1-t)/(2*a):v*(t-a/2);};
