// The camera of the industrial films. Every view is worked out from the size of the land, the building and the frame (fit.ts), so a
// 60 m2 workshop and a 20,000 m2 factory are both framed whole with a margin. The moves between two views are one continuous travel.
import {Easing} from 'remotion';
import {fitDist, from, travel, pace, hidden, lift, V, Pose, FAZ, dirOf} from '../../auto/engine/fit';
import {ROUTE as WAY, META} from '../../auto/mapAuto';
import {FILM, SC, Scene, sceneAt, is3D} from '../film';
import {LAND, CORNERS, world, local, V3} from '../frame';
import {roofY, Volume} from '../assets/hall';
const clamp01=(t:number)=>Math.min(1,Math.max(0,t)),lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const ease=(t:number)=>{t=clamp01(t);return t*t*t*(t*(t*6-15)+10);};
export const seg=(f:number,a:number,b:number,e=Easing.inOut(Easing.cubic))=>e(clamp01((f-a)/Math.max(1,b-a)));
export const MAIN:Volume|undefined=FILM.volumes[FILM.main]||FILM.volumes[0];
const ground=CORNERS.map(c=>world(c[0],0,c[1])) as V[];
export const boxOf=(v:Volume):V3[]=>{const t=Math.max(v.ridge??0,v.eave+(v.parapet||0));return [[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>[world(v.x+a*v.w/2,0,v.z+b*v.d/2),world(v.x+a*v.w/2,t,v.z+b*v.d/2)]);};
export const TOP=Math.max(4,...FILM.volumes.map(v=>Math.max(v.ridge??0,v.eave+(v.parapet||0))));
const built=FILM.volumes.flatMap(boxOf) as V[], near=FILM.volumes.flatMap(v=>boxOf(v).map(p=>p)).length?FILM.volumes.flatMap(v=>{const zf=Math.max(...FILM.volumes.map(q=>q.z+q.d/2)),z1=v.z+v.d/2,z0=Math.max(v.z-v.d/2,zf-Math.max(v.w*0.75,18));return z0>=z1?[]:boxOf({...v,z:(z0+z1)/2,d:z1-z0});}) as V[]:[], mid=(P:V[]):V=>[(Math.min(...P.map(p=>p[0]))+Math.max(...P.map(p=>p[0])))/2,0,(Math.min(...P.map(p=>p[2]))+Math.max(...P.map(p=>p[2])))/2];
export const HOME:V=mid(ground);
const view=(pts:V[],tgt:V,az:number,pitch:number,fov:number,w:number,h:number)=>from(tgt,az,pitch,fitDist(pts,tgt,az,pitch,fov,w,h),fov);
const FOV=38; // a calm lens (about 50 mm): straight walls stay straight
// a clear side to look from: of the azimuths around the wished one, the one where no neighbour stands in the way
// and as low as the street allows: across a narrow street the camera climbs until the roofs in front of it no longer hide the property
// the way in, from the main road to the property: the camera flies over the real streets behind a point of light. The line it follows is the
// street line with its corners taken wide, so it turns slowly; it ends on the view of the land in front of it
const LINE:V[]=(()=>{const P=[...WAY].reverse() as number[][],out:V[]=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));for(let k=i>1?1:0;k<=n;k++)out.push([lerp(a[0],b[0],k/n),0,lerp(a[1],b[1],k/n)]);}return out;})();
export const WAY_LEN=LINE.length*4;
export const onWay=(t:number):V=>{const x=clamp01(t)*(LINE.length-1),i=Math.min(LINE.length-2,Math.floor(x));return LINE[i].map((v,k)=>lerp(v,LINE[i+1][k],x-i)) as V;};
export const rideAt=(k:number)=>ease(clamp01((k-0.05)/0.80)); // how much of the way is behind the light at k = 0..1 of the scene
const RIDE=LINE.length>3?(()=>{const T=LINE.length-1,H=Math.min(150,Math.max(74,WAY_LEN*0.18)),sig=H*0.9/4,at=(x:number):V=>{if(x<0){const d=Math.min(T,6);return [LINE[0][0]+(LINE[0][0]-LINE[d][0])*-x/d,0,LINE[0][2]+(LINE[0][2]-LINE[d][2])*-x/d];}if(x>T){const k=Math.min(1,(x-T)*4/Math.max(20,Math.hypot(HOME[0]-LINE[T][0],HOME[2]-LINE[T][2])));return LINE[T].map((v,i)=>lerp(v,HOME[i],k)) as V;}const i=Math.min(T-1,Math.floor(x));return LINE[i].map((v,k)=>lerp(v,LINE[i+1][k],x-i)) as V;};
  const smooth=(x:number,s:number):V=>{let w=0;const r:V=[0,0,0];for(let i=-12;i<=12;i++){const g=Math.exp(-i*i/32),q=at(x+i*s/4);w+=g;for(let k=0;k<3;k++)r[k]+=q[k]*g;}return r.map(v=>v/w) as V;};
  const yawAt=(x:number)=>{const a=smooth(x-H*0.55/4,sig),b=smooth(x+H*0.55/4,sig);return Math.atan2(a[2]-b[2],a[0]-b[0]);}; // from ahead back to the camera
  const N=60,yaw:number[]=[];for(let i=0;i<=N;i++){let y=yawAt(T*i/N);if(i)while(y-yaw[i-1]>Math.PI)y-=2*Math.PI;if(i)while(y-yaw[i-1]<-Math.PI)y+=2*Math.PI;yaw.push(y);}
  for(let r=0;r<3;r++)for(let i=1;i<N;i++)yaw[i]=(yaw[i-1]+2*yaw[i]+yaw[i+1])/4;
  const end=(az:number)=>{let d=az-FAZ;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return FAZ+Math.max(-0.75,Math.min(0.75,d));};
  const Z=view(ground,HOME,end(yaw[N]),0.62,FOV,0.62,0.34);
  return (p:number):Pose=>{const u=rideAt(p),x=u*T,j=Math.min(N-1,Math.floor(u*N)),az=lerp(yaw[j],yaw[j+1],u*N-j),l=onWay(u),t0=smooth(x+H*-0.04/4,sig*0.45),off=Math.hypot(t0[0]-l[0],t0[2]-l[2]),most=H*0.12,hold=off>0.01?most*Math.tanh(off/most)/off:1,t=l.map((v,i)=>v+(t0[i]-v)*hold) as V;const q=from(t,az,0.66+0.10*(1-u),H/Math.sin(0.70),FOV);const k=ease((p-0.70)/0.30);return k>0?travel(q,Z,k,1.3):q;};})():null;
