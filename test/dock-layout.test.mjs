import test from 'node:test';
import assert from 'node:assert/strict';
import {floatBounds,nearDock,readLayout} from '../public/dock-layout.js';
test('floating geometry stays in bounds and restores sensible position',()=>{
 const a=floatBounds({width:1440,height:850},420,{x:9999,y:-500});
 assert.deepEqual(a,{x:1008,y:12,w:420,h:690});
 assert.deepEqual(floatBounds({width:1024,height:650},420,{x:-500,y:9999}),{x:12,y:12,w:420,h:626});
 assert.equal(nearDock(a.x,a.w,1440),true);
 assert.equal(nearDock(300,420,1440),false);
});
test('stored visual layout is validated',()=>{
 assert.deepEqual(readLayout('{"floating":true,"x":100,"y":40}'),{floating:true,x:100,y:40});
 assert.deepEqual(readLayout('oops'),{floating:false});
 assert.equal(readLayout('{"floating":"yes","x":"x"}').floating,false);
});
