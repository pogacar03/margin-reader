import {setupAppearance} from './appearance.js';
import {setupAI} from './ai-settings.js';
import {answerHistory,isGuided,providers,teachingSteps,validModel} from './ai.js';
import * as pdfjs from '/pdfjs/build/pdf.mjs';
import {makeSpreads,spreadIndex} from './spreads.js';
import {DESKTOP_MIN,floatBounds,nearDock,readLayout} from './dock-layout.js';
import {mountOptics} from './glass.js';
import {listBooks,getBook,putBook,listAnnotations,putAnnotation,removeAnnotation,removeBook,fingerprint,getPageCache,putPageCache,listPageCaches} from './storage.js';
import {normalizeRects,containsPoint,reviewCount} from './anchors.js';
import {threadTitle,filterThreads} from './threads.js';
import {animationPlayer} from './player.js';
import {models,modelFor,validateTimeline,boundedParams} from './simulations.js';
import {matchSnippet,searchNotes,sourceContext,parseJump} from './knowledge.js';
pdfjs.GlobalWorkerOptions.workerSrc='/pdfjs/build/pdf.worker.mjs';
const $=id=>document.getElementById(id);
let pdf=null,spreads=[],index=0,active=1,zoom=1,cover=true,book=null,config=null,selection='',selectionAnchors=[],pending=false,turning=false,loading=false,seq=0,tab='all',notes=[],texts=new Map(),parts=[],currentId=null;
let aiChoice=()=>({provider:'demo',aiModel:''});
const learning=()=>!selection&&tab==='current'&&isGuided(current()?.answers.at(-1));
const status=s=>{$('status').textContent=s};
const showError=e=>{status(e.message||String(e));console.error(e)};
const run=fn=>()=>Promise.resolve().then(fn).catch(showError);
const drafts=new Map(), composers=new Map(), scrollByThread=new Map();
let renderedKey='',composerKey='',scrollLatest=false,noteMode='chat',navMode='search',searchVersion=0,pageLabels=null,attachPage=false;
const pageMemory=new Map(),thumbMemory=new Map();
const threadKey=()=>book?.id+':'+(currentId||'new');
function rememberThread(){if(book){if(currentId&&tab==='current')localStorage.setItem('margin-thread-'+book.id,currentId);else localStorage.removeItem('margin-thread-'+book.id)}}
function syncComposer(){const k=threadKey();if(k===composerKey)return;if(composerKey)composers.set(composerKey,$('question').value);composerKey=k;$('question').value=composers.get(k)||'';}
function showPanel(){const changed=$('main').classList.contains('panel-closed');setReaderFocusMode(false);return changed;}
const current=()=>notes.find(n=>n.id===currentId);
const pages=n=>n.anchors.map(a=>a.page);
const noteLabel=n=>n.state==='unread'?'未查看':n.state==='review'?'待回顾':n.state==='understood'?'已理解':'已查看';
const makeButton=(label,fn,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=run(fn);return b};
function enableDirectEdit(el,edit,label){
 el.classList.add('editable-note');el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',label);el.title='点击文字即可修改';
 let start;
 el.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY}});
 el.addEventListener('click',e=>{
  const selection=window.getSelection();
  const dragged=start&&(start.x!==e.clientX||start.y!==e.clientY);
  if(dragged&&selection&&!selection.isCollapsed&&selection.containsNode(el,true))return;
  const caret=document.caretPositionFromPoint?.(e.clientX,e.clientY);
  const offset=caret&&caret.offsetNode===el.firstChild?caret.offset:
   selection?.focusNode===el.firstChild?selection?.focusOffset:null;
  const input=edit();
  if(offset!=null&&input.value===el.textContent)input.setSelectionRange(offset,offset);
 });
 el.addEventListener('keydown',e=>{
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['Enter',' ','F2'].includes(e.key)){e.preventDefault();edit()}
 });
}
function clearSelection(){selection='';selectionAnchors=[];$('selection-tools').hidden=true;getSelection()?.removeAllRanges()}
async function savePosition(){if(!book)return;book={...book,page:active,cover,updated:Date.now()};localStorage.setItem('margin-last-book',book.id);await putBook(book)}
function updateMeta(){
  const real=(spreads[index]||[]).filter(Boolean),n=current();
  const pageRange=real.join('–'),totalPages=pdf?.numPages||0;
  const pageCounter=pageRange+' / '+totalPages,readerWidth=$('scroll').clientWidth;
  $('num').title='跳转页码 · '+pageCounter;
  // The footer keeps the entire spread visible when the toolbar has only room for the active page.
  $('num').textContent=readerWidth<390&&pageCounter.length>8?String(active):
   readerWidth<480&&pageCounter.length>9?pageRange:pageCounter;
  $('progress-label').textContent=real.length?'第 '+real.join('–')+' 页':'书页';
  const progress=$('progress'),percent=pdf?active/pdf.numPages*100:0;
  $('percent').textContent=Math.round(percent)+'%';
  progress.max=pdf?.numPages||0;progress.value=pdf?active:0;
  progress.setAttribute('aria-valuetext',pdf?'第 '+active+' 页，共 '+pdf.numPages+' 页':'未打开书籍');
  progress.style.setProperty('--range-progress',percent+'%');
  const stops=$('annotation-stops');stops.replaceChildren();
  // A miniature map of this book's existing anchored annotations.
  const bySpread=new Map();
  for(const note of notes){if(!note.anchors.some(a=>a.boxes?.length))continue;const target=spreadIndex(spreads,pages(note)[0]);if(!bySpread.has(target))bySpread.set(target,[]);bySpread.get(target).push(note)}
  for(const [target,items] of bySpread){const note=items.find(n=>n.id===currentId)||items[0],button=makeButton('',async()=>{if(target!==index)await go(target,false);await selectNote(note,false)},'annotation-stop');button.style.left=(pages(note)[0]/pdf.numPages*100)+'%';button.title='第 '+pages(note).join('–')+' 页 · '+items.length+' 条高亮';button.setAttribute('aria-label',button.title);button.classList.toggle('selected',items.some(n=>n.id===currentId));stops.append(button)}
  $('prev').disabled=loading||turning||index===0;$('next').disabled=loading||turning||index===spreads.length-1;
  progress.disabled=!pdf;
  $('cover').setAttribute('aria-pressed',cover);$('zoom-label').textContent=Math.round(zoom*100)+'%';
  const history=tab==='all'||tab==='review', sourcePages=selectionAnchors.length?selectionAnchors.map(a=>a.page):n&&tab==='current'?pages(n):[active];
  const heading=n?.title?.trim()||(n?.answers.some(a=>a.teaching)?'启发式阅读':n?.finalNote?'阅读笔记':'原文对话');
  $('thread-title').textContent=history?(notes.length?'对话历史':'阅读助手'):tab==='current'&&n?heading:'新对话';
  $('history-controls').hidden=!history||!notes.length;$('thread-menu').hidden=!(n&&tab==='current');
  $('source-area').hidden=history||!book;
  $('anchor').textContent='PDF · P. '+sourcePages.join('–');
  $('source-title').textContent=(selection||n?.excerpt||book?.name||'').replace(/\s+/g,' ').slice(0,52);
  $('quote').textContent=selection||n?.excerpt||'当前阅读页。开始提问时会使用本页文字。';
  $('jump').hidden=!(n&&tab==='current');$('context-note').textContent=selection?'已选原文 · '+sourcePages.join('–'):n&&tab==='current'?'关联 PDF · P. '+sourcePages.join('–'):'当前页作为上下文';
  $('review-count').textContent=reviewCount(notes);$('review-toggle').setAttribute('aria-pressed',tab==='review');$('explanation-tab').setAttribute('aria-pressed',tab==='all');
  $('followup-tab').setAttribute('aria-pressed',history);
  $('note-tabs').hidden=!(n&&tab==='current');$('final-note-tab').setAttribute('aria-pressed',noteMode==='final');$('chat-tab').setAttribute('aria-pressed',noteMode==='chat');
  $('guide').setAttribute('aria-pressed',learning());
  $('guide').title=learning()?'结束启发式提问，直接看答案':'启发式提问，先给我一个小问题';
  $('question').placeholder=learning()?'写下你的想法，猜一下也可以…':n&&tab==='current'?'继续提问…':'对这一页有什么疑问？';
  $('ask').disabled=pending||!book;
  syncComposer();
  for(const el of [$('left'),$('right')])el.classList.toggle('active',Number(el.dataset.page)===active);
}
function drawHighlights(){
  for(const el of [$('left'),$('right')]){
    const layer=el.querySelector('.highlight-layer');layer.replaceChildren();
    for(const n of notes)for(const anchor of n.anchors.filter(a=>a.page===Number(el.dataset.page)))for(const b of anchor.boxes){
      const d=document.createElement('div');d.className='highlight'+(n.id===currentId?' selected':'');
      Object.assign(d.style,{left:b.x*100+'%',top:b.y*100+'%',width:b.w*100+'%',height:b.h*100+'%'});
      layer.append(d);
    }
  }
}
async function persist(n){n.updated=Date.now();await putAnnotation(n);if(book?.id===n.bookId){const i=notes.findIndex(v=>v.id===n.id);if(i<0)notes.push(n);else notes[i]=n}}
async function selectNote(n,jump=false){
  if(!n||n.bookId!==book?.id)return;
  if(jump&&spreadIndex(spreads,pages(n)[0])!==index)await go(spreadIndex(spreads,pages(n)[0]),false);
  const panelChanged=showPanel();
  clearSelection();currentId=n.id;
  if(spreads[index]?.includes(pages(n)[0]))active=pages(n)[0];
  tab='current';noteMode=n.finalNote?'final':'chat';rememberThread();$('thread-menu').open=false;
  if(n.state==='unread'){n.state='viewed';await persist(n)}
  await savePosition();if(panelChanged)await render();else{drawHighlights();updateMeta();renderCards()}
}
function newThread(){
  if(!book)return;
  clearSelection();currentId=null;tab='new';rememberThread();showPanel();
  $('thread-menu').open=false;$('source-detail').open=false;
  drawHighlights();updateMeta();renderCards();$('question').focus();
}
function showHistory(review=false){
  clearSelection();currentId=null;tab=review?'review':'all';rememberThread();showPanel();
  $('thread-menu').open=false;drawHighlights();updateMeta();renderCards();
}
function demoFrame(){
  const f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts');f.setAttribute('referrerpolicy','no-referrer');f.title='内置演示模拟器（非实时 AI）';f.src='/demo-visual.html';return f;
}
function sourceLinks(sources=[]){
 const wrap=document.createElement('div');wrap.className='citation-list';
 for(const s of sources){
  if(!s||typeof s.title!=='string'||typeof s.url!=='string')continue;
  let url;try{url=new URL(s.url);if(url.protocol!=='https:')continue}catch{continue}
  const row=document.createElement('div'),link=document.createElement('a'),meta=document.createElement('small');
  link.textContent=s.title;link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';meta.textContent=(s.provider||'公开来源')+' · '+(s.checkedAt?new Date(s.checkedAt).toLocaleDateString():'')+' · '+(s.snippet||'');row.append(link,meta);wrap.append(row);
 }return wrap;
}
const playerWrites=new Map();
async function savePlayer(n,id,state,final=false){
 const k=n.id+':'+(final?'final':id);const previous=playerWrites.get(k)||Promise.resolve();const update=previous.catch(()=>{}).then(async()=>{
 const latest=(await listAnnotations(n.bookId)).find(x=>x.id===n.id);if(!latest)return;
 if(final&&latest.finalNote){latest.finalNote.animationState=state;if(n.finalNote)n.finalNote.animationState=state;}
 else{const a=latest.answers.find(x=>x.id===id);if(!a)return;a.animationState=state;const existing=n.answers.find(x=>x.id===id);if(existing)existing.animationState=state}
 await persist(latest);
 });playerWrites.set(k,update);try{await update}finally{if(playerWrites.get(k)===update)playerWrites.delete(k)}
}
function renderAnimation(a,n,final=false){
 const model=models[a.model]?a.model:null;
 if(model||a.diagram?.length){return animationPlayer({model,timeline:a.diagram,state:a.animationState,onSave:state=>savePlayer(n,a.id,state,final).catch(showError)})}
 if(a.source==='demo'&&a.visualize)return demoFrame();
 return null;
}
function renderFinalNote(n,el){
 const panel=document.createElement('section');panel.className='final-note-panel';
 const h=document.createElement('h2');h.textContent='最终笔记';h.className='sr-only';const note=n.finalNote;
 const body=document.createElement('div');body.className='body';body.textContent=note?.text||'';
 const actions=document.createElement('div');actions.className='note-actions';
 const edit=(initial=note?.text||'',source=null)=>{
  const input=document.createElement('textarea');input.className='edit';input.value=initial;panel.replaceChildren(h,input,actions);
  actions.replaceChildren(makeButton('保存最终笔记',async()=>{
   if(n.finalNote&&source&&!confirm('用这条回答替换已保存的最终笔记？原对话仍保留。'))return;
   const old=n.finalNote||{};
   n.finalNote={...old,text:input.value,updated:Date.now(),...(source?{answerId:source.id,model:source.model,diagram:structuredClone(source.diagram||[]),animationState:structuredClone(source.animationState||{}),sources:structuredClone(source.sources||[]),source:source.source,visualize:source.visualize}: {})};
   await persist(n);noteMode='final';updateMeta();renderCards();
  },'note-primary'),makeButton('取消',()=>renderCards()));input.focus();return input;
 };
 enableDirectEdit(body,()=>edit(),'点击修改最终笔记');
 actions.append(makeButton('查看完整对话',()=>{noteMode='chat';updateMeta();renderCards()}));
 panel.append(h,body,actions);
 if(note){const animation=renderAnimation(note,n,true);if(animation)panel.append(animation);if(note.sources?.length)panel.append(sourceLinks(note.sources));const meta=document.createElement('p');meta.className='note-meta';meta.textContent='用户保存 · '+new Date(note.updated).toLocaleString();panel.append(meta)}
 el.append(panel);
 return edit;
}
function saveAsFinal(n,a){
 noteMode='final';updateMeta();const el=$('cards');el.replaceChildren();const edit=renderFinalNote(n,el);edit(a.edited??a.original,a);
}
function renderCards(){
  const el=$('cards'),n=current(),key=tab==='current'&&n?n.id+':'+noteMode:tab;
  if(renderedKey)scrollByThread.set(renderedKey,el.scrollTop);
  renderedKey=key;el.replaceChildren();$('thread-actions').replaceChildren();
  const restoreScroll=()=>{const target=scrollLatest?el.scrollHeight:(scrollByThread.get(key)??0);scrollLatest=false;el.scrollTop=target;};
  if(tab==='all'||tab==='review'){
    if(!notes.length){
      const view=$('first-conversation').content.cloneNode(true);
      view.querySelector('.history-new').onclick=newThread;
      el.append(view);restoreScroll();return;
    }
    const visible=filterThreads(notes,$('history-search').value,tab==='review');
    const start=makeButton('＋  新建侧边对话',newThread,'history-new');el.append(start);
    if(!visible.length){const p=document.createElement('p');p.className='empty';p.textContent=tab==='review'?'没有待回顾的对话。':'没有匹配的对话。';el.append(p)}
    const onPage=visible.filter(v=>pages(v).some(p=>spreads[index]?.includes(p))),other=visible.filter(v=>!onPage.includes(v));
    for(const [group,items] of [['当前跨页',onPage],['本书其他对话',other]]){
      if(!items.length)continue;const heading=document.createElement('p');heading.className='history-heading';heading.textContent=group;el.append(heading);
      for(const v of items){
        const b=makeButton('',()=>selectNote(v,false),'annotation-row'+(v.state==='unread'?' unread':''));
        const title=document.createElement('span'),page=document.createElement('small'),meta=document.createElement('span');
        title.className='thread-row-title';title.textContent=threadTitle(v);
        page.textContent='P. '+pages(v).join('–');
        meta.className='thread-row-meta';meta.textContent=noteLabel(v)+' · '+v.answers.length+' 轮 · '+new Date(v.updated||v.created).toLocaleDateString('zh-CN');
        b.append(title,page,meta);el.append(b);
      }
    }
    restoreScroll();return;
  }
  if(n&&tab==='current'){
    const menu=$('thread-actions');
    const action=(label,fn,cls='')=>makeButton(label,async()=>{$('thread-menu').open=false;await fn()},cls);
    menu.append(action('重命名对话',async()=>{const name=prompt('对话名称',threadTitle(n))?.trim();if(name){n.title=name.slice(0,96);await persist(n);updateMeta();renderCards()}}),
      action(n.state==='review'?'取消回顾':'稍后回顾',async()=>{n.state=n.state==='review'?'viewed':'review';await persist(n);updateMeta();renderCards()}),
      action('标为已理解',async()=>{n.state='understood';await persist(n);updateMeta();renderCards()}),
      action('导出 Markdown',()=>exportNotes([n])),
      action('删除对话与高亮',async()=>{if(n.answers.some(a=>a.status==='pending'))return;if(!confirm('删除此对话及其高亮？原 PDF 不会改变。'))return;await removeAnnotation(n.id);notes=notes.filter(v=>v.id!==n.id);showHistory()},'danger'));
  }
  if(n&&tab==='current'&&noteMode==='final'){renderFinalNote(n,el);restoreScroll();return}
  if(!n||!n.answers.length){
    const welcome=document.createElement('div');welcome.className='welcome';
    const title=document.createElement('h2');title.textContent=n?'从这里继续理解':'今天想理解什么？';
    const p=document.createElement('p');p.textContent=n?'上下文已关联到原文。对话、图解和笔记会跟随这段高亮一起保存。':'读到不懂的地方，选中原文就可以开始。对话不会打断翻页。';
    const opts=document.createElement('div');opts.className='suggestions';opts.append(makeButton('先问我一个问题',()=>startGuide()),makeButton('用具体例子解释',()=>ask('用一个具体例子解释这段内容')),makeButton('绘制运行流程',()=>ask('生成直观的交互讲解',true)),makeButton('写下我的理解',newNote));
    welcome.append(title,p,opts);el.append(welcome);restoreScroll();return;
  }
  for(const a of n.answers){
    const card=document.createElement('article');card.className='card';
    const user=document.createElement('div');user.className='user-message';const title=document.createElement('h3');title.textContent=a.q;user.append(title);
    const label=document.createElement('div');label.className='answer-label';const dot=document.createElement('span');dot.className='answer-dot';
    const source=document.createElement('span');source.textContent=a.source==='demo'?'Margin · 演示':Object.hasOwn(providers,a.source)?providers[a.source]:a.source==='legacy'?'旧版记录':a.source==='web'?'公开搜索 · 实际检索':'我的笔记';
    const meta=document.createElement('span');meta.className='note-meta';meta.textContent=a.edited!==undefined?'已编辑':a.status==='ready'?'已保存':'';
    if(a.aiModel)source.title=a.aiModel;
    if(a.teaching)source.textContent+=' · '+({guide:'启发式提问',respond:'追问',hint:'提示',reveal:'解答'}[a.teaching]);
    if(a.contextPages?.length)source.title+=(source.title?' · ':'')+'参考页码 '+a.contextPages.join('、');if(a.attachPage)source.textContent+=' · 页图';label.append(dot,source,meta);
    const body=document.createElement('div');body.className='body';body.textContent=a.status==='pending'?'正在生成…':a.status==='failed'?'生成失败：'+a.error:a.edited??a.original;
    if(a.source!=='personal')card.append(user);card.append(label,body);
    if(a.status==='ready'){const animation=renderAnimation(a,n);if(animation)card.append(animation);if(a.sources?.length)card.append(sourceLinks(a.sources))}
    if(a===n.answers.at(-1)&&isGuided(a)){
      const steps=document.createElement('div');steps.className='teaching-actions';
      steps.append(makeButton('给点提示',()=>ask('给我一个提示',false,'hint')),makeButton('直接看答案',()=>ask('直接讲解答案',false,'reveal')));
      card.append(steps);
    }
    const actions=document.createElement('div');actions.className='note-actions';
    if(a.status==='ready'){
      const edit=()=>{const input=document.createElement('textarea');input.className='edit';input.value=drafts.get(a.id)??a.edited??a.original;drafts.set(a.id,input.value);input.oninput=()=>drafts.set(a.id,input.value);body.replaceWith(input);actions.replaceChildren(makeButton('保存',async()=>{a.edited=input.value;await persist(n);drafts.delete(a.id);renderCards()}),makeButton('取消',()=>{drafts.delete(a.id);renderCards()}));input.focus();return input};
      enableDirectEdit(body,edit,'点击修改这条笔记');if(drafts.has(a.id))queueMicrotask(edit);
      if(a.edited!==undefined)actions.append(makeButton('查看原稿',()=>{body.textContent=a.original}));
      actions.append(makeButton('复制',()=>navigator.clipboard.writeText(a.edited??a.original)));actions.append(makeButton('存为最终笔记',()=>saveAsFinal(n,a)));
      actions.append(makeButton('删除笔记',async()=>{if(!confirm('删除这条笔记？'))return;n.answers=n.answers.filter(v=>v.id!==a.id);await persist(n);renderCards()},'danger'));
    }
    if(a.status==='failed')actions.append(makeButton('重试',()=>{
      if(a.source==='web')return searchWeb(a.q);
      if(pending)return;
      const choice=aiChoice();
      if(a.attachPage&&!config.providers.find(p=>p.id===choice.provider)?.image){status('此服务不支持附图，请更换服务再试');return}
      a.source=choice.provider;a.aiModel=choice.aiModel;
      return requestAnswer(n,a);
    }));
    card.append(actions);el.append(card);
  }
  restoreScroll();
}
function getScale(vps){
 const stage=$('scroll'),fitWidth=singlePage&&compact.matches;
 const w=stage.clientWidth-(compact.matches?20:36),h=stage.clientHeight-(compact.matches?18:38);
 const total=singlePage?vps[0].width:vps.reduce((sum,v)=>sum+v.width,0);
 const height=Math.max(...vps.map(v=>v.height));
 return Math.max(.01,Math.min(w/total,fitWidth?Infinity:h/height,1.65))*zoom;
}
async function render({keepSidebar=false}={}){if(!pdf)return;const id=++seq;for(const part of parts){try{part.render?.cancel();part.layer?.cancel()}catch{}}parts=[];const nums=spreads[index],real=nums.filter(Boolean);const ps=await Promise.all(real.map(n=>pdf.getPage(n)));if(id!==seq)return;const map=new Map(real.map((n,i)=>[n,ps[i]]));const vps=nums.map(n=>(map.get(n)||ps[0]).getViewport({scale:1}));const scale=getScale(vps);texts=new Map();const jobs=nums.map(async(n,i)=>{const el=i?$('right'):$('left'),c=el.querySelector('canvas'),l=el.querySelector('.textLayer');el.dataset.page=n||'';el.classList.toggle('blank',!n);l.replaceChildren();l.classList.remove('ocr-layer');el.querySelector('.highlight-layer').replaceChildren();const vp=(map.get(n)||ps[0]).getViewport({scale});el.style.width=vp.width+'px';el.style.height=vp.height+'px';el.style.setProperty('--total-scale-factor',vp.scale);const dpr=Math.min(devicePixelRatio||1,2);c.width=Math.ceil(vp.width*dpr);c.height=Math.ceil(vp.height*dpr);c.style.width=vp.width+'px';c.style.height=vp.height+'px';if(!n){c.getContext('2d').clearRect(0,0,c.width,c.height);return;}const p=map.get(n),part={};parts.push(part);part.render=p.render({canvasContext:c.getContext('2d'),viewport:vp,transform:dpr===1?null:[dpr,0,0,dpr,0,0]});try{await part.render.promise}catch(e){if(e.name==='RenderingCancelledException')return;throw e}if(id!==seq)return;const content=await p.getTextContent();if(id!==seq)return;
 // Pin generic faces for both canvas measurements and selectable text. Windows CJK fallback
 // can otherwise make a Latin text span wide enough to overlap the facing page.
 const families={serif:'"Times New Roman", serif','sans-serif':'Arial, sans-serif',monospace:'"Courier New", monospace'};
 for(const style of Object.values(content.styles)){
  if(Object.hasOwn(families,style.fontFamily))style.fontFamily=families[style.fontFamily];
 }
 l.lang=content.lang||'';
 const text=content.items.map(i=>i.str||'').join(' ');const cached=await getPageCache(book.id,n);if(id!==seq)return;const recognized=!text.trim()&&cached?.words?.length;if(recognized){texts.set(n,cached.text);drawOCRLayer(l,cached.words,vp)}else{texts.set(n,text);part.layer=new pdfjs.TextLayer({textContentSource:content,container:l,viewport:vp});await part.layer.render();}pageMemory.set(book.id+':'+n,recognized?cached.text:text);});await Promise.all(jobs);if(id!==seq)return;await savePosition();if(id!==seq)return;drawHighlights();updateMeta();if(!keepSidebar)renderCards();}
