import test from 'node:test';
import assert from 'node:assert/strict';
import {edgeVector,displacementPixels} from '../public/glass.js';
test('rounded relief is zero in clear middle and outside, bends symmetrically at edge',()=>{
 assert.deepEqual(edgeVector(100,100,200,200,22,9),[0,0]);
 assert.deepEqual(edgeVector(-1,100,200,200,22,9),[0,0]);
 const left=edgeVector(4.5,100,200,200,22,9),right=edgeVector(195.5,100,200,200,22,9);
 assert(left[0]>.5);assert(right[0]<-.5);assert(Math.abs(left[0]+right[0])<1e-10);
});
test('finite bounded procedural displacement raster',()=>{
 const m=displacementPixels(200,100,20,8,.5);
 assert.equal(m.pixels.length,100*50*4);
 const middle=(25*100+50)*4;assert.deepEqual([...m.pixels.slice(middle,middle+4)],[128,128,128,255]);
 assert(m.pixels.some((v,i)=>i%4===0&&v!==128));
 assert(m.pixels.some((v,i)=>i%4===1&&v!==128));
});
