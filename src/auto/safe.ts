// Screen areas (1080x1920) that Reels / TikTok / Shorts do not cover with their own buttons and captions.
// Every title, card and list of the video is placed from these numbers: change them here, never in a component.
export const SAFE={
  row:128,      // compass and logo row
  title:236,    // first title line
  bottom:1572,  // nothing important below this line
  note:318,     // the small map-source / «للتوضيح» line, measured from the bottom edge
};
// a column of n rows that must end at SAFE.bottom and never start above `top`: smaller rows when there are many
export function fitRows(n:number,rowH:number,gap:number,top:number){
  const natural=Math.max(1,n*rowH+Math.max(0,n-1)*gap);const scale=Math.min(1,(SAFE.bottom-top)/natural);
  return {scale,top:SAFE.bottom-natural*scale};
}
// height of wrapped chips (rough text widths): used to scale the block into the space it has
export function chipRows(items:{len:number;font:number}[],width:number,pad:number,gap:number){
  let x=0,rows=0,h=0,rowH=0;
  for(const it of items){const w=Math.min(width,it.len*it.font*0.5+pad);const ih=it.font*1.35+30;
    if(rows===0||x+gap+w>width){h+=rowH+(rows?gap:0);rows++;x=w;rowH=ih;}else{x+=gap+w;rowH=Math.max(rowH,ih);}}
  return h+rowH;
}
