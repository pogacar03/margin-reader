import {models,defaults,boundedParams,simulate,validateTimeline} from './simulations.js';
const NS='http://www.w3.org/2000/svg';
let graphCounter=0;
function svgEl(name,attrs={},text){const el=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el}
function graph(step,model){
 const list=step.nodes||[],edges=step.edges||[];if(!list.length)return document.createElement('div');
 const id='arrow-'+(++graphCounter),width=320,positions=new Map();let height=110;
 // Dedicated pedagogical layouts keep nodes at stable locations; generic steps use a grid.
 if(model==='bplus-tree'&&list.some(n=>n.id==='root')){positions.set('root',{x:160,y:24,w:84,h:42});positions.set('left',{x:79,y:100,w:138,h:46});positions.set('right',{x:241,y:100,w:138,h:46});height=135;}
 else if(model==='bplus-tree'&&list.length===1){positions.set(list[0].id,{x:160,y:50,w:220,h:55});}
 else{const columns=Math.min(list.length,model==='thread-pool'?4:3),rows=Math.ceil(list.length/columns);height=Math.max(95,rows*75);const cell=width/columns;list.forEach((n,i)=>{positions.set(n.id,{x:(i%columns+.5)*cell,y:Math.floor(i/columns)*75+45,w:Math.min(142,cell-12),h:49})})}
 const svg=svgEl('svg',{viewBox:'0 0 '+width+' '+height,class:'state-graph',role:'img','aria-label':step.label+' '+list.map(n=>n.label+': '+n.value).join('，')+' '+edges.map(e=>(list.find(n=>n.id===e.from)?.label||e.from)+' 到 '+(list.find(n=>n.id===e.to)?.label||e.to)+' '+e.label).join('，')});
 const defs=svgEl('defs'),marker=svgEl('marker',{id,markerWidth:6,markerHeight:6,refX:5,refY:3,orient:'auto'});marker.append(svgEl('path',{d:'M0 0 L6 3 L0 6 z',class:'graph-arrowhead'}));defs.append(marker);svg.append(defs);
 for(const e of edges){const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b||a===b)continue;const dx=b.x-a.x,dy=b.y-a.y;
   const frac=(v)=>Math.min(Math.abs(dx)>0?v.w/(2*Math.abs(dx)):Infinity,Math.abs(dy)>0?v.h/(2*Math.abs(dy)):Infinity);
   const f=frac(a),g=frac(b);const x1=a.x+dx*f,y1=a.y+dy*f,x2=b.x-dx*g,y2=b.y-dy*g;
   svg.append(svgEl('path',{d:`M${x1} ${y1} L${x2} ${y2}`,class:'graph-edge','marker-end':`url(#${id})`}));
   if(e.label&&model!=='thread-pool'&&Math.abs(dx)+Math.abs(dy)>80)svg.append(svgEl('text',{x:(x1+x2)/2,y:(y1+y2)/2-5,class:'edge-label','text-anchor':'middle'},e.label.slice(0,22)));
 }
 for(const n of list){const pos=positions.get(n.id);if(!pos)continue;const g=svgEl('g',{class:'graph-node'+(n.active?' active':'')});g.append(svgEl('title',{},n.label+': '+n.value),svgEl('rect',{x:pos.x-pos.w/2,y:pos.y-pos.h/2,width:pos.w,height:pos.h,rx:5}),svgEl('text',{x:pos.x,y:pos.y-6,'text-anchor':'middle',class:'node-label'},n.label.slice(0,12)),svgEl('text',{x:pos.x,y:pos.y+12,'text-anchor':'middle',class:'node-value'},n.value.slice(0,Math.max(8,Math.floor(pos.w/6)))));svg.append(g)}
 return svg;
}

