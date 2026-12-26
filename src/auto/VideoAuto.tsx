import React, {useEffect, useState} from 'react';
import {Img, Sequence, AbsoluteFill, useCurrentFrame, delayRender, continueRender, OffthreadVideo, staticFile, Easing} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {SceneAuto} from './SceneAuto';
import {T, clamp, camAt, svcPhase, slotAt, svcLen, svcStart, paceOf, PN, PF, PA, AI_CLIPS, aiOpacity, aiCover} from './timelineAuto';
import {FLASHES, directedBars} from './director';
import {LANDMARKS, LISTED, META, ROADS, INTRO, CORNER, GARDEN, STREET_PHOTOS, GALLERY, FEATURES} from './mapAuto';
import {GlobeIntro} from './GlobeIntro';
import {PHONES} from '../props';
import {Sound} from './Sound';
import {SunDiagram} from '../Hybrid';
import {V2, CINEMA} from './engine/switch';
import {houseGrow} from './engine/stages';
import {LK, CLASSIC} from './look';
import {KIT, FILM} from './kits';
import {SAFE, fitRows, chipRows} from './safe';
// the source line stays readable over bright sand and over the night: a thin edge in the opposite tone
const HALO=Array(3).fill(`0 0 5px ${LK.glow?'rgba(20,16,10,0.55)':LK.paper}`).join(',');
const CARDS=KIT||(CINEMA?FILM:null); // the cards of the style; its opening and frame are in KIT
const B=((META.bearing??135)+360)%360;
const FACE_SUB=B<45||B>=315?'واجهة بحري… هوا طول اليوم':B<135?'شمس الصبح على واجهتك':B<225?'شمس الشتا الدافية على واجهتك':'شمس العصر على واجهتك';
// the person can hide the plot number and/or the area name in the video (the map still uses them)
const SHOW_PLOT=META.show_plot!==false, SHOW_AREA=META.show_area!==false;
const DIST:string=SHOW_AREA&&META.district?(/^(حي|الحي|منطقة|المنطقة|مجاورة|بيت الوطن)/.test(META.district)?META.district:`حي ${META.district}`):'';
// the sun diagram sits on the side of the screen the garden is NOT on (it used to cover it)
const SUN_LEFT=(()=>{if(GARDEN.length<4)return 20;const {pos,tgt}=camAt(T.orbit+100);
  const gx=GARDEN.reduce((s,p)=>s+p[0],0)/4-tgt[0],gz=GARDEN.reduce((s,p)=>s+p[1],0)/4-tgt[2];
  return -(tgt[2]-pos[2])*gx+(tgt[0]-pos[0])*gz<0?740:20;})();
// the first second decides if the viewer stays: the opening line is what is special about THIS plot, from its own facts
const NEAR=LANDMARKS.find((l:any)=>l.key==='zone'&&l.m<=150);
const HOOK=[`${META.area>0?`أرض ${META.area>=1000?META.area.toLocaleString('en-US'):META.area} م²`:'أرض'}${META.corner?' ناصية':''}`,NEAR?'وجنبها منطقة خدمات':GARDEN.length>3?'ومعاها حديقة':ROADS[0]?.on?'على شارع رئيسي':''].filter(Boolean).join('… ');
const NUM=(x:number)=>x>=1000?x.toLocaleString('en-US'):String(x);

const gold=LK.accent;
const FONT=CLASSIC?'Cairo':`"${LK.font}", Cairo`, OUT=LK.outro;
const Title0:React.FC<{a:number;b:number;text:string;sub?:string;top?:number;size?:number}>=({a,b,text,sub,top=SAFE.title,size=104})=>{
  const f=useCurrentFrame();const i=clamp(f,a,a+18,Easing.out(Easing.cubic));const o=1-clamp(f,b-14,b);
  if(f<a||f>b)return null;
  return <div style={{position:'absolute',top,width:'100%',textAlign:'center',direction:'rtl',opacity:Math.min(i,o)}}>
    <div style={{fontFamily:'Cairo',fontWeight:900,fontSize:size,color:'#fff',letterSpacing:-1,textShadow:'0 6px 30px rgba(0,0,0,0.55), 0 2px 4px rgba(0,0,0,0.6)',transform:`translateY(${(1-i)*40}px)`,filter:`blur(${(1-i)*8}px)`}}>{text}</div>
    {sub&&<div style={{fontFamily:'Cairo',fontWeight:700,fontSize:46,color:gold,marginTop:-6,textShadow:'0 3px 14px rgba(0,0,0,0.7)',transform:`translateY(${(1-i)*25}px)`}}>{sub}</div>}
    <div style={{margin:'14px auto 0',height:6,width:220*i,background:gold,borderRadius:3,boxShadow:`0 0 18px ${gold}`}}/>
  </div>;};
