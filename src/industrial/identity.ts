// AQO INDUSTRIAL — PRECISION IN MOTION. Colours, type and measures of the style. Nothing else in the style writes a colour of its own.
export const C={graphite:'#202A32',steel:'#46545D',concrete:'#A8ADB0',sand:'#D4C8B5',amber:'#D49A43',white:'#F4F1EB',ink:'#141B21'};
export const FONT={title:'Changa',text:'Cairo'}; // both already in the project
export const GLASS={background:'linear-gradient(180deg,rgba(32,42,50,0.74),rgba(20,27,33,0.82))',border:'1.5px solid rgba(212,200,181,0.20)'};
export const LIGHT_TEXT_SHADOW='0 2px 14px rgba(12,17,21,0.55), 0 0 2px rgba(12,17,21,0.45)';
// 5700 -> 5,700 ; 12.5 stays 12.5
export const num=(v:number,d=0)=>{const s=(+v).toFixed(d).replace(/\.0+$/,'');const [a,b]=s.split('.');return a.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(b?'.'+b:'');};
