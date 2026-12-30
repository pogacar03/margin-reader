// Deterministic, non-executable visualization protocol. Model-generated timelines
// are declarative data; parameterized templates use reviewed local algorithms.
export const models={
 'thread-pool':{title:'线程池 · 处理与积压',params:{arrival:{label:'每秒到达',min:0,max:160,value:100},workers:{label:'线程数',min:1,max:16,value:8},ms:{label:'单任务耗时 (ms)',min:50,max:500,step:50,value:100}}},
 'bplus-tree':{title:'B+ 树 · 插入与分裂',params:{key:{label:'插入键',min:1,max:99,value:25},capacity:{label:'叶容量',min:2,max:5,value:3}}},
 'tcp-handshake':{title:'TCP · 三次握手',params:{client:{label:'客户端 ISN',min:0,max:100,value:10},server:{label:'服务端 ISN',min:0,max:100,value:50}}},
 'cache-consistency':{title:'缓存与数据库 · 写入与失效',params:{failure:{label:'失效失败 (0/1)',min:0,max:1,value:1},value:{label:'新值',min:1,max:100,value:20}}}
};
export function modelFor(text){if(/B\+\s*(?:树|tree)|bplus/i.test(text))return 'bplus-tree';if(/TCP|握手|handshake/i.test(text))return 'tcp-handshake';if(/缓存|cache|redis|一致性/i.test(text))return 'cache-consistency';if(/线程池|thread\s*pool|worker|线程|requests|队列/i.test(text))return 'thread-pool';return null}
const step=(label,detail,nodes,edges=[],metrics={})=>({label,detail,nodes,edges,metrics});
const node=(id,label,value,active=false)=>({id,label,value:String(value),active});
const edge=(from,to,label='')=>({from,to,label});
export function defaults(model){return Object.fromEntries(Object.entries(models[model]?.params||{}).map(([k,p])=>[k,p.value]))}
export function boundedParams(model,p={}){return Object.fromEntries(Object.entries(models[model]?.params||{}).map(([k,d])=>[k,Math.max(d.min,Math.min(d.max,Number.isFinite(+p[k])?Math.round(+p[k]):d.value))]))}
export function simulate(model,raw={}){
 const p=boundedParams(model,raw);
 if(model==='thread-pool'){
  const capacity=Math.floor(p.workers*1000/p.ms),a=[];let backlog=0;
  a.push(step('初始化','队列为空，Worker 等待请求。',[node('in','到达率',p.arrival),node('queue','队列',0,true),node('pool','线程池',p.workers),node('out','响应',0)],[edge('in','queue'),edge('queue','pool'),edge('pool','out')],{处理能力:capacity,积压:0}));
  for(let t=1;t<=8;t++){const available=backlog+p.arrival,done=Math.min(available,capacity);backlog=available-done;a.push(step('第 '+t+' 秒','到达 '+p.arrival+'，最多处理 '+capacity+'，本秒完成 '+done+'，剩余 '+backlog+'。',[node('in','请求',p.arrival),node('queue','队列',backlog,true),node('pool','线程池',p.workers,true),node('out','已处理',done)],[edge('in','queue'),edge('queue','pool'),edge('pool','out')],{处理能力:capacity,积压:backlog}));}return a;
 }
 if(model==='bplus-tree'){
  // Single-leaf B+ root split example: ordered distinct keys, capacity per leaf.
  const original=Array.from({length:p.capacity},(_,i)=>(i+1)*10);const sorted=[...new Set([...original,p.key])].sort((a,b)=>a-b);
  const a=[step('定位叶节点','示例树初始只有一个根叶。找到插入位置。',[node('leaf','根 / 叶',original.join(' · '),true)],[],{叶容量:p.capacity,键:p.key}),step('有序插入',original.includes(p.key)?'键已存在；此例采用唯一键，不增加重复项。':'保持叶节点内部键按升序排列。',[node('leaf','根 / 叶',sorted.join(' · '),true)],[],{键数:sorted.length,叶容量:p.capacity})];
  if(sorted.length<=p.capacity){a.push(step('完成','没有超过容量，不发生分裂。',[node('leaf','根 / 叶',sorted.join(' · '),true)]));return a}
  a.push(step('检测溢出','键数 '+sorted.length+' 超过叶容量 '+p.capacity+'。',[node('leaf','溢出叶',sorted.join(' · '),true)],[],{溢出:sorted.length-p.capacity}));
  const mid=Math.ceil(sorted.length/2),left=sorted.slice(0,mid),right=sorted.slice(mid),sep=right[0];
  a.push(step('分裂叶节点','将有序键均衡分成左右叶，建立叶链。',[node('left','左叶',left.join(' · '),true),node('right','右叶',right.join(' · '),true)],[edge('left','right','next')]));
  a.push(step('新建父节点','根叶分裂，创建新根。右叶最小键 '+sep+' 作为分隔键，上升到父节点。',[node('root','新根',sep,true),node('left','左叶',left.join(' · ')),node('right','右叶',right.join(' · '))],[edge('root','left','< '+sep),edge('root','right','≥ '+sep),edge('left','right','next')],{树高:2,分隔键:sep}));return a;
 }
 if(model==='tcp-handshake'){
  const c=p.client,s=p.server;return [
   step('连接前','主动方 CLOSED，被动方 LISTEN。',[node('c','客户端','CLOSED'),node('s','服务端','LISTEN')]),
   step('SYN','客户端发送 SYN seq='+c+'，进入 SYN-SENT。',[node('c','客户端','SYN-SENT',true),node('s','服务端','LISTEN')],[edge('c','s','SYN '+c)]),
   step('SYN + ACK','服务端确认客户端 SYN，发送自己的 SYN。',[node('c','客户端','SYN-SENT'),node('s','服务端','SYN-RECEIVED',true)],[edge('s','c','seq='+s+' ack='+((c+1)>>>0))]),
   step('ACK','客户端确认服务端 SYN，服务端收到 ACK 后进入 ESTABLISHED。',[node('c','客户端','ESTABLISHED',true),node('s','服务端','ESTABLISHED',true)],[edge('c','s','seq='+(c+1)+' ack='+(s+1))])];
 }
 if(model==='cache-consistency'){
  const a=[step('初始','数据库和缓存都读到旧值 0。',[node('db','数据库',0),node('cache','缓存',0)]),step('提交数据库','事务提交新值；缓存尚未失效。',[node('db','数据库',p.value,true),node('cache','缓存',0)],[edge('db','cache','失效待执行')])];
  if(p.failure)a.push(step('失效失败','模拟网络失败。读缓存仍会看到旧值。',[node('db','数据库',p.value),node('cache','缓存',0,true)],[edge('db','cache','重试')]),step('重试成功','重试幂等删除旧缓存，后续读取将回源。',[node('db','数据库',p.value),node('cache','缓存','MISS',true)]));
  else a.push(step('失效成功','旧缓存删除。',[node('db','数据库',p.value),node('cache','缓存','MISS',true)]));
  a.push(step('后续读取','示例中回源读取新值并写入缓存；未模拟并发读写竞态。',[node('db','数据库',p.value),node('cache','缓存',p.value,true)],[edge('db','cache','回源更新')]));return a;
 }return [];
}
export function validateTimeline(input){
 if(!Array.isArray(input)||input.length>20)return [];
 return input.filter(s=>s&&typeof s.label==='string'&&typeof s.detail==='string').slice(0,20).map(s=>{
  const nodes=Array.isArray(s.nodes)?s.nodes.filter(n=>n&&typeof n.id==='string'&&typeof n.label==='string'&&typeof n.value==='string').slice(0,14).map(n=>({id:n.id.slice(0,80),label:n.label.slice(0,100),value:n.value.slice(0,240),active:n.active===true})):[];
  const ids=new Set(nodes.map(n=>n.id));const edges=Array.isArray(s.edges)?s.edges.filter(e=>e&&ids.has(e.from)&&ids.has(e.to)&&typeof e.label==='string').slice(0,24).map(e=>({from:e.from,to:e.to,label:e.label.slice(0,100)})):[];
  return {label:s.label.slice(0,160),detail:s.detail.slice(0,3000),nodes,edges,metrics:{}};
 });
}
