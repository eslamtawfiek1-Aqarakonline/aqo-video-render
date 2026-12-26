// The request form of the industrial line as one page, made from fields.mjs, so the form and the film never disagree about a field.
//   node scripts/industrial/form.mjs [out.html]     beside the form it shows live which scenes the director would make from the answers
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const lib = execFileSync('npx', ['esbuild', '--bundle', '--format=iife', '--global-name=AQO', '--charset=utf8', '--log-level=error', '--loader=js'], {encoding: 'utf8', input: "export * from './scripts/industrial/fields.mjs'; export {direct} from './scripts/industrial/director.mjs';"});
fs.writeFileSync(process.argv[2] || 'out/industrial-form.html', `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>نموذج الوحدات الصناعية</title>
<meta name="claude:search" content="نموذج طلب فيديو لوحدة صناعية: أرض أو مصنع أو هنجر أو مخزن أو ورشة أو وحدة إدارية. الأسئلة بتتغير حسب النوع، وجنبها مشاهد الفيديو اللي هتطلع من البيانات المكتوبة. Industrial property video request form with a live scene list.">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;700&family=Changa:wght@600;700&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#efeae1,#161d23);--card:light-dark(#fff,#202a32);--ink:light-dark(#1b242b,#f1ede5);--soft:light-dark(#54626b,#a8b2b8);--line:light-dark(#cfc7b8,#3b4953);--amber:#d49a43;--field:light-dark(#f7f4ee,#18212a)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:500 16px/1.6 Cairo,Tahoma,sans-serif;overflow-x:clip}
h1,h2,.scene b,output{font-family:Changa,Cairo,sans-serif}
header{background:#202a32;color:#f4f1eb;padding:28px max(5vw,16px) 0}header h1{font-size:clamp(30px,5vw,46px);line-height:1.15;margin:0 0 4px}header p{margin:0 0 20px;color:#c3cacd;max-width:60ch}
#types{display:flex;gap:8px;overflow-x:auto;padding-bottom:18px;scrollbar-width:thin}
#types button{flex:none;width:118px;background:#2c3942;border:2px solid transparent;border-radius:12px;color:#f4f1eb;font:700 14px/1.3 Cairo,sans-serif;padding:10px 6px;cursor:pointer}#types svg{display:block;margin:0 auto 6px;width:70px;height:44px}
#types button[aria-pressed=true]{background:#d49a43;color:#141b21}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,360px);gap:28px;padding:26px max(5vw,16px) 60px;max-width:1240px;margin:auto;align-items:start}
section{margin-bottom:22px}h2{font-size:22px;line-height:1.3;margin:0 0 10px;padding-bottom:6px;border-bottom:2px solid var(--line)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px 16px}label{display:block;font-weight:700;font-size:15px}label small{font-weight:500;color:var(--soft);font-size:13px;display:block;line-height:1.4}
.in{display:flex;align-items:center;border:1.5px solid var(--line);border-radius:10px;background:var(--field);margin-top:4px}.in:focus-within{border-color:var(--amber);outline:2px solid var(--amber)}
input,select,textarea{width:100%;min-height:44px;border:0;background:none;color:inherit;font:500 16px/1.4 Cairo,sans-serif;padding:8px 12px;outline:0}select option{background:var(--card);color:var(--ink)}.in i{font-style:normal;padding-inline-end:12px;color:var(--soft);white-space:nowrap;font-size:14px}
input[type=file]{font-size:14px;padding:10px}.must{color:#b5651d}
aside{position:sticky;top:16px;background:#202a32;color:#f4f1eb;border-radius:16px;padding:18px}aside h2{border-color:#46545d}output{display:block;font-size:19px;line-height:1.4;margin-bottom:10px}
.scene{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:7px 0;border-bottom:1px solid #35434d}.scene b{font-size:17px;line-height:1.35}.scene span{color:#d4c8b5;font-size:14px}.scene em{grid-column:1/-1;font-style:normal;font-size:13px;color:#a8adb0;line-height:1.45}
#why{margin:12px 0 0;padding:0;list-style:none;font-size:14px;color:#e8c78f}#why li{padding:3px 0}
.bot{background:var(--card);border-radius:14px;padding:16px}.bot output{margin:8px 0 0;font-size:17px}
@media(max-width:820px){main{grid-template-columns:minmax(0,1fr)}aside{position:static}}
</style></head><body>
<header><h1>نموذج الوحدات الصناعية</h1><p>اختار نوع الوحدة والأسئلة هتتغير على حسبها. الخانة الفاضية أو «مش متأكد» مش بتظهر في الفيديو. البيانات المكتوبة هنا مثال تجريبي.</p><div id="types" role="group" aria-label="نوع الوحدة"></div></header>
<main><form id="f" autocomplete="off"></form><div><aside aria-live="polite"><h2>الفيديو اللي هيطلع</h2><output id="sum"></output><div id="list"></div><ul id="why"></ul></aside>
<div class="bot" style="margin-top:18px"><label for="bot">جرّب كلام البوت<small>اكتب زي ما هتكتب في تليجرام</small></label><div class="in"><input id="bot" value="فيديو صناعى لمخزن فى السادات"></div><output id="ans"></output></div></div></main>
<script>
${lib.replace(/<\/script/g, '<\\/script')}
</script>
<script>{
const $=(i)=>document.getElementById(i),esc=(s)=>String(s??'').replace(/[&<>"']/g,(c)=>'&#'+c.charCodeAt(0)+';');
const P={land:'<path d="M8 30 34 16 62 28 36 42z" stroke-dasharray="4 3"/>',factory:'<path d="M6 40V20l14-8v8l14-8v8l14-8v28z"/><path d="M52 40V8h7v32M4 40h62"/>',hangar:'<path d="M8 40V22L35 10l27 12v18z"/><path d="M26 40V26h18v14M4 40h62"/>',warehouse:'<path d="M5 40V18l30-7 30 7v22z"/><path d="M12 40V27h11v13M29 40V27h11v13M46 40V27h11v13"/>',unit:'<path d="M14 40V16h42v24zM22 40V25h15v15M43 24h8v6h-8z"/>',workshop:'<path d="M16 40V18h38v22zM16 18l4-6h30l4 6M24 40V25h22v15M24 30h22M24 35h22"/>',office:'<path d="M18 40V8h34v32zM24 14h22M24 21h22M24 28h22M31 40v-7h8v7"/>',mixed:'<path d="M5 40V22l15-7 15 7v18M35 40V10h28v30zM41 17h16M41 24h16M41 31h16M14 40V29h12v11"/>'};
const SAMPLE={place:'المنطقة الصناعية، مدينة السادات',land_area:'5000',land_front:'50',land_depth:'100',street:'20',built_area:'2200',width:'36',depth:'60',eave:'8',ridge:'10.5',structure:'حديد (جمالون)',floor:'إيبوكسي',power:'400',truck:'نعم',gates:'2',use:'صناعات غذائية'};
const NAME={site:'المكان من فوق',around:'المحيط',boundary:'حدود الأرض بالأبعاد',structure:'الهيكل المعدني',facade:'الواجهة',dimensions:'المقاسات على المبنى',interior:'الدخول من الباب للعنبر',photo:'صور حقيقية',details:'تفاصيل عن قرب',access:'الوصول والتحميل',specs:'المرافق والتجهيز',hero:'اللقطة الختامية'};
const VIEW={photos_out:'exterior',photos_in:'interior',photos_detail:'detail',photos_land:'land'};
let type='factory',A={...SAMPLE},N={};
const site=()=>({meta:{industrial:{area_map:+(parseFloat(AQO.fold(A.land_area))||2000),front:parseFloat(AQO.fold(A.land_front))||40,depth:parseFloat(AQO.fold(A.land_depth))||50,rect:1,side:A.front_side||'بحرية',street:20,open_sides:/نعم/.test(A.corner||'')?[1,2]:[1],big_near:0,way:{m:400,on:false}}}});
function show(){const photos=Object.entries(N).flatMap(([k,n])=>VIEW[k]?Array.from({length:n},()=>({kind:VIEW[k],ok:true})):[]);const planned=(N.plan||A.model)&&type!=='land';const w=parseFloat(AQO.fold(A.width))||0,d=parseFloat(AQO.fold(A.depth))||0,e=parseFloat(AQO.fold(A.eave))||0;
  const building=planned&&w&&d&&e?{source:'مخطط',interior:true,gates:[],volumes:[{x:0,z:0,w,d,eave:e,structure:/خرسان/.test(A.structure||'')?'concrete':'steel',openings:[{side:'front',kind:'roller',main:true}]}]}:null;const tier=/^(\\w+)/.exec(A.tier||'')?.[1]?.toLowerCase();
  const r=AQO.direct({type,name:AQO.TYPES[type].ar,place:A.place,facts:A,building,tier},site(),photos),LV=['','المكان والحدود بس','المكان + المبنى','فيه صور حقيقية','بيانات كاملة'];
  $('sum').textContent=Math.round(r.film.end/30)+' ثانية، '+r.film.scenes.length+' مشاهد. المستوى '+r.level+' من 4: '+LV[r.level];
  $('list').innerHTML=r.film.scenes.map((s)=>'<div class="scene"><b>'+esc(NAME[s.id])+'</b><span>'+(s.len/30).toFixed(1)+' ث</span>'+(s.metrics?.length?'<em>'+esc(s.metrics.map((m)=>m.label+' '+(typeof m.v==='number'?m.v.toLocaleString('en'):m.v)+(m.unit?' '+m.unit:'')).join('، '))+'</em>':'')+'</div>').join('');
  $('why').innerHTML=r.notes.map((n)=>'<li>'+esc(n)+'</li>').join('');}
function draw(){$('types').innerHTML=Object.entries(AQO.TYPES).map(([k,v])=>'<button type="button" data-t="'+k+'" aria-pressed="'+(k===type)+'"><svg viewBox="0 0 70 44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round">'+P[k]+'</svg>'+esc(v.ar)+'</button>').join('');const F=AQO.fieldsOf(type);
  $('f').innerHTML=Object.entries(AQO.GROUPS).map(([g,t])=>{const L=F.filter((f)=>f.group===g);return L.length?'<section><h2>'+esc(t)+'</h2><div class="grid">'+L.map((f)=>{const v=esc(A[f.k]||''),id='a-'+f.k;return '<label for="'+id+'">'+esc(f.ar)+(f.must?' <span class="must">مطلوب</span>':'')+(f.hint?'<small>'+esc(f.hint)+'</small>':'')+'<span class="in">'+(f.kind==='choice'?'<select id="'+id+'" data-k="'+f.k+'"><option value="">مش متأكد</option>'+f.options.map((o)=>'<option'+(A[f.k]===o?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select>':f.kind==='photos'?'<input type="file" accept="image/*" multiple id="'+id+'" data-k="'+f.k+'">':'<input id="'+id+'" data-k="'+f.k+'" value="'+v+'"'+(f.kind==='number'?' inputmode="decimal"':'')+'>')+(f.unit?'<i>'+esc(f.unit)+'</i>':'')+'</span></label>';}).join('')+'</div></section>':'';}).join('');show();}
$('types').addEventListener('click',(e)=>{const b=e.target.closest('button');if(b){type=b.dataset.t;N={};draw();}});
$('f').addEventListener('input',(e)=>{const k=e.target.dataset.k;if(!k)return;if(e.target.type==='file')N[k]=e.target.files.length;else A[k]=e.target.value;show();});$('f').addEventListener('submit',(e)=>e.preventDefault());
const bot=()=>{const r=AQO.askedIndustrial($('bot').value);$('ans').textContent=!r?'فيديو أراضي عادي زي دلوقتي':r.type?'خط صناعي، النوع: '+AQO.TYPES[r.type].ar:'خط صناعي، والبوت هيسأل عن النوع';};$('bot').addEventListener('input',bot);
window.claude?.hot?.snapshot(()=>({type,A,q:$('bot').value}));const start=(d)=>{if(d?.type){type=d.type;A=d.A;$('bot').value=d.q;}draw();bot();};window.claude?.hot?.ready?window.claude.hot.ready(start):start({});
}</script></body></html>`);
