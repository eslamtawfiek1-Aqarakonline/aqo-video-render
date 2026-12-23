import React from 'react';
import {Video} from './Video';
import {PHONES} from './props';
import {AbsoluteFill, Sequence, OffthreadVideo, Img, Audio, staticFile, useCurrentFrame, interpolate, Easing} from 'remotion';
const gold='#C5A64A', gold2='#ffd36b', navy='#173254';
const cl=(f:number,a:number,b:number,e=Easing.inOut(Easing.cubic))=>interpolate(f,[a,b],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:e});
const S=[0,210,540,840,1140,1380];
const Fade:React.FC<{len:number;children:React.ReactNode}>=({len,children})=>{const f=useCurrentFrame();return <AbsoluteFill style={{opacity:Math.min(cl(f,0,10),1-cl(f,len-8,len))}}>{children}</AbsoluteFill>;};
const Title:React.FC<{a:number;b:number;t:string;sub?:string;top?:number;size?:number}>=({a,b,t,sub,top=200,size=110})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const i=cl(f,a,a+16,Easing.out(Easing.cubic)),o=1-cl(f,b-12,b);
  return <div style={{position:'absolute',top,width:'100%',textAlign:'center',direction:'rtl',opacity:Math.min(i,o),fontFamily:'Cairo'}}>
   <div style={{fontWeight:900,fontSize:size,color:'#fff',textShadow:'0 6px 30px rgba(0,0,0,0.7)',transform:`translateY(${(1-i)*40}px)`,filter:`blur(${(1-i)*8}px)`}}>{t}</div>
   {sub&&<div style={{fontWeight:700,fontSize:48,color:gold2,textShadow:'0 3px 14px rgba(0,0,0,0.8)'}}>{sub}</div>}
   <div style={{margin:'12px auto 0',height:6,width:220*i,background:gold2,borderRadius:3}}/></div>;};
const Badge:React.FC<{t:string}>=({t})=><div style={{position:'absolute',top:60,right:50,direction:'rtl',fontFamily:'Cairo',fontWeight:700,fontSize:30,color:'#fff',background:'rgba(0,0,0,0.45)',border:'2px solid rgba(255,255,255,0.5)',borderRadius:14,padding:'6px 20px'}}>{t}</div>;
const Card:React.FC<{a:number;i:number;icon:string;t:string;v:string;sub?:string}>=({a,i,icon,t,v,sub})=>{const f=useCurrentFrame();const k=cl(f,a,a+16,Easing.out(Easing.back(1.6)));if(f<a)return null;
  return <div style={{position:'absolute',top:1060+i*190,left:60,right:60,direction:'rtl',display:'flex',alignItems:'center',gap:26,padding:'20px 34px',borderRadius:28,background:'rgba(10,18,34,0.78)',border:`3px solid ${gold}`,boxShadow:'0 12px 40px rgba(0,0,0,0.5)',opacity:Math.min(1,k),transform:`translateX(${(1-k)*-200}px)`,fontFamily:'Cairo'}}>
   <div style={{fontSize:76}}>{icon}</div><div style={{flex:1}}><div style={{fontWeight:900,fontSize:46,color:'#fff',lineHeight:1.2}}>{t}</div>{sub&&<div style={{fontWeight:500,fontSize:30,color:'#c9d3e6'}}>{sub}</div>}</div>
   <div style={{fontWeight:900,fontSize:64,color:gold2,whiteSpace:'nowrap'}}>{v}</div></div>;};
