// Titles, number cards and the small lines. One look for the whole film: a thin amber rule, a big short title, exact numbers.
import React from 'react';
import {Easing} from 'remotion';
import {C, FONT, GLASS, LIGHT_TEXT_SHADOW, num} from '../identity';
import {SAFE} from '../../auto/safe';
import {SC, is3D, Metric, Scene} from '../film';
import {seg} from '../stage/camera';
const out=Easing.out(Easing.cubic);
// in and out of a scene: words arrive just after the picture and leave before it changes
const endOf=(s:Scene)=>{const n=SC[SC.indexOf(s)+1];return s.at+s.len-(n&&n.id==='interior'&&s.id!=='interior'?42:n&&is3D(n)&&is3D(s)?8:0);};
export const life=(f:number,s:Scene,d=0,tail=10)=>seg(f,s.at+8+d,s.at+26+d,out)*(1-seg(f,endOf(s)-tail,endOf(s)));
const sizeOf=(t:string,big:number,room:number)=>Math.min(big,Math.floor(room/(t.length*0.545)));
// what is made there, on an amber plate that reads on any picture
export const Activity:React.FC<{text:string;size:number}>=({text,size})=>{const z=Math.min(size,Math.floor(860/((text.length+8)*0.52)));return <span style={{display:'inline-block',direction:'rtl',background:C.amber,color:C.ink,borderRadius:14,padding:'6px 24px 8px',fontFamily:`${FONT.title}, ${FONT.text}`,fontWeight:700,fontSize:z,lineHeight:1.4,whiteSpace:'nowrap'}}>النشاط: {text}</span>;};
export const Title:React.FC<{f:number;s:Scene;first?:boolean}>=({f,s,first})=>{const a=life(f,s,first?2:0),r=seg(f,s.at+4,s.at+26,out)*(1-seg(f,endOf(s)-10,endOf(s))),b=life(f,s,first?4:6),c=life(f,s,first?14:12);if(!s.title)return null;
  const size=sizeOf(s.title,first?112:92,930);
  return <div style={{position:'absolute',top:SAFE.title,right:66,left:66,direction:'rtl',textAlign:'right',fontFamily:`${FONT.text}, sans-serif`}}>
    <div style={{display:'flex',alignItems:'center',gap:20,opacity:a}}>
      <div style={{width:74*r,height:5,background:C.amber,borderRadius:3}}/>
      {s.kicker&&<div style={{fontWeight:700,fontSize:36,lineHeight:1.4,color:C.sand,textShadow:LIGHT_TEXT_SHADOW}}>{s.kicker}</div>}
    </div>
    <div style={{overflow:'hidden',paddingBottom:8}}><div style={{fontFamily:`${FONT.title}, ${FONT.text}`,fontWeight:700,fontSize:size,lineHeight:1.28,color:C.white,textShadow:LIGHT_TEXT_SHADOW,transform:`translateY(${(1-b)*56}%)`,opacity:b,whiteSpace:'nowrap'}}>{s.title}</div></div>
    {s.sub&&<div style={{fontFamily:`${FONT.title}, ${FONT.text}`,fontWeight:700,fontSize:first?82:sizeOf(s.sub,52,930),whiteSpace:'nowrap',lineHeight:1.25,color:first?C.amber:C.sand,opacity:c,transform:`translateY(${(1-c)*18}px)`,textShadow:LIGHT_TEXT_SHADOW}}>{s.sub}</div>}
    {s.activity&&<div style={{marginTop:14,opacity:c,transform:`translateY(${(1-c)*18}px)`}}><Activity text={s.activity} size={44}/></div>}
  </div>;};
export const Num:React.FC<{m:Metric;p:number;size:number}>=({m,p,size})=>typeof m.v==='number'
  ?<div style={{display:'flex',alignItems:'baseline',justifyContent:'center',gap:10,direction:'rtl',whiteSpace:'nowrap'}}>{m.approx&&<span style={{fontFamily:FONT.text,fontWeight:700,fontSize:size*0.40,color:C.sand}}>حوالي</span>}<span style={{fontFamily:FONT.title,fontWeight:700,fontSize:size,lineHeight:1.12,color:C.white,direction:'ltr',display:'inline-block',fontVariantNumeric:'tabular-nums'}}>{num(m.v*Math.min(1,p),p<1&&!m.d?0:m.d||0)}</span>{m.unit&&<span style={{fontFamily:FONT.text,fontWeight:700,fontSize:size*0.44,color:C.amber}}>{m.unit}</span>}</div>
  :<div style={{fontFamily:FONT.title,fontWeight:700,fontSize:Math.min(size*0.72,Math.floor((m.wide?900:300)/(m.v.length*0.5))),lineHeight:1.5,color:C.white,whiteSpace:'nowrap'}}>{m.v}</div>;
// one dark panel with a hairline between the numbers: up to three in a row, more in rows of two
export const Metrics:React.FC<{f:number;s:Scene;at?:number}>=({f,s,at=0})=>{const M=s.metrics||[];if(!M.length)return null;const grid=M.length>3||M.some(m=>m.wide),o=life(f,s,at+4);const cols=grid?2:M.length;
  return <div style={{position:'absolute',left:66,right:66,bottom:1920-SAFE.bottom+8,display:'flex',justifyContent:'center'}}>
    <div style={{...GLASS,borderRadius:22,width:M.length===1?'auto':'100%',minWidth:M.length===1?430:0,display:'grid',gridTemplateColumns:`repeat(${cols},1fr)`,direction:'rtl',opacity:o,transform:`translateY(${(1-o)*36}px)`,padding:grid?'10px 0':'0',overflow:'hidden',boxShadow:'0 18px 50px rgba(10,14,18,0.30)'}}>
      {M.map((m,i)=>{const e=life(f,s,at+10+i*5),p=seg(f,s.at+at+14+i*5,s.at+at+44+i*5,out);return <div key={m.k} style={{gridColumn:m.wide?'1/-1':undefined,padding:grid?'15px 14px 17px':'24px 20px 26px',textAlign:'center',fontFamily:FONT.text,borderRight:i%cols&&!m.wide?'1.5px solid rgba(212,200,181,0.18)':'none',borderTop:i>=cols?'1.5px solid rgba(212,200,181,0.18)':'none',opacity:e}}>
        <div style={{fontWeight:700,fontSize:grid?29:32,lineHeight:1.5,color:C.concrete}}>{m.label}</div><Num m={m} p={p} size={grid?54:cols===1?92:cols===2?78:64}/></div>;})}
    </div></div>;};
export const Small:React.FC<{text:string;o:number;bottom?:number}>=({text,o,bottom=SAFE.note-34})=>o<=0.01?null:<div style={{position:'absolute',bottom,width:'100%',textAlign:'center',fontFamily:FONT.text,fontWeight:700,fontSize:26,lineHeight:1.4,color:C.white,opacity:o*0.92,textShadow:LIGHT_TEXT_SHADOW,direction:'rtl'}}>{text}</div>;
