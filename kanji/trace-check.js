'use strict';
// All coordinates are normalized to the writing area (0–100), not screen pixels.
const TraceCheck=(()=>{
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 const length=p=>p.slice(1).reduce((s,x,i)=>s+d(x,p[i]),0);
 function clean(p){
  if(!Array.isArray(p)||p.length<2||p.some(x=>!valid(x)))return [];
  const out=[p[0]];for(let i=1;i<p.length-1;i++)if(d(out.at(-1),p[i])>=.45)out.push(p[i]);if(d(out.at(-1),p.at(-1))>=.15)out.push(p.at(-1));return out
 }
 function samples(p,n){
  const total=length(p);if(!total||p.length<2)return [];
  const result=[p[0]],step=total/(n-1);let i=1,spent=0;
  for(let j=1;j<n-1;j++){const want=step*j;while(i<p.length-1&&spent+d(p[i-1],p[i])<want){spent+=d(p[i-1],p[i]);i++}const a=p[i-1],b=p[i],l=d(a,b),t=l?clamp((want-spent)/l,0,1):0;result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
  result.push(p.at(-1));return result
 }
 function distanceToLine(p,line){
  let best=Infinity;
  for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy))}return best
 }
 function assess(raw,model,level="hard"){
  const tolerance=level==="easy"?1.7:level==="normal"?1.40:1;
  const p=clean(raw),m=clean(model);if(p.length<2||m.length<2)return {ok:false,reason:'short'};
  const L=length(m),P=length(p);if(!L||P<Math.max(2,L*.52))return {ok:false,reason:'short'};
  if(P>L*1.85)return {ok:false,reason:'long'};
  const endTol=clamp(L*.30,4.8,11)*tolerance,tol=clamp(3.2+L*.18,5,12)*tolerance;
  const ds=d(p[0],m[0]),de=d(p.at(-1),m.at(-1));
  // Reject reversal even for small strokes with nearby endpoints.
  const ex=m.at(-1)[0]-m[0][0],ey=m.at(-1)[1]-m[0][1],px=p.at(-1)[0]-p[0][0],py=p.at(-1)[1]-p[0][1];
  const chord=Math.hypot(ex,ey);
  if(chord/L>=.33&&(px*ex+py*ey)/chord<chord*.32)return {ok:false,reason:'direction'};
  if(ds>endTol)return {ok:false,reason:'start'};
  if(de>endTol)return {ok:false,reason:'end'};
  const n=clamp(Math.ceil(L/2.6),12,40),a=samples(p,n),b=samples(m,n);
  // Compare in drawing order; a similar-looking backward or scrambled path fails.
  const es=a.map((x,i)=>d(x,b[i])),mean=es.reduce((s,x)=>s+x,0)/n,sorted=[...es].sort((x,y)=>x-y);
  // In child-friendly modes a few excursions beyond the guide are not mistakes.
  // Direction, endpoints, length and competing strokes are still checked above/below.
  const fraction=level==='easy'?.80:level==='normal'?.85:.90;
  const q=sorted[Math.floor((n-1)*fraction)];
  const retained=sorted.slice(0,Math.max(1,Math.ceil(n*fraction)));
  const coreMean=retained.reduce((s,x)=>s+x,0)/retained.length;
  if((level==='hard'?mean:coreMean)>tol*.82||q>tol*1.12||(level==='hard'&&Math.max(...es)>tol*1.6))return {ok:false,reason:'shape'};
  // Inspect the entire line in both directions (including corners and sparse events).
  const percentile=values=>{const sorted=values.sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)*(level==='hard'?1:level==='easy'?.82:.88))]};
  const fromUser=percentile(a.map(x=>distanceToLine(x,m)).concat(level==='hard'?p.map(x=>distanceToLine(x,m)):[]));
  const fromModel=percentile(b.map(x=>distanceToLine(x,p)).concat(level==='hard'?m.map(x=>distanceToLine(x,p)):[]));
  if(fromUser>tol*1.30||fromModel>tol*1.30)return {ok:false,reason:'shape'};
  return {ok:true,reason:'ok',score:mean+(ds+de)*.22+Math.abs(P/L-1)*2}
 }
 function check(raw,model,others=[],level="hard"){
  // A wrong neighboring stroke is rejected when it clearly fits a different stroke better.
  const r=assess(raw,model,level);if(!r.ok)return r;
  for(const other of others){if(other===model)continue;const alt=assess(raw,other,level);if(alt.ok&&alt.score+Math.max(1.0,r.score*.16)<r.score)return {ok:false,reason:'order'}}
  return r
 }
 return Object.freeze({check,assess,length,samples});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TraceCheck;