// facade + sun diagram: plot rectangle rotated (front faces SE), sun travels E->S over the facade
export const SunDiagram:React.FC<{a:number;top?:number;rot?:number;label?:string;ink?:string}>=({a,top=1180,rot=-45,label='قطعة 98',ink='#fff'})=>{const f=useCurrentFrame();const o=cl(f,a,a+15);const t=cl(f,a+10,a+170,Easing.inOut(Easing.sin));
  const ang=(-90+90*t)*Math.PI/180; // screen: east=right(0deg)… we use compass: N up. sun from E(90°) to S(180°)
  const az=90+90*t; const r=230; const sx=Math.sin(az*Math.PI/180)*r, sy=-Math.cos(az*Math.PI/180)*r;
  return <div style={{position:'absolute',top,left:0,right:0,display:'flex',justifyContent:'center',opacity:o}}>
   <svg width={640} height={600} viewBox="-320 -300 640 600">
    <circle r={250} fill="rgba(10,18,34,0.72)" stroke="rgba(255,255,255,0.35)" strokeWidth={3}/>
    {[['ش',0],['ق',90],['ج',180],['غ',270]].map(([l,d]:any)=><text key={l} x={Math.sin(d*Math.PI/180)*275} y={-Math.cos(d*Math.PI/180)*275+14} textAnchor="middle" fill={ink} fontFamily="Cairo" fontWeight={900} fontSize={40}>{l}</text>)}
    <path d={`M ${Math.sin(Math.PI/2)*r} ${-Math.cos(Math.PI/2)*r} A ${r} ${r} 0 0 1 0 ${r}`} fill="none" stroke={gold2} strokeWidth={4} strokeDasharray="10 12" opacity={0.7}/>
    <g transform={`rotate(${rot})`}><rect x={-50} y={-87} width={100} height={175} fill="rgba(197,166,74,0.35)" stroke={gold2} strokeWidth={4}/>
      <line x1={-50} y1={88} x2={50} y2={88} stroke="#fff" strokeWidth={12} strokeLinecap="round"/>
      <polygon points={`-26,112 26,112 0,${150+8*Math.sin(f/4)}`} fill={gold2}/></g>
    {[0,1,2].map(k=>{const q=(f/20+k/3)%1;return <line key={k} x1={sx*(1-q*0.7)} y1={sy*(1-q*0.7)} x2={sx*(1-q*0.7-0.12)} y2={sy*(1-q*0.7-0.12)} stroke="#ffe7a0" strokeWidth={6} strokeLinecap="round" opacity={1-q}/>;})}
    <circle cx={sx} cy={sy} r={34} fill="#ffcc4d" style={{filter:'drop-shadow(0 0 18px #ffb000)'}}/>
    <text x={0} y={-150} textAnchor="middle" fill="#fff" fontFamily="Cairo" fontWeight={700} fontSize={34}>{label}</text>
   </svg></div>;};
const Words:React.FC<{text:string;at:number;size:number;color?:string;weight?:number;sweep?:boolean}>=({text,at,size,color='#fff',weight=900,sweep})=>{const f=useCurrentFrame();
  return <div style={{display:'flex',justifyContent:'center',gap:size*0.28,direction:'rtl',flexWrap:'wrap'}}>{text.split(' ').map((w,k)=>{const t=cl(f,at+k*5,at+k*5+14,Easing.out(Easing.back(1.8)));
   const st:React.CSSProperties=sweep?{backgroundImage:`linear-gradient(100deg, ${gold2} 0%, ${gold2} ${(f*6)%300-60}%, #fff7d6 ${(f*6)%300-40}%, ${gold2} ${(f*6)%300-20}%, ${gold2} 100%)`,WebkitBackgroundClip:'text',backgroundClip:'text',color:'transparent'}:{color};
   return <span key={k} style={{fontFamily:'Cairo',fontWeight:weight,fontSize:size,lineHeight:1.25,opacity:Math.min(1,t),transform:`translateY(${(1-t)*50}px) scale(${0.7+0.3*t})`,display:'inline-block',textShadow:'0 4px 24px rgba(0,0,0,0.6)',...st}}>{w}</span>;})}</div>;};
const Outro:React.FC=()=>{const f=useCurrentFrame();const ph2=cl(f,95,120);const logo=cl(f,108,130,Easing.out(Easing.back(1.4)));const under=cl(f,40,58);const pill=cl(f,62,76,Easing.out(Easing.back(2)));
  return <AbsoluteFill style={{direction:'rtl',fontFamily:'Cairo'}}>
   <AbsoluteFill style={{background:`radial-gradient(ellipse at 50% 40%, rgba(23,50,84,${0.75+0.2*ph2}) 0%, rgba(4,8,18,${0.92+0.07*ph2}) 75%)`,opacity:cl(f,0,20)}}/>
   <div style={{position:'absolute',top:520-370*ph2,width:'100%',transform:`scale(${1-0.26*ph2})`,transformOrigin:'50% 0%'}}>
    <Words text="لو عندك عقار" at={6} size={100}/><Words text="وعايزه يظهر بالشكل ده" at={18} size={78} weight={700} color="#dbe4f5"/>
    <div style={{marginTop:14}}><Words text="ويتباع أسرع" at={34} size={150} sweep/></div>
    <svg width={620} height={50} viewBox="0 0 620 50" style={{display:'block',margin:'-14px auto 0'}}><path d="M10 30 C 160 8, 420 8, 610 26" fill="none" stroke={gold2} strokeWidth={9} strokeLinecap="round" strokeDasharray={700} strokeDashoffset={700*(1-under)}/></svg>
    <div style={{display:'flex',justifyContent:'center',marginTop:30}}><div style={{opacity:Math.min(1,pill),transform:`scale(${pill})`,padding:'18px 70px',background:gold2,borderRadius:60,fontWeight:900,fontSize:76,color:'#0b1222',boxShadow:`0 0 ${30+18*Math.sin(f/5)}px rgba(255,200,61,0.75)`}}>تواصل معنا</div></div></div>
   <div style={{position:'absolute',top:820,width:'100%',display:'flex',justifyContent:'center',opacity:Math.min(1,logo),transform:`scale(${logo})`}}><Img src={staticFile('islam_logo.png')} style={{height:500}}/></div>
   <div style={{position:'absolute',top:1350,width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:18}}>
    {PHONES.map((n,k)=><div key={n} style={{direction:'ltr',padding:'10px 50px',border:`4px solid ${gold2}`,borderRadius:30,fontWeight:900,fontSize:62,color:'#fff',background:'rgba(255,200,61,0.10)',letterSpacing:3,opacity:cl(f,125+k*8,138+k*8)}}>📞 {n}</div>)}</div>
  </AbsoluteFill>;};
