import {test} from 'node:test';
import assert from 'node:assert/strict';
import {needsExplorationCardHint,hasExplorationSkill,validateExplorationResult,describeExplorationReward} from '../src/client/exploration-result.mjs';
const currentTargetPosition={column:6,row:3};
const currentValidResult={mapId:'meadow',resourceKind:'mineral',position:currentTargetPosition,succeeded:true,fpCost:2,nextAttemptAt:86401,reward:{kind:'material',itemId:'iron-ore',quantity:1}};
test('탐색 성공 보상과 실패 무보상 계약을 확인한다',()=>{
 assert.equal(validateExplorationResult(currentValidResult,'meadow','mineral',currentTargetPosition),currentValidResult);
 assert.equal(validateExplorationResult({...currentValidResult,succeeded:false,reward:null},'meadow','mineral',currentTargetPosition).succeeded,false);
});
test('다른 대상·잘못된 보상·시각을 성공으로 표시하지 않는다',()=>{
 for(const currentInvalidPatch of [{mapId:'other'},{position:{column:7,row:3}},{succeeded:1},{fpCost:-1},{nextAttemptAt:NaN},{reward:{kind:'material',itemId:'iron-ore',quantity:0}},{succeeded:false}])
  assert.throws(()=>validateExplorationResult({...currentValidResult,...currentInvalidPatch},'meadow','mineral',currentTargetPosition));
});

test('탐색 보상은 실제 가방의 한영 재료 이름·수량 또는 P 금액으로 표시한다',()=>{
 const currentBagItems=[{kind:'material',id:'iron-ore',nameTranslations:{ko:'철광석',en:'Iron Ore'}}];
 assert.equal(describeExplorationReward(currentValidResult,currentBagItems,'ko'),'철광석 × 1');
 assert.equal(describeExplorationReward(currentValidResult,currentBagItems,'en'),'Iron Ore × 1');
 assert.equal(describeExplorationReward({...currentValidResult,reward:{kind:'money',amountP:5}},[]),'5P');
 assert.equal(describeExplorationReward({...currentValidResult,succeeded:false,reward:null},[]),'');
 assert.throws(()=>describeExplorationReward(currentValidResult,[]),/표시 이름/);
});

test('현재 칸 탐색 허용과 미습득 상태, 이전 응답을 구분한다', () => {
  assert.equal(hasExplorationSkill({range: 0, skillAvailable: true}), true);
  assert.equal(hasExplorationSkill({range: 0, skillAvailable: false}), false);
  assert.equal(hasExplorationSkill({range: 0}), false);
  assert.equal(hasExplorationSkill({range: 2}), true);
  assert.throws(() => hasExplorationSkill({range: 2, skillAvailable: 1}));
});

test('탐색 카드 안내는 미습득 종목이 남아 있을 때만 제공한다',()=>{
 const currentSearchOptions={mineral:{skillId:'ore',skillAvailable:false},treasure:{skillId:'chest',skillAvailable:false}};
 assert.equal(needsExplorationCardHint(currentSearchOptions,{}),true);
 assert.equal(needsExplorationCardHint(currentSearchOptions,{ore:0}),true);
 assert.equal(needsExplorationCardHint(currentSearchOptions,{ore:0,chest:0}),false);
 assert.equal(needsExplorationCardHint({mineral:{skillId:'ore',skillAvailable:true}},{}),false);
 assert.equal(needsExplorationCardHint({treasure:{skillId:'chest',range:0}},{}),false);
});
