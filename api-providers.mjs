// Keep endpoints and credentials on the local server. Only apiStatus reaches the reader.
function configuration(provider) {
  const env=process.env;
  if(provider==='anthropic')return {
    model:env.ANTHROPIC_MODEL?.trim()||'claude-sonnet-4-6',
    url:'https://api.anthropic.com/v1/messages',
    key:env.ANTHROPIC_API_KEY?.trim()
  };
  if(provider!=='openai')throw Error('不支持的 API 服务');
  const base=env.OPENAI_BASE_URL?.trim()||'https://api.openai.com/v1';
  const url=URL.canParse(base)?new URL(base):null;
  const local=url&&['127.0.0.1','localhost','[::1]'].includes(url.hostname);
  if(!url||url.username||url.password||url.search||url.hash||
     !(url.protocol==='https:'||(local&&url.protocol==='http:'))){
    throw Error('请检查 OPENAI_BASE_URL。仅本机地址可用 HTTP，地址中不能包含凭据、查询参数或片段。');
  }
  url.pathname=url.pathname.replace(/\/+$/,'')+'/chat/completions';
  return {
    model:env.OPENAI_MODEL?.trim()||(url.origin==='https://api.openai.com'?'gpt-4.1-mini':''),
    url:url.href,local,official:url.origin==='https://api.openai.com',
    key:(url.origin==='https://api.openai.com'?env.OPENAI_API_KEY:env.OPENAI_COMPAT_API_KEY)?.trim()
  };
}

export function apiStatus(provider) {
  try {
    const {key,local,model}=configuration(provider);
    return {configured:Boolean(key||local),model};
  } catch {
    return {configured:false,model:''};
  }
}

class PublicApiError extends Error {}

async function readReply(response) {
  const chunks=[];
  let size=0;
  for await(const chunk of response.body){
    size+=chunk.byteLength;
    if(size>4_000_000)throw new PublicApiError('API 回复过大，请缩短问题后重试。');
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
  catch{throw new PublicApiError('API 没有返回有效的 JSON，请检查服务地址和接口格式。')}
}

export async function runApi({provider,prompt,model,signal,image}) {
  const {url,key,local,official,model:defaultModel}=configuration(provider);
  const claude=provider==='anthropic';
  if(!key&&!local)throw Error('请在启动服务前配置 '+(claude?'ANTHROPIC_API_KEY':official?'OPENAI_API_KEY':'OPENAI_COMPAT_API_KEY'));
  const headers={'content-type':'application/json'};
  const body={model:model?.trim()||defaultModel,messages:[{role:'user',content:prompt}]};
  if(!body.model)throw Error('请填写服务端对应的模型名称');
  if(image){
    const data=image.toString('base64');
    body.messages[0].content=[{type:'text',text:prompt},claude?
      {type:'image',source:{type:'base64',media_type:'image/png',data}}:
      {type:'image_url',image_url:{url:'data:image/png;base64,'+data}}];
  }
  if(claude){
    headers['x-api-key']=key;
    headers['anthropic-version']='2023-06-01';
    body.max_tokens=4096;
  }else{
    if(key)headers.authorization='Bearer '+key;
    if(url==='https://api.openai.com/v1/chat/completions')body.store=false;
  }
  const timeout=AbortSignal.timeout(120000);
  const requestSignal=signal?AbortSignal.any([signal,timeout]):timeout;
  let data;
  try {
    const response=await fetch(url,{
      method:'POST',headers,body:JSON.stringify(body),signal:requestSignal,redirect:'error'
    });
    if(!response.ok){
      await response.body?.cancel();
      const hint=([401,403].includes(response.status)?'请检查密钥和模型权限。':
        response.status===429?'请稍后重试或检查用量额度。':'请检查服务地址和模型名称。');
      throw new PublicApiError('API 请求失败（HTTP '+response.status+'）。'+hint);
    }
    data=await readReply(response);
  }catch(error){
    if(signal?.aborted)throw Error('API 请求已取消');
    if(timeout.aborted)throw Error('API 请求超时');
    // Never forward network errors, response bodies or provider diagnostics to the UI.
    if(error instanceof PublicApiError)throw error;
    throw Error('无法连接 AI 服务，请检查网络和服务地址。');
  }
  const choice=data?.choices?.[0];
  if((claude&&data?.stop_reason==='max_tokens')||(!claude&&choice?.finish_reason==='length')){
    throw Error('AI 回复超过长度限制，请缩短问题后重试。');
  }
  const text=claude
    ? (Array.isArray(data?.content)?data.content.filter(b=>b?.type==='text'&&typeof b.text==='string').map(b=>b.text).join('\n'):null)
    : choice?.message?.content;
  if(typeof text!=='string'||!text.trim())throw Error('AI 服务没有返回可用的文本。');
  return text;
}
