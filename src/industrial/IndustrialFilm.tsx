// AQO INDUSTRIAL — the film: the 3D place, what is drawn on it, real photos, words. The director (film.json) says what and when.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {World} from './stage/World';
import {Marks} from './stage/Marks';
import {stage, frame3D, WIPE, MATCH, wiped} from './stage/rig';
import {camera, seg, ease, BRIDGE} from './stage/camera';
import {FILM, SC, sceneAt, is3D} from './film';
import {Title, Metrics, Small, life} from './ui/Type';
import {Labels} from './ui/Labels';
import {PhotoScene, DetailScene} from './ui/Photos';
import {Outro} from './ui/Outro';
import {C, FONT, LIGHT_TEXT_SHADOW} from './identity';
import {SAFE} from '../auto/safe';
const Three:React.FC<{f:number}>=({f})=><><World f={f} s={stage(f)}/><Marks f={f}/></>;
export const IndustrialFilm:React.FC=()=>{
  const f=useCurrentFrame(),[ready,setReady]=useState(false),[h]=useState(()=>delayRender('fonts'));
  useEffect(()=>{Promise.all(['700 40px Changa','500 40px Cairo','700 40px Cairo','900 40px Cairo'].map(x=>(document as any).fonts.load(x,'أبج 123'))).finally(()=>{setReady(true);continueRender(h);});},[h]);
  const i=sceneAt(f),s=SC[i],next=SC[i+1],prev=SC[i-1],f3=frame3D(f),show=f<FILM.outro;const three=is3D(s);
  const wipe=wiped(i)&&f>=next.at-WIPE?ease((f-(next.at-WIPE))/WIPE)*0.5:prev&&wiped(i-1)&&f<s.at+WIPE?0.5+0.5*ease((f-s.at)/WIPE):0;
  const topShade=show&&three?1:0;const mock=FILM.volumes.length>0&&three&&s.id!=='access'&&s.id!=='route'&&s.id!=='around';
  return <AbsoluteFill style={{background:C.graphite}}>
    {f3!==null&&ready&&<AbsoluteFill style={{filter:'contrast(1.10) saturate(1.10) brightness(1.03)'}}><ThreeCanvas width={1080} height={1920} camera={{fov:38,position:[0,500,500]}} gl={{antialias:true,preserveDrawingBuffer:true}} shadows><Three f={f3}/></ThreeCanvas></AbsoluteFill>}
    {show&&topShade>0&&<div style={{position:'absolute',left:0,top:0,width:'100%',height:660,background:'linear-gradient(180deg,rgba(16,23,29,0.50),rgba(16,23,29,0.30) 52%,rgba(16,23,29,0))'}}/>}
    {show&&three&&<div style={{position:'absolute',left:0,bottom:0,width:'100%',height:420,background:'linear-gradient(0deg,rgba(16,23,29,0.55),rgba(16,23,29,0))'}}/>}
    {show&&s.id==='photo'&&<PhotoScene f={f} i={i}/>}
    {show&&s.id==='details'&&<DetailScene f={f} i={i}/>}
    {show&&three&&f3!==null&&<Labels f={f} cam={camera(f)}/>}
    {show&&<Title f={f} s={s} first={i===0}/>}
    {show&&three&&<Metrics f={f} s={s} at={s.id==='dimensions'||s.id==='boundary'?34:0}/>}
    {show&&s.note&&<Small text={s.note} o={life(f,s,16)}/>}
    {show&&mock&&!s.note&&<Small text={FILM.detail==='documented'?'تصور معماري توضيحي حسب المخطط':FILM.detail==='mass'?'كتلة توضيحية بالمقاسات المكتوبة، مش شكل الواجهة':'تصور معماري توضيحي'} o={Math.min(1,life(f,s,4,2)+(prev&&is3D(prev)?0:0))}/>}
    {wipe>0&&wipe<1&&<div style={{position:'absolute',left:0,width:'100%',height:'100%',top:0,transform:`translateX(${(wipe*2-1)*-100*(s.side||1)}%)`,background:`linear-gradient(90deg,#1a232a,${C.graphite} 30%,${C.graphite} 70%,#1a232a)`}}><div style={{position:'absolute',top:0,bottom:0,left:0,width:8,background:C.amber}}/><div style={{position:'absolute',top:0,bottom:0,right:0,width:8,background:C.amber}}/></div>}
    {show&&<div style={{position:'absolute',top:SAFE.row-8,left:66,right:66,display:'flex',justifyContent:'space-between',alignItems:'center',direction:'rtl',opacity:seg(f,6,24)}}>
      <Img src={staticFile('islam_badge.png')} style={{height:92,filter:'drop-shadow(0 2px 8px rgba(12,17,21,0.5))'}}/>
      {FILM.demo&&<div style={{fontFamily:FONT.text,fontWeight:900,fontSize:28,letterSpacing:1,color:C.white,border:`2.5px solid ${C.white}`,borderRadius:10,padding:'2px 18px',textShadow:LIGHT_TEXT_SHADOW}}>DEMO • بيانات تجريبية</div>}
    </div>}
    <Outro f={f}/>
    {f>=FILM.outro&&FILM.demo&&<div style={{position:'absolute',bottom:SAFE.note-34,width:'100%',textAlign:'center',fontFamily:FONT.text,fontWeight:900,fontSize:28,color:C.concrete}}>DEMO • بيانات تجريبية مش عقار معروض</div>}
  </AbsoluteFill>;
};
void BRIDGE;void MATCH;
