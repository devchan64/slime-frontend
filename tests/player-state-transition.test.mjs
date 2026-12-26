import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const stateTransitionBuild = await build({
  entryPoints: ['src/ui/playerStateTransition.ts'], bundle: true, write: false, format: 'esm',
});
const {resolvePlayerStateTransition} = await import('data:text/javascript;base64,' +
  Buffer.from(stateTransitionBuild.outputFiles[0].contents).toString('base64'));
const activeBattleState = {
  generation: 1, me: {id: 'player', mode: 'IN_BATTLE', battleId: 'one'}, battle: {id: 'one'},
};
const battleResultState = {
  generation: 1, me: {id: 'player', mode: 'FIELD', lastResult: {battleId: 'one'}, lastFieldInterruption: {battleId: 'one'}},
};

test('본인 전투만 복구하고 새 중단과 전투 결과는 한 번만 처리한다', () => {
  assert.ok(resolvePlayerStateTransition(null, activeBattleState).shouldRestoreBattle);
  assert.equal(resolvePlayerStateTransition(null, {...activeBattleState, battle: {id: 'two'}}).shouldRestoreBattle, false);
  const firstResultTransition = resolvePlayerStateTransition(activeBattleState, battleResultState);
  assert.ok(firstResultTransition.shouldStopWalking);
  assert.equal(firstResultTransition.pendingBattleReport.finalSceneSnapshot.battle.id, 'one');
  const sameResultTransition = resolvePlayerStateTransition(battleResultState, battleResultState);
  assert.equal(sameResultTransition.pendingBattleReport, null);
  assert.equal(sameResultTransition.shouldStopWalking, false);
});

test('세대 교체 시 결과만 열고 플레이어 교체 시 이전 결과도 버린다', () => {
  assert.equal(resolvePlayerStateTransition(activeBattleState, {...battleResultState, generation: 2})
    .pendingBattleReport.finalSceneSnapshot, null);
  const changedPlayerTransition = resolvePlayerStateTransition(activeBattleState,
    {...battleResultState, me: {...battleResultState.me, id: 'other'}});
  assert.ok(changedPlayerTransition.hasChangedPlayer);
  assert.equal(changedPlayerTransition.pendingBattleReport, null);
});
