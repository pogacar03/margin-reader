import * as pdfjs from '/pdfjs/build/pdf.mjs';
import {makeSpreads,spreadIndex} from './spreads.js';
import {listBooks,getBook,putBook,listAnnotations,putAnnotation,removeAnnotation,removeBook,fingerprint} from './storage.js';
import {normalizeRects,containsPoint,reviewCount} from './anchors.js';
import {threadTitle,filterThreads} from './threads.js';
pdfjs.GlobalWorkerOptions.workerSrc='/pdfjs/build/pdf.worker.mjs';
const $=id=>document.getElementById(id);
let pdf=null,spreads=[],index=0,active=1,zoom=1,cover=true,book=null,config=null,selection='',selectionAnchors=[],pending=false,turning=false,loading=false,seq=0,tab='all',notes=[],texts=new Map(),parts=[],currentId=null;
const status=s=>{$('status').textContent=s};
const showError=e=>{status(e.message||String(e));console.error(e)};
const run=fn=>()=>Promise.resolve().then(fn).catch(showError);
const drafts=new Map(), composers=new Map(), scrollByThread=new Map();
let renderedKey='',composerKey='',scrollLatest=false;
const threadKey=()=>book?.id+':'+(currentId||'new');
function rememberThread(){if(book){if(currentId&&tab==='current')localStorage.setItem('margin-thread-'+book.id,currentId);else localStorage.removeItem('margin-thread-'+book.id)}}
function syncComposer(){const k=threadKey();if(k===composerKey)return;if(composerKey)composers.set(composerKey,$('question').value);composerKey=k;$('question').value=composers.get(k)||'';}
function showPanel(){const changed=$('main').classList.contains('panel-closed');$('main').classList.remove('panel-closed');$('panel-toggle').setAttribute('aria-pressed',true);return changed;}
const current=()=>notes.find(n=>n.id===currentId);
const pages=n=>n.anchors.map(a=>a.page);
const noteLabel=n=>n.state==='unread'?'未查看':n.state==='review'?'待回顾':n.state==='understood'?'已理解':'已查看';
const makeButton=(label,fn,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=run(fn);return b};
function clearSelection(){selection='';selectionAnchors=[];$('selection-tools').hidden=true;getSelection()?.removeAllRanges()}
async function savePosition(){if(!book)return;book={...book,page:active,cover,updated:Date.now()};localStorage.setItem('margin-last-book',book.id);await putBook(book)}
function updateMeta(){
  const real=(spreads[index]||[]).filter(Boolean),n=current();
  $('num').textContent=real.join('–')+' / '+(pdf?.numPages||0);
  $('progress-label').textContent=real.length?'第 '+real.join('–')+' 页':'书页';
  $('percent').textContent=pdf?Math.round(Math.max(...real)/pdf.numPages*100)+'%':'0%';
  $('progress').max=Math.max(0,spreads.length-1);$('progress').value=index;
  $('prev').disabled=loading||turning||index===0;$('next').disabled=loading||turning||index===spreads.length-1;
  $('cover').setAttribute('aria-pressed',cover);$('zoom-label').textContent=Math.round(zoom*100)+'%';
  const history=tab==='all'||tab==='review', sourcePages=selectionAnchors.length?selectionAnchors.map(a=>a.page):n&&tab==='current'?pages(n):[active];
  $('thread-title').textContent=history?'侧边对话':tab==='current'&&n?threadTitle(n):'新对话';
  $('history-controls').hidden=!history;$('thread-menu').hidden=!(n&&tab==='current');
  $('source-area').hidden=history||!book;
  $('anchor').textContent='PDF · P. '+sourcePages.join('–');
  $('source-title').textContent=(selection||n?.excerpt||book?.name||'').replace(/\s+/g,' ').slice(0,52);
  $('quote').textContent=selection||n?.excerpt||'当前阅读页。开始提问时会使用本页文字。';
  $('jump').hidden=!(n&&tab==='current');$('context-note').textContent=selection?'已选原文 · '+sourcePages.join('–'):n&&tab==='current'?'关联 PDF · P. '+sourcePages.join('–'):'当前页作为上下文';
  $('review-count').textContent=reviewCount(notes);$('review-toggle').setAttribute('aria-pressed',tab==='review');$('explanation-tab').setAttribute('aria-pressed',tab==='all');
  $('followup-tab').setAttribute('aria-pressed',history);
  $('question').placeholder=n&&tab==='current'?'继续提问…':'问关于这段内容的任何问题…';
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
  tab='current';rememberThread();$('thread-menu').open=false;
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
function renderDiagram(d){
  const wrap=document.createElement('div');wrap.className='diagram-native';const description=document.createElement('p');
  description.textContent='点击节点，查看执行过程。';wrap.append(description);
  for(const step of d.slice(0,12)){
    const b=makeButton(step.label,()=>{description.textContent=step.detail});wrap.append(b);
  }
  return wrap;
}
function renderCards(){
  const el=$('cards'),n=current(),key=tab==='current'&&n?n.id:tab;
  if(renderedKey)scrollByThread.set(renderedKey,el.scrollTop);
  renderedKey=key;el.replaceChildren();$('thread-actions').replaceChildren();
  const restoreScroll=()=>{const target=scrollLatest?el.scrollHeight:(scrollByThread.get(key)??0);scrollLatest=false;el.scrollTop=target;};
  if(tab==='all'||tab==='review'){
    const visible=filterThreads(notes,$('history-search').value,tab==='review');
    const start=makeButton('＋  新建侧边对话',newThread,'history-new');el.append(start);
    if(!visible.length){const p=document.createElement('p');p.className='empty';p.textContent=tab==='review'?'没有待回顾的对话。':($('history-search').value?'没有匹配的对话。':'还没有会话。选中书中的文字，或直接新建对话。');el.append(p)}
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
  if(!n||!n.answers.length){
    const welcome=document.createElement('div');welcome.className='welcome';
    const title=document.createElement('h2');title.textContent=n?'从这里继续理解':'今天想理解什么？';
    const p=document.createElement('p');p.textContent=n?'上下文已关联到原文。对话、图解和笔记会跟随这段高亮一起保存。':'读到不懂的地方，选中原文就可以开始。对话不会打断翻页。';
    const opts=document.createElement('div');opts.className='suggestions';opts.append(makeButton('用具体例子解释',()=>ask('用一个具体例子解释这段内容')),makeButton('绘制运行流程',()=>ask('生成直观的交互讲解',true)),makeButton('写下我的理解',newNote));
    welcome.append(title,p,opts);el.append(welcome);restoreScroll();return;
  }
  for(const a of n.answers){
    const card=document.createElement('article');card.className='card';
    const user=document.createElement('div');user.className='user-message';const title=document.createElement('h3');title.textContent=a.q;user.append(title);
    const label=document.createElement('div');label.className='answer-label';const dot=document.createElement('span');dot.className='answer-dot';
    const source=document.createElement('span');source.textContent=a.source==='demo'?'Margin · 演示':a.source==='codex'?'Codex':a.source==='legacy'?'旧版记录':'我的笔记';
    const meta=document.createElement('span');meta.className='note-meta';meta.textContent=a.edited!==undefined?'已编辑':a.status==='ready'?'已保存':'';
    label.append(dot,source,meta);
    const body=document.createElement('div');body.className='body';body.textContent=a.status==='pending'?'正在生成…':a.status==='failed'?'生成失败：'+a.error:a.edited??a.original;
    if(a.source!=='personal')card.append(user);card.append(label,body);
    if(a.status==='ready'&&a.diagram?.length)card.append(renderDiagram(a.diagram));
    if(a.status==='ready'&&a.source==='demo'&&a.visualize)card.append(demoFrame());
    const actions=document.createElement('div');actions.className='note-actions';
    if(a.status==='ready'){
      const edit=()=>{const input=document.createElement('textarea');input.className='edit';input.value=drafts.get(a.id)??a.edited??a.original;drafts.set(a.id,input.value);input.oninput=()=>drafts.set(a.id,input.value);body.replaceWith(input);actions.replaceChildren(makeButton('保存',async()=>{a.edited=input.value;await persist(n);drafts.delete(a.id);renderCards()}),makeButton('取消',()=>{drafts.delete(a.id);renderCards()}));input.focus()};
      actions.append(makeButton('编辑',edit));if(drafts.has(a.id))queueMicrotask(edit);
      if(a.edited!==undefined)actions.append(makeButton('查看原稿',()=>{body.textContent=a.original}));
      actions.append(makeButton('复制',()=>navigator.clipboard.writeText(a.edited??a.original)));
      actions.append(makeButton('删除笔记',async()=>{if(!confirm('删除这条笔记？'))return;n.answers=n.answers.filter(v=>v.id!==a.id);await persist(n);renderCards()},'danger'));
    }
    if(a.status==='failed')actions.append(makeButton('重试',()=>requestAnswer(n,a)));
    card.append(actions);el.append(card);
  }
  restoreScroll();
}
function getScale(vps){const w=$('scroll').clientWidth-36,h=$('scroll').clientHeight-38;const total=vps.reduce((s,v)=>s+v.width,0);const maxHeight=Math.max(...vps.map(v=>v.height));return Math.max(.2,Math.min(w/total,h/maxHeight,1.65))*zoom}
async function render(){if(!pdf)return;const id=++seq;for(const part of parts){try{part.render?.cancel();part.layer?.cancel()}catch{}}parts=[];const nums=spreads[index],real=nums.filter(Boolean);const ps=await Promise.all(real.map(n=>pdf.getPage(n)));if(id!==seq)return;const map=new Map(real.map((n,i)=>[n,ps[i]]));const vps=nums.map(n=>(map.get(n)||ps[0]).getViewport({scale:1}));const scale=getScale(vps);texts=new Map();const jobs=nums.map(async(n,i)=>{const el=i?$('right'):$('left'),c=el.querySelector('canvas'),l=el.querySelector('.textLayer');el.dataset.page=n||'';el.classList.toggle('blank',!n);l.replaceChildren();el.querySelector('.highlight-layer').replaceChildren();const vp=(map.get(n)||ps[0]).getViewport({scale});el.style.width=vp.width+'px';el.style.height=vp.height+'px';el.style.setProperty('--total-scale-factor',vp.scale);const dpr=Math.min(devicePixelRatio||1,2);c.width=Math.ceil(vp.width*dpr);c.height=Math.ceil(vp.height*dpr);c.style.width=vp.width+'px';c.style.height=vp.height+'px';if(!n){c.getContext('2d').clearRect(0,0,c.width,c.height);return;}const p=map.get(n),part={};parts.push(part);part.render=p.render({canvasContext:c.getContext('2d'),viewport:vp,transform:dpr===1?null:[dpr,0,0,dpr,0,0]});try{await part.render.promise}catch(e){if(e.name==='RenderingCancelledException')return;throw e}if(id!==seq)return;const content=await p.getTextContent();if(id!==seq)return;texts.set(n,content.items.map(i=>i.str||'').join(' '));part.layer=new pdfjs.TextLayer({textContentSource:content,container:l,viewport:vp});await part.layer.render();});await Promise.all(jobs);if(id!==seq)return;await savePosition();if(id!==seq)return;drawHighlights();updateMeta();renderCards();}
function snap(el){const canvas=el.querySelector('canvas');return {src:el.classList.contains('blank')?'':canvas.toDataURL(),width:el.offsetWidth,height:el.offsetHeight,left:el.offsetLeft};}
function createTurn(front,back,direction,oldOther){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();const under=document.createElement('div');under.className='turn-under';under.style.cssText=`left:${oldOther.left}px;width:${oldOther.width}px;height:${oldOther.height}px`;if(oldOther.src){const img=document.createElement('img');img.src=oldOther.src;under.append(img)}$('spread').append(under);const t=document.createElement('div');t.className='turner'+(direction<0?' back':'');t.style.cssText=`left:${front.left}px;width:${front.width}px;height:${front.height}px`;const leaf=document.createElement('div');leaf.className='leaf';for(const [isBack,s] of [[false,front],[true,back]]){const face=document.createElement('div');face.className='face'+(isBack?' backface':'');if(s.src){const im=document.createElement('img');im.src=s.src;face.append(im)}leaf.append(face)}t.append(leaf);$('spread').append(t);return new Promise(resolve=>{requestAnimationFrame(()=>requestAnimationFrame(()=>t.classList.add('run')));setTimeout(()=>under.remove(),260);setTimeout(()=>{t.remove();under.remove();resolve()},580);});}
async function go(target,animate=true){if(!pdf||loading||turning||target===index||target<0||target>=spreads.length)return;turning=true;const direction=target>index?1:-1;const front=snap(direction>0?$('right'):$('left'));const oldOther=snap(direction>0?$('left'):$('right'));clearSelection();index=target;active=spreads[index].find(Boolean);try{await savePosition();updateMeta();await render();if(animate)await createTurn(front,snap(direction>0?$('left'):$('right')),direction,oldOther);$('scroll').scrollTop=0;}catch(e){status(e.message)}finally{turning=false;updateMeta()}}
async function openBook(item){
  if(loading||turning)return;loading=true;status('打开书籍…');try{
    const next=await pdfjs.getDocument({data:new Uint8Array(await item.pdf.arrayBuffer()),cMapUrl:'/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdfjs/standard_fonts/',wasmUrl:'/pdfjs/wasm/'}).promise;
    if(pdf)await pdf.destroy();pdf=next;book={...item,total:next.numPages};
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
    spreads=makeSpreads(pdf.numPages,cover);active=Math.min(pdf.numPages,Math.max(1,item.page||Number(localStorage.getItem('margin-page-'+book.id))||(item.example?2:1)));
    index=spreadIndex(spreads,active);zoom=1;clearSelection();currentId=notes.some(n=>n.id===localStorage.getItem('margin-thread-'+book.id))?localStorage.getItem('margin-thread-'+book.id):null;tab=currentId?'current':'all';$('history-search').value='';$('book').textContent=book.name;
    await render();$('scroll').scrollTop=0;if($('library').open)$('library').close();status('');
  }finally{loading=false;updateMeta()}
}
async function importBook(file,example=false){
  const buf=await file.arrayBuffer(),id=await fingerprint(buf);
  let item=await getBook(id);if(item)return item;
  // Validate PDF before persisting it.
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf.slice(0))}).promise;
  const total=doc.numPages;await doc.destroy();
  item={id,name:(file.name||'Untitled').replace(/\.pdf$/i,''),pdf:new Blob([buf],{type:'application/pdf'}),total,example,updated:Date.now()};
  await putBook(item);return item;
}
async function renderLibrary(){
  const list=$('book-list');list.replaceChildren();
  const books=(await listBooks()).sort((a,b)=>b.updated-a.updated);
  for(const b of books){
    const row=document.createElement('div');row.className='book-row';const coverIcon=document.createElement('span');coverIcon.className='book-icon';
    const info=makeButton('',()=>openBook(b),'book-info'),title=document.createElement('strong'),meta=document.createElement('small');
    title.textContent=b.name;meta.textContent='第 '+(b.page||1)+' / '+b.total+' 页 · '+reviewCount(await listAnnotations(b.id))+' 待回顾';info.append(title,meta);
    row.append(coverIcon,info,makeButton('重命名',async()=>{const name=prompt('书名',b.name)?.trim();if(!name)return;const latest=await getBook(b.id);latest.name=name.slice(0,200);await putBook(latest);if(book?.id===b.id){book={...book,name:latest.name};$('book').textContent=book.name}await renderLibrary()}),makeButton('删除',async()=>{if(pending||loading||turning)return;if(!confirm('删除《'+b.name+'》及相关标注？请先备份。'))return;await removeBook(b.id);if(book?.id===b.id){book=null;pdf?.destroy();pdf=null;notes=[];currentId=null;spreads=[];for(const el of [$('left'),$('right')]){el.dataset.page='';el.querySelector('canvas').width=0;el.querySelector('.textLayer').replaceChildren();el.querySelector('.highlight-layer').replaceChildren()}$('book').textContent='选择一本书';localStorage.removeItem('margin-last-book');updateMeta();renderCards()}await renderLibrary()}));list.append(row);
  }
}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportNotes(selected){download('margin-notes.md',selected.map(n=>'## '+book.name+' · PDF '+pages(n).join('–')+'\n\n> '+n.excerpt.replace(/\n/g,'\n> ')+'\n\n'+n.answers.filter(a=>a.status==='ready').map(a=>'### '+a.q+'\n\n'+(a.edited??a.original)).join('\n\n')).join('\n\n'),'text/markdown')}
async function exportBackup(){
  const books=[];for(const b of await listBooks()){const data=new Uint8Array(await b.pdf.arrayBuffer());let binary='';for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));books.push({...b,pdf:btoa(binary),notes:(await listAnnotations(b.id)).map(n=>({...n,answers:n.answers.map(a=>({...a,html:undefined,status:a.status==='pending'?'failed':a.status,error:a.status==='pending'?'备份时尚未完成':a.error}))}))})}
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
    const present=new Set((await listAnnotations(id)).map(n=>n.id));
    for(const n of b.notes){
      if(typeof n.id!=='string'||present.has(n.id)||n.bookId!==id||typeof n.excerpt!=='string'||!Array.isArray(n.anchors)||!Array.isArray(n.answers))continue;
      const anchors=n.anchors.filter(a=>Number.isInteger(a.page)&&a.page>=1&&a.page<=item.total&&Array.isArray(a.boxes)).map(a=>({page:a.page,boxes:a.boxes.filter(r=>['x','y','w','h'].every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1)&&r.x+r.w<=1.001&&r.y+r.h<=1.001)}));
      if(!anchors.length)continue;
      const answers=n.answers.filter(a=>typeof a.q==='string'&&typeof a.original==='string').map(a=>({id:typeof a.id==='string'?a.id:crypto.randomUUID(),q:a.q,original:a.original,edited:typeof a.edited==='string'?a.edited:undefined,created:Number(a.created)||Date.now(),source:['demo','codex','legacy','personal'].includes(a.source)?a.source:'personal',visualize:a.visualize===true,status:a.status==='ready'?'ready':'failed',error:'导入未完成记录',diagram:Array.isArray(a.diagram)?a.diagram.filter(s=>typeof s.label==='string'&&typeof s.detail==='string').slice(0,12):[]}));
      await putAnnotation({id:n.id,bookId:id,excerpt:n.excerpt,anchors,answers,title:typeof n.title==='string'?n.title.slice(0,96):undefined,updated:Number(n.updated)||Date.now(),state:['unread','review','understood','viewed'].includes(n.state)?n.state:'viewed',created:Number(n.created)||Date.now()});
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
  tools.style.left=Math.max(5,Math.min(innerWidth-tools.offsetWidth-5,rect.left+rect.width/2-tools.offsetWidth/2))+'px';tools.style.top=Math.max(48,rect.top-42)+'px';return true;
}
async function ensureAnnotation(){
  const existing=current();if(tab==='current'&&existing&&!selection)return existing;
  if(!book)return null;
  const excerpt=selection||texts.get(active)||'';if(!excerpt){status('本页无可提取文字，暂不支持 OCR');return null}
  const n={id:crypto.randomUUID(),bookId:book.id,excerpt:excerpt.slice(0,32000),anchors:selectionAnchors.length?structuredClone(selectionAnchors):[{page:active,boxes:[]}],answers:[],state:'viewed',created:Date.now()};
  await persist(n);await selectNote(n);return n;
}
async function requestAnswer(n,a){
  if(pending||!config)return;pending=true;a.status='pending';a.error='';$('ask').disabled=true;status('正在生成…');
  try{
    await persist(n);if(book?.id===n.bookId&&currentId===n.id){scrollLatest=true;renderCards()}
    const history=n.answers.filter(v=>v.id!==a.id&&v.status==='ready').slice(-8).map(v=>({q:v.q.slice(0,4000),a:(v.edited??v.original).slice(0,16000)}));
    const r=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json','x-reader-token':config.token},body:JSON.stringify({question:a.q.slice(0,4000),page:pages(n)[0],context:n.excerpt,history,visualize:a.visualize})}),data=await r.json();
    if(!r.ok)throw Error(data.error||'请求失败');
    a.original=data.answer;a.diagram=data.diagram||[];a.status='ready';
    const latest=(await listAnnotations(n.bookId)).find(v=>v.id===n.id);if(latest){latest.answers=latest.answers.map(v=>v.id===a.id?a:v);if(book?.id!==n.bookId||currentId!==n.id||tab!=='current'||$('main').classList.contains('panel-closed'))latest.state='unread';await persist(latest);status(latest.state==='unread'?'已保存 · 待查看':'已保存')}
  }catch(e){a.status='failed';a.error=e.message;const latest=(await listAnnotations(n.bookId)).find(v=>v.id===n.id);if(latest){latest.answers=latest.answers.map(v=>v.id===a.id?a:v);await persist(latest)}status(e.message)}
  finally{pending=false;$('ask').disabled=false;if(book?.id===n.bookId){if(currentId===n.id&&tab==='current')scrollLatest=true;updateMeta();renderCards()}}
}
async function ask(q,visualize=false){
  if(pending||!q.trim())return;const n=await ensureAnnotation();if(!n)return;
  const a={id:crypto.randomUUID(),q,original:'',source:config?.demo?'demo':'codex',created:Date.now(),status:'pending',visualize};
  n.answers.push(a);await requestAnswer(n,a);
}
async function newNote(){const n=await ensureAnnotation();if(!n)return;const a={id:crypto.randomUUID(),q:'我的笔记',original:'',source:'personal',created:Date.now(),status:'ready'};n.answers.push(a);await persist(n);scrollLatest=true;renderCards();const cards=$('cards').querySelectorAll('.card');[...cards.at(-1).querySelectorAll('button')].find(b=>b.textContent==='编辑')?.click()}
$('spread').addEventListener('pointerup',e=>{if(turning||loading||readSelection())return;const el=e.target.closest('.paper');if(!el?.dataset.page)return;const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,p=Number(el.dataset.page);const n=[...notes].reverse().find(n=>n.anchors.some(a=>a.page===p&&a.boxes.some(b=>containsPoint(b,x,y))));if(n){selectNote(n).catch(showError);return}clearSelection();active=p;updateMeta();savePosition().catch(showError)});
$('spread').addEventListener('contextmenu',e=>{if(readSelection())e.preventDefault()});
$('selection-tools').addEventListener('pointerdown',e=>e.preventDefault());
$('close-selection').onclick=()=>{clearSelection();updateMeta()};
$('highlight-selection').onclick=run(ensureAnnotation);
$('explain-selection').onclick=$('explain').onclick=run(()=>ask('解释这段内容的运行原理'));
$('visual-selection').onclick=$('visual').onclick=run(()=>ask('生成直观的交互讲解',true));
$('new-note').onclick=run(newNote);
$('ask').onclick=run(async()=>{const q=$('question').value.trim();if(q&&!pending){$('question').value='';await ask(q)}});
$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('ask').click()}});
$('prev').onclick=run(()=>go(index-1));$('next').onclick=run(()=>go(index+1));$('progress').onchange=run(()=>go(Number($('progress').value),false));
$('zoomout').onclick=run(async()=>{if(pdf&&!turning&&!loading){zoom=Math.max(.7,zoom-.1);clearSelection();await render()}});
$('zoomin').onclick=run(async()=>{if(pdf&&!turning&&!loading){zoom=Math.min(2.5,zoom+.1);clearSelection();await render()}});
$('cover').onclick=run(async()=>{if(pdf&&!turning&&!loading){cover=!cover;spreads=makeSpreads(pdf.numPages,cover);index=spreadIndex(spreads,active);clearSelection();await render()}});
$('explanation-tab').onclick=()=>showHistory(false);$('followup-tab').onclick=()=>showHistory(false);$('review-toggle').onclick=()=>showHistory(true);$('new-thread').onclick=newThread;$('history-search').oninput=renderCards;
$('jump').onclick=run(()=>selectNote(current(),true));
$('library-toggle').onclick=run(async()=>{await renderLibrary();$('library').showModal()});
$('library-close').onclick=()=>$('library').close();
$('file').onchange=run(async()=>{let item;for(const f of $('file').files)item=await importBook(f);$('file').value='';await renderLibrary();if(item)await openBook(item)});
$('export-backup').onclick=run(exportBackup);$('backup').onchange=run(async()=>{const f=$('backup').files[0];if(f)await restoreBackup(f);$('backup').value=''});
async function togglePanel(forceClose=false){const hidden=forceClose?true:!$('main').classList.contains('panel-closed');$('main').classList.toggle('panel-closed',hidden);$('panel-toggle').setAttribute('aria-pressed',!hidden);if(pdf&&!turning)await render()}
$('panel-toggle').onclick=run(()=>togglePanel());$('close-panel').onclick=run(()=>togglePanel(true));
let panelWidth=Math.max(300,Math.min(680,Number(localStorage.getItem('margin-panel-width'))||380));
function setPanelWidth(w){panelWidth=Math.round(Math.max(300,Math.min(680,innerWidth*.65,w)));document.documentElement.style.setProperty('--panel-width',panelWidth+'px');localStorage.setItem('margin-panel-width',String(panelWidth))}
setPanelWidth(panelWidth);
$('resize-panel').onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();const start=e.clientX,width=panelWidth,handle=e.currentTarget;handle.setPointerCapture(e.pointerId);document.body.classList.add('resizing-panel');
  handle.onpointermove=m=>setPanelWidth(width+start-m.clientX);
  const end=()=>{handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null;document.body.classList.remove('resizing-panel');if(pdf&&!turning)render().catch(showError)};
  handle.onpointerup=end;handle.onpointercancel=end;
};
$('resize-panel').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setPanelWidth(panelWidth+(e.key==='ArrowLeft'?20:-20));if(pdf&&!turning)render().catch(showError)}};
let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(pdf&&!turning&&!loading){clearSelection();render().catch(showError)}},140)});
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,button')||e.metaKey||e.ctrlKey||$('library').open)return;if(e.key==='ArrowLeft'){e.preventDefault();go(index-1)}if(e.key==='ArrowRight'){e.preventDefault();go(index+1)}if(e.key==='Escape'){clearSelection();updateMeta()}});
try{
  config=await(await fetch('/api/config')).json();$('mode').textContent=config.demo?'DEMO · 非实时 AI':'本机 Codex';
  let books=await listBooks();if(!books.length){const blob=await(await fetch('/sample.pdf')).blob();books=[await importBook(new File([blob],'The Mechanics of a Request.pdf'),true)]}
  const last=localStorage.getItem('margin-last-book');await openBook(books.find(b=>b.id===last)||books.sort((a,b)=>b.updated-a.updated)[0]);
}catch(e){showError(e)}
