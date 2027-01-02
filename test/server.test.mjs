import {test} from 'node:test';import assert from 'node:assert/strict';import {validateInput,isWithinDirectory} from '../server.mjs';
import {basename,join,resolve} from 'node:path';
test('standard input',()=>assert.equal(validateInput({question:'Explain',context:'Text',page:1,history:[]}).page,1));test('reject invalid input',()=>assert.throws(()=>validateInput({question:'',context:'text',page:1,history:[]})));
import {spawn} from 'node:child_process';
test('localhost demo API and PDF assets',async()=>{const port=4193,base=`http://127.0.0.1:${port}`, child=spawn(process.execPath,['server.mjs','--demo'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});try{await new Promise((ok,fail)=>{child.stdout.once('data',ok);child.once('error',fail);child.once('exit',()=>fail(Error('server exited')));});const landing=await fetch(base+'/');assert.equal(landing.status,200);assert.match(await landing.text(),/Margin/);const cfg=await(await fetch(base+'/api/config')).json();assert.equal(cfg.demo,true);
for(const route of ['ask','test-ai']){
 const blocked=await fetch(base+'/api/'+route,{method:'POST',headers:{origin:base,'x-reader-token':cfg.token,'content-type':'application/json'},body:JSON.stringify({provider:'openai',question:'test',context:'',page:1,history:[]})});
 assert.equal(blocked.status,400);
 assert.match((await blocked.json()).error,/演示服务器/);
}
const sample=await fetch(base+'/sample.pdf');assert.equal(sample.status,200);assert.equal((await sample.text()).slice(0,4),'%PDF');assert.equal((await fetch(base+'/pdfjs/build/pdf.mjs')).status,200);const payload={question:'Show example',context:'8 threads',page:1,history:[],visualize:true};let r=await fetch(base+'/api/ask',{method:'POST',headers:{origin:'https://other.example','x-reader-token':cfg.token,'content-type':'application/json'},body:JSON.stringify(payload)});assert.equal(r.status,403);r=await fetch(base+'/api/ask',{method:'POST',headers:{origin:base,'x-reader-token':cfg.token,'content-type':'application/json'},body:JSON.stringify(payload)});assert.equal(r.status,200);const data=await r.json();assert.match(data.answer,/演示数据/);assert.match(data.html,/type="range"/);}finally{child.kill();}});
import {makeSpreads,spreadIndex} from '../public/spreads.js';
test('cover on right, preserve even-left odd-right spreads',()=>{assert.deepEqual(makeSpreads(6),[[null,1],[2,3],[4,5],[6,null]]);assert.equal(spreadIndex(makeSpreads(6),3),1)});test('alternative pairing for PDF whose first page is left',()=>assert.deepEqual(makeSpreads(5,false),[[1,2],[3,4],[5,null]]));

test('static asset containment uses native path boundaries',()=>{const base=resolve('public');assert.equal(isWithinDirectory(base,join(base,'index.html')),true);assert.equal(isWithinDirectory(base,resolve(base,'..','secret.txt')),false);assert.equal(isWithinDirectory(base,resolve(base,'..',basename(base)+'-evil','secret.txt')),false)});