const Title=CARDS?.Title||Title0;
const Chip0:React.FC<{a:number;b:number;i:number;label:string;value:string;base?:number}>=({a,b,i,label,value,base=1220})=>{
  const f=useCurrentFrame();const t=clamp(f,a,a+14,Easing.out(Easing.back(1.6)));const o=1-clamp(f,b-12,b);if(f<a||f>b)return null;
  return <div style={{position:'absolute',top:base+i*118,right:70,left:70,display:'flex',justifyContent:'center',opacity:Math.min(1,t)*o,transform:`translateX(${(1-t)*-120}px) scale(${0.9+0.1*t})`}}>
    <div style={{direction:'rtl',display:'flex',gap:22,alignItems:'center',padding:'14px 40px',borderRadius:22,background:'rgba(8,14,28,0.78)',border:`3px solid ${gold}`,boxShadow:'0 10px 40px rgba(0,0,0,0.45)',fontFamily:'Cairo'}}>
      <span style={{fontWeight:700,fontSize:44,color:'#cfd8ea'}}>{label}</span><span style={{fontWeight:900,fontSize:value.length>14?44:54,color:'#fff',whiteSpace:'nowrap'}}>{value}</span></div></div>;};
const Chip=CARDS?.Chip||Chip0;
const Compass:React.FC=()=>{const f=useCurrentFrame();const {pos,tgt}=camAt(f);const th=Math.atan2(tgt[0]-pos[0],-(tgt[2]-pos[2]));const o=clamp(f,T.intro-10,T.intro+15)*(1-clamp(f,T.outro-10,T.outro+5))*(1-aiCover(f));
  return <div style={{position:'absolute',top:SAFE.row,left:60,width:120,height:120,opacity:o}}><svg viewBox="-60 -60 120 120" width={120} height={120}>
    <circle r={54} fill="rgba(8,14,28,0.6)" stroke="rgba(255,255,255,0.5)" strokeWidth={3}/><g transform={`rotate(${-th*180/Math.PI})`}>
    <polygon points="0,-44 11,0 -11,0" fill="#ff4b3a"/><polygon points="0,44 11,0 -11,0" fill="#e8ecf5"/><text y={-46} textAnchor="middle" fill="#fff" fontSize={22} fontWeight={900} fontFamily="Cairo" dy={-2}>N</text></g></svg></div>;};
const Words:React.FC<{text:string;at:number;size:number;color?:string;weight?:number;sweep?:boolean}>=({text,at,size,color=OUT.ink,weight=900,sweep})=>{
  const f=useCurrentFrame();const ws=text.split(' ');
  return <div style={{display:'flex',flexDirection:'row',justifyContent:'center',gap:size*0.28,direction:'rtl',flexWrap:'wrap'}}>{ws.map((w,k)=>{const t=clamp(f,at+k*5,at+k*5+14,Easing.out(Easing.back(1.8)));
    const st:React.CSSProperties=sweep?{backgroundImage:`linear-gradient(100deg, ${OUT.accent} 0%, ${OUT.accent} ${(f*6)%300-60}%, ${CLASSIC?'#fff7d6':OUT.ink} ${(f*6)%300-40}%, ${OUT.accent} ${(f*6)%300-20}%, ${OUT.accent} 100%)`,WebkitBackgroundClip:'text',backgroundClip:'text',color:'transparent'}:{color};
    return <span key={k} style={{fontFamily:FONT,fontWeight:weight,fontSize:size,lineHeight:1.25,opacity:t,transform:`translateY(${(1-t)*50}px) scale(${0.7+0.3*t})`,filter:`blur(${(1-Math.min(1,t))*10}px)`,display:'inline-block',textShadow:!CLASSIC?'none':sweep?`0 0 40px rgba(255,200,61,0.45)`:'0 4px 24px rgba(0,0,0,0.6)',...st}}>{w}</span>;})}</div>;};
