import {readFile} from 'node:fs/promises';
import {formatMessage,parsePack} from '../src/i18n/catalog.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({entryPoints:['src/ui/questReward.ts'], bundle:true, write:false, format:'esm'});
const {questMaterialBalance,questRewardKey,questMaterialKey} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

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

test('보호 3개와 예약 1개가 남아도 의뢰 수량은 납품 가능한 수량으로 안내한다',async()=>{
  for (const [locale,active,completed] of [
    ['ko','젤리 · 납품 가능 2 / 필요 2','젤리 · 2개 전달 완료 · 납품 가능 0개'],
    ['en','Jelly · Available for delivery 2 / Required 2','Jelly · Delivered 2 · Available for delivery 0'],
  ]) {
    const messages = parsePack(await readFile(`src/i18n/locales/${locale}/journal.yaml`,'utf8'),'journal.yaml');
    const render = (status,owned) => formatMessage(messages[questMaterialKey(status).split('.')[1]], {
      name:locale==='ko'?'젤리':'Jelly',required:2,owned,
    });
    assert.equal(render('ACCEPTED',2),active);
    assert.equal(render('COMPLETED',0),completed);
  }
});

test('한 의뢰에 필요한 양을 기준으로 여유와 부족을 구분한다', async () => {
  for (const [locale, expected] of [
    ['ko', ['2개 부족', '충족', '이 의뢰 기준 20개 여유']],
    ['en', ['Short by 2', 'Ready', '20 extra for this quest']],
  ]) {
    const messages = parsePack(await readFile(`src/i18n/locales/${locale}/journal.yaml`,'utf8'),'journal.yaml');
    const translate = (key, values) => formatMessage(messages[key.split('.')[1]], values);
    assert.deepEqual([0,2,22].map(owned => questMaterialBalance({owned, required:2}, translate)), expected);
  }
});
