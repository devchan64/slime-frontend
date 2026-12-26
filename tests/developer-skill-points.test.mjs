import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/client/developerSkillPoints.ts'],write:false,format:'esm'});
const {confirmedSpVersion}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const confirmed={playerId:'hero',version:4,balances:{SP:0}};

test('관리자 SP 조정 시 휴식 정산으로 바뀐 버전을 사용한다',()=>{
  assert.equal(confirmedSpVersion(confirmed,confirmed),4);
  assert.equal(confirmedSpVersion(confirmed,{...confirmed,version:5}),5);
});

test('잔액이나 대상이 달라지거나 최신 조회가 유효하지 않으면 SP를 지급하지 않는다',()=>{
  for(const change of [{balances:{SP:1}},{playerId:'other'},{version:3},{version:NaN},{balances:{}}]){
    assert.equal(confirmedSpVersion(confirmed,{...confirmed,version:5,...change}),null);
  }
});

test('개발자 조정 영수증은 요청 세대의 소유자·플레이어·증감·버전을 모두 대조한다', async () => {
  const {matchesDeveloperReceipt} = await import('../src/client/developer-adjustment.mjs');
  const currentAdjustmentRequest = {requestId: 'one', expectedVersion: 3, operation: 'ADD', asset: 'SP', quantity: 2};
  const currentAdjustmentReceipt = {
    ...currentAdjustmentRequest, actorId: 'account', playerId: 'hero', ok: true, before: 4, after: 6, version: 4,
  };
  const currentOwnerContext = {owner: 'account', playerId: 'hero'};
  assert.ok(matchesDeveloperReceipt(currentAdjustmentReceipt, currentAdjustmentRequest, currentOwnerContext));
  for (const changedReceiptField of [{actorId: 'other'}, {playerId: 'other'}, {requestId: 'two'},
    {version: 3}, {quantity: 1}, {after: 5}, {before: -1}, {operation: 'REMOVE'}, {asset: 'P'}]) {
    assert.equal(matchesDeveloperReceipt({...currentAdjustmentReceipt, ...changedReceiptField},
      currentAdjustmentRequest, currentOwnerContext), false);
  }
});

test('생산 배치 ID 생략은 구형 응답에서만 허용하고 모순된 ID는 거절한다', async () => {
  const {matchesDeveloperReceipt} = await import('../src/client/developer-adjustment.mjs');
  const currentAdjustmentRequest = {requestId: 'one', expectedVersion: 3, operation: 'REMOVE', asset: 'ITEM',
    quantity: 2, category: 'production_batch', itemId: 'cord', batchId: 'batch'};
  const currentAdjustmentReceipt = {...currentAdjustmentRequest, actorId: 'owner', playerId: 'hero',
    ok: true, before: 4, after: 2, version: 4, batch: {productionResult: {productId: 'cord', itemLevel: 1}}};
  const currentOwnerContext = {owner: 'owner', playerId: 'hero'};
  const legacyTextContext = {...currentOwnerContext, allowMissingBatchId: true};
  assert.equal(matchesDeveloperReceipt(currentAdjustmentReceipt, currentAdjustmentRequest, currentOwnerContext), false);
  assert.ok(matchesDeveloperReceipt(currentAdjustmentReceipt, currentAdjustmentRequest, legacyTextContext));
  currentAdjustmentReceipt.batch.batchId = 'other';
  assert.equal(matchesDeveloperReceipt(currentAdjustmentReceipt, currentAdjustmentRequest, legacyTextContext), false);
  currentAdjustmentReceipt.batch.batchId = 'batch';
  assert.ok(matchesDeveloperReceipt(currentAdjustmentReceipt, currentAdjustmentRequest, currentOwnerContext));
});