// Native-feeling visual widgets: semantic renderers use underlying simulation data,
// not generated markup. The timeline chart is interactive via the common scrubber.
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function queueWidget(steps,at,params,seek){
 const step=steps[at],box=element('div','queue-widget'),capacity=Number(step.metrics.处理能力),backlog=Number(step.metrics.积压);
 const headline=element('div','queue-headline');
 for(const [label,value,unit,kind] of [['积压',backlog,'个请求','backlog'],['处理能力',capacity,'请求/秒','capacity']]){
  const stat=element('div','queue-stat '+kind);stat.append(element('span','stat-label',label),element('strong','stat-value',String(value)),element('span','stat-unit',unit));headline.append(stat);
 }box.append(headline);
 const plot=svgEl('svg',{viewBox:'0 0 320 106',class:'queue-chart',role:'img','aria-label':'积压趋势：'+steps.slice(0,at+1).map((s,i)=>i+'秒 '+s.metrics.积压).join('，')});
 const max=Math.max(20,...steps.map(s=>Number(s.metrics.积压))),x=i=>13+i*273/(steps.length-1),y=v=>87-v/max*67;
 for(let i=0;i<3;i++){let v=max*i/2;plot.append(svgEl('line',{x1:13,y1:y(v),x2:286,y2:y(v),class:'chart-grid'}),svgEl('text',{x:315,y:y(v)+3,'text-anchor':'end',class:'chart-axis'},String(Math.round(v))));}
 for(let i=0;i<steps.length;i++){
   const v=Number(steps[i].metrics.积压),h=v/max*67,w=15;
   plot.append(svgEl('rect',{x:x(i)-w/2,y:y(v),height:Math.max(2,h),width:w,rx:3,class:'queue-bar '+(i===at?'current':i<at?'elapsed':'future')}));const hit=svgEl('rect',{x:x(i)-14,y:7,width:28,height:83,fill:'transparent',class:'chart-hit','data-step':i});hit.append(svgEl('title',{},i+' 秒 · 积压 '+v));hit.addEventListener('click',()=>seek(i));plot.append(hit);
 }
 plot.append(svgEl('line',{x1:x(at),y1:10,x2:x(at),y2:88,class:'chart-cursor'}),svgEl('circle',{cx:x(at),cy:y(backlog),r:4,class:'chart-point'}),svgEl('text',{x:13,y:103,class:'chart-axis'},'0 秒'),svgEl('text',{x:286,y:103,'text-anchor':'end',class:'chart-axis'},(steps.length-1)+' 秒'));
 box.append(plot);const legend=element('div','plot-legend','积压轨迹 · 浅色为未播放的模拟结果');box.append(legend);
 const flow=element('div','queue-flow');
 const values=[['到达',params.arrival,'/s'],['线程',params.workers,''],['完成',Number(step.nodes.find(n=>n.id==='out')?.value||0),'']];
 for(const [i,[label,value,unit]] of values.entries()){
  if(i)flow.append(element('span','flow-arrow','→'));const part=element('div','flow-part');part.append(element('span','flow-label',label),element('strong','flow-value',String(value)+unit));flow.append(part)
 }
 box.append(flow);
 const dots=element('div','worker-dots');dots.setAttribute('aria-label',params.workers+' 个线程');
 for(let i=0;i<params.workers;i++){const dot=element('i','configured');dots.append(dot)}box.append(dots);
 return box
}
function tcpWidget(steps,at){
 const step=steps[at],svg=svgEl('svg',{viewBox:'0 0 320 156',class:'sequence-widget',role:'img','aria-label':step.label+' '+step.detail});
 const markerId='seq-'+(++graphCounter);const defs=svgEl('defs'),marker=svgEl('marker',{id:markerId,markerWidth:6,markerHeight:6,refX:5,refY:3,orient:'auto'});marker.append(svgEl('path',{d:'M0 0 L6 3 L0 6 z',class:'graph-arrowhead'}));defs.append(marker);svg.append(defs);
 for(const [i,n] of step.nodes.entries()){const x=i?266:54;svg.append(svgEl('text',{x,y:14,'text-anchor':'middle',class:'seq-label'},n.label),svgEl('text',{x,y:31,'text-anchor':'middle',class:'seq-status'},n.value),svgEl('line',{x1:x,y1:41,x2:x,y2:149,class:'seq-lifeline'}))}
 for(let i=1;i<=at;i++){const e=steps[i].edges[0];if(!e)continue;const left=e.from==='c',y=60+(i-1)*36;
 const g=svgEl('g',{class:i===at?'seq-current':'seq-history'});g.append(svgEl('line',{x1:left?56:264,y1:y,x2:left?264:56,y2:y,class:'seq-arrow','marker-end':'url(#'+markerId+')'}),svgEl('text',{x:160,y:y-7,'text-anchor':'middle',class:'seq-message'},e.label));svg.append(g)}
 return svg
}