const Outro:React.FC=()=>{const f=useCurrentFrame();if(f<T.outro)return null;const O=T.outro;
  const bg=clamp(f,O,O+25);const ph2=clamp(f,O+95,O+120,Easing.inOut(Easing.cubic));
  const under=clamp(f,O+40,O+58,Easing.out(Easing.cubic));
  const pill=clamp(f,O+62,O+76,Easing.out(Easing.back(2)));
  const logo=clamp(f,O+108,O+130,Easing.out(Easing.back(1.4)));const ph=clamp(f,O+125,O+142,Easing.out(Easing.back(1.6)));const chips=clamp(f,O+140,O+156);
  const beat=1+0.04*Math.max(0,Math.sin((f-O)/4.5))*(1-ph2);
  // second phase, from top to bottom: the line (small), logo, phones, facts. The logo takes what the phones leave
  const many=PHONES.length>3, phH=many?84:112, foot=PHONES.length*(phH+14)+92, LOGO_TOP=790, logoH=Math.max(200,Math.min(430,SAFE.bottom-LOGO_TOP-foot-16));
  const soc=clamp(f,O+14,O+30,Easing.out(Easing.cubic));
  return <AbsoluteFill style={{...(CLASSIC?{}:{backgroundImage:OUT.bg,opacity:bg}),backgroundColor:'transparent',direction:'rtl',fontFamily:FONT,...(CLASSIC?{background:`radial-gradient(ellipse at 50% 40%, rgba(12,20,40,${(0.8+0.17*ph2)*bg}) 0%, rgba(3,6,14,${(0.94+0.05*ph2)*bg}) 75%)`}:{})}}>
    {/* always on the last screen, on top, below the app's own buttons: like / share / follow */}
    <div style={{position:'absolute',top:SAFE.row+12,width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:8,opacity:Math.min(1,soc),transform:`translateY(${(1-Math.min(1,soc))*-50}px)`}}>
      <div style={{fontWeight:900,fontSize:50,color:OUT.ink,textShadow:CLASSIC?'0 4px 18px rgba(0,0,0,0.7)':'none'}}>لو عجبك الفيديو</div>
      <div style={{display:'flex',gap:18}}>{[['👍','لايك'],['↗️','شير'],['🔔','متابعة']].map(([ic,tx],k)=>{const o=clamp(f,O+22+k*7,O+34+k*7,Easing.out(Easing.back(2)));
        return <div key={tx} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 30px',borderRadius:40,background:'rgba(255,255,255,0.10)',border:`3px solid ${OUT.accent}`,opacity:Math.min(1,o),transform:`scale(${0.6+0.4*o})`}}>
          <span style={{fontFamily:'"Noto Color Emoji"',fontSize:44,transform:`rotate(${Math.sin((f-O)/6+k)*8}deg)`}}>{ic}</span><span style={{fontWeight:900,fontSize:46,color:OUT.accent}}>{tx}</span></div>;})}</div>
    </div>
    <div style={{position:'absolute',top:lerpN(520,355,ph2),width:'100%',transform:`scale(${lerpN(1,0.63,ph2)*beat})`,transformOrigin:'50% 0%'}}>
      <Words text="لو عندك عقار" at={O+6} size={96}/>
      <Words text="وعايزه يظهر بالشكل ده" at={O+18} size={78} weight={700} color={OUT.soft}/>
      <div style={{marginTop:14}}><Words text="ويتباع أسرع" at={O+34} size={150} sweep/></div>
      <svg width={620} height={50} viewBox="0 0 620 50" style={{display:'block',margin:'-14px auto 0'}}><path d="M10 30 C 160 8, 420 8, 610 26" fill="none" stroke={OUT.accent} strokeWidth={9} strokeLinecap="round" strokeDasharray={700} strokeDashoffset={700*(1-under)} style={{filter:`drop-shadow(0 0 10px ${OUT.accent})`}}/></svg>
      <div style={{display:'flex',justifyContent:'center',marginTop:30}}><div style={{opacity:Math.min(1,pill),transform:`scale(${pill})`,padding:'18px 70px',background:OUT.accent,borderRadius:60,fontWeight:900,fontSize:76,color:OUT.onAccent,boxShadow:`0 0 ${30+18*Math.sin(f/5)}px rgba(255,200,61,0.75)`}}>تواصل معنا</div></div>
      <div style={{textAlign:'center',marginTop:14,opacity:pill*(1-ph2)}}>{[0,1,2].map(k=><div key={k} style={{fontSize:44,lineHeight:0.6,color:OUT.accent,opacity:0.35+0.65*Math.max(0,Math.sin((f-O)/5-k*0.9))}}>⌄</div>)}</div>
    </div>
    <div style={{position:'absolute',top:LOGO_TOP,width:'100%',display:'flex',justifyContent:'center',opacity:Math.min(1,logo),transform:`scale(${logo})`}}>
      <Img src={staticFile(OUT.logo)} style={{height:logoH,filter:'drop-shadow(0 0 40px rgba(197,166,74,0.35))'}}/></div>
    <div style={{position:'absolute',top:LOGO_TOP+logoH+16,width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:14,opacity:Math.min(1,ph),transform:`translateY(${(1-ph)*60}px)`}}>
      {PHONES.map((n,k)=><div key={n} style={{direction:'ltr',boxSizing:'border-box',height:phH,display:'flex',alignItems:'center',padding:'0 50px',border:`4px solid ${OUT.accent}`,borderRadius:30,fontWeight:900,fontSize:many?48:62,lineHeight:1.3,color:OUT.ink,background:'rgba(255,200,61,0.10)',letterSpacing:3,opacity:clamp(f,O+125+k*8,O+138+k*8)}}>📞 {n}</div>)}</div>
    <div style={{position:'absolute',top:SAFE.bottom-78,width:'100%',display:'flex',justifyContent:'center',gap:18,opacity:chips}}>{[SHOW_PLOT?`قطعة ${META.plot}`:'',`${NUM(META.area)} م²`,DIST].filter(Boolean).map(t=><div key={t} style={{padding:'8px 26px',border:`3px solid ${OUT.accent}`,borderRadius:16,fontWeight:900,fontSize:38,lineHeight:1.35,whiteSpace:'nowrap',color:OUT.ink}}>{t}</div>)}</div>
  </AbsoluteFill>;};
