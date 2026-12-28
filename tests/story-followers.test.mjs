import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const source = await build({entryPoints:['src/game/terrain/storyFollowers.ts'],write:false,format:'esm'});
const {followParty} = await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));
const pos=(column,row)=>({column,row});
const ids=['guard','scout'];
const open=()=>true;

test('선두와 동행자가 비운 칸을 차례로 따라가며 상태 재수신에도 자리를 유지한다',()=>{
  const first=followParty(pos(2,2),ids,[],open);
  const next=followParty(pos(3,2),ids,[],open,first);
  assert.deepEqual([...next.cells.values()],[pos(2,2),pos(1,2)]);
  assert.deepEqual(followParty(pos(3,2),ids,[],open,next),next);
  assert.equal(followParty(pos(3,2),[],[],open,next).cells.size,0);
});

test('통행 금지 경계와 점유 칸을 피하고 공간이 없을 때 중첩하지 않는다',()=>{
  const corridor=(_,to)=>to.row===1 && to.column>=0;
  const first=followParty(pos(0,1),ids,[pos(2,1)],corridor);
  assert.deepEqual([...first.cells.values()],[pos(1,1)]);
  const next=followParty(pos(1,1),ids,[pos(0,1)],corridor,first);
  assert.deepEqual([...next.cells.values()],[pos(2,1),pos(3,1)]);
  assert.equal(followParty(pos(1,1),ids,[],()=>false,next).cells.size,0);
});
