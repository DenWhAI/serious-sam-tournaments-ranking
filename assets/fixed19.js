// Fixed coordinate system. Prepared comparisons contain no player-specific parameters.
const Fixed19=(()=>{
// Context for interpreting score margins. All inputs are available before the
// observed frag share is used. No identities, absolute dates or period keys.
function scheduleFeatures(block,known,base,mass,compact,smooth){
 const lists=block.names.map(()=>[]);
 for(const e of block.edges){
  lists[e.i].push([e,e.j,e.wi,e.a]);
  if(!e.unilateral)lists[e.j].push([e,e.i,e.wj,e.b]);
 }
 const tanh=Math.tanh;
 return lists.map((rows,i)=>{
  if(!rows.length)return [];
  const avg=fn=>rows.reduce((s,[e,j,w])=>s+w*fn(e,j),0)/Math.max(1e-12,mass[i]);
  const count=idx=>{
   if(!smooth)return new Set(rows.map(r=>r[idx])).size;
   const totals=new Map();
   for(const r of rows)totals.set(r[idx],(totals.get(r[idx])??0)+r[2]);
   return .5+[...totals.values()].reduce((s,w)=>s-Math.expm1(-3*w),0);
  };
  const days=count(3),rivals=count(1);
  const volume=smooth?.5+rows.reduce((s,r)=>s-Math.expm1(-3*r[2]),0):rows.length;
  const gap=j=>base[j]-base[i], age=e=>Math.log1p(e.age/30),len=e=>Math.log((e.n+4)/24);
  const opp=avg((e,j)=>tanh(base[j])),meanAge=avg(age);
  const v=[1,tanh(base[i]),opp,avg((e,j)=>tanh(gap(j))),avg((e,j)=>tanh(Math.abs(gap(j))))-.5,
   avg((e,j)=>tanh(base[j])**2)-opp**2,avg((e,j)=>1-known[j]),1-known[i],
   tanh(Math.log(days/3)),tanh(Math.log(rivals/3)),tanh(Math.log(volume/days/2)),
   tanh(Math.log(1+mass[i])-.6),tanh(meanAge-.45),avg(e=>tanh(len(e))),
   avg(e=>tanh(len(e))**2),avg(e=>tanh(Math.log(e.w*2))),avg(e=>+(e.type===0))-.5,
   avg(e=>+(e.type===1)),avg(e=>+(e.type===2)),avg(e=>+(e.type===3)),avg(e=>+(e.type===4)),
   avg(e=>tanh(age(e)-meanAge)**2),avg((e,j)=>tanh(age(e)-meanAge)*tanh(gap(j))),
   avg((e,j)=>tanh(len(e))*tanh(gap(j))),avg((e,j)=>tanh(gap(j))*(e.type===0?1:-1))];
  const features=[];
  for(let a=0;a<v.length;a++)for(let b=0;b<=a;b++)if(!compact||b===0||compact.includes(b)||compact.includes(a))features.push(v[a]*v[b]*(b===0?1:.65));
  return features;
 });
}

// Compare observed duel shares with the same expectation used in forecasts.
 function duelEvidence(block,known,base,p){
  const weaker=new Float64Array(base.length),rows=new Float64Array(base.length),list=block.names.map(()=>[]);
  for(const e of block.edges){
   if(e.type!==0){
    if(e.type===1||e.type===2){
     weaker[e.i]+=e.wi*Math.max(0,Math.tanh(base[e.i]-base[e.j]));
     weaker[e.j]+=e.wj*Math.max(0,Math.tanh(base[e.j]-base[e.i]));
    }
    continue;
   }
   if(e.multi||e.unilateral)continue;
   for(const [i,j,d] of [[e.i,e.j,1],[e.j,e.i,-1]]){
    rows[i]+=e.mass;
    if(!known[j])continue;
    const gap=base[j]-base[i],w=e.mass;
    list[i].push({gap,w,peer:j,err:d*e.s+Math.tanh(p.slope*gap/2),n:e.n,s:d*e.s});
   }
  }
  return list.map((a,i)=>{
   const weight=a.reduce((v,z)=>v+z.w,0);
   const mean=f=>a.reduce((v,z)=>v+z.w*f(z),0)/(weight||1);
   const rivals=new Map();
   for(const z of a)rivals.set(z.peer,(rivals.get(z.peer)??0)+z.w);
   return {mass:rows[i],weaker:weaker[i],weight,err:mean(z=>z.err),gap:mean(z=>z.gap),pressure:mean(z=>Math.tanh(2*z.gap)),
    diversity:Math.max(0,1-mean(z=>rivals.get(z.peer)/(weight||1))),
    relative:mean(z=>z.gap+2*Math.atanh(z.s*z.n/(z.n+2))/p.slope)};
  });
 }
 function compile(pairs,end){
  const names=[],index=new Map(),days=new Map(),peers=new Map();
  const id=n=>{if(!index.has(n)){index.set(n,names.length);names.push(n)}return index.get(n)};
  const key=(map,k)=>{if(!map.has(k))map.set(k,map.size);return map.get(k)};
  const edges=[];
  for(const e of pairs){
   if(!(e.count>0&&e.weight>0))continue;
   const i=id(e.name),j=id(e.opponent),d=Math.floor((e.t+7200000)/86400000);
   edges.push({i,j,a:key(days,i+'/'+d),b:key(days,j+'/'+d),k:key(peers,Math.min(i,j)+'/'+Math.max(i,j)),
    s:2*e.actual-1,n:e.count,age:Math.max(0,(end-e.t)/86400000),w:e.weight,
    id:e.id,time:e.t,war:e.format==="war games"&&!e.dq,multi:['multi','ffa','war games multi','multi war games'].includes(e.format),unilateral:!!e.target,type:e.dq?5:e.format==='duel'?0:e.sharedScore?1:e.format==='team'?2:e.format==='multi'||e.format==='elimination'?3:4});
  }
  return {names,edges,days:days.size,peers:peers.size};
 }
 // Multi is a separate observation. Removing a Multi map cannot change
 // the days, diversity, expectations or weights of any other format.
 function withMulti(block,prior,p){
  const regular=solve({...block,edges:block.edges.filter(e=>!e.multi)},prior,{...p,multiRate:0});
  const rows=block.names.map(n=>regular.get(n)),n=rows.length;
  const sums=new Float64Array(n),weights=new Float64Array(n);
  const connected=rows.map(r=>!r.provisional);
  const edges=block.edges.filter(e=>e.multi);
  for(let pass=0;pass<n;pass++){
   let changed=false;
   for(const {i,j} of edges)if(connected[i]!==connected[j]){connected[i]=connected[j]=true;changed=true}
   if(!changed)break;
  }
  for(let i=0;i<n;i++)if(connected[i]&&rows[i].provisional&&!rows[i].confidence&&!prior.has(block.names[i])){
   rows[i].start=rows[i].perf=rows[i].x=p.entry;
  }
  for(const e of edges){
   const w=e.w*Math.pow(2,-e.age/p.life)*e.n/(e.n+p.short);
   const gap=1.2*Math.tanh(1.65*Math.atanh(e.s*e.n/(e.n+p.smooth))/1.2);
   for(const [i,j,d] of [[e.i,e.j,gap],[e.j,e.i,-gap]]){
    const target=rows[j].x+d;
    sums[i]+=w*.55*Math.tanh((target-rows[i].start)/.55);
    weights[i]+=w;
   }
  }
  const maturity=-Math.expm1(-(((block.elapsed??Infinity)/p.timeScale)**2));
  for(let i=0;i<n;i++){
   if(!weights[i])continue;
   const r=rows[i],c=r.confidence;
   const share=-Math.expm1(-p.multiRate*Math.log1p(weights[i]))*(prior.has(block.names[i])?maturity:1);
   const combined=c+(1-c)*share;
   const delta=((1-share)*c*(r.perf-r.start)+share*sums[i]/weights[i])/combined;
   r.perf=r.start+delta;r.confidence=combined;r.x=r.start+combined*delta;
   r.provisional=!connected[i];
  }
  return regular;
 }
 function solve(block,prior,p){
  // War Games scores describe an outcome, not a frag sample.
  const special=e=>e.war&&(block.cutoffAge==null||e.time>block.cutoffTime);
  if(p.warRate&&block.edges.some(special)){
   const regular=solve({...block,edges:block.edges.filter(e=>!special(e))},prior,p);
   const rows=block.names.map(n=>regular.get(n)),weights=rows.map(()=>0),sum=rows.map(()=>0);
   const mature=-Math.expm1(-(((block.elapsed??Infinity)/p.timeScale)**2));
   const links=block.edges.filter(special);
   for(let pass=0;pass<rows.length;pass++){
    let changed=false;
    for(const {i,j} of links)for(const [a,b] of [[i,j],[j,i]]){
     const r=rows[a];
     if(r.provisional&&!r.confidence&&!prior.has(block.names[a])&&!rows[b].provisional){
      r.start=r.x=r.perf=p.entry;r.provisional=false;changed=true;
     }
    }
    if(!changed)break;
   }
   for(const e of links){
    const w=e.w*Math.pow(2,-e.age/p.life);
    for(const [i,j,d] of [[e.i,e.j,1],[e.j,e.i,-1]]){
     const expected=Math.tanh((rows[i].x-rows[j].x)/2);
     weights[i]+=w;sum[i]+=w*.45*(d*Math.sign(e.s)-expected);
    }
   }
   rows.forEach((r,i)=>{
    if(!weights[i])return;
    const name=block.names[i],share=-Math.expm1(-p.warRate*weights[i])*(prior.has(name)?mature:1);
    const c=r.confidence*(1-share)+share;
    r.x+=share*sum[i]/weights[i];
    r.confidence=c;r.perf=r.start+(r.x-r.start)/c;
   });
   return regular;
  }
  if(p.extendSupport&&block.cutoffAge!=null){
   // Both estimates use the same prior and the cumulative file. Neither
   // reads a rating from the intermediate table or double-counts a map.
   const span=block.cutoffAge,plain={...block,cutoffAge:null};
   const full=solve(plain,prior,p);
   const early=block.edges.filter(e=>e.time<=block.cutoffTime).map(e=>({...e,age:(block.cutoffTime-e.time)/86400000}));
   const prefix=solve({...plain,edges:early,elapsed:block.elapsed-span},prior,p);
   const support=block.names.map(()=>new Map()),regularIds=new Set(),seen=new Set();
   for(const e of early){seen.add(e.i);if(!e.unilateral)seen.add(e.j)}
   for(const e of block.edges)if(e.time>block.cutoffTime){
    if(!e.multi)regularIds.add(e.id);
    const w=e.multi?p.multiRate:e.type===0?1:e.type===1?p.shared:e.type===2?p.team:p.other;
    for(const i of e.unilateral?[e.i]:[e.i,e.j])support[i].set(e.id,Math.max(w,support[i].get(e.id)??0));
   }
   // A returning player without early maps starts at the original prior.
   // A genuine newcomer has no earlier estimate to blend with.
   block.names.forEach((n,i)=>{if(prior.has(n))seen.add(i)});
   for(const i of seen){
    const n=block.names[i],a=prefix.get(n),b=full.get(n);
    const mass=[...support[i].values()].reduce((s,w)=>s+w,0);
    if(!mass){full.set(n,a);continue}
    // With one equivalent duel the full-window weight is midway
    // between the original smooth update and a full reassessment.
    const baseWeight=-Math.expm1(-mass/p.extendSupport);
    // Multi keeps its existing contribution but cannot activate the extra gain.
    const regularMass=p.periodGain?[...support[i]].reduce((s,[id,w])=>s+(regularIds.has(id)?w:0),0):0;
    const gain=(p.periodGain??0)*regularMass;
    const u=(baseWeight+gain)/(1+gain);
    const mix=k=>a[k]+u*(b[k]-a[k]);
    const start=mix('start'),x=mix('x'),confidence=mix('confidence');
    Object.assign(b,{start,x,confidence,perf:confidence?start+(x-start)/confidence:start});
   }
   return full;
  }
  if(p.multiRate&&block.edges.some(e=>e.multi))return withMulti(block,prior,p);
  const {names,edges}=block,N=names.length,vec=()=>new Float64Array(N);
  const day=new Float64Array(block.days),peer=new Float64Array(block.peers);
  const x=vec(),base=vec(),mass=vec(),sum=vec(),seen=vec(),known=vec();
  const formats=[1,p.shared,p.team,p.multi,p.other,1];
  for(let i=0;i<N;i++){
   const r=prior.get(names[i]);
   known[i]=r?1:0;seen[i]=r&&!r.provisional?1:0;
   base[i]=x[i]=r?.x??p.entry;
  }
  for(const e of edges){
   const w=e.w*formats[e.type]*Math.pow(2,-e.age/p.life)*(e.n/(e.n+p.short))**p.lengthPower;
   if(e.type!==5){day[e.a]+=w;day[e.b]+=w;peer[e.k]+=w}e.mass=w;
   const u=e.s*e.n/(e.n+p.smooth);
   e.gap=p.range*Math.tanh((p.margin*Math.sign(u)*Math.abs(Math.atanh(u))**p.power+p.win*Math.tanh(30*u))/p.range);
  }
  for(let pass=0;pass<N;pass++){
   let changed=false;
   for(const {i,j} of edges)if(seen[i]!==seen[j]){seen[i]=seen[j]=1;changed=true}
   if(!changed)break;
  }
  for(let i=0;i<N;i++)if(!seen[i]&&!known[i])x[i]=base[i]=p.isolated;
  for(const e of edges){
   const w=e.mass/Math.sqrt((1+p.day*day[e.a])*(1+p.day*day[e.b])*(1+p.repeat*peer[e.k]));
   const gap=base[e.i]-base[e.j];
   const leverage=known[e.i]&&known[e.j]?Math.exp((p.leverage??0)*Math.tanh(Math.abs(gap))):1;
   e.target=known[e.i]&&known[e.j]&&p.robust?gap+p.robust*Math.tanh((e.gap-gap)/p.robust):e.gap;
   e.wi=w*leverage*(known[e.j]?1:p.trust);e.wj=e.unilateral?0:w*leverage*(known[e.i]?1:p.trust);
   mass[e.i]+=e.wi;mass[e.j]+=e.wj;
  }
  const c=vec(),perf=vec(),support=vec();
  for(const e of edges){
   const quality=e.type===0?1:e.type===1?.12:.36;
   support[e.i]+=quality*e.mass;if(!e.unilateral)support[e.j]+=quality*e.mass;
  }
  for(let i=0;i<N;i++)c[i]=mass[i]/(mass[i]+(known[i]?p.inertia*Math.exp(p.stability*Math.tanh(base[i])+p.sparse/(1+mass[i])):p.newPrior));
  if(p.support)for(let i=0;i<N;i++)if(known[i])c[i]*=-Math.expm1(-support[i]/p.support);
  // Simultaneous updates. The opponent snapshot is common to both perspectives.
  for(let pass=0;pass<16;pass++){
   sum.fill(0);
   for(const {i,j,target:gap,wi,wj} of edges){
    sum[i]+=wi*((known[j]?base[j]+p.borrow*(x[j]-base[j]):x[j])+gap);
    sum[j]+=wj*((known[i]?base[i]+p.borrow*(x[i]-base[i]):x[i])-gap);
   }
   for(let i=0;i<N;i++){
    const residual=mass[i]?sum[i]/mass[i]-base[i]:0;
    perf[i]=base[i]+p.width*Math.tanh(residual/p.width);
    x[i]=base[i]+c[i]*(perf[i]-base[i]);
   }
  }
  if(p.context){
   const elapsed=block.elapsed??Infinity;
   const maturity=-Math.expm1(-((elapsed/p.timeScale)**2));

   const evidence=p.evidence?duelEvidence(block,known,base,p.evidence):null;
   const features=scheduleFeatures(block,known,base,mass,p.compact,p.smoothSchedule);
   for(let i=0;i<N;i++){
    if(!seen[i]||!mass[i])continue;
    if(p.indices)features[i]=p.indices.map(j=>features[i][j]);
    const bias=features[i].reduce((s,v,j)=>s+v*(p.context[j]??0),0);
    // Bounded expectation for this schedule. The paired score signal is
    // monotone at fixed length and fixed incoming strengths.
    const width=known[i]?(p.contextWidth??1.15):1.6;
    // Short updates carry less evidence about changes in form. A newcomer
    // has no prior release and uses the ordinary graph estimate.
    let reliability=maturity,contextRate=maturity;
    if(p.adaptive){
     const {gain,power,volume,contextGain}=p.adaptive;
     const evidenceRate=gain*(-Math.expm1(-support[i]/volume));
     const combine=r=>Math.pow(maturity**power+(1-maturity**power)*r**power,1/power);
     reliability=combine(evidenceRate);
     contextRate=combine(contextGain*evidenceRate);
    }
    if(known[i])c[i]*=reliability;
    let context=contextRate*width*Math.tanh(bias/width);
    if(evidence){
     const d=evidence[i],rule=p.evidence;
     // A schedule adjustment needs independent individual results.
     const cap=rule.cap*(mass[i]/(d.weaker+1e-12)+d.mass);
     if(known[i])context/=Math.pow(1+(context/cap)**6,1/6);
     if(!known[i]){
      // Unrated rivals carry no evidence that the entry prior is too high.
      const coverage=d.weight/(d.mass||1);
      const excess=Math.max(0,-d.gap)*coverage;
      // This adjusts the reference for a debut. The overall confidence
      // already discounts a short record, independently of this weight.
      const anchor=rule.anchor*coverage*(-Math.expm1(-3*d.weight))*(1-d.diversity)**2*(1-1/(1+excess**6));
      const target=base[i]+d.relative;
      perf[i]+=anchor*(target-perf[i]-context);
     }else{
      const move=perf[i]+context-base[i];
      // Count only outperformance against a stronger field, with
      // more trust for several independent rivals. This can close
      // part of a shortfall but cannot reverse a better estimate.
      const uphill=Math.max(0,d.pressure);
      const trust=-Math.expm1(-rule.duel*d.weight**2*d.diversity*uphill**4);
      const direct=rule.width*Math.tanh(2*d.err/(rule.slope*rule.width));
      perf[i]+=trust*rule.width*Math.tanh(Math.max(0,direct-move)/rule.width)*Math.tanh(Math.max(0,direct)*12);
     }
    }
    perf[i]+=context;

    x[i]=base[i]+c[i]*(perf[i]-base[i]);
    if(block.gradient)block.gradient.set(names[i],features[i].map(v=>v*maturity*c[i]*(1-Math.tanh(bias/width)**2)));
   }
  }
  return new Map(names.map((n,i)=>[n,{x:x[i],start:base[i],perf:perf[i],confidence:c[i],provisional:!seen[i]}]));
 }
 function resolve(sample,old){
  // Resolve contradictory formats symmetrically instead of relying on the first CSV row.
  const groups=Map.groupBy(sample.sourceEdges??sample.edges,r=>JSON.stringify([r.id,...[r.name,r.opponent].sort()]));
  const pairs=sample.pairs.flatMap(r=>{
   const sides=groups.get(JSON.stringify([r.id,...[r.name,r.opponent].sort()]));
   if(r.dq||!sides?.some(s=>s.format!==sides[0].format))return [r];
   return sides.map(s=>{
    const format=old.baseFormatWeight(s.format);
    return {...r,format:s.format,formatModifiers:s.formatModifiers,fw:s.fw*format,format19Base:format,
     weight:s.weight*r.mw/s.mw*format/sides.length};
   });
  });
  return pairs;
 }
 function scale(api,tail){
  if(!tail)return api;
  // Smooth extension of the bottom of the scale. The inverse is used for
  // all incoming points including the opening and one-gap anchors.
  const project=x=>x+tail*Math.log1p(Math.exp(-4*(x+.6)))/4;
  return {skillPoints:x=>api.skillPoints(project(x)),encodePoints:y=>{
   const target=api.encodePoints(y);
   let lo=-18,hi=target;
   for(let i=0;i<55;i++){const mid=(lo+hi)/2;if(project(mid)<target)lo=mid;else hi=mid}
   return (lo+hi)/2;
  }};
 }
 return {compile,solve,resolve,scale};
})();
if(typeof module==='object')module.exports=Fixed19;