const cache=new Map<string,[number,number]>();const SEE=[...ground,world(CORNERS[0][0]*0.4,1,CORNERS[0][1]),world(CORNERS[1][0]*0.4,1,CORNERS[1][1])] as V[];
const clear=(key:string,wish:number,span:number,lo:number,make:(az:number,pt:number)=>Pose):[number,number]=>{if(!cache.has(key)){let best:[number,number]=[wish,lo],cost=1e9;for(let j=0;j<=10;j++){const pt=lo+j*0.045;if(1.5*(pt-lo)>=cost)break;for(let i=0;i<=8;i++){const az=wish+((i%2?1:-1)*Math.ceil(i/2)/4)*span;const c=hidden(make(az,pt),SEE)*1.6+0.30*Math.abs(az-wish)/span+1.5*(pt-lo);if(c<cost-1e-6){cost=c;best=[az,pt];}}}cache.set(key,best);}return cache.get(key)!;};
const raw=(s:Scene,k:number):Pose=>{const sg=s.side||1,p=pace(k,0.25);
  switch(s.id){
    case 'site':{const az=FAZ+sg*lerp(0.95,0.55,p),pt=lerp(0.98,0.64,p);const a=fitDist(ground,HOME,az,pt,FOV,0.16,0.13),b=fitDist(ground,HOME,az,pt,FOV,0.46,0.30);return from([HOME[0],0,HOME[2]],az,pt,a*Math.pow(b/a,p),FOV);}
    case 'around':{const az=FAZ+sg*lerp(0.55,-0.10,p);const R=lerp(300,380,p);const ring=Array.from({length:12},(_,i)=>[HOME[0]+Math.cos(i*Math.PI/6)*R,0,HOME[2]+Math.sin(i*Math.PI/6)*R] as V);return view(ring,HOME,az,lerp(0.70,0.62,p),FOV,0.98,0.62);}
    case 'boundary':{const az=FAZ+sg*lerp(0.42,-0.16,p);return view(ground,HOME,az,lerp(1.40,0.72,ease(p)),FOV,0.78,0.42);} // a plan that leans over into a view
    // the land as a person sees it from its own street: low, moving along the front, the far boundary in the picture
    case 'street':{const z=LAND.d/2+Math.min(12,Math.max(5,(META.industrial?.street||12)*0.5)),x=sg*LAND.w*lerp(0.42,-0.10,p),y=lerp(3.0,8.5,p);return {pos:world(x,y,z),tgt:world(-sg*LAND.w*lerp(0.10,0.04,p),0,LAND.d/2-Math.min(LAND.d*0.4,lerp(34,26,p))),fov:58};}
    case 'dimensions':{const P=FILM.volumes.length?built:ground,t=mid(P);const [az0,pt]=clear('dim'+sg,FAZ+sg*0.62,0.35,0.33,(a,q)=>view(P,[t[0],TOP*0.4,t[2]],a,q,FOV,0.80,0.40));return view(P,[t[0],TOP*0.4,t[2]],az0+sg*lerp(0.10,-0.10,p),lerp(pt+0.07,pt,p),FOV,0.78,0.40);}
    case 'structure':case 'facade':{// from low down the front of a long hall is enough; when neighbours push the camera up, the whole building is framed
      const all=built.length?built:ground,low=(()=>{if(s.id!=='facade'||!near.length)return false;const t=mid(near),tg:V=[t[0],TOP*0.42,t[2]];return clear('front'+sg,FAZ+sg*0.52,0.40,0.115,(a,q)=>view(near,tg,a,q,FOV,0.86,0.5))[1]<0.28;})();
      const P=low?near:all,t=mid(P),tg:V=[t[0],TOP*0.42,t[2]];const lo=s.id==='facade'?0.115:0.20;const [az0,pt]=clear(s.id+sg,FAZ+sg*0.52,0.40,lo,(a,q)=>view(P,tg,a,q,FOV,0.86,0.5));return view(P,tg,az0+sg*lerp(0.20,-0.14,p),lerp(pt+0.09,pt,p),FOV,0.88,0.5);}
    case 'interior':{const v=MAIN!,H=roofY(v,v.x*0,0);const L=v.d,z1=v.z+L/2-Math.min(3,L*0.08),z0=v.z+L/2-Math.min(L*0.34,24);const x=v.x+sg*v.w*lerp(v.w>34?0.20:0.04,v.w>34?0.25:0.12,p),y=lerp(2.0,Math.min(3.4,H*0.42),p);const z=lerp(z1,z0,p);
      const a=world(x,y,z),b=world(v.x+sg*v.w*(v.w>34?0.13:0.02)-sg*v.w*0.07*p,lerp(H*0.36,H*0.44,p),z-Math.min(L*0.5,24));return {pos:a,tgt:b,fov:lerp(62,66,p)};}
    case 'access':{const R=(WAY.length>1?WAY:[]).map(q=>[q[0],0,q[1]] as V);const far=R.length?Math.max(...R.map(q=>Math.hypot(q[0]-HOME[0],q[2]-HOME[2]))):0;const P=[...ground,...R.filter(q=>Math.hypot(q[0]-HOME[0],q[2]-HOME[2])<=Math.max(160,far))],t=mid(P);return view(P,t,FAZ+sg*lerp(0.30,0.02,p),lerp(0.80,0.72,p),FOV,0.74,0.44);}
    case 'route':return RIDE!(p);
    case 'specs':{const P=built.length?built:ground,t=mid(P),tg:V=[t[0],TOP*0.4,t[2]];const [az0,pt]=clear('specs'+sg,FAZ-sg*0.7,0.35,0.24,(a,q)=>view(P,tg,a,q,FOV,0.7,0.3));const q=view(P,tg,az0+sg*(s.page===2?lerp(0.14,0.34,p):lerp(-0.12,0.14,p)),pt+0.02,FOV,0.84,0.30);return {...q,tgt:[tg[0],tg[1],tg[2]]};}
    default:{const P=built.length?built:ground,t=mid(P),tg:V=[t[0],TOP*0.40,t[2]];const [az0,pt]=clear('hero'+sg,FAZ+sg*0.42,0.45,built.length?0.115:0.34,(a,q)=>view(P,tg,a,q,FOV,0.74,0.4));const q=view(P,tg,az0+sg*lerp(-0.16,0.12,p),lerp(pt,pt+0.055,p),FOV,lerp(0.90,0.72,p),0.42);return q;}
  }};
