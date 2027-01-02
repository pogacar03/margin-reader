import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {answerHistory,isGuided} from '../public/ai.js';
import {readingPrompt,parseReply,demoReply,validateInput,pageImage} from '../reading-ai.mjs';

const request={question:'先问我',page:2,context:'8 worker threads',history:[],teaching:'guide'};
test('teacher adapts to an attempt, offers incremental help and can end immediately',()=>{
 const first=demoReply(request);
 assert.match(first.answer,/排队/);
 assert.doesNotMatch(first.answer,/增长 20/);
 const feedback=demoReply({...request,question:'80',teaching:'respond'});
 assert.match(feedback.answer,/完成的数量/);
 const clue=demoReply({...request,teaching:'hint'});
 const next=demoReply({...request,teaching:'hint',history:[{q:'提示',a:clue.answer,teaching:'hint'}]});
 assert.notEqual(next.answer,clue.answer);
 assert.match(demoReply({...request,teaching:'reveal'}).answer,/增长 20/);
 assert.match(readingPrompt({...request,teaching:'hint'}),/new, progressively/);
 assert.match(readingPrompt({...request,teaching:'respond'}),/reader is answering/);
 assert.match(readingPrompt({...request,teaching:'reveal'}),/Give the answer/);
 assert.equal(isGuided({status:'ready',teaching:'respond'}),true);
 assert.equal(isGuided({status:'ready',teaching:'reveal'}),false);
 assert.equal(isGuided({status:'failed',teaching:'guide'}),false);
});
test('retry ignores future turns and limits the conversation to 8 previous ready turns',()=>{
 const answers=Array.from({length:14},(_,id)=>({id,q:String(id),original:'old',edited:'new',status:'ready',teaching:'hint'}));
 const history=answerHistory(answers,12);
 assert.equal(history.length,8);
 assert.deepEqual(history.at(-1),{q:'11',a:'new',teaching:'hint'});
});
test('validate provider, model, image, teaching step, and visualization format',()=>{
 for(const invalid of [{provider:'constructor'},{provider:'other'},{aiModel:'--example'},{teaching:'wrong'},{visualize:true}]){
  assert.throws(()=>validateInput({...request,...invalid}));
 }
 assert.throws(()=>pageImage('123'));
 assert.equal(parseReply('hello',false).answer,'hello');
 assert.throws(()=>parseReply('',false));
 assert.throws(()=>parseReply('unstructured',true));
 assert.throws(()=>parseReply('{"answer":"text","model":"constructor","diagram":[]}',true));
 const visual=parseReply(JSON.stringify({answer:'图解',model:'tcp-handshake',diagram:[]}),true);
 assert.equal(visual.model,'tcp-handshake');
});

test('HTTP bridge uses only the chosen local endpoint and does not silently substitute demo answers',async t=>{
 const calls=[];
 const mock=createServer(async(req,res)=>{
  let body='';req.setEncoding('utf8');
  for await(const chunk of req)body+=chunk;
  calls.push({body:JSON.parse(body),url:req.url,authorization:req.headers.authorization});
  if(calls.length===3){res.writeHead(429);res.end('private detail');return}
  res.end(JSON.stringify({choices:[{message:{content:calls.length===1?'OK':'本机测试回复'}}]}));
 });
 mock.listen(0,'127.0.0.1');await once(mock,'listening');
 t.after(()=>mock.close());
 const base='http://127.0.0.1:4195';
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4195',
  OPENAI_API_KEY:'private',OPENAI_COMPAT_API_KEY:'dedicated',OPENAI_MODEL:'local-model',
  OPENAI_BASE_URL:'http://127.0.0.1:'+mock.address().port+'/v1'},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill());
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('bridge exited')})]);
 const cfg=await(await fetch(base+'/api/config')).json();
 assert.doesNotMatch(JSON.stringify(cfg),/private|dedicated/);
 assert.ok(cfg.providers.find(v=>v.id==='openai').configured);
 const post=(path,payload,origin=base)=>fetch(base+'/api/'+path,{method:'POST',headers:{origin,'x-reader-token':cfg.token,'content-type':'application/json'},body:JSON.stringify(payload)});
 const payload={...request,provider:'openai',aiModel:'selected'};
 assert.equal((await post('test-ai',payload,'https://example.org')).status,403);
 assert.equal((await post('test-ai',payload)).status,200);
 assert.equal(calls[0].body.messages[0].content.includes(request.context),false);
 assert.equal(calls[0].authorization,'Bearer dedicated');
 const answer=await(await post('ask',payload)).json();
 assert.deepEqual([answer.provider,answer.aiModel,answer.answer],['openai','selected','本机测试回复']);
 assert.equal(calls[1].url,'/v1/chat/completions');
 assert.equal(calls[1].body.model,'selected');
 assert.match(calls[1].body.messages[0].content,/Socratic/);
 assert.match(calls[1].body.messages[0].content,/8 worker threads/);
 const failed=await post('ask',payload);
 assert.equal(failed.status,400);
 const message=await failed.text();
 assert.match(message,/429/);
 assert.doesNotMatch(message,/private|演示/);
 assert.equal((await post('ask',{...payload,provider:'demo'})).status,200);
 assert.equal(calls.length,3);
});
