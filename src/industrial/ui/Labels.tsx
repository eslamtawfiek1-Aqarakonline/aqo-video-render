// The number of a measured line stands on the line itself: its point in the 3D world is followed on the picture and written as real text.
import React from 'react';
import {C, FONT, num} from '../identity';
import {DIMS, dimAt} from '../stage/Marks';
import {ROUTE} from '../../auto/mapAuto';
import {SC, sceneAt} from '../film';
import {project, seg} from '../stage/camera';
import type {Pose} from '../../auto/engine/fit';
const Tag:React.FC<{x:number;y:number;o:number;text:string;strong?:boolean}>=({x,y,o,text,strong})=><div style={{position:'absolute',left:Math.min(1080-66-text.length*11-24,Math.max(66+text.length*11+24,x)),top:y,transform:`translate(-50%,-50%) scale(${0.92+0.08*o})`,opacity:o,direction:'rtl',whiteSpace:'nowrap',padding:strong?'6px 24px 8px':'2px 18px 4px',borderRadius:12,background:'rgba(24,32,39,0.86)',borderBottom:`4px solid ${C.amber}`,fontFamily:FONT.title,fontWeight:700,fontSize:strong?44:36,lineHeight:1.35,color:C.white}}>{text}</div>;
export const Labels:React.FC<{f:number;cam:Pose}>=({f,cam})=>{const i=sceneAt(f),s=SC[i],T:React.ReactNode[]=[];const used:{x:number;y:number}[]=[];
  for(const d of DIMS)if(d.scene===i){const o=dimAt(d,f-8);if(o<0.02)continue;const a=project(cam,d.a),b=project(cam,d.b);if(a.z<1||b.z<1)continue;let x=(a.x+b.x)/2,y=(a.y+b.y)/2;for(const u of used)if(Math.abs(u.x-x)<190&&Math.abs(u.y-y)<64)y=u.y+(y>=u.y?66:-66);used.push({x,y});T.push(<Tag key={d.k} x={x} y={y} o={o} text={d.text} strong/>);}
  if(s.id==='access'&&ROUTE.length>1){const o=seg(f,s.at+s.len*0.55,s.at+s.len*0.68)*(1-seg(f,s.at+s.len-12,s.at+s.len)),e=ROUTE[ROUTE.length-1],q=project(cam,[e[0],2,e[1]]);if(o>0.02&&q.z>1&&q.y>520&&q.y<1500)T.push(<Tag key="way" x={q.x} y={q.y-56} o={o} text={s.from||'الطريق الرئيسي'}/>);}
  if(s.id==='route'&&ROUTE.length>1){const e=ROUTE[ROUTE.length-1],q=project(cam,[e[0],2,e[1]]),o=seg(f,s.at+10,s.at+24)*(1-seg(q.y,1330,1420));if(o>0.02&&q.z>1&&q.y>560&&q.y<1500)T.push(<Tag key="way" x={q.x} y={q.y-64} o={o} text={s.from||'الطريق الرئيسي'} strong/>);}
  void num;return <>{T}</>;};
