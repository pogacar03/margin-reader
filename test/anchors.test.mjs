import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRects,containsPoint,reviewCount} from '../public/anchors.js';
const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
test('cross-page selection anchors separately and clips to page',()=>{
 const anchors=normalizeRects([rect(90,50,30,10)],[{page:2,rect:rect(0,0,100,200)},{page:3,rect:rect(100,0,100,200)}]);
 assert.deepEqual(anchors,[{page:2,boxes:[{x:.9,y:.25,w:.1,h:.05}]},{page:3,boxes:[{x:0,y:.25,w:.2,h:.05}]}]);
 assert.equal(containsPoint(anchors[0].boxes[0],.95,.27),true);
});
test('zoom invariance',()=>{
 const a=normalizeRects([rect(20,30,10,10)],[{page:1,rect:rect(0,0,100,200)}]);
 const b=normalizeRects([rect(40,60,20,20)],[{page:1,rect:rect(0,0,200,400)}]);
 assert.deepEqual(a,b);
});
test('review only unread and explicitly deferred',()=>assert.equal(reviewCount([{state:'unread'},{state:'review'},{state:'viewed'},{state:'understood'}]),2));
