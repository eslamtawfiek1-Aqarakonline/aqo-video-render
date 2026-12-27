// The last screen: the land itself, drawn as one amber line, closes round the logo; below it the facts, the phones and the ask to follow.
import React from 'react';
import {AbsoluteFill, Easing, Img, staticFile} from 'remotion';
import {C, FONT} from '../identity';
import {FILM} from '../film';
import {CORNERS} from '../frame';
import {SAFE} from '../../auto/safe';
import {seg} from '../stage/camera';
import {Activity, Num} from './Type';
const back=Easing.out(Easing.back(1.3)),out=Easing.out(Easing.cubic);
const Phone=()=> <svg width={46} height={46} viewBox="0 0 24 24"><path fill={C.graphite} d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z"/></svg>;
const Ico:React.FC<{k:number}>=({k})=><svg width={40} height={40} viewBox="0 0 24 24" fill={C.amber}>{k===0?<path d="M2 21h4V9H2zm20-11a2 2 0 0 0-2-2h-6.3l1-4.6v-.3a1.5 1.5 0 0 0-.45-1.06L13.2 1 6.6 7.6A2 2 0 0 0 6 9v10a2 2 0 0 0 2 2h9a2 2 0 0 0 1.84-1.22l3-7.05A2 2 0 0 0 22 12z"/>:k===1?<path d="M14 9V5l8 7-8 7v-4.1C8.5 14.9 4.7 16.7 2 20.500 3 15 6.500 10 14 9z"/>:<path d="M12 22a2.500 2.500 0 0 0 2.450-2h-4.900A2.500 2.500 0 0 0 12 22zm7-6v-5a7 7 0 0 0-5.500-6.800V3.500a1.500 1.500 0 0 0-3 0v.7A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/>}</svg>;
export const Outro:React.FC<{f:number}>=({f})=>{const O=FILM.outro,k=f-O;if(k<-1)return null;const veil=seg(k,0,20),line=seg(k,8,58),logo=seg(k,20,44,out);
  const q0=(k0:0|1)=>Math.max(...CORNERS.map(c=>c[k0]))-Math.min(...CORNERS.map(c=>c[k0]));const K:[number,number][]=q0(1)>q0(0)*1.12?CORNERS.map(c=>[c[1],-c[0]]):CORNERS; // laid along its longer side
  const xs=K.map(c=>c[0]),zs=K.map(c=>c[1]),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...zs)-Math.min(...zs),sc=Math.min(820/w,640/h),cx=(Math.max(...xs)+Math.min(...xs))/2,cz=(Math.max(...zs)+Math.min(...zs))/2;const pts=K.map(c=>[540+(c[0]-cx)*sc,720+(c[1]-cz)*sc]);const len=pts.reduce((s,p,i)=>{const q=pts[(i+1)%pts.length];return s+Math.hypot(q[0]-p[0],q[1]-p[1]);},0);
  return <AbsoluteFill style={{fontFamily:FONT.text}}>
    <AbsoluteFill style={{background:`radial-gradient(120% 70% at 50% 36%,#33424d 0%,${C.graphite} 48%,#141b21 100%)`,opacity:veil}}/>
    <AbsoluteFill style={{opacity:veil*0.5,backgroundImage:'linear-gradient(rgba(168,173,176,0.07) 1.5px,transparent 1.5px),linear-gradient(90deg,rgba(168,173,176,0.07) 1.5px,transparent 1.5px)',backgroundSize:'108px 108px'}}/>
    <div style={{position:'absolute',top:SAFE.row+6,width:'100%',textAlign:'center',direction:'rtl',opacity:seg(k,18,32),transform:`translateY(${(1-seg(k,18,34,out))*-24}px)`}}>
      <div style={{display:'inline-flex',alignItems:'center',gap:26,fontWeight:900,fontSize:42,lineHeight:1.5,color:C.white,whiteSpace:'nowrap'}}><span style={{color:C.sand}}>لو عجبك الفيديو:</span>{['لايك','شير','متابعة'].map((t,i)=><span key={t} style={{display:'inline-flex',alignItems:'center',gap:10}}><Ico k={i}/>{t}{i<2&&<span style={{color:C.steel,marginRight:16}}>•</span>}</span>)}</div></div>
    <svg width={1080} height={1920} style={{position:'absolute',inset:0}}><polygon points={pts.map(p=>p.join(',')).join(' ')} fill="rgba(212,154,67,0.05)" fillOpacity={line} stroke={C.amber} strokeWidth={5} strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len*(1-line)}/></svg>
    <div style={{position:'absolute',top:410,left:0,width:'100%',height:620,display:'flex',alignItems:'center',justifyContent:'center'}}><Img src={staticFile('islam_logo.png')} style={{maxWidth:Math.min(700,w*sc*0.86),maxHeight:Math.min(470,h*sc*0.80),opacity:logo,transform:`scale(${0.94+0.06*logo})`}}/></div>
    <div style={{position:'absolute',top:1080,width:'100%',textAlign:'center',direction:'rtl',opacity:seg(k,34,50)}}>
      <div style={{fontFamily:FONT.title,fontWeight:700,fontSize:Math.min(62,Math.floor(940/(FILM.name.length*0.5))),lineHeight:1.3,color:C.white,whiteSpace:'nowrap'}}>{FILM.name}</div>
      <div style={{fontWeight:700,fontSize:34,lineHeight:1.5,color:C.concrete}}>{FILM.place}</div>
      {FILM.activity&&<div style={{marginTop:4}}><Activity text={FILM.activity} size={34}/></div>}
      <div style={{display:'flex',justifyContent:'center',gap:0,marginTop:10}}>{FILM.key.map((m,i)=><div key={m.k} style={{padding:'0 30px',borderRight:i?'2px solid rgba(212,200,181,0.22)':'none'}}><Num m={m} p={1} size={50}/></div>)}</div></div>
    <div style={{position:'absolute',top:1384,width:'100%',display:'flex',justifyContent:'center',gap:24}}>{FILM.phones.slice(0,2).map((p,i)=>{const o=seg(k,44+i*6,62+i*6,back);return <div key={p} style={{display:'flex',alignItems:'center',gap:14,background:C.amber,color:C.ink,borderRadius:20,padding:'20px 28px',opacity:Math.min(1,o*1.5),transform:`translateY(${(1-o)*40}px)`}}><Phone/><span style={{fontFamily:FONT.title,fontWeight:700,fontSize:50,lineHeight:1.1,letterSpacing:0.5,direction:'ltr'}}>{p}</span></div>;})}</div>
    <div style={{position:'absolute',top:1510,width:'100%',textAlign:'center',fontWeight:700,fontSize:36,color:C.sand,direction:'rtl',opacity:seg(k,60,74)}}>للمعاينة والتفاصيل كلّمنا على الرقمين</div>
  </AbsoluteFill>;};
