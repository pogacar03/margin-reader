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
export function animationPlayer({model,timeline,state,onSave}){
 const wrap=document.createElement('section');wrap.className='animation-player';
 let params=boundedParams(model,{...defaults(model),...(state?.params||{})}),steps=model?simulate(model,params):validateTimeline(timeline),at=Math.max(0,Math.min(steps.length-1,state?.at||0)),timer=null,speed=1;
 if(!steps.length)return null;
 const title=document.createElement('strong');title.textContent=models[model]?.title||'过程图解';wrap.append(title);
 const stage=document.createElement('div');stage.className='animation-stage';const caption=document.createElement('p');caption.className='animation-caption';
 const controls=document.createElement('div');controls.className='animation-controls';const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=steps.length-1;slider.setAttribute('aria-label','动画时间轴');slider.value=at;
 const counter=document.createElement('small');const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b};
 const stop=()=>{if(timer)clearInterval(timer);timer=null;play.textContent='播放'};
 const save=()=>onSave?.({at,params:{...params}});
 const refresh=()=>{
  const s=steps[at];stage.replaceChildren();
  const svg=graph(s,model);
  const edges=document.createElement('div');edges.className='animation-edges';
  for(const e of s.edges||[]){const a=document.createElement('div');a.textContent=(s.nodes.find(n=>n.id===e.from)?.label||e.from)+' → '+(s.nodes.find(n=>n.id===e.to)?.label||e.to)+(e.label?' · '+e.label:'');edges.append(a)}
  const metrics=document.createElement('div');metrics.className='animation-metrics';for(const [k,v] of Object.entries(s.metrics||{})){const el=document.createElement('span');el.textContent=k+' '+v;metrics.append(el)}
  stage.append(svg);if((s.edges||[]).some(e=>e.label&&e.label.length>22)){const detail=document.createElement('details');detail.className='graph-connections';const summary=document.createElement('summary');summary.textContent='连接详情';detail.append(summary,edges);stage.append(detail)}stage.append(metrics);caption.textContent=s.label+'：'+s.detail;slider.max=steps.length-1;slider.value=at;slider.style.setProperty('--range-progress',(steps.length>1?at/(steps.length-1)*100:0)+'%');counter.textContent=(at+1)+' / '+steps.length;prev.disabled=at===0;next.disabled=at===steps.length-1;
 };
 const advance=delta=>{at=Math.max(0,Math.min(steps.length-1,at+delta));refresh();save()};
 const prev=button('上一步',()=>{stop();advance(-1)}),next=button('下一步',()=>{stop();advance(1)}),play=button('播放',()=>{if(timer){stop();return}if(at===steps.length-1)at=0;refresh();play.textContent='暂停';timer=setInterval(()=>{if(!wrap.isConnected){stop();return}if(at>=steps.length-1){stop();return}advance(1);if(at===steps.length-1)stop()},1000/speed)}),reset=button('重置',()=>{stop();params=defaults(model);steps=model?simulate(model,params):steps;at=0;for(const input of wrap.querySelectorAll('[data-param]'))input.value=params[input.dataset.param];refresh();save()});
 slider.oninput=()=>{stop();at=+slider.value;refresh();save()};const rate=document.createElement('select');rate.setAttribute('aria-label','播放速度');for(const v of [.5,1,2]){const option=document.createElement('option');option.value=v;option.textContent=v+'×';option.selected=v===1;rate.append(option)}rate.onchange=()=>{stop();speed=+rate.value};
 controls.append(prev,play,next,reset,rate,counter);wrap.append(stage,caption,slider,controls);
 const parameters=document.createElement('div');parameters.className='animation-parameters';if(model)for(const [k,desc] of Object.entries(models[model].params)){const label=document.createElement('label');label.className='animation-param';const text=document.createElement('span');text.textContent=desc.label;const inp=document.createElement('input');inp.type='number';inp.min=desc.min;inp.max=desc.max;inp.step=desc.step||1;inp.value=params[k];inp.dataset.param=k;inp.setAttribute('aria-label',desc.label);inp.onchange=()=>{stop();params=boundedParams(model,{...params,[k]:+inp.value});inp.value=params[k];steps=simulate(model,params);at=0;refresh();save()};label.append(text,inp);parameters.append(label)}if(model)wrap.append(parameters);
 refresh();return wrap;
}
