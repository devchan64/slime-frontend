import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const battleNoticeBundle = await build({
  entryPoints: ['src/client/battleSporeNotice.ts'], bundle: true, write: false, format: 'esm', platform: 'node',
});
const battleNoticeSource = Buffer.from(battleNoticeBundle.outputFiles[0].text).toString('base64');
const {battleSporeNotices} = await import(`data:text/javascript;base64,${battleNoticeSource}`);

test('회피 기회와 다음 행동 방출을 구분하고 중독 횟수를 전달한다', () => {
  const currentBattleUnits = [
    {id: 'snail', name: '독갓달팽이', sporePhase: 'warning'},
    {id: 'hero', name: '가람', sporePoisonActions: 2},
  ];
  assert.deepEqual(battleSporeNotices(currentBattleUnits), [
    {id: 'snail', key: 'battle.sporeWarning', noticeParameters: {name: '독갓달팽이', count: 0}},
    {id: 'hero', key: 'battle.sporePoison', noticeParameters: {name: '가람', count: 2}},
  ]);
  currentBattleUnits[0].sporePhase = 'ready';
  assert.equal(battleSporeNotices(currentBattleUnits)[0].key, 'battle.sporeReady');
});

test('쓰러진 개체, 방출 완료, 알 수 없는 값과 이전 전투는 표시하지 않는다', () => {
  assert.deepEqual(battleSporeNotices([
    {healthDepleted: true, sporePhase: 'warning'}, {hp: 0, sporePoisonActions: 1},
    {sporePhase: 'spent'}, {sporePoisonActions: 0}, {sporePhase: 'unknown'}, {},
  ]), []);
});
