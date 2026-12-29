import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['src/game/battle/displayHealth.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {battleDisplayHealth} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const before = {id:'battle',units:[{id:'monster',hp:12,healthFull:true}]};
const final = {id:'battle',units:[{id:'monster',hp:0,healthDepleted:true,healthFull:false,position:{column:3,row:2}}]};

test('마지막 타격 카드 대기·재생 중에는 재수신해도 생존 상태와 최신 위치를 표시한다',()=>{
  const held = battleDisplayHealth(final,before,true);
  assert.deepEqual(held.units[0],{...final.units[0],hp:12,healthDepleted:false,healthFull:true});
  assert.deepEqual(battleDisplayHealth(final,held,true),held);
  assert.equal(final.units[0].hp,0);
  assert.equal(battleDisplayHealth(final,held,false),final);
});

test('카드 끔·건너뛰기·첫 접속·다른 전투·기존 사망은 보류하지 않는다',()=>{
  assert.equal(battleDisplayHealth(final,before,false),final);
  for (const previous of [null,{...before,id:'other'},final]) {
    assert.equal(battleDisplayHealth(final,previous,true),final);
  }
  const rounded = {...final,units:[{id:'monster',hp:0,healthDepleted:false}]};
  assert.equal(battleDisplayHealth(rounded,before,true),rounded);
});