function btreeWidget(step){
 const list=step.nodes,box=element('div','btree-widget');
 const node=n=>{const e=element('div','tree-unit'+(n.active?' active':''));e.append(element('small','tree-label',n.label));const keys=element('div','tree-keys');for(const key of n.value.split(' · '))keys.append(element('span','tree-key',key));e.append(keys);return e};
 const root=list.find(n=>n.id==='root'),leaves=list.filter(n=>n.id!=='root');
 if(root){box.append(node(root));const branch=svgEl('svg',{viewBox:'0 0 320 35',class:'tree-branches','aria-hidden':'true'});branch.append(svgEl('path',{d:'M160 0V12H80V33 M160 12H240V33',class:'tree-branch'}));box.append(branch)}
 const row=element('div','tree-row');for(const [i,n] of leaves.entries()){if(i)row.append(element('span','tree-link','→'));row.append(node(n))}box.append(row);
 box.setAttribute('role','img');box.setAttribute('aria-label',step.label+' '+list.map(n=>n.label+' '+n.value).join('，'));return box
}
function cacheWidget(step){
 const box=element('div','cache-widget');const db=step.nodes.find(n=>n.id==='db'),cache=step.nodes.find(n=>n.id==='cache');const stale=cache.value!=='MISS'&&cache.value!==db.value;
 const value=(n,kind)=>{const e=element('div','cache-value '+kind);e.append(element('span','stat-label',n.label),element('strong','stat-value',n.value));return e};
 box.append(value(db,'database'));const connector=element('div','cache-link',step.edges?.[0]?.label||'');connector.append(element('div','cache-line', '→'));box.append(connector,value(cache,'cache'+(stale?' stale':'')));
 const label=element('div','cache-state',cache.value==='MISS'?'缓存已失效 · 下次读回源':stale?'不一致 · 缓存仍为旧值':'一致 · 读取得到当前值');box.append(label);return box
}

function icon(name){
 const svg=svgEl('svg',{viewBox:'0 0 24 24','aria-hidden':'true',class:'player-icon'});
 const paths={back:'M6 5v14 M18 5 8 12l10 7z',next:'M18 5v14 M6 5l10 7-10 7z',play:'M8 5l12 7-12 7z',pause:'M9 5v14 M15 5v14',reset:'M5 8a8 8 0 1 1-1 8 M5 3v5h5'};
 svg.append(svgEl('path',{d:paths[name]||paths.play}));return svg
}

