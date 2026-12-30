import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const source = await build({entryPoints:['src/client/recentStoryLines.ts'],bundle:true,write:false,format:'esm'});
const {recentStoryLines} = await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));
const lines = ['하나','둘','셋','넷'].map((line,key)=>({sceneId:'a',key:String(key),line}));

test('현재와 직전 두 발화만 남기며 재렌더링은 중복하지 않는다',()=>{
  const result = lines.reduce(recentStoryLines,[]);
  assert.deepEqual(result,lines.slice(1));
  assert.deepEqual(recentStoryLines(result,lines[3]),result);
});
test('장면 변경 또는 선택·이동·전투 화면에서 이전 발화를 비운다',()=>{
  const next = {...lines[0],sceneId:'b'};
  assert.deepEqual(recentStoryLines(lines,next),[next]);
  assert.deepEqual(recentStoryLines(lines),[]);
});
