// Uniform local search results: source document text and saved user/AI material.
export const normalized=s=>String(s??'').normalize('NFKC').toLowerCase();
export function matchSnippet(text,query){const s=String(text||''),i=normalized(s).indexOf(normalized(query.trim()));if(i<0||!query.trim())return null;return (i>55?'…':'')+s.slice(Math.max(0,i-55),i+query.length+90)+(i+query.length+90<s.length?'…':'')}
export function searchNotes(notes,q){const hits=[];for(const n of notes){const page=n.anchors[0]?.page;if(!page)continue;const add=(kind,text,title)=>{const snippet=matchSnippet(text,q);if(snippet)hits.push({kind,page,noteId:n.id,title,snippet})};add('高亮',n.excerpt,'原文高亮');if(n.finalNote)add('最终笔记',n.finalNote.text,'用户保存的笔记');for(const a of n.answers||[]){add('对话',a.q,'提问');add('AI / 笔记',a.edited??a.original,a.q)}}return hits}
export function sourceContext({excerpt,selectedPage,around}){
 const lines=['[选区 PDF P.'+selectedPage+']',String(excerpt||'').slice(0,12000)];
 for(const {page,text} of around)lines.push('[PDF P.'+page+' 邻近上下文]',String(text||'').slice(0,5000));
 return lines.join('\n').slice(0,32000);
}
export function parseJump(input,labels,count){const s=String(input).trim();if(!s)return null;const n=Number(s);if(Number.isInteger(n)&&n>=1&&n<=count)return n;const p=labels?.findIndex(x=>x===s);return p>=0?p+1:null}