export const Hybrid:React.FC=()=>{const f=useCurrentFrame();
  return <AbsoluteFill style={{background:'#000'}}>
   <Sequence from={S[0]} durationInFrames={S[1]-S[0]+8}><Fade len={S[1]-S[0]+8}>
     <AbsoluteFill style={{filter:'blur(30px) brightness(0.6)',transform:'scale(1.2)'}}><OffthreadVideo muted src={staticFile('ai_day.mp4')} style={{width:'100%',height:'100%',objectFit:'cover'}}/></AbsoluteFill>
     <AbsoluteFill style={{transform:`scale(${1+0.08*(f/210)})`}}><OffthreadVideo muted src={staticFile('ai_day.mp4')} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'40% 50%'}}/></AbsoluteFill>
     <Badge t="لقطة توضيحية"/>
     <Title a={12} b={105} t="مدينة السادات" sub="أرض اليوم… قيمة بكرة"/><Title a={110} b={215} t="حي الروضة" sub="قطعة رقم 98"/></Fade></Sequence>
   <Sequence from={S[1]} durationInFrames={S[2]-S[1]+8}><Fade len={S[2]-S[1]+8}><Sequence from={-300}><Video muted/></Sequence>
     <Badge t="من خريطة المدينة الهندسية"/></Fade></Sequence>
   <Sequence from={S[2]} durationInFrames={S[3]-S[2]+8}><Fade len={S[3]-S[2]+8}><OffthreadVideo muted src={staticFile('ai_villa.mp4')} style={{width:'100%',height:'100%',objectFit:'cover'}}/>
     <AbsoluteFill style={{background:'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)'}}/>
     <Badge t="تصور توضيحي لما يمكن بناؤه"/>
     <Title a={8} b={300} t="الواجهة جنوبية شرقية" sub="شمس الصبح على واجهتك… وظل بعد الضهر" size={92} top={170}/>
     <SunDiagram a={40}/></Fade></Sequence>
   <Sequence from={S[3]} durationInFrames={S[4]-S[3]+8}><Fade len={S[4]-S[3]+8}><OffthreadVideo muted src={staticFile('ai_night.mp4')} style={{width:'100%',height:'100%',objectFit:'cover'}}/>
     <AbsoluteFill style={{background:'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0.7) 100%)'}}/>
     <Badge t="لقطة توضيحية"/>
     <Title a={8} b={300} t="كل حاجة قريبة منك" sub="جوه حي الروضة نفسه" size={96} top={170}/>
     <Card a={40} i={0} icon="🌳" t="خدمات ومساحات خضراء" sub="داخل حي الروضة" v="≈ 170 م"/>
     <Card a={75} i={1} icon="🏫" t="منطقة خدمات تانية" sub="داخل حي الروضة" v="≈ 380 م"/>
     <Card a={110} i={2} icon="🎓" t="جامعة الريادة" sub="على طريق الأكسدة" v="≈ 430 م"/>
     <div style={{position:'absolute',top:1640,width:'100%',textAlign:'center',direction:'rtl',fontFamily:'Cairo',fontWeight:500,fontSize:28,color:'rgba(255,255,255,0.8)',opacity:cl(f-S[3],120,140)}}>المسافات بخط مستقيم من خريطة المدينة • الجامعة على الطريق</div></Fade></Sequence>
   <Sequence from={S[4]} durationInFrames={S[5]-S[4]}><AbsoluteFill><OffthreadVideo muted src={staticFile('ai_night.mp4')} startFrom={60} style={{width:'100%',height:'100%',objectFit:'cover'}}/></AbsoluteFill><Outro/></Sequence>
   <div style={{position:'absolute',bottom:26,width:'100%',textAlign:'center',direction:'rtl',fontFamily:'Cairo',fontWeight:500,fontSize:21,color:'rgba(255,255,255,0.72)'}}>الأرقام من خريطة المدينة • اللقطات الحية تصور توضيحي بالذكاء الاصطناعي</div>
   <Audio src={staticFile('score.mp3')} volume={(fr)=>1-cl(fr,1330,1380)}/>
  </AbsoluteFill>;};
