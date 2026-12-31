import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
