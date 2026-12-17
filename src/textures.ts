import * as THREE from 'three';
function canvas(w:number,h:number){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
export function radialTexture(inner='rgba(255,255,255,1)', outer='rgba(255,255,255,0)'){
  const c=canvas(128,128);const g=c.getContext('2d')!;const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,inner);gr.addColorStop(1,outer);g.fillStyle=gr;g.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c);return t;
}
// Label sprite (screen-sized). Returns texture + aspect.
export function labelTexture(opts:{title:string;sub?:string;icon?:string;accent?:string;big?:boolean}){
  const H=opts.sub?300:200;const mc=canvas(10,10).getContext('2d')!;mc.font=`900 ${opts.big?110:92}px Cairo`;let tw=mc.measureText(opts.title).width;if(opts.sub){mc.font='700 78px Cairo';tw=Math.max(tw,mc.measureText(opts.sub).width);}
  const W=Math.ceil(tw+100+(opts.icon?150:0));const c=canvas(W,H);const g=c.getContext('2d')!;
  const acc=opts.accent||'#ffc83d';
  const r=40;g.beginPath();g.roundRect(10,10,W-20,H-20,r);g.fillStyle='rgba(8,14,28,0.82)';g.fill();g.lineWidth=6;g.strokeStyle=acc;g.stroke();
  g.direction='rtl';g.textAlign='right';g.fillStyle='#ffffff';
  let x=W-50; if(opts.icon){g.font='110px "Noto Color Emoji"';g.textAlign='center';g.fillText(opts.icon,W-110,opts.sub?190:140);g.textAlign='right';x=W-200;}
  g.font=`900 ${opts.big?110:92}px Cairo`;g.fillText(opts.title,x,opts.sub?135:140);
  if(opts.sub){g.font='700 78px Cairo';g.fillStyle=acc;g.fillText(opts.sub,x,245);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return {tex:t,aspect:W/H};
}
export function pinTexture(text:string){
  const W=300,H=400;const c=canvas(W,H);const g=c.getContext('2d')!;
  g.fillStyle='#e8242f';g.beginPath();g.arc(150,140,120,Math.PI*0.82,Math.PI*0.18);g.lineTo(150,390);g.closePath();g.fill();
  g.lineWidth=10;g.strokeStyle='#fff';g.stroke();
  g.fillStyle='#fff';if(text){g.font='900 120px Cairo';g.textAlign='center';g.fillText(text,150,180);}else{g.beginPath();g.arc(150,140,46,0,Math.PI*2);g.fill();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return {tex:t,aspect:W/H};
}