// height of the picture's middle: titles stand at the top and cards at the bottom, so the subject sits a little above the centre
const frameUp=(q:Pose,s:Scene):Pose=>{if(s.id==='interior'||s.id==='site'||s.id==='around'||s.id==='street'||s.id==='route')return q;const L=Math.hypot(q.pos[0]-q.tgt[0],q.pos[1]-q.tgt[1],q.pos[2]-q.tgt[2]);const d=L*Math.tan((q.fov||FOV)*Math.PI/360)*(s.id==='specs'?0.40:0.10);return {...q,pos:[q.pos[0],q.pos[1]-Math.min(d*0.5,Math.max(0,q.pos[1]-1.7)),q.pos[2]],tgt:[q.tgt[0],q.tgt[1]-d*0.5-Math.max(0,d*0.5-Math.min(d*0.5,Math.max(0,q.pos[1]-1.7))),q.tgt[2]]};};
const poseOf=(i:number,f:number):Pose=>{const s=SC[i];return frameUp(raw(s,(f-s.at)/s.len),s);};
// the way into the hall: in front of the open door, on its axis, then through it. The boundary wall never stands between the camera and
// the door: the stop is inside the wall where the yard is deep enough, and the wall is always crossed well above its top
const FENCE=FILM.fence?.h||0;
const gateway=():Pose=>{const v=MAIN!;const o=v.openings.find(q=>q.main&&q.side==='front');const x=v.x+(o?o.u:0),z=v.z+v.d/2,wish=Math.max(9,(o?.w||4)*2.4),yard=LAND.d/2-z-0.8;
  const inYard=FENCE>0&&yard<wish&&yard>=5.5,D=inYard?yard:wish;const y=FENCE>0&&yard<wish?Math.max(2.1,FENCE+1.1):2.1;
  return {pos:world(x,y,z+D),tgt:world(x,Math.max(2.5,y-0.2),z-8),fov:inYard?Math.min(66,2*Math.atan(Math.tan(25*Math.PI/180)*wish/D)*180/Math.PI):50};};
