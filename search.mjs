const clean=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').slice(0,900);
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'MarginReader/0.5.0 (interactive public reference search)','Accept':'application/json'}});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
export async function publicSearch(query){
 if(typeof query!=='string'||!query.trim()||query.length>200)throw Error('搜索关键词需为 1–200 字符');
 const language=/[\u3400-\u9fff]/.test(query)?'zh':'en';
 const wiki=new URL('https://'+language+'.wikipedia.org/w/api.php');wiki.search=new URLSearchParams({action:'query',list:'search',srsearch:query,srlimit:'5',format:'json',utf8:'1'}).toString();
 const stack=new URL('https://api.stackexchange.com/2.3/search/advanced');stack.search=new URLSearchParams({site:'stackoverflow',q:query,pagesize:'4',sort:'relevance',order:'desc'}).toString();
 const checkedAt=new Date().toISOString();
 const results=await Promise.allSettled([json(wiki).then(d=>(d.query?.search||[]).filter(x=>Number.isInteger(x.pageid)).map(x=>({title:clean(x.title),url:'https://'+language+'.wikipedia.org/?curid='+x.pageid,snippet:clean(x.snippet),provider:'Wikipedia',checkedAt}))),json(stack).then(d=>(d.items||[]).filter(x=>typeof x.link==='string'&&x.link.startsWith('https://stackoverflow.com/questions/')).map(x=>({title:clean(x.title),url:x.link,snippet:'问答索引 · '+(x.is_answered?'已有回答':'尚无确认回答'),provider:'Stack Overflow',checkedAt})))]);
 if(results.every(r=>r.status==='rejected'))throw Error('公开搜索源暂时不可用，请稍后重试');
 return {sources:results.flatMap(r=>r.status==='fulfilled'?r.value:[]).slice(0,9),warnings:results.map((r,i)=>r.status==='rejected'?(i===0?'Wikipedia':'Stack Overflow')+' 暂不可用':null).filter(Boolean)};
}
