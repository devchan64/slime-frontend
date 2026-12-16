import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';

const currentBundle=await build({entryPoints:['review/battlefield-fixtures.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {createOfficialBattlefieldFixtures}=await import(`data:text/javascript;base64,${Buffer.from(currentBundle.outputFiles[0].text).toString('base64')}`);
const currentDefaultFixtures=JSON.parse(readFileSync('src/dev/community-battlefield.json','utf8'));

test('공개 전투필드 샘플에는 물 지형과 교량을 배치하지 않는다',()=>{
 const currentWaterTerrains=new Set(['water','shallow-water','deep-water']);
 for(const currentFixtureRecord of currentDefaultFixtures){
  const currentBattlefieldRecord=currentFixtureRecord.battle.field;
  assert.ok(currentBattlefieldRecord.cells.length>0);
  assert.equal(currentBattlefieldRecord.obstacleLayout,'explicit');
  assert.deepEqual(currentBattlefieldRecord.enemySpawns.map(currentSpawnRecord=>({column:currentBattlefieldRecord.columns-1-currentSpawnRecord.column,row:currentBattlefieldRecord.rows-1-currentSpawnRecord.row})),currentBattlefieldRecord.allySpawns);
  assert.ok(currentBattlefieldRecord.cells.every(currentCellRecord=>!currentWaterTerrains.has(currentCellRecord.terrain)));
  assert.equal(currentBattlefieldRecord.bridges?.length??0,0);
 }
});

test('공식 전투필드를 공개 검수 상태에 결합하되 기존 샘플을 변경하지 않는다',()=>{
 const currentOriginalFixtures=structuredClone(currentDefaultFixtures);
 const currentBattlefield={...structuredClone(currentDefaultFixtures[0].battle.field),id:'official-field',name:'공식 전투필드',sourceMapId:'broken-quarry',
  allySpawns:[{column:2,row:1}],enemySpawns:[{column:4,row:2}],blocked:[{column:3,row:0}]};
 const [currentResult]=createOfficialBattlefieldFixtures([currentBattlefield],currentDefaultFixtures);
 assert.equal(currentResult.battle.field.id,'official-field');
 assert.equal(currentResult.map.id,'broken-quarry');
 assert.deepEqual(currentResult.battle.units.map(unit=>unit.position),[{column:2,row:1},{column:4,row:2}]);
 assert.deepEqual(currentResult.me.position,{column:2,row:1});
 assert.deepEqual(currentResult.battle.blocked,currentBattlefield.blocked);
 assert.deepEqual(currentDefaultFixtures,currentOriginalFixtures);
 assert.throws(()=>createOfficialBattlefieldFixtures([],currentDefaultFixtures));
 assert.throws(()=>createOfficialBattlefieldFixtures([{...currentBattlefield,sourceMapId:''}],currentDefaultFixtures));
 assert.throws(()=>createOfficialBattlefieldFixtures([{...currentBattlefield,enemySpawns:[]}],currentDefaultFixtures));
});
