import http from 'node:http';
import {cliAvailable,runCli} from './cli-providers.mjs';
import {apiStatus,runApi} from './api-providers.mjs';
import {validateInput,readingPrompt,demoReply,pageImage,parseReply,visualSchema} from './reading-ai.mjs';
import {providers,validModel} from './public/ai.js';
export {validateInput};
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve, extname, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {publicSearch} from './search.mjs';
import {ocrLanguages,recognizePNG} from './ocr.mjs';
const root=dirname(fileURLToPath(import.meta.url));
export function isWithinDirectory(base,target){const rel=relative(base,target);return rel!== '..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel)}
const demo=process.argv.includes('--demo');
const token=randomBytes(24).toString('hex');
const limit=10_500_000;
const demoHtml=await readFile(join(root,'public/demo-visual.html'),'utf8');
const isApi=provider=>provider==='openai'||provider==='anthropic';
function services(){
 return Object.keys(providers).map(id=>{
  const item={id,image:['codex','openai','anthropic'].includes(id)};
  if(id==='demo')return {...item,configured:true,model:''};
  if(demo)return {...item,configured:false,model:''};
  if(!isApi(id))return {...item,configured:cliAvailable(id),model:''};
  const info=apiStatus(id);
  if(id==='openai'&&process.env.OPENAI_BASE_URL?.trim()&&URL.canParse(process.env.OPENAI_BASE_URL)){
   const url=new URL(process.env.OPENAI_BASE_URL);
   if(url.origin!=='https://api.openai.com')item.endpoint=url.origin;
  }
  return {...item,...info};
 });
}
async function respond(x,signal,probe){
 const provider=x.provider??(demo?'demo':'codex');
 if(typeof provider!=='string'||!Object.hasOwn(providers,provider)||!validModel(x.aiModel??''))throw Error('请检查服务和模型名称');
 if(demo&&provider!=='demo')throw Error('演示服务器已关闭真实 AI，请使用 npm start 启动');
 if(provider==='demo'){
  if(probe)throw Error('演示模式无需测试连接');
  return {...demoReply(x),provider,html:x.visualize?demoHtml:''};
 }
 const image=probe?undefined:pageImage(x.image);
 const model=x.aiModel||(isApi(provider)?apiStatus(provider).model:'');
 const prompt=probe?'Reply with only the word OK. Do not use tools.':readingPrompt(x);
 const run=isApi(provider)?runApi:runCli;
 const schema=provider==='codex'&&!probe&&x.visualize?visualSchema:undefined;
 const raw=await run({provider,prompt,model,signal,image,schema});
 if(probe)return {ok:true,provider};
 return {...parseReply(raw,x.visualize),provider,aiModel:model};
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.pdf':'application/pdf','.json':'application/json','.wasm':'application/wasm','.bcmap':'application/octet-stream','.ttf':'font/ttf','.pfb':'application/octet-stream'};
function send(res,code,body,type='application/json'){res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(body);}
let busy=false;
async function handler(req,res){try{const host=req.headers.host; if(!/^127\.0\.0\.1:\d+$/.test(host||''))return send(res,403,'Forbidden');const u=new URL(req.url,'http://'+host);if(u.pathname==='/api/config'&&req.method==='GET')return send(res,200,JSON.stringify({token,demo,providers:services(),ocrLanguages:ocrLanguages()}));if(req.method==='POST'&&['/api/search','/api/ocr'].includes(u.pathname)){
 if(req.headers.origin!==`http://${host}`||req.headers['x-reader-token']!==token)return send(res,403,JSON.stringify({error:'Forbidden'}));
 let body='';for await(const chunk of req){body+=chunk;if(body.length>(u.pathname==='/api/ocr'?10_100_000:4000))return send(res,413,JSON.stringify({error:'输入过大'}))}
 const input=JSON.parse(body);const result=u.pathname==='/api/search'?await publicSearch(input.query):await recognizePNG(input.png,input.language);return send(res,200,JSON.stringify(result));
}if(req.method==='POST'&&['/api/ask','/api/test-ai'].includes(u.pathname)){
 if(req.headers.origin!=='http://'+host||req.headers['x-reader-token']!==token)return send(res,403,JSON.stringify({error:'Forbidden'}));
 const probe=u.pathname==='/api/test-ai';
 let body='';
 req.setEncoding('utf8');
 for await(const chunk of req){
  body+=chunk;
  if(body.length>(probe?1024:limit))return send(res,413,JSON.stringify({error:'输入过大'}));
 }
 const x=probe?JSON.parse(body):validateInput(JSON.parse(body));
 if(busy)return send(res,429,JSON.stringify({error:'请等待当前问题完成'}));
 busy=true;
 const controller=new AbortController();
 res.on('close',()=>{if(!res.writableEnded)controller.abort()});
 try{
  const result=await respond(x,controller.signal,probe);
  return send(res,200,JSON.stringify(result));
 }finally{busy=false}
}
if(req.method!=='GET')return send(res,405,'Method not allowed');let p=u.pathname==='/'?'/index.html':u.pathname;let base=join(root,'public');if(p.startsWith('/pdfjs/')){base=join(root,'node_modules','pdfjs-dist');p=p.slice(6);}const file=resolve(base,'.'+p);if(!isWithinDirectory(base,file))return send(res,403,'Forbidden');if(base.endsWith('pdfjs-dist')&&!/^\/(build|web|cmaps|standard_fonts|wasm)\//.test(p))return send(res,403,'Forbidden');const data=await readFile(file);return send(res,200,data,types[extname(file)]||'application/octet-stream');}catch(e){return send(res,e.code==='ENOENT'?404:400,JSON.stringify({error:e.code==='ENOENT'?'Not found':e.message}));}}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(!demo){
 try{process.loadEnvFile(join(root,'.env.local'))}catch(e){if(e.code!=='ENOENT')throw e}
}
const port=Number(process.env.PORT||4177);http.createServer(handler).listen(port,'127.0.0.1',()=>console.log(`Reader running: http://127.0.0.1:${port}${demo?' [DEMO]':''}`));}
