import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['@slime/engine/battle/turnPlaquePlacement'],bundle:true,write:false,platform:'node',format:'esm'});
const {resolveTurnPlaquePosition} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

test('차단 표시와 다른 번호를 동시에 피하며 필요 없을 때 원래 위치를 유지한다',()=>{
  const place=(placed,marks)=>resolveTurnPlaquePosition(100,100,5,10,1,placed,marks,3,2);
  assert.equal(place([],[]),100);
  assert.equal(place([],[{x:100,y:94}]),92);
  assert.equal(place([{x:92,y:100,halfWidth:5}],[{x:100,y:94}]),108);
  assert.equal(place([],[{x:100,y:120}]),100);
});

test('차단 표시가 커지면 새로 겹치는 순번을 피한다',()=>{
  const currentBlockedMarks=[{x:111,y:94}];
  const currentPlaquePosition=(currentMarkHalfWidth)=>resolveTurnPlaquePosition(100,100,5,10,1,[],currentBlockedMarks,currentMarkHalfWidth,3);
  assert.equal(currentPlaquePosition(3),100);
  assert.ok(currentPlaquePosition(7)<100);
});

test('밀집도가 바뀌어도 순번은 머리 위 같은 높이에서 본인 너비 안에 머문다',async()=>{
  const bundle=await build({entryPoints:['src/game/battle/turnBadge.ts'],bundle:true,write:false,format:'esm'});
  const {placeTurnBadge}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  for (const x of [100,105,124,75,100]) {
    const result=placeTurnBadge(100,80,8,(y,badgesOnly)=>{assert.equal(y,80);return badgesOnly?100:x;});
    assert.deepEqual(result,{x:x===105?105:100,y:80});
  }
  const occupied=[{x:100,y:80,halfWidth:8}];
  const shifted=placeTurnBadge(100,80,8,y=>resolveTurnPlaquePosition(100,y,8,16,1,occupied,[],0,0));
  assert.equal(shifted.y,80);
  assert.equal(Math.abs(shifted.x-100),17);
});
