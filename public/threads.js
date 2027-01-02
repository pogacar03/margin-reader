// A thread is the existing anchored annotation and its ordered question/answer
// records. No parallel chat database: v0.3 data remains directly readable.
export function threadTitle(note){
  if(note.title?.trim())return note.title.trim().slice(0,96);
  const first=note.answers?.find(a=>a.q&&a.source!=='personal');
  const automatic=/^(解释这段内容的运行原理|生成直观的交互讲解|围绕这段原文，先问我一个问题)$/;
  const source=(first&&!automatic.test(first.q)?first.q:note.excerpt)||'新对话';
  return source.replace(/\s+/g,' ').trim().slice(0,76)||'新对话';
}
export function filterThreads(notes,query='',review=false){
  const q=query.trim().toLowerCase();
  return notes.filter(n=>(!review||n.state==='review'||n.state==='unread')&&(!q||
    [threadTitle(n),n.excerpt,n.finalNote?.text,...(n.answers||[]).flatMap(a=>[a.q,a.edited??a.original])]
      .some(t=>String(t||'').toLowerCase().includes(q))))
    .sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
}
