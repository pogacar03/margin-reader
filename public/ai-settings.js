import {providers,validModel} from './ai.js';

const $=id=>document.getElementById(id);
const preference='margin-ai-choice';
export function setupAI(config,onChange){
 const dialog=$('ai-dialog'),model=$('ai-model'),feedback=$('ai-feedback'),test=$('ai-test'),apply=$('ai-apply');
 const services=config.providers;
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(preference))||{}}catch{}
 // Never re-route a persisted choice to a different endpoint after a server restart.
 const byId=id=>services.find(s=>s.id===id);
 const restored=byId(saved.provider);
 let current=restored&&restored.endpoint===saved.endpoint&&validModel(saved.aiModel)&&!config.demo?
  {provider:restored.id,aiModel:saved.aiModel}:{provider:'demo',aiModel:''};
 let active,probe;
 const narrow=matchMedia('(max-width: 970px)');
 function updateLabel(){
  const item=byId(current.provider);
  const label=item.id==='demo'?'AI · 本地演示':item.id==='openai'&&item.endpoint?'兼容 API':providers[item.id];
  const short={demo:'AI · 演示',codex:'Codex',claude:'Claude',hermes:'Hermes',openai:item.endpoint?'兼容 API':'OpenAI',anthropic:'Anthropic'};
  $('mode').textContent=narrow.matches?short[item.id]:label;
  $('ai-settings').title='AI 设置 · '+label+(current.aiModel?' · '+current.aiModel:'');
 }
 narrow.addEventListener('change',updateLabel);
 function update(){
  const item=byId(current.provider);
  updateLabel();
  $('attach-page').disabled=!item.image;
  $('attach-page').title=item.image?'向 AI 附加原文所在页的截图':'可在 AI 设置中选择 Codex 或支持图片的 API';
  onChange();
 }
 function describe(){
  const {id,configured,endpoint}=active;
  $('ai-model-row').hidden=id==='demo';
  $('ai-privacy').hidden=test.hidden=id==='demo';
  model.placeholder=active.model||(['hermes','openai'].includes(id)?'填写模型名称':'留空使用 CLI 默认模型');
  const hints={
   demo:'使用内置示例，不会调用 AI。可以体验提问、提示和解答流程。',
   codex:'使用本机 Codex CLI。请先安装 codex 并在终端完成登录。',
   claude:'使用本机 Claude Code。请先在终端启动 claude 并登录。此入口仅支持文字。',
   hermes:'使用本机 hermes 命令。请安装 Hermes Agent，配置上游凭据并填写模型名称。此入口仅支持文字。',
   openai:endpoint?'连接 '+endpoint+'。请在 .env.local 设置 OPENAI_BASE_URL 和 OPENAI_MODEL。兼容服务使用 OPENAI_COMPAT_API_KEY，本机可免密钥。':'在项目的 .env.local 中设置 OPENAI_API_KEY 后重启服务。兼容接口可用 OPENAI_BASE_URL 和 OPENAI_COMPAT_API_KEY。',
   anthropic:'在项目的 .env.local 中设置 ANTHROPIC_API_KEY 后重启服务。'
  };
  $('ai-help').textContent=config.demo&&id!=='demo'?'此服务以只演示模式运行。使用 npm start 重新启动后可连接真实 AI。':hints[id];
  const valid=validModel(model.value.trim())&&(!['hermes','openai'].includes(id)||!!(model.value.trim()||active.model));
  test.disabled=apply.disabled=!!probe||!configured||!valid;
  feedback.textContent=!valid&&configured?'请填写有效的模型名称。':'';
 }
 function choose(item){
  active=item;
  model.value=item.id===current.provider?current.aiModel:'';
  describe();
 }
 for(const item of services){
  const {id,configured}=item;
  const row=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span'),state=document.createElement('small');
  input.type='radio';input.name='provider';input.value=id;
  const api=['openai','anthropic'].includes(id);
  caption.textContent=providers[id]+(['claude','hermes'].includes(id)?' CLI':'');
  state.textContent=id==='demo'?'无需联网':config.demo?'仅演示':api?(configured?'已配置':'待配置'):(configured?'已检测到':'未检测到');
  input.onchange=()=>choose(item);
  row.append(input,caption,state);$('ai-options').append(row);
 }
 $('ai-settings').onclick=()=>{
  choose(byId(current.provider));
  const selected=dialog.querySelector('input[value="'+current.provider+'"]');
  selected.checked=true;dialog.showModal();selected.focus();
 };
 $('ai-close').onclick=()=>dialog.close();
 model.oninput=describe;
 const choice=()=>({provider:active.id,aiModel:model.value.trim()});
 $('ai-form').onsubmit=e=>{
  e.preventDefault();
  if(apply.disabled)return;
  current=choice();
  if(!config.demo)localStorage.setItem(preference,JSON.stringify({...current,endpoint:active.endpoint}));
  update();dialog.close();
 };
 function setProbe(controller){
  probe=controller;
  model.disabled=!!probe;
  for(const input of dialog.querySelectorAll('input[type=radio]'))input.disabled=!!probe;
  describe();
 }
 dialog.addEventListener('close',()=>{
  if(probe){probe.abort();setProbe(null)}
 });
 test.onclick=async()=>{
  const controller=new AbortController();
  setProbe(controller);
  feedback.textContent='正在测试连接，不发送书籍内容…';
  let message;
  try{
   const res=await fetch('/api/test-ai',{method:'POST',headers:{'Content-Type':'application/json','x-reader-token':config.token},body:JSON.stringify(choice()),signal:controller.signal});
   const data=await res.json();
   message=res.ok&&data.ok?'连接成功，已收到模型回复。':data.error||'测试失败';
  }catch{message='无法连接阅读器服务。'}
  if(probe===controller){setProbe(null);feedback.textContent=message}
 };
 update();
 return ()=>({...current});
}
