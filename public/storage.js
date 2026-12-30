// IndexedDB holds imported PDF bytes, reading position and anchored annotations.
// Never store user data in the source tree.
const DB='margin-library', VERSION=2;
let connection;
export function openLibrary(){
  if(!connection)connection=new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,VERSION);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains('books'))db.createObjectStore('books',{keyPath:'id'});
      if(!db.objectStoreNames.contains('annotations')){const notes=db.createObjectStore('annotations',{keyPath:'id'});notes.createIndex('bookId','bookId')}
      if(!db.objectStoreNames.contains('pages')){const pages=db.createObjectStore('pages',{keyPath:['bookId','page']});pages.createIndex('bookId','bookId')}
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>{connection=null;reject(req.error)};
  });
  return connection;
}
async function transact(names,mode,fn){
  const db=await openLibrary();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(names,mode);
    let result;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=tx.onerror=()=>reject(tx.error||Error('本地存储操作失败'));
    const req=fn(tx);
    if(req)req.onsuccess=()=>{result=req.result};
  });
}
export const listBooks=()=>transact(['books'],'readonly',tx=>tx.objectStore('books').getAll());
export const getBook=id=>transact(['books'],'readonly',tx=>tx.objectStore('books').get(id));
export const putBook=book=>transact(['books'],'readwrite',tx=>tx.objectStore('books').put(book));
export const putAnnotation=note=>transact(['annotations'],'readwrite',tx=>tx.objectStore('annotations').put(note));
export const listAnnotations=id=>transact(['annotations'],'readonly',tx=>tx.objectStore('annotations').index('bookId').getAll(id));
export const removeAnnotation=id=>transact(['annotations'],'readwrite',tx=>tx.objectStore('annotations').delete(id));
export const listPageCaches=id=>transact(['pages'],'readonly',tx=>tx.objectStore('pages').index('bookId').getAll(id));
export const getPageCache=(bookId,page)=>transact(['pages'],'readonly',tx=>tx.objectStore('pages').get([bookId,page]));
export const putPageCache=value=>transact(['pages'],'readwrite',tx=>tx.objectStore('pages').put(value));
export const removeBook=id=>transact(['books','annotations','pages'],'readwrite',tx=>{
  tx.objectStore('books').delete(id);
  for(const name of ['annotations','pages']){const req=tx.objectStore(name).index('bookId').openCursor(IDBKeyRange.only(id));req.onsuccess=()=>{const cursor=req.result;if(cursor){cursor.delete();cursor.continue()}};}
});
export async function fingerprint(bytes){
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
