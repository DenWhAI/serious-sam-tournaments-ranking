const SSTFormatTags=(()=>{
 const short={'duel7':.75,'frag-limited':.70};
 const aliases={'duel (7 minutes)':'duel7','duel 7':'duel7','duel-7':'duel7','frag limited':'frag-limited',fraglimited:'frag-limited',wargames:'war games','classic elimination':'elimination'};
 function tags(value){
  return [...new Set(String(value??'').split(',').map(x=>x.trim().toLowerCase().replace(/\s+/g,' ')).filter(Boolean).map(x=>aliases[x]??x))];
 }
 function primary(parts){
  const structural=parts.find(x=>x!=='duel'&&x!=='training'&&!Object.hasOwn(short,x));
  return structural??parts.find(x=>x==='training'||Object.hasOwn(short,x))??parts[0]??'';
 }
 function stats(value){
  const parts=tags(value),f=primary(parts);
  return f==='duel'||f==='training'||Object.hasOwn(short,f)?'Duel':f;
 }
 const kind=value=>primary(tags(value));
 const mapKey=value=>String(value).trim().toLowerCase().replace(/^jump over$/,'fortress');
 // 19.40. The same map and format rules apply before and after the opening.
 function factor(tag,n,total){
  const taper=(a,b,lo,hi)=>a+(b-a)*Math.max(0,Math.min(1,(n-lo)/(hi-lo)));
  if(tag==='war games')return .21+.29*Math.max(0,Math.min(1,(total-1)/26));
  if(tag==='rumble')return taper(.40,.30,4,6);
  if(tag==='ctf')return taper(.45,.25,4,8);
  if(tag==='team')return taper(.54,.30,4,8);
  if(tag==='elimination')return n===2?.61:taper(.45,.30,3,6);
  if(['multi','ffa','war games multi','multi war games'].includes(tag))return taper(.52,.30,3,6);
  return short[tag]??({duel:1,training:.32,'instant kill':.24})[tag]??.36;
 }
 function unified(e,weights){
  if(e.dq)return e;
  const mw=weights[mapKey(e.map)]??1;
  const fw=[e.format,...(e.formatModifiers??[])].reduce((w,tag)=>w*factor(tag,e.rosterSize,e.count),1);
  return {...e,mw,fw,weight:e.weight/(e.mw*e.fw)*mw*fw};
 }
 return {factor,unified,short,tags,primary,kind,stats,mapKey};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SSTFormatTags;