const lerpN=(a:number,b:number,t:number)=>a+(b-a)*t;
// counts up and always stops on the very same text the map label and the final list show
const kmNum=(l:any,t:number)=>t>=0.999?l.km:l.m>=1000?`${(l.m*t/1000).toFixed(1)} كم`:`${Math.round(l.m*t/10)*10} م`;
// motion-graphics card for the service the camera has just reached: icon + name + distance counting up
const SvcCard0:React.FC<{i:number;l:any}>=({i,l})=>{const f=useCurrentFrame();const ph=svcPhase(f,i);
  if(ph<slotAt(i).go[1]-0.08||ph>1)return null;
  const inn=clamp(ph,slotAt(i).go[1]-0.08,slotAt(i).go[1]+0.04,Easing.out(Easing.back(1.5)));const out=clamp(ph,0.9,1);const cnt=clamp(ph,slotAt(i).go[1]-0.04,slotAt(i).go[1]+0.14,Easing.out(Easing.cubic));
  return <div style={{position:'absolute',bottom:1920-SAFE.bottom,width:'100%',display:'flex',justifyContent:'center',opacity:Math.min(1,inn)*(1-out),transform:`translateY(${(1-inn)*80+out*-40}px) scale(${0.85+0.15*Math.min(1,inn)})`}}>
    <div style={{direction:'rtl',display:'flex',alignItems:'center',gap:30,padding:'22px 46px',borderRadius:34,background:'linear-gradient(135deg, rgba(10,18,36,0.92), rgba(23,50,84,0.92))',border:`4px solid ${gold}`,boxShadow:`0 0 40px rgba(255,200,61,0.35), 0 16px 50px rgba(0,0,0,0.5)`,fontFamily:'Cairo'}}>
      <div style={{fontSize:96,lineHeight:1,fontFamily:'"Noto Color Emoji"',transform:`rotate(${(1-Math.min(1,inn))*-25}deg)`}}>{l.icon}</div>
      <div style={{display:'flex',flexDirection:'column'}}>
        <div style={{fontWeight:900,fontSize:l.name.length>14?54:66,color:'#fff',lineHeight:1.15}}>{l.name}</div>
        <div style={{display:'flex',gap:14,alignItems:'baseline'}}><span style={{fontWeight:700,fontSize:38,color:'#cfd8ea'}}>من القطعة</span><span style={{fontWeight:900,fontSize:60,color:gold}}>{kmNum(l,cnt)}</span></div>
        {l.area&&<div style={{fontWeight:700,fontSize:34,color:'#9fe6c8'}}>مساحة حوالي {l.area>=10000?`${Math.round(l.area/1000)} ألف`:Math.round(l.area/100)*100} م²</div>}
        {l.items&&<div style={{display:'flex',flexWrap:'wrap',gap:8,maxWidth:620,marginTop:6}}>{l.items.map((t:string,k:number)=><span key={k} style={{fontWeight:700,fontSize:30,color:'#0b1222',background:gold,borderRadius:12,padding:'2px 14px',opacity:clamp(ph,slotAt(i).go[1]+0.02+k*0.04,slotAt(i).go[1]+0.08+k*0.04),transform:`scale(${0.6+0.4*clamp(ph,slotAt(i).go[1]+0.02+k*0.04,slotAt(i).go[1]+0.08+k*0.04,Easing.out(Easing.back(2)))})`}}>{t}</span>)}</div>}
      </div></div></div>;};
