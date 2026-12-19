// Both paths start from their own input. No published checkpoint is read by the cumulative branch.
function series19(input,game,version,config,p,prepared,api){
 const {common,old,base,matchEvidence,fixed}=api;
 const {skillPoints,encodePoints}=fixed.scale(api,p.tail);
 const {opening,samples}=prepared,ed=common.editions,tables={},day=86400000;
 const end=e=>common.endOf((input.additionalReleases?.[e]?.bounds??common.dates[e])[1]);
 function save(e,rows,matches,incoming,carry){
  const labels=old.divisionsFor(input,game,e,config.divisions,true);
  rows.sort((a,b)=>b.level-a.level||a.name.localeCompare(b.name));
  rows.forEach((r,i)=>{r.rank=i+1;r.division=labels[r.name]??null});
  const players=config.correction?.[e]?base.divisionCorrection(rows.map(r=>({...r})),labels):rows;
  tables[e]={players,model:version,matches,unrated:[],divisionCorrection:!!config.correction?.[e],
   pointsTotal:players.reduce((s,r)=>s+r.points,0),scaleFactor:1};
  if(p.forecast){
   const engine=typeof module==='object'?require('./forecast19'):DuelForecast19;
   const history=engine.history(samples,ed,input.additionalReleases,e);
   Object.defineProperty(tables[e],'forecast',{value:engine.build(history,incoming,end(e),p.forecast,rows)});
  }
  Object.defineProperties(tables[e],{incoming:{value:incoming},carry:{value:carry}});
 }
 const first=opening.players.map(r=>{
  if(p.opening&&Object.hasOwn(p.opening,r.name))r={...r,points:p.opening[r.name]};
  return {...r,x:encodePoints(r.points),skillX:encodePoints(r.points),raw:encodePoints(r.points),
  level:r.points,skillLevel:r.points,edition:'pre',formAdjustment:0};});
 save('pre',first,opening.matches,new Map(),new Map(first.map(r=>[r.name,r])));
 function recent(rows,older,days){
  const a=new Map(rows);
  for(const [n,r] of older)if(!a.has(n)){
   const level=r.level*(1-.06*(1-common.recency(days,p.halfLife)));
   a.set(n,{...r,x:encodePoints(level),level,points:Math.round(level),prestigeDiscount:r.points-Math.round(level),prestigeGapDays:days});
  }
  return a;
 }
 function step(pairs,incoming,e,from){
  const block=fixed.compile(matchEvidence(pairs,p),end(e));
  block.elapsed=(end(e)-end(from))/day;
  const cutoff=input.additionalReleases?.[e]?.overlap;
  if(p.fixed.extendSupport&&cutoff){block.cutoffTime=end(cutoff);block.cutoffAge=(end(e)-block.cutoffTime)/day;}
  const result=fixed.solve(block,incoming,p.fixed);
  for(const [name,r] of result){
   const level=skillPoints(r.x);
   Object.assign(r,{name,level,edition:e,points:Math.round(level),skillX:r.x,skillLevel:level,raw:r.x,formAdjustment:0,
    performance:skillPoints(r.perf),prestige:Math.round(skillPoints(r.start)),prestigeEdition:incoming.get(name)?.edition,
    prestigeKind:incoming.has(name)?'carried':'estimated',prestigeDiscount:incoming.get(name)?.prestigeDiscount,
    prestigeGapDays:incoming.get(name)?.prestigeGapDays});
  }
  return result;
 }
 for(const e of [...ed.slice(1),...Object.keys(input.additionalReleases??{})]){
  const extra=input.additionalReleases?.[e],sample=samples[e],source=extra?.prestige??ed[ed.indexOf(e)-1];
  const oldKey=ed[ed.indexOf(source)-1],prior=tables[source].carry;
  const incoming=oldKey?recent(prior,tables[oldKey].carry,end(source)/day-end(oldKey)/day):new Map(prior);
  const raw=fixed.resolve(sample,old);
  const pairs=p.unifiedMaps?raw.map(e=>common.formats.unified(e,p.unifiedMaps)):raw;
  // The cumulative release is a single estimate of the entire window.
  const rows=step(raw,incoming,e,source);
  if((extra&&!extra.overlap)||e==='december')for(const [n,r] of prior)if(!rows.has(n)){
   rows.set(n,{name:n,x:r.x,raw:r.x,skillX:r.x,level:r.level,points:r.points,skillLevel:r.level,edition:e,
    provisional:r.provisional,performance:null,confidence:0,formAdjustment:0,prestige:r.points,prestigeEdition:r.edition,prestigeKind:'carried'});
  }
  for(const [n,r] of rows){
   const opponents=pairs.filter(x=>!x.dq&&(x.name===n||x.opponent===n));
   const average=get=>opponents.reduce((sum,x)=>sum+get(x),0)/opponents.length;
   if(opponents.length){
    const mass=opponents.reduce((s,x)=>s+x.weight,0);
    r.resultScore=100*opponents.reduce((s,x)=>s+x.weight*(x.name===n?x.actual:1-x.actual),0)/mass;
    r.opposition=average(x=>rows.get(x.name===n?x.opponent:x.name)?.level??0);
    r.mapScore=100*average(x=>x.mw);
    r.formatScore=100*average(x=>x.fw);
    r.recency=average(x=>common.recency((end(e)-x.t)/day,p.fixed.life));
   }
   const stats=[...(sample.stats.get(n)?.values()??[])],played=stats.filter(x=>x.played),carry=e==='december'?prior.get(n):null;
   const count=(...keys)=>stats.filter(x=>keys.includes(x.result)).length;
   Object.assign(r,{maps:played.length+(carry?.maps??0),ownMaps:played.length,days:new Set(played.map(x=>Math.floor((x.t+7200000)/day))).size,
    wins:count('win')+(carry?.wins??0),draws:count('draw','tie')+(carry?.draws??0),losses:count('loss','lose')+(carry?.losses??0),
    technical:stats.length-played.length,scoredDQ:sample.administrative?.get(n)??0});
  }
  save(e,[...rows.values()],sample.matches,incoming,new Map([...rows].filter(([,r])=>r.ownMaps)));
 }
 return tables;
}
if(typeof module==='object')module.exports=series19;
