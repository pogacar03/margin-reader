// Clip selection rectangles to each physical PDF page and normalize against its
// rendered bounds, so the anchors survive zoom, responsive sizing and spread changes.
export function normalizeRects(rects,pages){
  const anchors=[];
  for(const {page,rect} of pages){
    if(!page||!rect.width||!rect.height)continue;
    const boxes=[];
    for(const r of rects){
      const x=Math.max(rect.left,r.left),y=Math.max(rect.top,r.top);
      const right=Math.min(rect.right,r.right),bottom=Math.min(rect.bottom,r.bottom);
      if(right-x<0.5||bottom-y<0.5)continue;
      const box={x:(x-rect.left)/rect.width,y:(y-rect.top)/rect.height,w:(right-x)/rect.width,h:(bottom-y)/rect.height};
      if(!boxes.some(b=>Math.abs(b.x-box.x)<.001&&Math.abs(b.y-box.y)<.001&&Math.abs(b.w-box.w)<.001&&Math.abs(b.h-box.h)<.001))boxes.push(box);
    }
    if(boxes.length)anchors.push({page,boxes});
  }
  return anchors;
}
export function containsPoint(box,x,y){return x>=box.x&&x<=box.x+box.w&&y>=box.y&&y<=box.y+box.h}
export function reviewCount(notes){return notes.filter(n=>n.state==='unread'||n.state==='review').length}
