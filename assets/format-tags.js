const SSTFormatTags=(()=>{
 const short={'duel7':.75,'frag-limited':.70};
 const aliases={'duel (7 minutes)':'duel7','duel 7':'duel7','duel-7':'duel7','frag limited':'frag-limited',fraglimited:'frag-limited',wargames:'war games','classic elimination':'elimination'};
 function tags(value){
  return [...new Set(String(value??'').split(',').map(x=>x.trim().toLowerCase().replace(/\s+/g,' ')).filter(Boolean).map(x=>/^war ?games[1-9]\d*$/.test(x)?'war games':aliases[x]??x))];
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
 function warLimit(value,a=0,b=0){
  const suffix=String(value).match(/(?:^|,)\s*war\s*games([1-9]\d*)\s*(?=,|$)/i);
  return suffix?Number(suffix[1]):Math.max(a,b)>10?15:10;
 }
 function factor(tag,n,total,limit=warLimit(tag,Math.ceil(total/2))){
  tag=kind(tag);
  const taper=(a,b,lo,hi)=>a+(b-a)*Math.max(0,Math.min(1,(n-lo)/(hi-lo)));
  if(tag==='war games')return .21+.29*Math.max(0,Math.min(1,(total-1)/Math.max(1,2*limit-2)));
  if(tag==='rumble')return taper(.40,.30,4,6);
  if(tag==='ctf')return taper(.45,.25,4,8);
  if(tag==='team')return taper(.54,.30,4,8);
  if(tag==='elimination')return n===2?.61:taper(.45,.30,3,6);
  if(['multi','ffa','war games multi','multi war games'].includes(tag))return taper(.52,.30,3,6);
  return short[tag]??({duel:1,training:.32,'instant kill':.24})[tag]??.36;
 }
 function unified(e,weights){
  if(e.dq)return e;
  const key=mapKey(e.map);
  const mw=key==='medina'&&e.t<Date.parse('2026-07-02T00:00:00+02:00')&&weights.medinaEarly!=null?weights.medinaEarly:weights[key]??1;
  const fw=[e.format,...(e.formatModifiers??[])].reduce((w,tag)=>w*factor(tag,e.rosterSize,e.count,e.warLimit??warLimit(tag,e.a,e.b)),1);
  return {...e,mw,fw,weight:e.weight/(e.mw*e.fw)*mw*fw};
 }
 return {warLimit,factor,unified,short,tags,primary,kind,stats,mapKey};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SSTFormatTags;
