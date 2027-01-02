import {beforeEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {apiStatus,runApi} from '../api-providers.mjs';

const prompt='先问一个小问题';
const openai={provider:'openai',prompt};
const anthropic={provider:'anthropic',prompt};
const completion={choices:[{message:{content:'问题一'}}]};

beforeEach(t=>{
  // Use an isolated environment and mock every outbound call, even in failure tests.
  const env=process.env;
  process.env={};
  t.after(()=>{process.env=env});
  t.mock.method(globalThis,'fetch',async()=>Response.json(completion));
});

test('OpenAI sends one text prompt, server-side authorization and no extra user data',async()=>{
  process.env.OPENAI_API_KEY='test-key';
  process.env.OPENAI_MODEL='model-a';
  assert.deepEqual(apiStatus('openai'),{configured:true,model:'model-a'});
  assert.equal(await runApi(openai),'问题一');
  const [url,opts]=fetch.mock.calls[0].arguments;
  assert.equal(url,'https://api.openai.com/v1/chat/completions');
  assert.equal(opts.headers.authorization,'Bearer test-key');
  assert.equal(opts.redirect,'error');
  assert.equal(opts.method,'POST');
  assert.deepEqual(JSON.parse(opts.body),{model:'model-a',messages:[{role:'user',content:prompt}],store:false});
});

test('Anthropic joins text blocks without showing thinking blocks',async()=>{
  process.env.ANTHROPIC_API_KEY='test-key';
  process.env.ANTHROPIC_MODEL='model-b';
  assert.deepEqual(apiStatus('anthropic'),{configured:true,model:'model-b'});
  fetch.mock.mockImplementation(async()=>Response.json({content:[
    {type:'thinking',thinking:'hidden'},{type:'text',text:'问题一'},{type:'text',text:'提示'}
  ]}));
  assert.equal(await runApi(anthropic),'问题一\n提示');
  const [url,opts]=fetch.mock.calls[0].arguments;
  assert.equal(url,'https://api.anthropic.com/v1/messages');
  assert.equal(opts.headers['x-api-key'],'test-key');
  assert.equal(opts.headers['anthropic-version'],'2023-06-01');
  assert.equal(opts.headers.authorization,undefined);
  assert.equal(opts.redirect,'error');
  assert.deepEqual(JSON.parse(opts.body),{model:'model-b',messages:[{role:'user',content:prompt}],max_tokens:4096});
});

test('local OpenAI-compatible endpoint supports no key, custom paths and a selected model',async()=>{
  process.env.OPENAI_BASE_URL='http://127.0.0.1:11434/custom/v1/';
  assert.equal(apiStatus('openai').configured,true);
  await runApi({...openai,model:'local/example:7b'});
  const [url,opts]=fetch.mock.calls[0].arguments;
  assert.equal(url,'http://127.0.0.1:11434/custom/v1/chat/completions');
  assert.equal(opts.headers.authorization,undefined);
  assert.deepEqual(JSON.parse(opts.body),{model:'local/example:7b',messages:[{role:'user',content:prompt}]});
});

test('unconfigured or invalid remote services fail before sending data',async()=>{
  assert.equal(apiStatus('openai').configured,false);
  await assert.rejects(runApi(openai),/OPENAI_API_KEY/);
  await assert.rejects(runApi(anthropic),/ANTHROPIC_API_KEY/);
  await assert.rejects(runApi({provider:'unknown',prompt}),/不支持/);
  process.env.OPENAI_API_KEY='test-key';
  for(const url of ['invalid','http://api.example/v1','https://user:pw@api.example','https://api.example/v1?k=abc']){
    process.env.OPENAI_BASE_URL=url;
    assert.equal(apiStatus('openai').configured,false);
    await assert.rejects(runApi(openai),/OPENAI_BASE_URL/);
  }
  assert.equal(fetch.mock.callCount(),0);
});

test('provider errors and malformed replies never echo raw body, prompt or key',async()=>{
  process.env.OPENAI_API_KEY='test-key';
  const cases=[
    [()=>new Response('test-key',{status:401}),/401/],
    [()=>{throw Error('API test-key')},/无法连接/],
    [()=>new Response('test-key'),/JSON/],
    [()=>new Response('x'.repeat(4_000_001)),/过大/],
    [()=>Response.json({choices:[{message:{content:'test-key'},finish_reason:'length'}]}),/长度/],
    [()=>Response.json({choices:[]}),/文本/]
  ];
  for(const [reply,expected] of cases){
    fetch.mock.mockImplementation(async()=>reply());
    await assert.rejects(runApi(openai),err=>{
      assert.match(err.message,expected);
      assert.doesNotMatch(err.message,/test-key|先问一个小问题/);
      return true;
    });
  }
});

test('reader cancellation interrupts a pending API request',async()=>{
  process.env.OPENAI_API_KEY='test-key';
  const controller=new AbortController();
  fetch.mock.mockImplementation(async(_url,{signal})=>{
    controller.abort();
    signal.throwIfAborted();
  });
  await assert.rejects(runApi({...openai,signal:controller.signal}),/已取消/);
});

test('the request has a two-minute timeout without a caller signal',async t=>{
  process.env.OPENAI_API_KEY='test-key';
  const deadline=t.mock.method(AbortSignal,'timeout',()=>AbortSignal.abort());
  fetch.mock.mockImplementation(async(_url,{signal})=>signal.throwIfAborted());
  await assert.rejects(runApi(openai),/超时/);
  assert.deepEqual(deadline.mock.calls[0].arguments,[120000]);
});

test('custom endpoints never inherit first-party credentials; page image is optional',async()=>{
 process.env.OPENAI_API_KEY='private';
 process.env.OPENAI_BASE_URL='https://compatible.example/v1';
 const image=Buffer.from('image');
 await assert.rejects(runApi({...openai,model:'custom'}),/COMPAT/);
 process.env.OPENAI_COMPAT_API_KEY='dedicated';
 await runApi({...openai,model:'custom',image});
 const opts=fetch.mock.calls[0].arguments[1];
 assert.equal(opts.headers.authorization,'Bearer dedicated');
 assert.equal(JSON.parse(opts.body).messages[0].content[1].image_url.url,'data:image/png;base64,'+image.toString('base64'));
 process.env.ANTHROPIC_API_KEY='other';
 fetch.mock.mockImplementation(async()=>Response.json({content:[{type:'text',text:'ok'}]}));
 await runApi({...anthropic,image});
 assert.equal(JSON.parse(fetch.mock.calls[1].arguments[1].body).messages[0].content[1].source.data,image.toString('base64'));
});
