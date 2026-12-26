// Geometry with the numbers a surface needs to be drawn at its real scale: material, seed, inside / outside, colour, and metres along the surface.
import * as THREE from 'three';
export type P3=[number,number,number];
export const MAT={CONCRETE:0,MASONRY:1,PANEL:2,ROOF:3,SKYLIGHT:4,GALV:5,STEEL:6,GLASS:7,EPOXY:8,SHUTTER:9,RUBBER:10,YARD:11,PLASTER:12,MASS:13,TIMBER:14} as const;
export type Paint={m:number;c?:number;s?:number;in?:0|1;skin?:0|1}; // material, colour number, seed, inside face, part of the skin (cladding)
const sub=(a:P3,b:P3):P3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a:P3,b:P3):P3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:P3):P3=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
export class Geo{
  P:number[]=[];N:number[]=[];A:number[]=[];U:number[]=[];
  private put(p:P3,n:P3,o:Paint,u:number[]){this.P.push(...p);this.N.push(...n);this.A.push(o.m,o.s??0.5,(o.in||0)+2*(o.skin||0),o.c??0);this.U.push(u[0],u[1]);}
  // a b c d counter-clockwise seen from the side that is looked at; uv = metres
  quad(a:P3,b:P3,c:P3,d:P3,o:Paint,uv:number[][]){let n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-7)n=cross(sub(c,a),sub(d,a));if(Math.hypot(...n)<1e-7)return;n=unit(n);
    for(const [p,u] of [[a,uv[0]],[b,uv[1]],[c,uv[2]],[a,uv[0]],[c,uv[2]],[d,uv[3]]] as [P3,number[]][])this.put(p,n,o,u);}
  box(x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,o:Paint,floor=false){if(x1-x0<1e-4||y1-y0<1e-4||z1-z0<1e-4)return;
    const f=(a:P3,b:P3,c:P3,d:P3,u:[number,number,number,number])=>this.quad(a,b,c,d,o,[[u[0],u[1]],[u[2],u[1]],[u[2],u[3]],[u[0],u[3]]]);
    f([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[x0,y0,x1,y1]);f([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[-x1,y0,-x0,y1]);
    f([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[-z1,y0,-z0,y1]);f([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[z0,y0,z1,y1]);
    f([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[x0,-z1,x1,-z0]);if(!floor)f([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,z0,x1,z1]);}
  // a straight bar from p to q: width w (sideways), height h0 at p and h1 at q, hanging below the line p-q when `hang`
  bar(p:P3,q:P3,w:number,h0:number,h1:number,o:Paint,hang=false){const t=unit(sub(q,p)),L=Math.hypot(...sub(q,p));let r=cross(t,[0,1,0]);r=Math.hypot(...r)<1e-3?[1,0,0]:unit(r);const u=unit(cross(r,t));
    const at=(e:P3,i:number,j:number,h:number):P3=>{const k=hang?(j<0?-h:0):j*h/2;return [e[0]+r[0]*i*w/2+u[0]*k,e[1]+r[1]*i*w/2+u[1]*k,e[2]+r[2]*i*w/2+u[2]*k];};
    const A=[at(p,-1,-1,h0),at(p,1,-1,h0),at(p,1,1,h0),at(p,-1,1,h0)],B=[at(q,-1,-1,h1),at(q,1,-1,h1),at(q,1,1,h1),at(q,-1,1,h1)];
    const g=(a:P3,b:P3,c:P3,d:P3,W:number)=>this.quad(a,b,c,d,o,[[0,0],[L,0],[L,W],[0,W]]);
    g(A[1],B[1],B[2],A[2],h0);g(B[0],A[0],A[3],B[3],h0);g(A[2],B[2],B[3],A[3],w);g(A[0],B[0],B[1],A[1],w);this.quad(A[1],A[2],A[3],A[0],o,[[0,0],[0,h0],[w,h0],[w,0]]);this.quad(B[0],B[3],B[2],B[1],o,[[0,0],[0,h1],[w,h1],[w,0]]);}
  // rolled steel: two flanges and a web
  ibeam(p:P3,q:P3,w:number,h0:number,h1:number,o:Paint,hang=false){const t=unit(sub(q,p));let r=cross(t,[0,1,0]);r=Math.hypot(...r)<1e-3?[1,0,0]:unit(r);const u=unit(cross(r,t)),f=0.022;
    const mv=(e:P3,k:number):P3=>[e[0]+u[0]*k,e[1]+u[1]*k,e[2]+u[2]*k];const a0=hang?0:h0/2,a1=hang?0:h1/2;
    this.bar(mv(p,a0),mv(q,a1),w,f,f,o,true);this.bar(mv(p,a0-h0+f),mv(q,a1-h1+f),w,f,f,o,true);this.bar(mv(p,a0-f),mv(q,a1-f),0.014,h0-2*f,h1-2*f,o,true);}
  poly(pts:[number,number][],y:number,o:Paint){const s=pts.map(p=>new THREE.Vector2(p[0],-p[1]));for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(s,[])){const q=[pts[i],pts[j],pts[k]];const cr=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]);if(cr>0)q.reverse();
    for(const p of q)this.put([p[0],y,p[1]],[0,1,0],o,[p[0],-p[1]]);}}
  get empty(){return !this.P.length;}
  geometry(){const g=new THREE.BufferGeometry();const a=(k:string,v:number[],n:number)=>g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));a('position',this.P,3);a('normal',this.N,3);a('aM',this.A,4);a('aU',this.U,2);return g;}
}
