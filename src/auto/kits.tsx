// The 2D side of the drawn styles (look.ts): titles, fact chips, service card, final list rows, permanent frame and opening.
// Same props and timing as the classic pieces in VideoAuto.tsx, so the voice and the picture stay together in every style.
import React from 'react';
import {AbsoluteFill, Easing, useCurrentFrame} from 'remotion';
import {LK} from './look';
import {T, clamp, svcPhase, slotAt} from './timelineAuto';
import {META} from './mapAuto';
import {SAFE} from './safe';
import {V2} from './engine/switch';

type TitleP={a:number;b:number;text:string;sub?:string;top?:number;size?:number};
type ChipP={a:number;b:number;i:number;label:string;value:string;base?:number};
type SvcP={i:number;l:any;dist:(k:number)=>string};
type RowP={l:any;k:number;t:number};
export type Kit={Title:React.FC<TitleP>;Chip:React.FC<ChipP>;Svc:React.FC<SvcP>;Row:React.FC<RowP>;Under:React.FC;Frame:React.FC;Opening:React.FC};

const F=(w:number=LK.bold):React.CSSProperties=>({fontFamily:`"${LK.font}", Cairo`,fontWeight:w});
const out3=Easing.out(Easing.cubic), back=(k:number)=>Easing.out(Easing.back(k));
const fit=(t:string,size:number,max:number)=>Math.min(size,Math.round(size*max/Math.max(max,t.length))); // long names get smaller letters
const area=(l:any)=>l.area?`مساحة حوالي ${l.area>=10000?`${Math.round(l.area/1000)} ألف`:Math.round(l.area/100)*100} م²`:'';
// where a service card is in its slot: entrance, exit and the distance counter
function useSvc(i:number){const f=useCurrentFrame();const ph=svcPhase(f,i),g=slotAt(i).go[1];
  return {on:ph>=g-0.08&&ph<=1,inn:clamp(ph,g-0.08,g+0.04,out3),out:clamp(ph,0.9,1),cnt:clamp(ph,g-0.04,g+0.14,out3),item:(k:number)=>clamp(ph,g+0.02+k*0.04,g+0.08+k*0.04,out3)};}
const Emoji:React.FC<{t:string;s:number}>=({t,s})=><span style={{fontFamily:'"Noto Color Emoji"',fontSize:s,lineHeight:1}}>{t}</span>;

// a macro lens in front of a small thing: only the middle of the picture is sharp. Strong from above, gentle beside the house
const Lens:React.FC=()=>{const f=useCurrentFrame();const near=clamp(f,T.numbers-10,T.numbers+25)*(1-clamp(f,T.junction,T.junction+40));const px=6.5-3.5*near;
  const band=(top:boolean):React.CSSProperties=>{const g=`linear-gradient(${top?0:180}deg, transparent 0%, #000 78%)`;return {position:'absolute',left:0,right:0,height:`${top?30-9*near:30-6*near}%`,[top?'top':'bottom']:0,backdropFilter:`blur(${px}px)`,WebkitMaskImage:g,maskImage:g};};
  return <><div style={band(true)}/><div style={band(false)}/><AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 46%, rgba(30,18,8,0) 58%, rgba(30,18,8,0.26) 100%)'}}/></>;};