export function animationPlayer({model,timeline,state,onSave}){
 const wrap=document.createElement('section');wrap.className='animation-player';wrap.dataset.model=model||'generic';
 let params=boundedParams(model,{...defaults(model),...(state?.params||{})}),steps=model?simulate(model,params):validateTimeline(timeline),at=Math.max(0,Math.min(steps.length-1,state?.at||0)),timer=null,speed=1;
 if(!steps.length)return null;
 const title=document.createElement('strong');title.textContent=models[model]?.title||'过程图解';const widgetLabel=element('span','widget-label','交互图解');const heading=element('div','widget-heading');heading.append(title,widgetLabel);wrap.append(heading);
 const stage=document.createElement('div');stage.className='animation-stage';const caption=document.createElement('p');caption.className='animation-caption';
 const controls=document.createElement('div');controls.className='animation-controls';const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=steps.length-1;slider.setAttribute('aria-label','动画时间轴');slider.value=at;
 const counter=document.createElement('small');const button=(label,fn,glyph)=>{const b=document.createElement('button');b.setAttribute('aria-label',label);b.title=label;b.append(icon(glyph));b.onclick=fn;return b};
 const setPlay=playing=>{const label=playing?'暂停':'播放';play.setAttribute('aria-label',label);play.title=label;play.replaceChildren(icon(playing?'pause':'play'))};const stop=()=>{if(timer)clearInterval(timer);timer=null;setPlay(false)};
 const save=()=>onSave?.({at,params:{...params}});
 const refresh=()=>{
  const s=steps[at];stage.replaceChildren();
  const seek=i=>{stop();at=i;refresh();save()};const svg=model==='thread-pool'?queueWidget(steps,at,params,seek):model==='tcp-handshake'?tcpWidget(steps,at):model==='bplus-tree'?btreeWidget(s):model==='cache-consistency'?cacheWidget(s):graph(s,model);
  const edges=document.createElement('div');edges.className='animation-edges';
  for(const e of s.edges||[]){const a=document.createElement('div');a.textContent=(s.nodes.find(n=>n.id===e.from)?.label||e.from)+' → '+(s.nodes.find(n=>n.id===e.to)?.label||e.to)+(e.label?' · '+e.label:'');edges.append(a)}
  const metrics=document.createElement('div');metrics.className='animation-metrics';for(const [k,v] of Object.entries(s.metrics||{})){const el=document.createElement('span');el.textContent=k+' '+v;metrics.append(el)}
  stage.append(svg);if(!model&&(s.edges||[]).some(e=>e.label&&e.label.length>22)){const detail=document.createElement('details');detail.className='graph-connections';const summary=document.createElement('summary');summary.textContent='连接详情';detail.append(summary,edges);stage.append(detail)}if(model==='thread-pool'){metrics.classList.add('sr-only')}stage.append(metrics);caption.textContent=s.label+'：'+s.detail;slider.max=steps.length-1;slider.value=at;slider.style.setProperty('--range-progress',(steps.length>1?at/(steps.length-1)*100:0)+'%');counter.textContent=(at+1)+' / '+steps.length;prev.disabled=at===0;next.disabled=at===steps.length-1;
 };
 const advance=delta=>{at=Math.max(0,Math.min(steps.length-1,at+delta));refresh();save()};
 const prev=button('上一步',()=>{stop();advance(-1)},'back'),next=button('下一步',()=>{stop();advance(1)},'next'),play=button('播放',()=>{if(timer){stop();return}if(at===steps.length-1)at=0;refresh();setPlay(true);timer=setInterval(()=>{if(!wrap.isConnected){stop();return}if(at>=steps.length-1){stop();return}advance(1);if(at===steps.length-1)stop()},1000/speed)},'play'),reset=button('重置',()=>{stop();params=defaults(model);steps=model?simulate(model,params):steps;at=0;for(const input of wrap.querySelectorAll('[data-param]'))input.value=params[input.dataset.param];for(const input of wrap.querySelectorAll('[data-slider]')){input.value=params[input.dataset.slider];input.style.setProperty('--range-progress',((+input.value-+input.min)/(+input.max-+input.min)*100)+'%')}refresh();save()},'reset');
 slider.oninput=()=>{stop();at=+slider.value;refresh();save()};const rate=document.createElement('select');rate.setAttribute('aria-label','播放速度');for(const v of [.5,1,2]){const option=document.createElement('option');option.value=v;option.textContent=v+'×';option.selected=v===1;rate.append(option)}rate.onchange=()=>{stop();speed=+rate.value};
 controls.append(prev,play,next,reset,rate,counter);wrap.append(stage,caption,slider,controls);
 const parameters=document.createElement('div');parameters.className='animation-parameters';if(model)for(const [k,desc] of Object.entries(models[model].params)){const label=document.createElement('div');label.className='animation-param';const text=document.createElement('span');text.textContent=desc.label;const inp=document.createElement('input');inp.type='number';inp.min=desc.min;inp.max=desc.max;inp.step=desc.step||1;inp.value=params[k];inp.dataset.param=k;inp.setAttribute('aria-label',desc.label);const track=document.createElement('input');track.type='range';track.min=desc.min;track.max=desc.max;track.step=desc.step||1;track.value=params[k];track.dataset.slider=k;track.setAttribute('aria-label',desc.label+' 滑块');const change=value=>{stop();params=boundedParams(model,{...params,[k]:+value});inp.value=params[k];track.value=params[k];track.style.setProperty('--range-progress',((params[k]-desc.min)/(desc.max-desc.min)*100)+'%');steps=simulate(model,params);at=0;refresh();save()};track.style.setProperty('--range-progress',((params[k]-desc.min)/(desc.max-desc.min)*100)+'%');inp.onchange=()=>change(inp.value);track.oninput=()=>change(track.value);const line=element('div','parameter-label');line.append(text,inp);label.append(line,track);parameters.append(label)}if(model)wrap.append(parameters);
 refresh();return wrap;
}
