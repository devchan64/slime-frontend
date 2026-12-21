import assert from 'node:assert/strict';
import test from 'node:test';
import {matchesSheetVersion} from '../scripts/actor-ledger.mjs';

test('재확정은 v1 표시와 원장·출처의 동일한 이력 ID가 모두 필요하다',()=>{
  const sheet={version:'v1',historyId:'job'};
  const source={sheetHistoryId:'job'};
  assert.ok(matchesSheetVersion(sheet,source,'v1.edit-job'));
  assert.ok(matchesSheetVersion({...sheet,version:'main'},source,'main.edit-job'));
  assert.ok(!matchesSheetVersion({...sheet,version:'main'},source,'v1.edit-job'));
  assert.ok(!matchesSheetVersion(sheet,source,'v1.edit-other'));
  assert.ok(!matchesSheetVersion(sheet,{},'v1'));
  assert.ok(!matchesSheetVersion({...sheet,version:'v2'},source,'v1.edit-job'));
  assert.ok(!matchesSheetVersion({version:'v1'},source,'v1.edit-job'));
});

test('기존 시트는 원장 버전을 그대로 대조한다',()=>{
  assert.ok(matchesSheetVersion({version:'v1.edit-old'},{},'v1.edit-old'));
  assert.ok(!matchesSheetVersion({version:'v1'},{},'v1.edit-old'));
});
