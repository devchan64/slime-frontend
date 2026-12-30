import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({entryPoints:['src/ui/questReward.ts'], bundle:true, write:false, format:'esm'});
const {questRewardKey,questMaterialKey} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('리네의 수업만 카드 지급 조건을 안내하고 완료 기록은 지급 여부를 단정하지 않는다', () => {
  const lesson = {eventId:'main-guild-dissection-practice', status:'AVAILABLE'};
  assert.equal(questRewardKey(lesson), 'journal.lessonReward');
  assert.equal(questRewardKey({...lesson,status:'ACCEPTED'}), 'journal.lessonReward');
  assert.equal(questRewardKey({...lesson,status:'COMPLETED'}), 'journal.lessonPaid');
  assert.equal(questRewardKey({...lesson,offerId:'season'}), 'journal.reward');
  assert.equal(questRewardKey({eventId:'other',status:'COMPLETED'}), 'journal.paid');
});

test('완료된 의뢰만 전달한 수량으로 표시한다',()=>{
  assert.equal(questMaterialKey('COMPLETED'),'journal.deliveredMaterial');
  for (const status of ['AVAILABLE','ACCEPTED','EXPIRED','LOCKED']) {
    assert.equal(questMaterialKey(status),'journal.material');
  }
});
