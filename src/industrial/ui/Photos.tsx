// Real photos: the truth of the film. A photo grows out of the wall it shows, is walked over slowly, and is never cropped to nonsense or
// repainted. Under it a graphite base carries the words, so nothing is written over the building.
import React from 'react';
import {AbsoluteFill, Easing, Img, staticFile} from 'remotion';
import {C, FONT, LIGHT_TEXT_SHADOW} from '../identity';
import {FILM, SC, Photo, Scene, sceneAt, is3D} from '../film';
import {camera, project, seg, ease, MAIN} from '../stage/camera';
import {MATCH} from '../stage/rig';
import {world} from '../frame';
import {roofY} from '../assets/hall';
const W=1080,H=1920,PH=1610; // the photo window: down to where the phone apps put their own words
type Q=[number,number][];const FULL:Q=[[0,0],[W,0],[W,H],[0,H]];
// the wall a photo grows out of: the front of the building, or the far wall of the hall when the camera is inside
const quadAt=(f:number):Q=>{const v=MAIN,s=SC[sceneAt(f)],c=camera(f);if(!v)return [[W*0.2,H*0.35],[W*0.8,H*0.35],[W*0.8,H*0.6],[W*0.2,H*0.6]];const z=s.id==='interior'?v.z-v.d/2:v.z+v.d/2,t=roofY(v,v.w/2,z),P=[[v.x-v.w/2,t],[v.x+v.w/2,t],[v.x+v.w/2,0],[v.x-v.w/2,0]].map(p=>project(c,world(p[0],p[1],z)));
  if(P.some(p=>p.z<0.5))return [[W*0.2,H*0.35],[W*0.8,H*0.35],[W*0.8,H*0.6],[W*0.2,H*0.6]];const q=P.map(p=>[p.x,p.y] as [number,number]);const left=q[0][0]<=q[1][0];return left?q:[q[1],q[0],q[3],q[2]];};
