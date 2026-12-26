import * as THREE from 'three';
// a colour as it is written on the screen, for a shader that works in linear light
export const hex=(c:string)=>{const k=new THREE.Color(c);return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`;};
// the wall cell of buildings.ts (same rhythm): fi floor, bi bay, p metres from the middle of the bay, hs / c half size and centre of the opening
export const CELL=`float seed=vS.x, kind=floor(vA.w+0.5), u=vA.x, y=vW.y, H=vA.z, len=vA.y; float px=max(fwidth(vW.y),length(fwidth(vW.xz)));
  float nf=max(1.0,floor(H/3.2+0.5)), fh=H/nf, nb=max(1.0,floor(len/3.5+0.5)), bw=len/nb; float bi=floor(clamp(u/bw,0.0,nb-0.01)), fi=floor(y/fh); vec2 p=vec2(u-(bi+0.5)*bw,y-fi*fh);
  float inWall=step(y,H)*step(2.3,len)*step(kind,0.5); bool bal=len>9.0&&nb>2.5&&mod(bi+floor(seed*3.0),3.0)==1.0&&fi>0.5; float hb=h1(vec2(bi,floor(seed*977.0)));
  vec2 hs=bal?vec2(min(bw*0.32,0.95),1.1):(hb<0.22&&nb>2.5)?vec2(0.36,0.42):vec2(min(bw*0.30,0.74),0.70); vec2 c=vec2(0.0,bal?1.13:(hb<0.22&&nb>2.5)?1.95:1.72);
  if(fi<0.5&&bi==floor(nb*0.5)&&nb>1.5){hs=vec2(min(bw*0.33,0.85),1.2);c.y=1.2;}
  float aa=max(px*0.6,0.006), hole=box2(p,c,hs,aa)*inWall; vec2 q=abs(p-c)-hs; float rimD=max(q.x,q.y);
  float hw=h1(vec2(bi*3.1+fi*17.3,floor(seed*613.0)+floor(dot(vWn,vec3(3.0,0.0,7.0))))); // one number per window
  float edgeD=kind<0.5?min(min(u,len-u),abs(y-H-0.95)):9.0;`; // metres from the nearest edge of the wall
