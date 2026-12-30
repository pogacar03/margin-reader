import {test} from 'node:test';
import assert from 'node:assert/strict';
import {threadTitle,filterThreads} from '../public/threads.js';
test('explicit title, question and excerpt fallback preserve existing anchors',()=>{
 assert.equal(threadTitle({title:'My thread',excerpt:'book',answers:[]}),'My thread');
 assert.equal(threadTitle({excerpt:'book',answers:[{q:'How does scheduling work?',source:'codex'}]}),'How does scheduling work?');
 assert.equal(threadTitle({excerpt:'thread pool',answers:[{q:'生成直观的交互讲解',source:'demo'}]}),'thread pool');
});
test('history search includes saved edits, and review filter is explicit',()=>{
 const entries=[{id:'a',created:1,excerpt:'TCP',state:'viewed',answers:[{q:'Q',original:'old',edited:'handshake'}]},{id:'b',created:2,excerpt:'HTTP',state:'review',answers:[]}];
 assert.deepEqual(filterThreads(entries).map(n=>n.id),['b','a']);
 assert.deepEqual(filterThreads(entries,'handshake').map(n=>n.id),['a']);
 assert.deepEqual(filterThreads(entries,'',true).map(n=>n.id),['b']);
});