const lerpQ=(a:Q,b:Q,t:number):Q=>a.map((p,i)=>[p[0]+(b[i][0]-p[0])*t,p[1]+(b[i][1]-p[1])*t]);
const clip=(q:Q)=>`polygon(${q.map(p=>`${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`;
// slow, straight move over the picture: along its long side when it is wider than the window, otherwise a gentle approach
const Walk:React.FC<{p:Photo;t:number;dir:number;w:number;h:number}>=({p,t,dir,w,h})=>{const fx=p.focus?.[0]??0.5,fy=p.focus?.[1]??0.5;const z=1.03+0.05*t,k=Math.max(w/p.w,h/p.h)*z,iw=p.w*k,ih=p.h*k;const sx=iw-w,sy=ih-h;const c=(v:number)=>Math.min(1,Math.max(0,v));const span=Math.min(0.24,260/Math.max(1,sx));const px=c(fx+dir*(t-0.5)*2*span),py=c(fy+(sx<w*0.12?(t-0.5)*0.3:0));
  return <Img src={staticFile(p.src)} style={{position:'absolute',left:-sx*px,top:-sy*py,width:iw,height:ih,maxWidth:'none'}}/>;};
export const PhotoScene:React.FC<{f:number;i:number}>=({f,i})=>{const s=SC[i],P=s.photos||[],n=P.length,prev=SC[i-1],next=SC[i+1];const k=f-s.at;
  const inn=prev&&is3D(prev)?ease(k/MATCH):1,outt=next&&is3D(next)?ease((f-(next.at-MATCH))/MATCH):0;const q=outt>0?lerpQ(FULL,quadAt(next.at),outt):inn<1?lerpQ(quadAt(s.at-1),FULL,inn):FULL;const edge=inn<1||outt>0;
  return <AbsoluteFill>
    <AbsoluteFill style={{clipPath:clip(q),opacity:outt>0.75?(1-outt)/0.25:1}}>
      <AbsoluteFill style={{background:C.graphite}}/>
      <div style={{position:'absolute',left:0,top:0,width:W,height:PH,overflow:'hidden'}}>
        {P.map((p,j)=>{const L=s.len/n,a=j*L,r=j?seg(k,a-9,a+9,Easing.inOut(Easing.cubic)):1;if(r<=0||(j<n-1&&k>a+L+10))return null;const dir=(j%2?-1:1)*(s.side||1),t=Math.min(1,Math.max(0,(k-a+10)/(L+20)));
          return <div key={j} style={{position:'absolute',inset:0,clipPath:r<1?`inset(0 0 0 ${(1-r)*100}%)`:undefined}}><Walk p={p} t={t} dir={dir} w={W} h={PH}/>{r<1&&<div style={{position:'absolute',top:0,bottom:0,left:`${(1-r)*100}%`,width:7,background:C.amber}}/>}</div>;})}
      </div>
      <div style={{position:'absolute',left:0,top:0,width:W,height:760,background:'linear-gradient(180deg,rgba(20,27,33,0.72),rgba(20,27,33,0.40) 55%,rgba(20,27,33,0))'}}/>
      <div style={{position:'absolute',left:0,top:PH-280,width:W,height:H-PH+280,background:`linear-gradient(180deg,rgba(32,42,50,0),rgba(32,42,50,0.80) 150px,${C.graphite} 280px)`}}/>
      <Captions s={s} k={k}/>
    </AbsoluteFill>
    {edge&&<svg width={W} height={H} style={{position:'absolute',inset:0,opacity:outt>0?1-outt*0.4:1-inn}}><polygon points={q.map(p=>p.join(',')).join(' ')} fill="none" stroke={C.amber} strokeWidth={6}/></svg>}
  </AbsoluteFill>;};
const Captions:React.FC<{s:Scene;k:number}>=({s,k})=>{const P=s.photos||[],L=s.len/P.length,j=Math.min(P.length-1,Math.max(0,Math.floor(k/L))),t=k-j*L,o=seg(t,8,22)*(1-seg(t,L-6,L));
  return <div style={{position:'absolute',top:PH-150,right:66,left:66,direction:'rtl',display:'flex',alignItems:'center',gap:22,opacity:o}}><div style={{width:10,height:70,background:C.amber,borderRadius:5}}/><div style={{fontFamily:FONT.title,fontWeight:700,fontSize:54,lineHeight:1.3,color:C.white,textShadow:LIGHT_TEXT_SHADOW}}>{P[j]?.label||''}</div>
    <div style={{marginRight:'auto',fontFamily:FONT.text,fontWeight:700,fontSize:30,color:C.concrete}}>{FILM.demo?'صورة تجريبية بديلة':`صورة حقيقية ${P.length>1?`${j+1}/${P.length}`:''}`}</div></div>;};
// close details: three plates that open one after the other, like sheets of a drawing set
export const DetailScene:React.FC<{f:number;i:number}>=({f,i})=>{const s=SC[i],P=(s.photos||[]).slice(0,3),k=f-s.at;const top=560,h=(1600-top-28*(P.length-1))/P.length;const inn=seg(k,0,10),bye=1-seg(k,s.len-9,s.len);
  return <AbsoluteFill style={{background:`linear-gradient(180deg,${C.graphite},#161E24)`,opacity:SC[i-1]&&is3D(SC[i-1])?inn:1}}>
    {P.map((p,j)=>{const r=seg(k,4+j*9,28+j*9,Easing.out(Easing.cubic)),t=Math.min(1,k/s.len);return <div key={j} style={{position:'absolute',left:66,right:66,top:top+j*(h+28),height:h,overflow:'hidden',borderRadius:14,clipPath:`inset(0 ${j%2?0:(1-r)*100}% 0 ${j%2?(1-r)*100:0}% round 14px)`,opacity:bye}}>
      <Walk p={p} t={t} dir={j%2?-1:1} w={948} h={h}/><div style={{position:'absolute',inset:0,background:'linear-gradient(0deg,rgba(20,27,33,0.82),rgba(20,27,33,0) 45%)'}}/>
      <div style={{position:'absolute',right:28,bottom:14,fontFamily:FONT.title,fontWeight:700,fontSize:44,color:C.white,direction:'rtl',opacity:r}}>{p.label}</div><div style={{position:'absolute',top:0,bottom:0,[j%2?'right':'left']:0,width:6,background:C.amber,opacity:r} as any}/></div>;})}
  </AbsoluteFill>;};