const SvcCard:React.FC<{i:number;l:any}>=({i,l})=>CARDS?<CARDS.Svc i={i} l={l} dist={k=>kmNum(l,k)}/>:<SvcCard0 i={i} l={l}/>;
// final screen, top to bottom: title, his photos / features, the list. The list is always complete and ends above the note at the
// bottom: it (and the features) get smaller when there are many, whatever their number
const TOP2=KIT?448:372; // below the title
const FT_FONT=(t:string)=>t.length>26?36:44;
const FT_H=chipRows(FEATURES.map(t=>({len:t.length+3,font:FT_FONT(t)})),960,66,16);
const FT_MAX=430, FT_K=FEATURES.length?Math.min(1,FT_MAX/FT_H):1;
const LIST=fitRows(LISTED.length,LK.id==='flat'?104:96,14,GALLERY.length?1000:FEATURES.length?Math.max(760,TOP2+FT_H*FT_K+30):760);
const PO=paceOf(T.overview,T.outro,130);
// final wide shot: every service with its distance, one row after the other
const Overview:React.FC=()=>{const f=useCurrentFrame();if(f<T.overview-5||f>T.outro+10)return null;
  const o=1-clamp(f,T.outro-12,T.outro+8);
  return <div style={{position:'absolute',inset:0,direction:'rtl',fontFamily:'Cairo',opacity:o}}>
    {!KIT&&<div style={{position:'absolute',top:SAFE.title,width:'100%',textAlign:'center',fontWeight:900,fontSize:76,color:'#fff',textShadow:'0 6px 30px rgba(0,0,0,0.6)',opacity:clamp(f,T.overview,T.overview+15)}}>كل اللي محتاجه… جنبك</div>}
    <div style={{position:'absolute',top:LIST.top,left:0,right:0,margin:'0 90px',display:'flex',flexDirection:'column',gap:14,lineHeight:1.3,transform:`scale(${LIST.scale})`,transformOrigin:'50% 0%'}}>{LISTED.map((l:any,k:number)=>{const t=clamp(f,T.overview+(18+k*9)*PO,T.overview+(18+k*9)*PO+16,Easing.out(Easing.back(1.6)));
      if(CARDS)return <CARDS.Row key={k} l={l} k={k} t={t}/>;
      return <div key={k} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 34px',borderRadius:24,background:'rgba(8,14,28,0.8)',border:`3px solid ${k===0?gold:'rgba(255,200,61,0.55)'}`,opacity:Math.min(1,t),transform:`translateX(${(1-t)*(k%2?-160:160)}px)`}}>
        <span style={{display:'flex',alignItems:'center',gap:18}}><span style={{fontFamily:'"Noto Color Emoji"',fontSize:52}}>{l.icon}</span><span style={{fontWeight:900,fontSize:l.name.length>16?40:48,color:'#fff'}}>{l.name}</span></span>
        <span style={{fontWeight:900,fontSize:52,color:gold,direction:'rtl'}}>{l.km}</span></div>;})}</div>
  </div>;};
// one of his photos as a framed card: blurred copy behind (any aspect fits 16:9), slow push-in (no shake), caption at the bottom
const PhotoCard:React.FC<{p:{photo:string;ar:number;label:string};a:number;b:number;top:number;w:number;h:number;left?:number}>=({p,a,b,top,w,h,left})=>{
  const f=useCurrentFrame();if(f<a-2||f>b+2)return null;
  const i=clamp(f,a,a+16,Easing.out(Easing.back(1.4)));const o=1-clamp(f,b-12,b);const z=1+0.07*clamp(f,a,b,Easing.linear);
  return <div style={{position:'absolute',top,left:left??(1080-w)/2,width:w,height:h,borderRadius:LK.id==='blueprint'?0:LK.id==='model'?6:28,overflow:'hidden',border:CLASSIC?`4px solid ${gold}`:LK.id==='flat'?`8px solid ${LK.ink}`:`${LK.id==='model'?16:5}px solid #fff`,boxShadow:'0 18px 60px rgba(0,0,0,0.55)',
    opacity:Math.min(1,i)*o,transform:`translateY(${(1-Math.min(1,i))*70}px) scale(${0.9+0.1*Math.min(1,i)})`}}>
    <Img src={staticFile(p.photo)} style={{position:'absolute',inset:-30,width:w+60,height:h+60,objectFit:'cover',filter:'blur(22px) brightness(0.6)'}}/>
    <Img src={staticFile(p.photo)} style={{position:'absolute',inset:0,width:w,height:h,objectFit:'contain',transform:`scale(${z})`}}/>
    {p.label&&<div style={{position:'absolute',left:0,right:0,bottom:0,padding:'34px 24px 14px',background:'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.75) 100%)',direction:'rtl',textAlign:'center',
      fontFamily:FONT,fontWeight:LK.bold,fontSize:w>700?52:38,color:'#fff',textShadow:'0 3px 12px rgba(0,0,0,0.8)'}}>{p.label}</div>}
  </div>;};
// main road part: his photos of the main street, one after the other
const StreetPhotos:React.FC=()=>{if(!STREET_PHOTOS.length)return null;const a0=T.junction+18,len=Math.floor((T.routes-a0)/STREET_PHOTOS.length);
  return <>{STREET_PHOTOS.map((p,k)=><PhotoCard key={'sp'+k} p={p.label?p:{...p,label:'الشارع الرئيسي'}} a={a0+k*len} b={a0+(k+1)*len} top={500} w={940} h={530}/>)}</>;};
