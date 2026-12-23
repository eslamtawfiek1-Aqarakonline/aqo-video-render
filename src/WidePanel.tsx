import React,{useEffect,useState} from 'react';
import {AbsoluteFill,Img,continueRender,delayRender,getInputProps,staticFile} from 'remotion';
import {PHONES} from './props';
// Side panels of the 16:9 (YouTube) size: one transparent still laid over the blurred video. The middle 608 px stay empty
// for the vertical video. Rendered once per video by scripts/sizes.mjs, facts come in as props.
type Facts={title?:string;area?:string;dims?:string;facade?:string;district?:string};
const gold='#ffc83d', SIDE=656;
const Fact:React.FC<{label:string;value?:string}>=({label,value})=>value?<div style={{width:470,padding:'14px 30px',borderRadius:22,background:'rgba(8,14,28,0.78)',border:`3px solid ${gold}`,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
  <span style={{fontWeight:700,fontSize:32,color:'#cfd8ea'}}>{label}</span><span style={{fontWeight:900,fontSize:value.length>12?34:42,color:'#fff',whiteSpace:'nowrap'}}>{value}</span></div>:null;
const side:React.CSSProperties={position:'absolute',top:0,width:SIDE,height:1080,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:22,direction:'rtl',fontFamily:'Cairo'};
export const WidePanel:React.FC=()=>{
  const F:Facts=((getInputProps() as any)||{}).facts||{};
  const [h]=useState(()=>delayRender('panel fonts'));
  useEffect(()=>{Promise.all([900,700].map((w)=>document.fonts.load(`${w} 60px Cairo`,'قطعة'))).then(()=>continueRender(h));},[h]);
  return <AbsoluteFill>
    <div style={{...side,right:0}}>
      {F.title&&<div style={{fontWeight:900,fontSize:76,color:'#fff',lineHeight:1.2,textShadow:'0 6px 30px rgba(0,0,0,0.6)'}}>{F.title}</div>}
      <div style={{fontWeight:700,fontSize:40,color:gold,textAlign:'center',maxWidth:560,textShadow:'0 3px 14px rgba(0,0,0,0.7)'}}>{[F.district,'مدينة السادات'].filter(Boolean).map((t)=><div key={t}>{t}</div>)}</div>
      <div style={{height:6,width:200,background:gold,borderRadius:3,marginBottom:10}}/>
      <Fact label="المساحة" value={F.area}/><Fact label="الأبعاد" value={F.dims}/><Fact label="الواجهة" value={F.facade}/>
    </div>
    <div style={{...side,left:0}}>
      <Img src={staticFile('islam_logo.png')} style={{height:430,filter:'drop-shadow(0 6px 24px rgba(0,0,0,0.6))'}}/>
      <div style={{fontWeight:900,fontSize:44,color:'#0b1222',background:gold,borderRadius:50,padding:'8px 48px'}}>تواصل معنا</div>
      {PHONES.map((n)=><div key={n} style={{direction:'ltr',fontWeight:900,fontSize:46,letterSpacing:2,color:'#fff',padding:'6px 34px',borderRadius:22,border:`3px solid ${gold}`,background:'rgba(8,14,28,0.78)'}}>{n}</div>)}
    </div>
  </AbsoluteFill>;
};