// ================= الماكيت: museum labels on cream card =================
const card:React.CSSProperties={background:LK.paper,boxShadow:'0 14px 40px rgba(80,60,30,0.22), 0 2px 6px rgba(80,60,30,0.15)'};
const Model:Kit={
  Title:({a,b,text,sub,top=SAFE.title,size=104})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const i=clamp(f,a,a+22,out3),o=1-clamp(f,b-14,b);
    return <div style={{position:'absolute',top:top+20,right:0,direction:'rtl',opacity:o,maxWidth:930}}>
      <div style={{...card,padding:'22px 60px 26px 54px',borderRight:`14px solid ${LK.accent}`,clipPath:`inset(-60px 0 -60px ${(1-i)*100}%)`}}>
        {sub&&<div style={{...F(LK.soft),fontSize:38,color:LK.accent}}>{sub}</div>}
        <div style={{...F(),fontSize:fit(text,size*0.9,17),color:LK.ink,lineHeight:1.25,transform:`translateX(${(1-i)*50}px)`}}>{text}</div>
      </div></div>;},
  Chip:({a,b,i,label,value,base=1220})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const t=clamp(f,a,a+18,out3),o=1-clamp(f,b-12,b);
    return <div style={{position:'absolute',top:base+i*128-20,right:0,direction:'rtl',opacity:t*o,transform:`translateX(${(1-t)*160}px)`}}>
      <div style={{...card,display:'flex',alignItems:'baseline',gap:26,padding:'14px 56px 16px 44px',borderRight:`14px solid ${LK.accent2}`}}>
        <span style={{...F(LK.soft),fontSize:40,color:'#7a7466'}}>{label}</span><span style={{...F(),fontSize:value.length>14?46:58,color:LK.ink,whiteSpace:'nowrap'}}>{value}</span></div></div>;},
  Svc:({i,l,dist})=>{const s=useSvc(i);if(!s.on)return null;
    return <div style={{position:'absolute',bottom:1920-SAFE.bottom,left:70,right:70,direction:'rtl',opacity:s.inn*(1-s.out),transform:`translateY(${(1-s.inn)*70}px)`}}>
      <div style={{...card,display:'flex',alignItems:'stretch'}}>
        <div style={{flex:1,padding:'28px 40px',borderRight:`14px solid ${LK.accent}`}}>
          <div style={{display:'flex',alignItems:'center',gap:20}}><Emoji t={l.icon} s={60}/><span style={{...F(),fontSize:fit(l.name,60,16),color:LK.ink,lineHeight:1.2}}>{l.name}</span></div>
          {area(l)&&<div style={{...F(LK.soft),fontSize:34,color:'#138675',marginTop:6}}>{area(l)}</div>}
          {l.items&&<div style={{display:'flex',flexWrap:'wrap',gap:'4px 22px',marginTop:8}}>{l.items.map((t:string,k:number)=><span key={k} style={{...F(LK.soft),fontSize:32,color:LK.ink,opacity:s.item(k),borderBottom:`3px solid ${LK.accent}`}}>{t}</span>)}</div>}
        </div>
        <div style={{background:LK.accent2,color:'#fff',minWidth:250,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'20px 26px'}}>
          <span style={{...F(),fontSize:66,whiteSpace:'nowrap',lineHeight:1.2}}>{dist(s.cnt)}</span><span style={{...F(LK.soft),fontSize:30,opacity:0.8}}>من القطعة</span></div>
      </div></div>;},
  Row:({l,k,t})=><div style={{...card,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 34px',borderRight:`10px solid ${k===0?LK.accent:LK.accent2}`,opacity:Math.min(1,t),transform:`translateX(${(1-t)*120}px)`}}>
    <span style={{display:'flex',alignItems:'center',gap:18}}><Emoji t={l.icon} s={44}/><span style={{...F(),fontSize:l.name.length>16?38:46,color:LK.ink}}>{l.name}</span></span><span style={{...F(),fontSize:48,color:LK.accent}}>{l.km}</span></div>,
  Under:()=>V2?<Lens/>:<AbsoluteFill style={{background:'linear-gradient(180deg, rgba(251,248,241,0.75) 0%, rgba(251,248,241,0) 20%, rgba(251,248,241,0) 84%, rgba(251,248,241,0.8) 100%)'}}/>, // studio haze
  Frame:()=>null,
  // two cream boards slide apart and show the model
  Opening:()=>{const f=useCurrentFrame();if(f>112)return null;const op=clamp(f,64,108,Easing.inOut(Easing.cubic)),w=clamp(f,-20,8,out3),l=clamp(f,2,50,Easing.inOut(Easing.cubic));
    const half=(s:1|-1)=><div style={{position:'absolute',left:0,right:0,height:'50%',[s<0?'top':'bottom']:0,overflow:'hidden',background:'linear-gradient(180deg,#fbf8f1,#efe8da)',transform:`translateY(${s*op*102}%)`,boxShadow:op>0?'0 0 60px rgba(80,60,30,0.45)':'none'}}>
      <div style={{position:'absolute',left:0,right:0,height:1920,[s<0?'top':'bottom']:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',direction:'rtl'}}>
        <div style={{...F(LK.soft),fontSize:46,color:LK.accent,opacity:w,letterSpacing:0}}>مجسم المنطقة</div>
        <div style={{...F(),fontSize:150,color:LK.ink,lineHeight:1.5,opacity:w,transform:`translateY(${(1-w)*40}px)`}}>مدينة السادات</div>
        <div style={{width:760*l,height:3,background:LK.ink}}/></div></div>;
    return <>{half(-1)}{half(1)}</>;},
};

// ================= المخطط الهندسي: drawing sheet =================
const box:React.CSSProperties={background:LK.paper,border:'3px solid #fff'};
const PARTS:[number,string][]=[[T.boxUp,'الموقع العام'],[T.numbers,'حدود القطعة'],[T.orbit,'المساحة والأبعاد'],[T.junction,'الواجهة'],[T.routes,'الشوارع المحيطة'],[T.overview,'الخدمات'],[1e9,'ملخص المسافات']];
const Blueprint:Kit={
  Title:({a,b,text,sub,top=SAFE.title,size=104})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const i=clamp(f,a,a+20,Easing.inOut(Easing.cubic)),o=1-clamp(f,b-12,b);const n=Math.ceil(text.length*clamp(f,a+4,a+22,Easing.linear));
    return <div style={{position:'absolute',top:top+10,width:'100%',display:'flex',justifyContent:'center',direction:'rtl',opacity:o}}>
      <div style={{position:'relative',padding:'10px 56px 16px',background:'rgba(13,52,106,0.86)',textAlign:'center'}}>
        {/* frame drawn by a pen: four sides, one after the other */}
        {[{top:0,right:0,height:4,width:`${clamp(i,0,0.35)*100}%`},{top:0,left:0,width:4,height:`${clamp(i,0.25,0.5)*100}%`},{bottom:0,left:0,height:4,width:`${clamp(i,0.45,0.8)*100}%`},{bottom:0,right:0,width:4,height:`${clamp(i,0.7,1)*100}%`}].map((s,k)=><div key={k} style={{position:'absolute',background:'#fff',...s}}/>)}
        <div style={{...F(),fontSize:fit(text,size*0.86,18),color:'#fff',lineHeight:1.35,whiteSpace:'nowrap'}}>{text.slice(0,n)}<span style={{opacity:0}}>{text.slice(n)}</span></div>
        {sub&&<div style={{...F(LK.soft),fontSize:40,color:LK.accent,lineHeight:1.3,opacity:clamp(f,a+18,a+30)}}>{sub}</div>}
      </div></div>;},
  Chip:({a,b,i,label,value,base=1220})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const t=clamp(f,a,a+18,Easing.inOut(Easing.cubic)),o=1-clamp(f,b-12,b);
    // dimension line: arrows open to both sides, the value sits on it
    return <div style={{position:'absolute',top:base+i*122,left:110,right:110,height:104,direction:'rtl',opacity:o,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{position:'absolute',top:50,height:4,background:LK.accent,left:`${50-50*t}%`,right:`${50-50*t}%`}}/>
      {(['left','right'] as const).map(s=><div key={s} style={{position:'absolute',top:22,height:60,width:4,background:LK.accent,[s]:`${50-50*t}%`,opacity:t}}/>)}
      <div style={{...box,position:'relative',borderColor:LK.accent,padding:'6px 38px',display:'flex',gap:24,alignItems:'center',opacity:clamp(f,a+8,a+18)}}>
        <span style={{...F(LK.soft),fontSize:40,color:'#bcd6f7'}}>{label}</span><span style={{...F(),fontSize:value.length>14?44:56,color:'#fff',whiteSpace:'nowrap'}}>{value}</span></div></div>;},
  Svc:({i,l,dist})=>{const s=useSvc(i);if(!s.on)return null;const cell:React.CSSProperties={borderTop:'3px solid #fff',display:'flex',alignItems:'center'};
    return <div style={{position:'absolute',bottom:1920-SAFE.bottom,left:90,right:90,direction:'rtl',opacity:1-s.out,clipPath:`inset(0 0 ${(1-s.inn)*100}% 0)`}}>
      <div style={{...box,borderWidth:4}}>
        <div style={{display:'flex',alignItems:'center',gap:24,padding:'14px 34px'}}><span style={{...F(),fontSize:40,color:'#0d346a',background:LK.accent,width:66,height:66,borderRadius:40,display:'flex',alignItems:'center',justifyContent:'center'}}>{i+1}</span>
          <span style={{...F(),fontSize:fit(l.name,60,18),color:'#fff',flex:1}}>{l.name}</span><Emoji t={l.icon} s={58}/></div>
        <div style={cell}><span style={{...F(LK.soft),fontSize:36,color:'#bcd6f7',padding:'8px 34px',borderLeft:'3px solid #fff',alignSelf:'stretch',display:'flex',alignItems:'center'}}>المسافة</span><span style={{...F(),fontSize:66,lineHeight:1.35,color:LK.accent,flex:1,textAlign:'center'}}>{dist(s.cnt)}</span></div>
        {area(l)&&<div style={{...cell,...F(LK.soft),fontSize:34,color:'#fff',padding:'6px 34px'}}>{area(l)}</div>}
        {l.items&&<div style={{...cell,flexWrap:'wrap',gap:'0 28px',padding:'8px 34px'}}>{l.items.map((t:string,k:number)=><span key={k} style={{...F(LK.soft),fontSize:32,color:'#fff',opacity:s.item(k)}}><span style={{color:LK.accent}}>▪</span> {t}</span>)}</div>}
      </div></div>;},
  Row:({l,k,t})=><div style={{...box,display:'flex',alignItems:'center',opacity:Math.min(1,t),clipPath:`inset(0 0 0 ${(1-Math.min(1,t))*100}%)`}}>
    <span style={{...F(),fontSize:38,color:'#0d346a',background:k===0?LK.accent:'#fff',alignSelf:'stretch',width:76,display:'flex',alignItems:'center',justifyContent:'center'}}>{k+1}</span>
    <span style={{...F(),fontSize:l.name.length>16?38:46,color:'#fff',flex:1,padding:'10px 26px'}}>{l.name}</span><span style={{...F(),fontSize:48,color:LK.accent,padding:'0 30px'}}>{l.km}</span></div>,
  Under:()=>null,
  // sheet border + title block, like the corner of an engineer's drawing
  Frame:()=>{const f=useCurrentFrame();if(f>T.outro)return null;const o=clamp(f,90,115);const part=PARTS.find(p=>f<p[0])![1];const tb=o*(1-clamp(f,T.overview-10,T.overview));
    const cells=[META.show_plot===false?null:['قطعة رقم',String(META.plot)],['اللوحة',part],['المصدر','خريطة المدينة']].filter(Boolean) as string[][];
    return <><div style={{position:'absolute',inset:22,border:'4px solid rgba(255,255,255,0.9)',opacity:o}}/><div style={{position:'absolute',inset:36,border:'2px solid rgba(255,255,255,0.45)',opacity:o}}/>
      <div style={{position:'absolute',bottom:74,left:36,right:36,height:112,display:'flex',direction:'rtl',background:LK.paper,borderTop:'3px solid #fff',borderBottom:'3px solid #fff',opacity:tb}}>
        {cells.map(([h,v],k)=><div key={h} style={{flex:h==='اللوحة'?1.5:1,borderRight:k?'3px solid #fff':'none',padding:'6px 22px'}}><div style={{...F(LK.soft),fontSize:24,color:'#9fc2ee',lineHeight:1.3}}>{h}</div><div style={{...F(),fontSize:40,color:'#fff',lineHeight:1.3,whiteSpace:'nowrap'}}>{v}</div></div>)}</div></>;},
  // blank sheet: grid, axes and compass circle are drawn, then the city appears under them
  Opening:()=>{const f=useCurrentFrame();if(f>132)return null;const g=clamp(f,0,34,Easing.inOut(Easing.cubic)),c=clamp(f,14,62,Easing.inOut(Easing.cubic)),o=1-clamp(f,98,130),t=clamp(f,-8,8);
    return <AbsoluteFill style={{opacity:o}}><AbsoluteFill style={{background:'#103e7a',opacity:1-clamp(f,66,104)}}/>
      <svg width={1080} height={1920} style={{position:'absolute',inset:0}}>
        {Array.from({length:18},(_,k)=><line key={'v'+k} x1={k*60+30} x2={k*60+30} y1={0} y2={1920*clamp(g,k*0.02,0.6+k*0.02)} stroke="#6fa3dd" strokeOpacity={k%3?0.25:0.55} strokeWidth={2}/>)}
        {Array.from({length:32},(_,k)=><line key={'h'+k} y1={k*60+30} y2={k*60+30} x1={1080} x2={1080-1080*clamp(g,k*0.012,0.6+k*0.012)} stroke="#6fa3dd" strokeOpacity={k%3?0.25:0.55} strokeWidth={2}/>)}
        <circle cx={540} cy={960} r={400} fill="none" stroke="#fff" strokeWidth={5} strokeDasharray={2514} strokeDashoffset={2514*(1-c)} transform="rotate(-90 540 960)"/>
        <circle cx={540} cy={960} r={330} fill="none" stroke={LK.accent} strokeWidth={3} strokeDasharray="22 14" opacity={clamp(f,50,64)}/>
        <line x1={540-520*c} x2={540+520*c} y1={960} y2={960} stroke="#fff" strokeWidth={2} strokeDasharray="40 10 6 10"/><line y1={960-520*c} y2={960+520*c} x1={540} x2={540} stroke="#fff" strokeWidth={2} strokeDasharray="40 10 6 10"/></svg>
      <div style={{position:'absolute',top:830,width:'100%',textAlign:'center',direction:'rtl',opacity:t}}><span style={{...F(),fontSize:118,color:'#fff',background:'#103e7a',padding:'0 30px',lineHeight:1.5}}>مدينة السادات</span><br/>
        <span style={{...F(LK.soft),fontSize:46,color:LK.accent,background:'#103e7a',padding:'0 24px'}}>المخطط الهندسي للموقع</span></div></AbsoluteFill>;},
};

// ================= الكرتوني الملون: poster blocks =================
const COLS=['#ffd60a','#ff2e63','#2ec4ff','#7ce08a'];
const dots=(t:string)=>t.replace(/…/g,'..'); // Lalezar has no ellipsis letter
const Flat:Kit={
  Title:({a,b,text:t0,sub:s0,top=SAFE.title,size=104})=>{const text=dots(t0),sub=s0&&dots(s0);const f=useCurrentFrame();if(f<a||f>b)return null;const i=clamp(f,a,a+14,back(1.5)),j=clamp(f,a+7,a+20,back(1.6)),o=clamp(f,b-10,b,Easing.in(Easing.cubic));
    return <div style={{position:'absolute',top:top+38,width:'100%',direction:'rtl',transform:`translateX(${o*1150}px)`}}>
      <div style={{position:'relative',margin:'0 -30px',background:LK.accent2,padding:'14px 60px 8px',textAlign:'center',transform:`translateX(${(1-i)*-1150}px) rotate(-3deg)`,boxShadow:'0 12px 0 rgba(31,27,77,0.9)'}}>
        <div style={{...F(),fontSize:fit(text,size*1.28,14),lineHeight:1.2,color:LK.ink,whiteSpace:'nowrap'}}>{text}</div></div>
      {sub&&<div style={{display:'flex',justifyContent:'center',marginTop:22}}><div style={{...F(),fontSize:fit(sub,48,34),color:'#fff',background:LK.accent,padding:'6px 40px',borderRadius:50,transform:`scale(${j}) rotate(1.5deg)`,whiteSpace:'nowrap'}}>{sub}</div></div>}
    </div>;},
  Chip:({a,b,i,label,value,base=1220})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const t=clamp(f,a,a+13,back(2)),o=1-clamp(f,b-9,b,Easing.in(Easing.cubic));
    return <div style={{position:'absolute',top:base+i*134-10,width:'100%',display:'flex',justifyContent:'center',direction:'rtl',transform:`scale(${t*o}) rotate(${i%2?1.5:-1.5}deg)`}}>
      <div style={{display:'flex',alignItems:'stretch',borderRadius:30,overflow:'hidden',border:`7px solid ${LK.ink}`,boxShadow:`0 10px 0 ${LK.ink}`,background:'#fff'}}>
        <span style={{...F(),fontSize:46,color:LK.ink,background:COLS[(i+2)%4],padding:'14px 34px'}}>{label}</span><span style={{...F(),fontSize:value.length>14?50:68,lineHeight:1.2,color:LK.ink,padding:'12px 40px 4px',whiteSpace:'nowrap'}}>{value}</span></div></div>;},
  Svc:({i,l,dist})=>{const s=useSvc(i);if(!s.on)return null;const c=COLS[i%4],dark=c==='#ff2e63'?'#fff':LK.ink;const t=clamp(s.inn,0,1,back(1.4));
    return <div style={{position:'absolute',bottom:1920-SAFE.bottom+20,left:-20,right:-20,direction:'rtl',transform:`translateX(${(1-t)*(i%2?-1150:1150)+s.out*(i%2?1150:-1150)}px) rotate(${i%2?-2:2}deg)`}}>
      <div style={{background:c,padding:'26px 80px 22px',boxShadow:`0 14px 0 ${LK.ink}`,display:'flex',alignItems:'center',gap:30}}>
        <div style={{width:150,height:150,borderRadius:90,background:'#fff',border:`7px solid ${LK.ink}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,transform:`scale(${s.item(0)*0.3+0.7})`}}><Emoji t={l.icon} s={90}/></div>
        <div style={{flex:1,color:dark}}><div style={{...F(),fontSize:fit(l.name,64,15),lineHeight:1.15}}>{l.name}</div>
          <div style={{...F(),fontSize:104,lineHeight:1.05}}>{dist(s.cnt)}</div>
          {area(l)&&<div style={{...F(),fontSize:36,lineHeight:1.2}}>{area(l)}</div>}
          {l.items&&<div style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:8}}>{l.items.map((t:string,k:number)=><span key={k} style={{...F(),fontSize:32,color:LK.ink,background:'#fff',borderRadius:30,padding:'4px 20px',transform:`scale(${s.item(k)})`}}>{t}</span>)}</div>}
        </div></div></div>;},
  Row:({l,k,t})=>{const c=COLS[k%4];return <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',background:c,color:c==='#ff2e63'?'#fff':LK.ink,border:`6px solid ${LK.ink}`,borderRadius:50,padding:'8px 36px',opacity:Math.min(1,t*2),transform:`scale(${0.5+0.5*t})`}}>
    <span style={{display:'flex',alignItems:'center',gap:18}}><Emoji t={l.icon} s={48}/><span style={{...F(),fontSize:l.name.length>16?42:52}}>{l.name}</span></span><span style={{...F(),fontSize:58}}>{l.km}</span></div>;},
  Under:()=>null,Frame:()=>null,
  // colour panels with one big word each, then the map
  Opening:()=>{const f=useCurrentFrame();if(f>118)return null;const W=[['بتدوّر على','أرض؟'],['في مدينة','السادات؟'],['تعالى','نشوف!']];
    return <>{W.map((w,k)=>{const a=k*30-(k?0:20),e=k===2?92:(k+1)*30+12;if(f<a||f>e+24)return null;const inn=clamp(f,a,a+12,out3),ou=k===2?clamp(f,92,114,Easing.in(Easing.cubic)):0;const c=COLS[k===0?0:k],p=clamp(f,a+6,a+17,back(1.7));
      return <div key={k} style={{position:'absolute',inset:0,background:c,clipPath:k===2&&ou>0?`circle(${(1-ou)*115}% at 50% 50%)`:k%2?`inset(0 ${(1-inn)*100}% 0 0)`:`inset(${(1-inn)*100}% 0 0 0)`,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',direction:'rtl'}}>
        <div style={{...F(),fontSize:150,lineHeight:1.1,color:k===1?'#fff':LK.ink,transform:`translateY(${(1-p)*90}px) rotate(-4deg)`}}>{w[0]}</div>
        <div style={{...F(),fontSize:290,lineHeight:1.1,color:k===1?LK.accent2:k===2?'#fff':LK.accent,transform:`scale(${0.4+0.6*p}) rotate(-4deg)`,textShadow:`0 14px 0 ${LK.ink}`}}>{w[1]}</div></div>;})}</>;},
};
// ================= الواقعي: quiet glass over the picture, one warm accent, the number is the hero =================
const glass:React.CSSProperties={background:'rgba(14,20,32,0.52)',border:'1.5px solid rgba(255,255,255,0.26)',boxShadow:'0 18px 50px rgba(6,10,20,0.35), inset 0 1px 0 rgba(255,255,255,0.18)'};
const W0=(w:number):React.CSSProperties=>({fontFamily:'Cairo',fontWeight:w});const WARM='#ffcf86';
export const FILM:Pick<Kit,'Title'|'Chip'|'Svc'|'Row'>={
  Title:({a,b,text,sub,top=SAFE.title,size=104})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const o=1-clamp(f,b-14,b);const words=text.split(' ');
    return <div style={{position:'absolute',top,width:'100%',textAlign:'center',direction:'rtl',opacity:o}}>
      <div style={{...W0(900),fontSize:size,lineHeight:1.42,color:'#fff',textShadow:'0 2px 3px rgba(10,14,24,0.35), 0 8px 40px rgba(10,14,24,0.55)',display:'flex',justifyContent:'center',gap:size*0.24}}>
        {words.map((w,k)=>{const t=clamp(f,a+k*4,a+k*4+24,out3);return <span key={k} style={{display:'inline-block',clipPath:'inset(-60px -90px 0 -90px)',whiteSpace:'nowrap'}}><span style={{display:'inline-block',transform:`translateY(${(1-t)*105}%)`}}>{w}</span></span>;})}</div>
      {sub&&<div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:22,marginTop:-2,opacity:clamp(f,a+12,a+30)}}>
        {[0,1].map(k=><React.Fragment key={k}>{k===1&&<span style={{...W0(700),fontSize:44,color:'#fff',textShadow:'0 2px 14px rgba(10,14,24,0.75)'}}>{sub}</span>}<span style={{width:Math.max(0,Math.min(110,(900-sub.length*21)/2))*clamp(f,a+12,a+38,out3),height:3,background:WARM,borderRadius:2}}/></React.Fragment>)}</div>}
    </div>;},
  Chip:({a,b,i,label,value,base=1220})=>{const f=useCurrentFrame();if(f<a||f>b)return null;const t=clamp(f,a,a+22,out3),o=1-clamp(f,b-12,b);
    return <div style={{position:'absolute',top:base+i*118,left:0,right:0,display:'flex',justifyContent:'center',direction:'rtl',opacity:t*o,transform:`translateY(${(1-t)*34}px)`}}>
      <div style={{...glass,borderRadius:26,display:'flex',alignItems:'center',gap:24,padding:'10px 40px 12px',maxWidth:980}}>
        <span style={{...W0(700),fontSize:38,color:'rgba(255,255,255,0.78)',whiteSpace:'nowrap'}}>{label}</span><span style={{width:2,height:44,background:WARM,opacity:0.9}}/><span style={{...W0(900),fontSize:value.length>22?42:value.length>14?46:56,lineHeight:1.45,color:'#fff',whiteSpace:'nowrap'}}>{value}</span></div></div>;},
  Svc:({i,l,dist})=>{const s=useSvc(i);if(!s.on)return null;
    return <div style={{position:'absolute',bottom:1920-SAFE.bottom,left:64,right:64,direction:'rtl',opacity:s.inn*(1-s.out),transform:`translateY(${(1-s.inn)*60}px)`}}>
      <div style={{...glass,borderRadius:38,display:'flex',alignItems:'center',gap:30,padding:'26px 40px'}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:'flex',alignItems:'center',gap:18}}><Emoji t={l.icon} s={58}/><span style={{...W0(900),fontSize:fit(l.name,58,16),color:'#fff',lineHeight:1.3}}>{l.name}</span></div>
          {area(l)&&<div style={{...W0(700),fontSize:34,color:'rgba(255,255,255,0.78)',marginTop:4}}>{area(l)}</div>}
          {l.items&&<div style={{display:'flex',flexWrap:'wrap',gap:'2px 20px',marginTop:8}}>{l.items.map((t:string,k:number)=><span key={k} style={{...W0(700),fontSize:32,color:'rgba(255,255,255,0.88)',opacity:s.item(k)}}><span style={{color:WARM}}>•</span> {t}</span>)}</div>}
        </div>
        <div style={{borderRight:'2px solid rgba(255,255,255,0.22)',paddingRight:32,textAlign:'center'}}>
          <div style={{...W0(900),fontSize:88,lineHeight:1.15,color:WARM,whiteSpace:'nowrap'}}>{dist(s.cnt)}</div><div style={{...W0(700),fontSize:32,color:'rgba(255,255,255,0.78)'}}>من القطعة</div></div>
      </div></div>;},
  Row:({l,k,t})=><div style={{...glass,borderRadius:26,display:'flex',alignItems:'center',justifyContent:'space-between',padding:'9px 36px 11px',borderColor:k===0?'rgba(255,207,134,0.75)':'rgba(255,255,255,0.22)',opacity:Math.min(1,t),transform:`translateY(${(1-Math.min(1,t))*36}px)`}}>
    <span style={{display:'flex',alignItems:'center',gap:18}}><Emoji t={l.icon} s={46}/><span style={{...W0(900),fontSize:l.name.length>16?40:47,color:'#fff'}}>{l.name}</span></span><span style={{...W0(900),fontSize:52,color:WARM,whiteSpace:'nowrap'}}>{l.km}</span></div>,
};
export const KIT:Kit|null=LK.id==='model'?Model:LK.id==='blueprint'?Blueprint:LK.id==='flat'?Flat:null;