// «مميزات القطعة»: before the final list — his feature photos (up to 4 per screen) then his feature notes
const Features:React.FC=()=>{const f=useCurrentFrame();const n=GALLERY.length;if(!n&&!FEATURES.length)return null;
  const a=T.overview,b=T.outro;if(f<a-2||f>b+2)return null;
  const pages:any[][]=[];for(let k=0;k<n;k+=4)pages.push(GALLERY.slice(k,k+4));
  const slots=pages.length+(FEATURES.length?1:0);const len=Math.floor((b-a)/Math.max(1,slots));
  return <>
    {pages.map((pg,pi)=>{const pa=a+pi*len,pb=pa+len;const one=pg.length===1;
      return pg.map((p,k)=>{const h=one?530:Math.min(310,Math.floor((980-TOP2-18)/2)),w=one?940:Math.round(h*460/310);const col=k%2,row=Math.floor(k/2);
        return <PhotoCard key={'g'+pi+'_'+k} p={p} a={pa+k*6} b={pb} top={TOP2+row*(h+18)} left={one?70:(1080-2*w-20)/2+(1-col)*(w+20)} w={w} h={h}/>;});})}
    {FEATURES.length>0&&(()=>{const pa=a+pages.length*len,pb=b;if(f<pa-2||f>pb+2)return null;const o=1-clamp(f,pb-12,pb);
      return <div style={{position:'absolute',top:TOP2,left:60,right:60,display:'flex',flexWrap:'wrap',justifyContent:'center',gap:16,direction:'rtl',opacity:o,transform:`scale(${FT_K})`,transformOrigin:'50% 0%'}}>
        {FEATURES.map((t,k)=>{const q=clamp(f,pa+k*7,pa+k*7+14,Easing.out(Easing.back(1.8)));
          return <div key={'ft'+k} style={{padding:'12px 30px',borderRadius:22,background:CLASSIC?'rgba(8,14,28,0.82)':LK.paper,border:`3px solid ${gold}`,fontFamily:FONT,fontWeight:LK.bold,fontSize:FT_FONT(t),lineHeight:1.35,color:LK.ink,
            opacity:Math.min(1,q),transform:`scale(${0.6+0.4*Math.min(1,q)})`}}>✨ {t}</div>;})}</div>;})()}
  </>;};
const Flash:React.FC<{at:number}>=({at})=>{const f=useCurrentFrame();const o=f>=at&&f<at+10?1-(f-at)/10:0;return o?<AbsoluteFill style={{background:'#fff',opacity:o*0.55}}/>:null;};

// cinema language: a warm light leak when the camera reaches the corner, and a soft gold grade during the orbit
const Cinema:React.FC=()=>{const f=useCurrentFrame();
  const bars=directedBars(f); // black bars only when he asks for «شريط سينما»: on their own they look like a cropped file (worse in the 4:5 copy)
  const leakAt=T.orbit+(CORNER?95:60)*PF;const leak=clamp(f,leakAt,leakAt+18)*(1-clamp(f,leakAt+22,leakAt+60));
  const grade=clamp(f,T.orbit,T.orbit+20)*(1-clamp(f,T.junction-20,T.junction));
  const H=130*bars;
  return <>
    {grade>0&&<AbsoluteFill style={{background:'linear-gradient(160deg, rgba(255,170,60,0.10), rgba(20,40,80,0.10))',opacity:grade,mixBlendMode:'soft-light'}}/>}
    {leak>0&&<AbsoluteFill style={{background:`radial-gradient(ellipse at ${20+60*clamp(f,leakAt,leakAt+60)}% 30%, rgba(255,190,90,0.55) 0%, rgba(255,120,40,0.18) 35%, rgba(0,0,0,0) 65%)`,opacity:leak,mixBlendMode:'screen'}}/>}
    {H>0.5&&<><div style={{position:'absolute',top:0,left:0,right:0,height:H,background:'#000'}}/><div style={{position:'absolute',bottom:0,left:0,right:0,height:H,background:'#000'}}/></>}
  </>;};

// one AI clip over its part: slowed down (never below half speed) when the part is longer than the clip
const AiClips:React.FC=()=>{const f=useCurrentFrame();
  return <>{AI_CLIPS.map((c,i)=>{const len=c.to-c.from;const rate=Math.max(0.5,Math.min(1,(c.dur-0.1)/(len/30)));
    return <Sequence key={'ai'+i} from={c.from} durationInFrames={len}><AbsoluteFill style={{opacity:aiOpacity(f,c)}}>
      <OffthreadVideo muted src={staticFile(c.src)} playbackRate={rate} style={{width:'100%',height:'100%',objectFit:'cover'}}/></AbsoluteFill></Sequence>;})}</>;};