function snap(el){const canvas=el.querySelector('canvas');return {src:el.classList.contains('blank')?'':canvas.toDataURL(),width:el.offsetWidth,height:el.offsetHeight,left:el.offsetLeft};}
function createTurn(front,back,direction,oldOther){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();const under=document.createElement('div');under.className='turn-under';under.style.cssText=`left:${oldOther.left}px;width:${oldOther.width}px;height:${oldOther.height}px`;if(oldOther.src){const img=document.createElement('img');img.src=oldOther.src;under.append(img)}$('spread').append(under);const t=document.createElement('div');t.className='turner'+(direction<0?' back':'');t.style.cssText=`left:${front.left}px;width:${front.width}px;height:${front.height}px`;const leaf=document.createElement('div');leaf.className='leaf';for(const [isBack,s] of [[false,front],[true,back]]){const face=document.createElement('div');face.className='face'+(isBack?' backface':'');if(s.src){const im=document.createElement('img');im.src=s.src;face.append(im)}leaf.append(face)}t.append(leaf);$('spread').append(t);return new Promise(resolve=>{requestAnimationFrame(()=>requestAnimationFrame(()=>t.classList.add('run')));setTimeout(()=>under.remove(),260);setTimeout(()=>{t.remove();under.remove();resolve()},580);});}
async function go(target,animate=true){if(!pdf||loading||turning||target===index||target<0||target>=spreads.length)return;turning=true;const direction=target>index?1:-1;const front=animate&&!singlePage&&snap(direction>0?$('right'):$('left'));const oldOther=animate&&!singlePage&&snap(direction>0?$('left'):$('right'));clearSelection();index=target;active=spreads[index].find(Boolean);try{await savePosition();updateMeta();await render();if(animate&&!singlePage)await createTurn(front,snap(direction>0?$('left'):$('right')),direction,oldOther);$('scroll').scrollTop=0;}catch(e){status(e.message)}finally{turning=false;updateMeta()}}
async function openBook(item){
  if(loading||turning)return;loading=true;status('打开书籍…');try{
    const next=await pdfjs.getDocument({data:new Uint8Array(await item.pdf.arrayBuffer()),cMapUrl:'/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs/standard_fonts/',wasmUrl:'/pdfjs/wasm/'}).promise;
    if(pdf)await pdf.destroy();pdf=next;book={...item,total:next.numPages};pageLabels=await pdf.getPageLabels();
    notes=await listAnnotations(book.id);
    if(!pending)for(const n of notes){let interrupted=false;for(const a of n.answers)if(a.status==='pending'){a.status='failed';a.error='上次生成被中断，可重试';interrupted=true}if(interrupted)await persist(n)}
    // Migrate existing v0.2 page notes once; old notes have no precise rectangles.
    if(!book.migrated){
      let legacy={};try{legacy=JSON.parse(localStorage.getItem('margin-cards')||'{}')}catch{}
      for(const [key,entries] of Object.entries(legacy))if(key.startsWith(book.id+':')&&Array.isArray(entries)){
        const p=Number(key.split(':').at(-1));if(!Number.isInteger(p)||p<1||p>pdf.numPages)continue;
        const id='legacy-'+book.id+'-'+p;if(notes.some(v=>v.id===id))continue;
        const n={id,bookId:book.id,anchors:[{page:p,boxes:[]}],excerpt:entries[0]?.excerpt||'',state:'viewed',created:Date.now(),answers:entries.map(e=>({id:e.id||crypto.randomUUID(),q:e.q,original:e.a,source:'legacy',status:'ready',created:Date.now()}))};
        await persist(n);
      }
      book.migrated=true;
    }
    cover=item.cover??localStorage.getItem('margin-cover-'+book.id)!=='0';
    spreads=pageGroups();active=Math.min(pdf.numPages,Math.max(1,item.page||Number(localStorage.getItem('margin-page-'+book.id))||(item.example?2:1)));
    index=spreadIndex(spreads,active);zoom=1;clearSelection();currentId=notes.some(n=>n.id===localStorage.getItem('margin-thread-'+book.id))?localStorage.getItem('margin-thread-'+book.id):null;tab=currentId?'current':'all';noteMode=current()?.finalNote?'final':'chat';$('history-search').value='';$('book').textContent=book.name;
    await render();$('scroll').scrollTop=0;if($('library').open)$('library').close();status('');
  }finally{loading=false;updateMeta()}
}
async function makeCoverThumb(doc){
 try{const p=await doc.getPage(1),unit=p.getViewport({scale:1}),v=p.getViewport({scale:180/unit.width});const can=document.createElement('canvas');can.width=Math.ceil(v.width);can.height=Math.ceil(v.height);await p.render({canvasContext:can.getContext('2d'),viewport:v}).promise;return can.toDataURL('image/jpeg',.82)}catch{return null}
}
function showCover(icon,thumb){if(typeof thumb!=='string'||!thumb.startsWith('data:image/jpeg;base64,'))return;const im=document.createElement('img');im.src=thumb;im.alt='书籍封面';icon.replaceChildren(im)}
async function lazyCover(b,icon){
 const existing=b.thumbnail||thumbMemory.get(b.id);if(existing){showCover(icon,existing);return}
 try{let doc,owned=false;if(pdf&&book?.id===b.id){doc=pdf}else{doc=await pdfjs.getDocument({data:new Uint8Array(await b.pdf.arrayBuffer())}).promise;owned=true}const image=await makeCoverThumb(doc);if(owned)await doc.destroy();if(image){thumbMemory.set(b.id,image);if(icon.isConnected)showCover(icon,image)}}catch{}
}
async function importBook(file,example=false){
  const buf=await file.arrayBuffer(),id=await fingerprint(buf);
  let item=await getBook(id);if(item)return item;
  // Validate PDF before persisting it.
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf.slice(0))}).promise;
  const total=doc.numPages,thumbnail=await makeCoverThumb(doc);await doc.destroy();
  item={id,thumbnail,name:(file.name||'Untitled').replace(/\.pdf$/i,''),pdf:new Blob([buf],{type:'application/pdf'}),total,example,updated:Date.now()};
  await putBook(item);return item;
}
async function renderLibrary(){
  const list=$('book-list');list.replaceChildren();
  const books=(await listBooks()).sort((a,b)=>b.updated-a.updated);
  $('library').dataset.size=books.length<=2?'compact':books.length===3?'small':books.length===4?'medium':'large';
  $('library-stats').textContent=books.length?'本机 '+books.length+' 本书':'还没有书籍';
  if(!books.length){const empty=document.createElement('p');empty.className='library-empty';empty.textContent='导入一本 PDF，阅读进度与高亮会留在这台设备上。';list.append(empty)}
  for(const b of books){
    const row=document.createElement('div');row.className='book-row';const coverIcon=document.createElement('span');coverIcon.className='book-icon';
    const info=makeButton('',()=>openBook(b),'book-info');info.setAttribute('aria-label','继续阅读《'+b.name+'》');
    const title=document.createElement('strong'),meta=document.createElement('small');
    const count=reviewCount(await listAnnotations(b.id)),page=Math.min(Math.max(1,b.page||1),Math.max(1,b.total)),ratio=Math.round(page/Math.max(1,b.total)*100);
    const lastRead=localStorage.getItem('margin-last-book')===b.id;
    title.className='book-title';title.textContent=b.name;title.title=b.name;
    meta.className='book-meta';meta.textContent=count?ratio+'% · '+count+' 条待回顾':'第 '+page+' 页 · '+ratio+'%';
    meta.title='第 '+page+' 页，共 '+b.total+' 页';row.classList.toggle('last-read',lastRead);
    const progress=document.createElement('span');progress.className='book-progress';progress.setAttribute('role','progressbar');progress.setAttribute('aria-label',b.name+' 阅读进度');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow',String(ratio));const fill=document.createElement('i');fill.style.width=ratio+'%';progress.append(fill);
    const copy=document.createElement('span');copy.className='book-copy';copy.append(title,meta,progress);info.append(coverIcon,copy);
    const menu=document.createElement('details');menu.className='book-menu';const summary=document.createElement('summary');summary.setAttribute('aria-label','《'+b.name+'》的更多操作');summary.title='更多操作';summary.textContent='···';
    const actions=document.createElement('span');actions.className='book-menu-actions';
    const rename=makeButton('重命名',async()=>{const name=prompt('书名',b.name)?.trim();if(!name)return;const latest=await getBook(b.id);latest.name=name.slice(0,200);await putBook(latest);if(book?.id===b.id){book={...book,name:latest.name};$('book').textContent=book.name}await renderLibrary()});
    const remove=makeButton('删除',async()=>{if(pending||loading||turning)return;if(!confirm('删除《'+b.name+'》及相关标注？请先备份。'))return;await removeBook(b.id);if(book?.id===b.id){book=null;pdf?.destroy();pdf=null;notes=[];currentId=null;spreads=[];for(const el of [$('left'),$('right')]){el.dataset.page='';el.querySelector('canvas').width=0;el.querySelector('.textLayer').replaceChildren();el.querySelector('.highlight-layer').replaceChildren()}$('book').textContent='选择一本书';localStorage.removeItem('margin-last-book');updateMeta();renderCards()}await renderLibrary()});remove.classList.add('book-delete');
    actions.append(rename,remove);menu.append(summary,actions);row.append(info,menu);list.append(row);lazyCover(b,coverIcon);
  }
}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportNotes(selected){download('margin-notes.md',selected.map(n=>'## '+book.name+' · PDF '+pages(n).join('–')+'\n\n> '+n.excerpt.replace(/\n/g,'\n> ')+'\n\n'+(n.finalNote?'### 最终笔记\n\n'+n.finalNote.text+'\n\n':'')+n.answers.filter(a=>a.status==='ready').map(a=>'### '+a.q+'\n\n'+(a.edited??a.original)).join('\n\n')).join('\n\n'),'text/markdown')}
async function exportBackup(){
  const books=[];for(const b of await listBooks()){const data=new Uint8Array(await b.pdf.arrayBuffer());let binary='';for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));books.push({...b,pdf:btoa(binary),ocrPages:(await listPageCaches(b.id)).filter(p=>p.words?.length),notes:(await listAnnotations(b.id)).map(n=>({...n,answers:n.answers.map(a=>({...a,html:undefined,status:a.status==='pending'?'failed':a.status,error:a.status==='pending'?'备份时尚未完成':a.error}))}))})}
  download('margin-backup.json',JSON.stringify({version:1,books}),'application/json');
}
async function restoreBackup(file){
  const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.books))throw Error('无效备份');
  // Import PDF bytes and notes, never executable HTML from backups. Existing notes win.
  for(const b of data.books){
    if(typeof b.pdf!=='string'||typeof b.name!=='string'||!Array.isArray(b.notes))throw Error('无效备份条目');
    const bytes=Uint8Array.from(atob(b.pdf),c=>c.charCodeAt(0));const id=await fingerprint(bytes);if(id!==b.id)throw Error('PDF 指纹不匹配');
    const existed=await getBook(id),item=await importBook(new File([bytes],b.name+'.pdf',{type:'application/pdf'}));
    if(!existed){item.page=Math.min(item.total,Math.max(1,Number(b.page)||1));item.cover=b.cover!==false;await putBook(item)}
    if(Array.isArray(b.ocrPages))for(const cached of b.ocrPages){if(!Number.isInteger(cached.page)||cached.page<1||cached.page>item.total||typeof cached.text!=='string'||!Array.isArray(cached.words)||await getPageCache(id,cached.page))continue;const words=cached.words.filter(w=>typeof w.text==='string'&&['x','y','w','h'].every(k=>Number.isFinite(w[k])&&w[k]>=0&&w[k]<=1)&&w.x+w.w<=1.001&&w.y+w.h<=1.001).slice(0,18000);await putPageCache({bookId:id,page:cached.page,text:cached.text.slice(0,250000),words})}
    const present=new Set((await listAnnotations(id)).map(n=>n.id));
    for(const n of b.notes){
      if(typeof n.id!=='string'||present.has(n.id)||n.bookId!==id||typeof n.excerpt!=='string'||!Array.isArray(n.anchors)||!Array.isArray(n.answers))continue;
      const anchors=n.anchors.filter(a=>Number.isInteger(a.page)&&a.page>=1&&a.page<=item.total&&Array.isArray(a.boxes)).map(a=>({page:a.page,boxes:a.boxes.filter(r=>['x','y','w','h'].every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1)&&r.x+r.w<=1.001&&r.y+r.h<=1.001)}));
      if(!anchors.length)continue;
      const answers=n.answers.filter(a=>typeof a.q==='string'&&typeof a.original==='string').map(a=>({id:typeof a.id==='string'?a.id:crypto.randomUUID(),q:a.q,original:a.original,edited:typeof a.edited==='string'?a.edited:undefined,created:Number(a.created)||Date.now(),source:[...Object.keys(providers),'legacy','personal','web'].includes(a.source)?a.source:'personal',aiModel:validModel(a.aiModel)?a.aiModel:'',teaching:teachingSteps.includes(a.teaching)?a.teaching:undefined,visualize:a.visualize===true,attachPage:a.attachPage===true,contextPages:Array.isArray(a.contextPages)?a.contextPages.filter(Number.isInteger).slice(0,5):[],status:a.status==='ready'?'ready':'failed',error:'导入未完成记录',diagram:validateTimeline(a.diagram),model:models[a.model]?a.model:null,animationState:{at:Math.max(0,Number(a.animationState?.at)||0),params:boundedParams(a.model,a.animationState?.params)},sources:Array.isArray(a.sources)?a.sources.filter(s=>typeof s.title==='string'&&typeof s.url==='string').slice(0,9):[]}));
      await putAnnotation({id:n.id,bookId:id,excerpt:n.excerpt,anchors,answers,finalNote:n.finalNote&&typeof n.finalNote.text==='string'?{...n.finalNote,text:n.finalNote.text.slice(0,64000),model:models[n.finalNote.model]?n.finalNote.model:null,diagram:validateTimeline(n.finalNote.diagram),animationState:{at:Math.max(0,Number(n.finalNote.animationState?.at)||0),params:boundedParams(n.finalNote.model,n.finalNote.animationState?.params)}}:undefined,title:typeof n.title==='string'?n.title.slice(0,96):undefined,updated:Number(n.updated)||Date.now(),state:['unread','review','understood','viewed'].includes(n.state)?n.state:'viewed',created:Number(n.created)||Date.now()});
    }
  }
  if(book)notes=await listAnnotations(book.id);drawHighlights();renderCards();updateMeta();await renderLibrary();
}
function readSelection(){
  const s=getSelection();if(!s||s.isCollapsed)return false;
  const anchor=s.anchorNode?.parentElement?.closest('.paper'),focus=s.focusNode?.parentElement?.closest('.paper');
  if(!anchor?.dataset.page||!focus?.dataset.page)return false;
  const value=s.toString().trim();if(!value)return false;
  const range=s.getRangeAt(0),rects=[...range.getClientRects()];
  const anchors=normalizeRects(rects,[$('left'),$('right')].map(el=>({page:Number(el.dataset.page),rect:el.getBoundingClientRect()})));
  if(!anchors.length)return false;
  selection=value.slice(0,32000);selectionAnchors=anchors;active=anchors[0].page;updateMeta();
  const rect=range.getBoundingClientRect(),tools=$('selection-tools');tools.hidden=false;
  tools.style.left=Math.max(5,Math.min(innerWidth-tools.offsetWidth-5,rect.left+rect.width/2-tools.offsetWidth/2))+'px';tools.style.top=Math.max(48,rect.top-tools.offsetHeight-6)+'px';return true;
}
async function ensureAnnotation(){
  const existing=current();if(tab==='current'&&existing&&!selection)return existing;
  if(!book)return null;
  const excerpt=selection||texts.get(active)||'';if(!excerpt){status('本页无可提取文字，请先点击 OCR');return null}
  const n={id:crypto.randomUUID(),bookId:book.id,excerpt:excerpt.slice(0,32000),anchors:selectionAnchors.length?structuredClone(selectionAnchors):[{page:active,boxes:[]}],answers:[],state:'viewed',created:Date.now()};
  await persist(n);await selectNote(n);return n;
}
async function requestAnswer(n,a){
  if(pending||!config)return;pending=true;a.status='pending';a.error='';$('ask').disabled=true;status('正在生成…');
  try{
    await persist(n);if(book?.id===n.bookId&&currentId===n.id){scrollLatest=true;renderCards()}
    const history=answerHistory(n.answers,a.id);
    const doc=pdf,sourceBook=book?.id,sourcePage=pages(n)[0],around=[];if(sourceBook===n.bookId&&doc){const pset=new Set(pages(n).flatMap(p=>[p-1,p,p+1]).filter(p=>p>=1&&p<=doc.numPages));for(const p of [...pset].slice(0,5)){try{around.push({page:p,text:await readPageText(doc,n.bookId,p)})}catch{}}}
    const context=sourceContext({excerpt:n.excerpt,selectedPage:sourcePage,around});let image;if(a.attachPage&&sourceBook===n.bookId&&doc){const p=await doc.getPage(sourcePage),v=p.getViewport({scale:1.5}),can=document.createElement('canvas');can.width=Math.ceil(v.width);can.height=Math.ceil(v.height);await p.render({canvasContext:can.getContext('2d'),viewport:v}).promise;image=can.toDataURL('image/png').split(',')[1];}const sources=n.answers.flatMap(v=>v.sources||[]).slice(-9);
    const r=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json','x-reader-token':config.token},body:JSON.stringify({provider:a.source,aiModel:a.aiModel,teaching:a.teaching,question:a.q.slice(0,4000),page:sourcePage,context,history,visualize:a.visualize,sources,image})}),data=await r.json();
    if(!r.ok)throw Error(data.error||'请求失败');
    if(data.provider!==a.source)throw Error('AI 服务与所选来源不一致，请刷新后重试');
    a.aiModel=data.aiModel||a.aiModel;
    a.original=data.answer;a.diagram=data.diagram||[];a.model=models[data.model]?data.model:null;a.sources=sources;a.contextPages=around.map(p=>p.page);a.status='ready';
    const latest=(await listAnnotations(n.bookId)).find(v=>v.id===n.id);if(latest){latest.answers=latest.answers.map(v=>v.id===a.id?a:v);if(book?.id!==n.bookId||currentId!==n.id||tab!=='current'||$('main').classList.contains('panel-closed'))latest.state='unread';await persist(latest);status(latest.state==='unread'?'已保存 · 待查看':'已保存')}
  }catch(e){a.status='failed';a.error=e.message;const latest=(await listAnnotations(n.bookId)).find(v=>v.id===n.id);if(latest){latest.answers=latest.answers.map(v=>v.id===a.id?a:v);await persist(latest)}status(e.message)}
  finally{pending=false;$('ask').disabled=false;if(book?.id===n.bookId){if(currentId===n.id&&tab==='current')scrollLatest=true;updateMeta();renderCards()}}
}
async function startGuide(q){
 return ask(q||'围绕这段原文，先问我一个问题',false,'guide');
}
async function ask(q,visualize=false,teaching){
  if(pending||!q.trim())return;const choice=aiChoice();const n=await ensureAnnotation();if(!n)return;noteMode='chat';updateMeta();
  const a={id:crypto.randomUUID(),q,original:'',source:choice.provider,aiModel:choice.aiModel,teaching,created:Date.now(),status:'pending',visualize,attachPage};
  attachPage=false;$('attach-page').setAttribute('aria-pressed',false);n.answers.push(a);await requestAnswer(n,a);
}
async function newNote(){const n=await ensureAnnotation();if(!n)return;noteMode='final';updateMeta();const el=$('cards');el.replaceChildren();renderFinalNote(n,el)()}
async function searchWeb(query){
 const choice=aiChoice();
 if(pending||!book)return;const supplied=typeof query==='string'?query:null;
 const q=(supplied??prompt('公开搜索关键词（关键词发送给公开搜索源；AI 解释使用必要原文）', (selection||$('question').value||current()?.excerpt||'').slice(0,150)))?.trim();
 if(!q)return;if(q.length>200){status('搜索关键词最多 200 字符');return}
 const n=await ensureAnnotation();if(!n)return;noteMode='chat';pending=true;updateMeta();status('正在搜索公开资料…');
 const a={id:crypto.randomUUID(),q,source:'web',original:'',status:'pending',created:Date.now()};n.answers.push(a);await persist(n);renderCards();
 try{const r=await fetch('/api/search',{method:'POST',headers:{'Content-Type':'application/json','x-reader-token':config.token},body:JSON.stringify({query:q})}),data=await r.json();if(!r.ok)throw Error(data.error||'搜索失败');a.sources=data.sources||[];a.original=a.sources.length?'已找到 '+a.sources.length+' 条公开索引结果。可打开来源或继续提问，让 AI 结合原文解释。':'未找到匹配结果，请尝试更具体的关键词。';if(data.warnings?.length)a.original+='\n'+data.warnings.join('；');a.status='ready';}
 catch(e){a.status='failed';a.error=e.message}
 finally{pending=false;const latest=(await listAnnotations(n.bookId)).find(v=>v.id===n.id);if(latest){latest.answers=latest.answers.map(v=>v.id===a.id?a:v);if(book?.id!==n.bookId||currentId!==n.id)latest.state='unread';await persist(latest)}if(book?.id===n.bookId){updateMeta();renderCards()}status(a.status==='ready'?'搜索结果已保存':a.error)}
 if(a.status==='ready'&&a.sources?.length&&choice.provider!=='demo'&&choice.provider===aiChoice().provider&&book?.id===n.bookId&&currentId===n.id){const latest=current();const explain={id:crypto.randomUUID(),q:'结合搜索结果解释：'+q,original:'',source:choice.provider,aiModel:choice.aiModel,created:Date.now(),status:'pending',visualize:false};latest.answers.push(explain);await requestAnswer(latest,explain)}
}
async function readPageText(doc,id,page){
 const key=id+':'+page;if(pageMemory.has(key))return pageMemory.get(key);const cached=await getPageCache(id,page);
 if(cached){pageMemory.set(key,cached.text||'');return cached.text||''}
 const p=await doc.getPage(page),data=await p.getTextContent(),text=data.items.map(x=>x.str||'').join(' ');pageMemory.set(key,text);if(text.trim())await putPageCache({bookId:id,page,text});return text;
}
function drawOCRLayer(layer,words,vp){
 layer.classList.add('ocr-layer');for(const w of words){
  const span=document.createElement('span');span.textContent=w.text+' ';span.style.left=w.x*vp.width+'px';span.style.top=w.y*vp.height+'px';span.style.fontSize=Math.max(6,w.h*vp.height)+'px';span.style.height=w.h*vp.height+'px';span.style.lineHeight='1';span.style.width='auto';layer.append(span);const target=w.w*vp.width;const measured=span.getBoundingClientRect().width;if(measured&&target)span.style.transform='scaleX('+target/measured+')';
 }
}
async function runOCR(){
 if(!pdf||!book||turning||loading)return;
 const languages=config.ocrLanguages||[];if(!languages.length){alert('本机未安装 Tesseract OCR。请安装后重启 Margin。');return}
 const p=active,doc=pdf,id=book.id;const regular=await doc.getPage(p),content=await regular.getTextContent();if(content.items.some(i=>i.str?.trim())){status('本页已有可选择的文字，无需 OCR');return}
 const language=prompt('OCR 语言（本机可用：'+languages.join(', ')+'；中英混排可用 chi_sim+eng）',languages.includes('chi_sim')?'chi_sim+eng':languages[0]);if(!language)return;
 status('正在本机识别第 '+p+' 页…');const viewport=regular.getViewport({scale:2.2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await regular.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
 const res=await fetch('/api/ocr',{method:'POST',headers:{'Content-Type':'application/json','x-reader-token':config.token},body:JSON.stringify({png:canvas.toDataURL('image/png').split(',')[1],language})}),data=await res.json();if(!res.ok)throw Error(data.error||'OCR 失败');await putPageCache({bookId:id,page:p,text:data.text,words:data.words});pageMemory.set(id+':'+p,data.text);if(book?.id===id){await render();status(data.words.length?'OCR 完成 · 可圈选识别文字':'未识别到文字')}
}
function navRow(label,detail,fn){const b=makeButton('',fn,'nav-row'),title=document.createElement('strong'),p=document.createElement('p');title.textContent=label;p.textContent=detail;b.append(title,p);return b}
async function jumpPage(p){if(!pdf||!Number.isInteger(p)||p<1||p>pdf.numPages)return;const old=active;if(spreadIndex(spreads,p)!==index)await go(spreadIndex(spreads,p),false);active=p;await savePosition();updateMeta();if(old!==p)status('已定位 P. '+p)}
async function openNav(mode){
 if(!pdf)return;navMode=mode;searchVersion++;const results=$('nav-results');results.replaceChildren();$('nav-input').value='';$('nav-form').hidden=mode==='toc';$('nav-title').textContent=mode==='toc'?'目录':mode==='jump'?'跳转页码':'全书知识搜索';$('nav-hint').textContent=mode==='toc'?'选择章节跳转原文':mode==='jump'?'输入 PDF 物理页码，或书内印刷页标签':'原文、高亮、问答及最终笔记 · 本机检索';$('nav-input').placeholder=mode==='jump'?'页码（例如 120）':'输入关键词';$('nav-dialog').showModal();
 if(mode!=='toc'){$('nav-input').focus();return}
 const doc=pdf,outline=await doc.getOutline();
 async function walk(items,depth=0){for(const item of items||[]){let dest=item.dest,pg=null;try{if(typeof dest==='string')dest=await doc.getDestination(dest);if(Array.isArray(dest)){pg=typeof dest[0]==='number'?dest[0]+1:(await doc.getPageIndex(dest[0]))+1}}catch{}if(pg){const row=navRow(item.title,'P. '+pg,async()=>{$('nav-dialog').close();await jumpPage(pg)});row.style.paddingLeft=(5+depth*12)+'px';results.append(row)}if(item.items?.length)await walk(item.items,depth+1)}}
 await walk(outline);
 if(!results.children.length){const p=document.createElement('p');p.className='empty';p.textContent='此 PDF 未提供书签目录。可直接用页码或搜索定位。';results.append(p)}
}
async function performSearch(q){
 const v=++searchVersion,doc=pdf,id=book?.id,results=$('nav-results');results.replaceChildren();if(!q.trim()||!doc)return;
 const matches=searchNotes(notes,q);const add=hit=>results.append(navRow(hit.kind+' · P. '+hit.page,hit.title+' — '+hit.snippet,async()=>{$('nav-dialog').close();await jumpPage(hit.page);const n=notes.find(n=>n.id===hit.noteId);if(n)await selectNote(n);if(n&&hit.kind!=='最终笔记'&&hit.kind!=='高亮'){noteMode='chat';updateMeta();renderCards()}}));
 for(const m of matches.slice(0,100))add(m);let count=matches.length,scanned=0;for(let p=1;p<=doc.numPages;p++){if(v!==searchVersion||book?.id!==id||!$('nav-dialog').open)return;try{const text=await readPageText(doc,id,p),snippet=matchSnippet(text,q);if(snippet){count++;if(count<=180)add({kind:'原文',page:p,title:'PDF 文本',snippet})}}catch{}scanned++;$('nav-hint').textContent='已检索 '+scanned+' / '+doc.numPages+' 页 · '+count+' 个命中';if(p%5===0)await new Promise(r=>setTimeout(r,0))}
 if(!count){const el=document.createElement('p');el.className='empty';el.textContent='没有找到匹配的原文或笔记。扫描页需先 OCR。';results.append(el)}if(count>180)$('nav-hint').textContent+='（显示前 180 条）';
}
$('search-selection').onclick=$('web-search').onclick=run(()=>searchWeb());$('attach-page').onclick=()=>{attachPage=!attachPage;$('attach-page').setAttribute('aria-pressed',attachPage)};
$('final-note-tab').onclick=()=>{noteMode='final';updateMeta();renderCards()};$('chat-tab').onclick=()=>{noteMode='chat';updateMeta();renderCards()};
$('toc').onclick=run(()=>openNav('toc'));$('search-book').onclick=run(()=>openNav('search'));$('num').onclick=run(()=>openNav('jump'));$('ocr').onclick=run(runOCR);
$('nav-close').onclick=()=>$('nav-dialog').close();$('nav-dialog').addEventListener('close',()=>{searchVersion++});
$('nav-form').onsubmit=e=>{e.preventDefault();const q=$('nav-input').value.trim();if(navMode==='jump'){const p=parseJump(q,pageLabels,pdf?.numPages||0);if(!p){$('nav-hint').textContent='页码无效';return}$('nav-dialog').close();jumpPage(p).catch(showError)}else performSearch(q).catch(showError)};
setupAppearance();
const compact=matchMedia('(max-width:740px)');
const layoutKey=()=>compact.matches?'margin-layout-mobile':'margin-layout-desktop';
const preferredSingle=()=>localStorage.getItem(layoutKey())?localStorage.getItem(layoutKey())==='single':compact.matches;
let singlePage=preferredSingle();
function pageGroups(){
 return singlePage?Array.from({length:pdf.numPages},(_,i)=>[i+1,null]):makeSpreads(pdf.numPages,cover);
}
function syncPageLayout(){
 $('spread').classList.toggle('single',singlePage);
 $('show-single').setAttribute('aria-pressed',singlePage);
 $('show-spread').setAttribute('aria-pressed',!singlePage);
 $('cover').hidden=singlePage;
 for(const [id,label] of [['prev','上一'],['next','下一']]){
  const action=label+(singlePage?'页':'跨页');
  $(id).setAttribute('aria-label',action);$(id).title=action+(id==='prev'?' ←':' →');
 }
}
async function changePageLayout(single,remember=true){
 if(turning||loading||singlePage===single)return;
 singlePage=single;
 if(remember)localStorage.setItem(layoutKey(),single?'single':'spread');
 syncPageLayout();
 if(!pdf)return;
 clearSelection();zoom=1;spreads=pageGroups();index=spreadIndex(spreads,active);
 await render({keepSidebar:true});$('scroll').scrollTo(0,0);
}
syncPageLayout();
$('show-single').onclick=run(()=>changePageLayout(true));
$('show-spread').onclick=run(()=>changePageLayout(false));
document.addEventListener('keydown',e=>{
  const target=e.target instanceof HTMLElement?e.target:null;
  const editing=target&&(target.matches('input,textarea,select,[contenteditable="true"]')||target.isContentEditable);
  const control=target?.closest('button,a,summary,[role="button"],[role="slider"],[role="separator"]');
  const modalOpen=$('library').open||$('nav-dialog').open||$('ai-dialog').open||$('appearance').matches(':popover-open');
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==='Space'&&!editing&&!modalOpen){e.preventDefault();togglePanel().catch(showError);return}
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!editing&&e.key.toLowerCase()==='f'&&!modalOpen){e.preventDefault();openNav('search').catch(showError);return}
  if(editing||control||e.altKey||e.ctrlKey||e.metaKey||modalOpen)return;
  const readerView=target&&(target===document.body||target===document.documentElement||target===$('main')||target.closest('.reader'));
  if(!readerView)return;
  if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();go(index-1)}
  if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();go(index+1)}
  if(e.key==='Escape'){clearSelection();updateMeta()}
});
$('spread').addEventListener('pointerup',e=>{if(turning||loading||readSelection())return;const el=e.target.closest('.paper');if(!el?.dataset.page)return;const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,p=Number(el.dataset.page);const n=[...notes].reverse().find(n=>n.anchors.some(a=>a.page===p&&a.boxes.some(b=>containsPoint(b,x,y))));if(n){selectNote(n).catch(showError);return}clearSelection();active=p;updateMeta();savePosition().catch(showError)});
$('spread').addEventListener('contextmenu',e=>{if(readSelection())e.preventDefault()});
$('selection-tools').addEventListener('pointerdown',e=>e.preventDefault());
$('close-selection').onclick=()=>{clearSelection();updateMeta()};
$('highlight-selection').onclick=run(ensureAnnotation);
$('guide-selection').onclick=run(()=>startGuide());
$('guide').onclick=run(()=>{
 if(pending)return;
 if(learning())return ask('直接讲解答案',false,'reveal');
 const q=$('question').value.trim();$('question').value='';return startGuide(q);
});
$('explain-selection').onclick=run(()=>ask('解释这段内容的运行原理'));$('visual-selection').onclick=run(()=>ask('生成直观的交互讲解',true));
$('explain').onclick=run(()=>{const q=$('question').value.trim();$('question').value='';return ask(q||'解释这段内容的运行原理')});$('visual').onclick=run(()=>{const q=$('question').value.trim();$('question').value='';return ask(q||'生成直观的交互讲解',true)});
$('new-note').onclick=run(newNote);
$('ask').onclick=run(async()=>{const q=$('question').value.trim();if(q&&!pending){$('question').value='';await ask(q,false,learning()?'respond':undefined)}});
$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('ask').click()}});
$('prev').onclick=run(()=>go(index-1));$('next').onclick=run(()=>go(index+1));
$('progress').oninput=()=>{
 if(!pdf)return;
 const bar=$('progress'),page=Math.max(1,Number(bar.value)),percent=page/pdf.numPages*100;
 bar.value=page;bar.style.setProperty('--range-progress',percent+'%');
 $('progress-label').textContent='第 '+page+' 页';$('percent').textContent=Math.round(percent)+'%';
};
$('progress').onchange=run(async()=>{if(!turning&&!loading)await jumpPage(Math.max(1,Number($('progress').value)));else updateMeta()});
$('zoomout').onclick=run(async()=>{if(pdf&&!turning&&!loading){zoom=Math.max(.7,zoom-.1);clearSelection();await render()}});
$('zoomin').onclick=run(async()=>{if(pdf&&!turning&&!loading){zoom=Math.min(2.5,zoom+.1);clearSelection();await render()}});
$('cover').onclick=run(async()=>{if(pdf&&!turning&&!loading){cover=!cover;spreads=pageGroups();index=spreadIndex(spreads,active);clearSelection();await render()}});
$('explanation-tab').onclick=()=>showHistory(false);$('followup-tab').onclick=()=>showHistory(false);$('review-toggle').onclick=()=>showHistory(true);$('new-thread').onclick=newThread;$('history-search').oninput=renderCards;
$('jump').onclick=run(()=>selectNote(current(),true));
$('library-toggle').onclick=run(async()=>{await renderLibrary();$('library').showModal()});
$('library-close').onclick=()=>$('library').close();
$('file').onchange=run(async()=>{let item;for(const f of $('file').files)item=await importBook(f);$('file').value='';await renderLibrary();if(item)await openBook(item)});
$('export-backup').onclick=run(exportBackup);$('backup').onchange=run(async()=>{const f=$('backup').files[0];if(f)await restoreBackup(f);$('backup').value=''});
function setReaderFocusMode(focused,persist=true){$('main').classList.toggle('panel-closed',focused);const button=$('panel-toggle'),label=focused?'打开讲解侧栏':'进入纯阅读模式';button.setAttribute('aria-pressed',String(!focused));button.setAttribute('aria-label',label);button.title=label+'（Ctrl+Shift+Space）';if(persist)localStorage.setItem('margin-reader-focus',focused?'1':'0')}
setReaderFocusMode((localStorage.getItem('margin-reader-focus')??(compact.matches?'1':'0'))==='1',false);
async function togglePanel(forceClose=false){const focused=forceClose||!$('main').classList.contains('panel-closed');setReaderFocusMode(focused);if(pdf&&!turning)await render({keepSidebar:true})}
$('panel-toggle').onclick=run(()=>togglePanel());$('close-panel').onclick=run(()=>togglePanel(true));
let panelWidth=Math.max(300,Math.min(680,Number(localStorage.getItem('margin-panel-width'))||420));
function setPanelWidth(w){panelWidth=Math.round(Math.max(300,Math.min(680,innerWidth*.65,w)));document.documentElement.style.setProperty('--panel-width',panelWidth+'px');localStorage.setItem('margin-panel-width',String(panelWidth))}
setPanelWidth(panelWidth);
// In-app magnetic inspector. It remains the same DOM and conversation when detached.
const layout=readLayout(localStorage.getItem('margin-inspector-layout'));
let floating=layout.floating,point={x:layout.x,y:layout.y};
let activeFloat=false,drag=null,panelMotion=null,spreadMotion=null;
const main=$('main'),inspector=$('workspace'),dock=$('dock-toggle'),header=$('thread-title');
const isDesktop=()=>innerWidth>=DESKTOP_MIN;
function geometry(){return floatBounds({width:main.clientWidth,height:main.clientHeight},panelWidth,point)}
function applyLayout(){
 activeFloat=floating&&isDesktop();main.classList.toggle('panel-floating',activeFloat);
 dock.hidden=!isDesktop();dock.setAttribute('aria-pressed',activeFloat);
 dock.setAttribute('aria-label',activeFloat?'贴合右侧':'浮动笔记窗');dock.title=activeFloat?'贴合右侧（拖至右边缘也可）':'浮动笔记窗（也可拖动标题）';
 dock.querySelector('svg').innerHTML=activeFloat?'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M14 5v14m-7-7h4m-2-2 2 2-2 2"/>':'<rect x="3.5" y="7" width="13" height="13" rx="2.5"/><path d="M9 4h9a2 2 0 0 1 2 2v9M13 11l6-6m-4 0h4v4"/>';
 if(activeFloat){const b=geometry();inspector.style.setProperty('--float-x',b.x+'px');inspector.style.setProperty('--float-y',b.y+'px');inspector.style.setProperty('--float-w',b.w+'px');inspector.style.setProperty('--float-h',b.h+'px')}
}
function persistLayout(){localStorage.setItem('margin-inspector-layout',JSON.stringify({floating,x:point.x,y:point.y}))}
function animateInspector(before){if(!before||matchMedia('(prefers-reduced-motion: reduce)').matches||typeof inspector.animate!=='function')return;const after=inspector.getBoundingClientRect();if(!after.width||!after.height)return;
 panelMotion?.cancel();panelMotion=inspector.animate([{transformOrigin:'top left',transform:'translate('+(before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+(before.width/after.width)+','+(before.height/after.height)+')'},{transformOrigin:'top left',transform:'none'}],{duration:350,easing:'cubic-bezier(.18,.9,.26,1)'});
}
function animateSpread(before){if(!before||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const el=$('spread');spreadMotion?.cancel();const after=el.getBoundingClientRect();if(!after.width||!after.height||typeof el.animate!=='function')return;spreadMotion=el.animate([{transformOrigin:'top left',transform:'translate('+(before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+(before.width/after.width)+','+(before.height/after.height)+')'},{transformOrigin:'top left',transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.8,.25,1)'})}
async function relayout(before){if(pdf&&!turning&&!loading){await render({keepSidebar:true});animateSpread(before)}}
async function flipLayout(next){
 if(!isDesktop())return;const before=inspector.getBoundingClientRect(),beforeSpread=$('spread').getBoundingClientRect();
 if(next&&!floating){point={x:Math.max(12,main.clientWidth-panelWidth-100),y:24}}
 floating=next;applyLayout();persistLayout();animateInspector(before);await relayout(beforeSpread);
}
dock.onclick=run(()=>flipLayout(!floating));
header.addEventListener('pointerdown',e=>{
 if(!isDesktop()||e.button!==0||turning||loading)return;
 const pane=inspector.getBoundingClientRect(),bounds=main.getBoundingClientRect();
 drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,offsetX:e.clientX-pane.left,offsetY:e.clientY-pane.top,initialFloating:floating,initialPoint:{...point},bounds,moved:false,near:false};header.setPointerCapture(e.pointerId);
});
header.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7)return;
 let beforeSpread=null;if(!drag.moved){drag.moved=true;panelMotion?.cancel();beforeSpread=$('spread').getBoundingClientRect();document.body.classList.add('dragging-inspector')}
 e.preventDefault();floating=true;point={x:e.clientX-drag.bounds.left-drag.offsetX,y:e.clientY-drag.bounds.top-drag.offsetY};applyLayout();if(beforeSpread)animateSpread(beforeSpread);
 const b=geometry();drag.near=nearDock(b.x,b.w,main.clientWidth);main.classList.toggle('dock-preview',drag.near);
});
async function endDrag(e,cancelled=false){
 if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;if(!d.moved)return;
 const before=inspector.getBoundingClientRect(),beforeSpread=$('spread').getBoundingClientRect();document.body.classList.remove('dragging-inspector');main.classList.remove('dock-preview');
 if(cancelled){floating=d.initialFloating;point=d.initialPoint}else if(d.near){floating=false}else{const b=geometry();point={x:b.x,y:b.y}}
 applyLayout();persistLayout();animateInspector(before);await relayout(beforeSpread);
}
header.addEventListener('pointerup',e=>endDrag(e).catch(showError));header.addEventListener('pointercancel',e=>endDrag(e,true).catch(showError));
applyLayout();mountOptics();
$('resize-panel').onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const start=e.clientX,width=panelWidth,handle=e.currentTarget;handle.setPointerCapture(e.pointerId);document.body.classList.add('resizing-panel');
  handle.onpointermove=m=>setPanelWidth(width+start-m.clientX);
  const end=()=>{handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null;document.body.classList.remove('resizing-panel');if(pdf&&!turning)render({keepSidebar:true}).catch(showError)};
  handle.onpointerup=end;handle.onpointercancel=end;
};
$('resize-panel').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setPanelWidth(panelWidth+(e.key==='ArrowLeft'?20:-20));if(pdf&&!turning)render({keepSidebar:true}).catch(showError)}};
let resize;
function fitAfterResize(){
 if(turning||loading){resize=setTimeout(fitAfterResize,140);return}
 if(localStorage.getItem('margin-reader-focus')===null)setReaderFocusMode(compact.matches,false);
 applyLayout();
 const single=preferredSingle();
 if(single!==singlePage){changePageLayout(single,false).catch(showError);return}
 if(pdf){clearSelection();render({keepSidebar:true}).catch(showError)}
}
window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(fitAfterResize,140)});
try{
  config=await(await fetch('/api/config')).json();aiChoice=setupAI(config,()=>{
    attachPage=false;$('attach-page').setAttribute('aria-pressed',false);
  });
  let books=await listBooks();if(!books.length){const blob=await(await fetch('/sample.pdf')).blob();books=[await importBook(new File([blob],'The Mechanics of a Request.pdf'),true)]}
  const last=localStorage.getItem('margin-last-book');await openBook(books.find(b=>b.id===last)||books.sort((a,b)=>b.updated-a.updated)[0]);
}catch(e){showError(e)}
