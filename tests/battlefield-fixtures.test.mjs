import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assemblePreviewState,readBattlefieldPreviewStates} from '../scripts/battlefield-preview-data.mjs';
const currentDefaultFixtures=readBattlefieldPreviewStates();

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

test('등록 해시가 다른 전장은 거부하고 결합 후 지형 변경은 다른 화면에 전파하지 않는다',()=>{
 const [sampleGameState]=JSON.parse(readFileSync('src/dev/community-battlefield.json','utf8'));
 assert.equal(sampleGameState.map,undefined);
 assert.equal(sampleGameState.battle.field,undefined);
 const assembledPreviewState=assemblePreviewState(sampleGameState);
 assert.deepEqual(assembledPreviewState.map.elevations,assembledPreviewState.battle.field.elevations);
 assert.notEqual(assembledPreviewState.map.elevations[0],assembledPreviewState.battle.field.elevations[0]);
 assert.notEqual(assembledPreviewState.battle.blocked,assembledPreviewState.battle.field.blocked);
 assert.equal(assembledPreviewState.terrainRef,undefined);
 sampleGameState.terrainRef.sha256='0'.repeat(64);
 assert.throws(()=>assemblePreviewState(sampleGameState),/고정 버전/);
});