// always written while an AI clip is on screen (top left: the compass is hidden then, the logo is on the right)
const AiBadge:React.FC=()=>{const o=aiCover(useCurrentFrame());return o>0?<div style={{position:'absolute',top:SAFE.row,left:36,opacity:o}}>
  <div style={{direction:'rtl',fontFamily:'Cairo',fontWeight:700,fontSize:28,color:'#fff',background:'rgba(0,0,0,0.5)',border:'2px solid rgba(255,255,255,0.45)',borderRadius:14,padding:'4px 20px'}}>تصور توضيحي بالذكاء الاصطناعي</div></div>:null;};

// the new engine: written for as long as any part of the illustrative house is in the picture
const HouseBadge:React.FC=()=>{const f=useCurrentFrame(),g=houseGrow(f);const over=f>=T.junction-6&&ROADS.length>1; // two road cards reach down to its place: it stands above them
  return g>0.002?<div style={{position:'absolute',...(over?{top:1240}:{bottom:SAFE.note+44}),width:'100%',textAlign:'center'}}>
  <span style={{direction:'rtl',fontFamily:FONT,fontWeight:LK.soft,fontSize:32,color:LK.ink,background:CLASSIC?'rgba(12,16,28,0.62)':LK.paper,border:CLASSIC?'2px solid rgba(255,214,140,0.55)':`${LK.id==='flat'?5:2}px solid ${LK.id==='model'?LK.accent:LK.ink}`,borderRadius:LK.id==='flat'?40:LK.id==='blueprint'?0:LK.id==='model'?4:14,padding:'4px 24px'}}>تصور معماري توضيحي</span></div>:null;};