export const BRIDGE=44; // frames of travel between two views (half before the cut, half after)
function path(f:number):Pose{
  const i=sceneAt(f),s=SC[i];let q=poseOf(i,f);
  const link=(a:number,b:number,t:number):Pose=>{const A=poseOf(a,Math.min(f,SC[a].at+SC[a].len)),B=poseOf(b,Math.max(f,SC[b].at));
    if(SC[b].id==='interior'){const g=gateway();return t<0.58?travel(A,g,ease(t/0.58)*0.999,1.3):(()=>{const u=ease((t-0.58)/0.42),v=MAIN!,z=lerp(local(g.pos[0],g.pos[2])[1],local(B.pos[0],B.pos[2])[1],u),wall=Math.min(LAND.d/2-0.4,local(g.pos[0],g.pos[2])[1]),door=v.z+v.d/2,head=Math.min(g.pos[1],(v.openings.find(o=>o.main&&o.side==='front')?.h||4)-0.6),far=door-6;
      // over the wall or the gate first, under the head of the door next, then down to eye level
      const y=!FENCE||g.pos[1]<=2.1?lerp(g.pos[1],B.pos[1],u):z>door?lerp(g.pos[1],head,ease((wall-z)/Math.max(0.5,wall-door))):lerp(head,B.pos[1],ease((door-z)/Math.max(1,door-Math.max(far,local(B.pos[0],B.pos[2])[1]))));
      const pos=[lerp(g.pos[0],B.pos[0],u),y,lerp(g.pos[2],B.pos[2],u)] as V;return {pos,tgt:g.tgt.map((v,k)=>lerp(v,B.tgt[k],u)) as V,fov:lerp(g.fov!,B.fov!,u)};})();}
    return travel(A,B,ease(t),1.3);};
  const H=(n:number)=>{if(!SC[n]||SC[n].id!=='interior')return BRIDGE;const a=raw(SC[n-1],1).pos,b=gateway().pos;return 52+Math.min(36,Math.max(0,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])-60)*0.4);}; // a large hall is entered from further away: more time, the same calm speed
  const next=SC[i+1],prev=SC[i-1];
  if(next&&is3D(next)&&is3D(s)&&s.id!=='interior'){const h=H(i+1)/2,t0=next.at-h;if(f>t0)q=link(i,i+1,(f-t0)/(2*h));}
  if(prev&&is3D(prev)&&is3D(s)&&prev.id!=='interior'){const h=H(i)/2,t1=s.at+h;if(f<t1)q=link(i-1,i,(f-(s.at-h))/(2*h));}
  return q;
}
// over a neighbour the camera climbs in time and comes down after it; above its own land it goes where it was sent
export function camera(f:number):Pose{const q=path(f),[x,z]=local(q.pos[0],q.pos[2]);if(Math.abs(x)<LAND.w/2&&Math.abs(z)<LAND.d/2)return q;const s=SC[sceneAt(f)],e=s.at+s.len,n=SC[sceneAt(f)+1];const last=n&&is3D(n)&&is3D(s)&&s.id!=='interior'?1e9:e-1;return lift(q,k=>path(Math.min(last,Math.max(s.at-(SC[0]===s?0:22),f+k))).pos);}
// where a point of the world stands on the 1080 x 1920 picture (labels are written there, as sharp text)
export function project(q:Pose,p:number[]):{x:number;y:number;z:number}{const d=[q.tgt[0]-q.pos[0],q.tgt[1]-q.pos[1],q.tgt[2]-q.pos[2]],L=Math.hypot(...d),n=d.map(v=>v/L),h=Math.hypot(n[0],n[2])||1e-6;const r=[-n[2]/h,0,n[0]/h],u=[r[1]*n[2]-r[2]*n[1],r[2]*n[0]-r[0]*n[2],r[0]*n[1]-r[1]*n[0]];
  const v=p.map((c,i)=>c-q.pos[i]),dot=(a:number[])=>v[0]*a[0]+v[1]*a[1]+v[2]*a[2];const z=dot(n),t=Math.tan((q.fov||FOV)*Math.PI/360),z1=Math.max(0.05,z);return {x:540+dot(r)/z1/t*960,y:960-dot(u)/z1/t*960,z};}
void dirOf;
