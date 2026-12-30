import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBundleResult=await build({entryPoints:['src/client/scouting.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {needsScoutingCardHint,parseScoutingObservation,readScoutingRange,scoutingBlockReason}=await import(`data:text/javascript;base64,${Buffer.from(currentBundleResult.outputFiles[0].text).toString('base64')}`);
const currentValidObservation=()=>({monsterId:'slime',mapId:'meadow',succeeded:true,observedAt:100,expiresAt:160,fpCost:1,countBand:{minimumCount:2,maximumCount:3}});
test('정찰은 개인 인원 구간과 최초 만료 시각을 보존하고 원본을 공유하지 않는다',()=>{
 const currentOriginalResult=currentValidObservation();const currentParsedResult=parseScoutingObservation(currentOriginalResult);
 assert.deepEqual(currentParsedResult,currentOriginalResult);currentOriginalResult.countBand.minimumCount=99;assert.equal(currentParsedResult.countBand.minimumCount,2);
 const currentFailedResult={...currentValidObservation(),succeeded:false};delete currentFailedResult.countBand;
 assert.deepEqual(parseScoutingObservation(currentFailedResult),currentFailedResult);
});
test('정찰 실패의 인원 누출·내부 UUID·손상된 시각과 수량은 거절한다',()=>{
 for(const currentInvalidPatch of [{succeeded:false},{monsterInstanceId:'private'},{expiresAt:100},{observedAt:NaN},{fpCost:0},{countBand:{minimumCount:4,maximumCount:3}},{countBand:{minimumCount:2,maximumCount:3,exactCount:2}}])
  assert.throws(()=>parseScoutingObservation({...currentValidObservation(),...currentInvalidPatch}));
});
test('위험도는 승인 등급과 버전만 허용하고 이전 영수증도 읽는다',()=>{
 for(const currentRiskGrade of ['LOW','EVEN','HIGH','VERY_HIGH','UNKNOWN'])
  for(const riskVersion of [1,2])
  assert.equal(parseScoutingObservation({...currentValidObservation(),riskGrade:currentRiskGrade,riskVersion}).riskGrade,currentRiskGrade);
 for(const currentInvalidPatch of [{riskGrade:'INVALID',riskVersion:1},{riskGrade:'LOW'},{riskVersion:1},{riskGrade:'LOW',riskVersion:3},{riskGrade:'LOW',riskVersion:1,csp:100}])
  assert.throws(()=>parseScoutingObservation({...currentValidObservation(),...currentInvalidPatch}));
});

test('정찰 거리는 서버 값을 우선하며 이전 구간표는 순서와 무관하다', () => {
  const currentScoutingPolicy = {ranges: [{minimumLevel: 3, tiles: 6}, {minimumLevel: 1, tiles: 2}]};
  assert.equal(readScoutingRange(currentScoutingPolicy, 3), 6);
  assert.equal(readScoutingRange(currentScoutingPolicy, 2), 2);
  assert.equal(readScoutingRange({...currentScoutingPolicy, range: 0}, 3), 0);
  assert.throws(() => readScoutingRange({...currentScoutingPolicy, range: -1}, 3));
});

test('정찰의 고정 조건부터 안내하고 거리와 FP가 경계값이면 허용한다',()=>{
  const policy={minimumUseLevel:1,literacyRequired:2,fpCost:1,range:4};
  const reason=overrides=>scoutingBlockReason(policy,{skill:1,literacy:2,safe:false,distance:4,fp:1,...overrides});
  assert.deepEqual(reason({skill:undefined,safe:true,distance:10}),{key:'field.scoutLearnCard',values:{level:1}});
  assert.equal(reason({skill:0,safe:true,distance:10})?.key,'field.scoutSkillNeeded');
  assert.equal(reason({literacy:1})?.key,'field.scoutLiteracyNeeded');
  assert.equal(reason({safe:true})?.key,'field.scoutOutsideSafeZone');
  assert.equal(reason({distance:5})?.key,'field.scoutCloser');
  assert.equal(reason({fp:0})?.key,'field.scoutFpShort');
  assert.equal(reason({}),null);
  assert.deepEqual(reason({distance:8}).values,{range:4,distance:8});
});

test('정찰 안내로 탐색 카드 경로를 대체하려면 정찰 정책과 미습득 조건이 모두 필요하다',()=>{
  assert.equal(needsScoutingCardHint(undefined,undefined),false);
  assert.equal(needsScoutingCardHint({minimumUseLevel:0},undefined),false);
  assert.equal(needsScoutingCardHint({minimumUseLevel:1},0),false);
  assert.equal(needsScoutingCardHint({minimumUseLevel:1},undefined),true);
});