export const VideoAuto:React.FC<{muted?:boolean}>=({muted})=>{
  const f=useCurrentFrame();
  const [ready,setReady]=useState(false);const [h]=useState(()=>delayRender('fonts'));
  useEffect(()=>{Promise.all([document.fonts.load('900 80px Cairo','قطعة'),document.fonts.load('700 80px Cairo','قطعة'),document.fonts.load('500 40px Cairo','قطعة'),document.fonts.load('110px "Noto Color Emoji"','🏫'),...[LK.bold,LK.soft].map(w=>document.fonts.load(`${w} 80px "${LK.font}"`,'قطعة 123'))]).then(()=>{setReady(true);continueRender(h);});},[]);
  const vign=`radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) ${V2?62:55}%, rgba(0,0,0,${V2?0.15:0.45}) 100%)`;
  return <AbsoluteFill style={{background:'#000'}}>
    {ready&&<ThreeCanvas width={1080} height={1920} camera={{fov:52,position:[0,500,500]}} gl={{antialias:true,preserveDrawingBuffer:true}} shadows>
      <SceneAuto/></ThreeCanvas>}
    {AI_CLIPS.length>0&&<AiClips/>}
    {KIT?<KIT.Under/>:<>
      <AbsoluteFill style={{background:vign,pointerEvents:'none'}}/>
      <AbsoluteFill style={{background:V2?'linear-gradient(180deg, rgba(10,14,24,0.24) 0%, rgba(10,14,24,0) 26%, rgba(10,14,24,0) 80%, rgba(10,14,24,0.18) 100%)':'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.45) 100%)'}}/>
      <Cinema/></>}
    {!KIT&&INTRO!=='globe'&&<Title a={-20} b={135} text="مدينة السادات" sub={HOOK}/>}
    <Title a={T.intro} b={T.boxUp+20} text={DIST||'مدينة السادات'} sub="تصور توضيحي لمستقبل المنطقة"/>
    <Title a={T.boxUp+10} b={T.numbers-5} text={SHOW_PLOT?`قطعة رقم ${META.plot}`:'موقع القطعة'} sub={DIST?`${DIST} — مدينة السادات`:'مدينة السادات'}/>
    <Chip a={T.numbers+30*PN} b={T.orbit} i={0} label="المساحة" value={`${NUM(META.area)} م²`}/>
    {META.front>0&&META.depth>0&&<Chip a={T.numbers+60*PN} b={T.orbit} i={1} label="الأبعاد" value={`${Math.round(META.front)} × ${Math.round(META.depth)} م`}/>}
    <Title a={T.orbit} b={T.junction} text={CORNER?'ناصية مميزة':'الموقع والواجهة'} sub={GARDEN.length>3?'ومعاها مساحة إضافية كحديقة':FACE_SUB} size={88}/>
    <Chip a={T.orbit+14*PF} b={T.junction} i={0} label="الواجهة" value={META.facade}/>
    {META.corner&&<Chip a={T.orbit+54*PF} b={T.junction} i={1} label="القطعة" value="ناصية"/>}
    {GARDEN.length>3&&<Chip a={T.orbit+84*PF} b={T.junction} i={2} label="غير ملتصقة" value="حديقة خاصة"/>}
    {META.detached_nostrip&&<Chip a={T.orbit+84*PF} b={T.junction} i={META.corner?2:1} label="غير ملتصقة" value="مفيش مباني ملاصقة"/>}
    <Title a={T.junction+10} b={T.routes} text="المنطقة حوالين القطعة" sub={DIST||'مدينة السادات'} size={88}/>
    {ROADS.slice(0,2).map((r:any,k:number)=><Chip key={'r'+k} a={T.junction+(25+k*25)*PA} b={T.routes} i={k} label={r.on?'على شارع رئيسي':'شارع رئيسي'} value={r.on?(r.note||(r.width?`عرض ${r.width} م`:'واجهة القطعة')):r.words?.[0]||`${r.width?`عرض ${r.width} م • `:''}على بعد ${Math.max(10,Math.round(r.edge/10)*10)} م`} base={1330}/>)}
    {ROADS.length===0&&LANDMARKS.length>0&&<Chip a={T.junction+50*PA} b={T.routes} i={0} label={`أقرب ${LANDMARKS[0].name}`} value={`≈ ${LANDMARKS[0].km}`} base={1440}/>}
    <Title a={T.routes+10} b={T.routes+svcLen(0)*0.45} text="خدمات حوالين القطعة" sub="المسافات بخط مستقيم من خريطة المدينة" size={80}/>
    {LANDMARKS.map((l:any,i:number)=><SvcCard key={i} i={i} l={l}/>)}
    <StreetPhotos/>
    {LANDMARKS.map((l:any,i:number)=>l.photo_card?<PhotoCard key={'stp'+i} p={{photo:l.photo,ar:l.photo_ar,label:l.photo_label||''}} a={Math.round(svcStart(i)+svcLen(i)*(slotAt(i).go[1]-0.02))} b={Math.round(svcStart(i)+svcLen(i)*0.95)} top={330} w={940} h={530}/>:null)}
    {KIT&&<KIT.Title a={T.overview} b={T.outro} text="كل اللي محتاجه… جنبك" size={88}/>}
    <Overview/>
    <Features/>
    {!KIT&&!CINEMA&&<Flash at={T.numbers+18}/>}
    {FLASHES.map((a,k)=><Flash key={'df'+k} at={a}/>)}
    {KIT&&<KIT.Frame/>}
    <Compass/>
    {V2&&<HouseBadge/>}
    <Outro/>
    {AI_CLIPS.length>0&&f<T.outro&&<AiBadge/>}
    {f<T.outro&&<Img src={staticFile(LK.glow?'islam_badge.png':'islam_logo_light.png')} style={{position:'absolute',top:SAFE.row,right:LK.id==='blueprint'?52:36,height:LK.id==='blueprint'?100:LK.glow?110:124,...(LK.glow?{}:{background:LK.paper,borderRadius:18,padding:'8px 14px'}),opacity:KIT||INTRO==='globe'?clamp(f,20,40):1,filter:LK.glow?'drop-shadow(0 2px 6px rgba(0,0,0,0.75))':'drop-shadow(0 2px 8px rgba(0,0,0,0.3))'}}/>}
    {f>T.orbit+20&&f<T.junction&&<div style={{position:'absolute',top:890,left:SUN_LEFT,width:640,height:600,transform:'scale(0.5)',transformOrigin:'0 0',opacity:clamp(f,T.orbit+20,T.orbit+35)*(1-clamp(f,T.junction-15,T.junction))}}><Sequence from={T.orbit+20} layout="none"><SunDiagram a={0} top={0} rot={(META.bearing||135)-180} label={SHOW_PLOT?`قطعة ${META.plot}`:'القطعة'} ink={LK.glow?'#fff':LK.ink}/></Sequence></div>}
    {!muted&&<div style={{position:'absolute',bottom:SAFE.note-24,width:'100%',textAlign:'center',direction:'rtl',fontFamily:'Cairo',fontWeight:500,fontSize:21,color:LK.glow?'rgba(255,255,255,0.72)':f<T.outro||LK.id==='model'?LK.ink:'rgba(255,255,255,0.72)',...(CINEMA&&f<T.outro?{textShadow:HALO}:{})}}>المسافات من خريطة المدينة • بيانات © OpenStreetMap / Overture • الأشجار والمباني الجديدة والفيلا للتوضيح</div>}
    {!muted&&<Sound/>}
    {KIT?<KIT.Opening/>:INTRO==='globe'&&f<160&&<GlobeIntro/>}
  </AbsoluteFill>;
};
