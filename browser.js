const docs=new Map()
const ready=fetch('samples.json').then(r=>r.json()).then(samples=>{for(const [title,text] of Object.entries(samples))insert('sample://'+title.toLowerCase().replaceAll(' ','-'),title,text)})
function insert(url,title,text){
 let section=title,lines=[]
 for(let line of text.split('\n').map(x=>x.trim()).filter(Boolean)){
 if(line.startsWith('#')){section=line.replace(/^#+\s*/,'');continue}
 for(let passage of line.split(/(?<=[.!?])\s+(?=[A-Z0-9])/))lines.push({url,section,passage})}
 if(!lines.length)throw Error('Add at least one paragraph.')
 docs.set(url,{title,text,lines});return url
}
function words(s){return (s.toLowerCase().match(/[\p{L}\d]+/gu)||[]).filter(x=>!('a an how the is of what are many much can for per in to does do'.split(' ').includes(x))).map(x=>x.replace(/s$/,''))}
async function browserAPI(path,opt){
 await ready
 let u=new URL(path,location.href),{query,url,slice_id}=Object.fromEntries(u.searchParams),doc=docs.get(url),input=opt&&JSON.parse(opt.body)
 switch(u.pathname){
 case '/sources':return [...docs].map(([id,d])=>[id,d.title])
 case '/index':if(!input.title)throw Error('Add a title');return insert('local://'+crypto.randomUUID(),input.title,input.text)
 case '/verify':return {matched:docs.get(input.url).lines.some(l=>l.passage===input.claim.trim())}
 case '/open':return doc.lines[+slice_id]
 case '/web':{
 let params=new URLSearchParams({action:'query',generator:'search',gsrsearch:query,gsrlimit:3,prop:'extracts',exintro:1,explaintext:1,format:'json',origin:'*'})
 let data=await (await fetch('https://en.wikipedia.org/w/api.php?'+params,{signal:AbortSignal.timeout(15000)})).json()
 if(data.error)throw Error('Wikipedia search failed.')
 return Object.values(data.query?.pages||{}).filter(p=>p.extract?.trim()).sort((a,b)=>a.index-b.index).map(p=>insert('https://en.wikipedia.org/wiki/'+encodeURIComponent(p.title.replaceAll(' ','_')),p.title,p.extract))}
 case '/search':{
 let best=0,r={},terms=words(query)
 for(let [id,d] of docs){if(url&&id!==url)continue
 d.lines.forEach((line,i)=>{let toks=words(line.passage),score=terms.filter(w=>toks.includes(w)).length/(1+toks.length/70)
 if(score>best){best=score;r={...line,title:d.title,slice_id:String(i)}}})}
 if(r.url){r.total=countTokens(docs.get(r.url).text);r.count=countTokens(JSON.stringify(docs.get(r.url).lines[r.slice_id]));r.excerpt=countTokens(r.passage)}
 return r}
 }
}
