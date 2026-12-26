import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const battleCommandBuild = await build({
  entryPoints: ['src/client/battleCommand.ts'], bundle: true, write: false, format: 'esm',
});
const {buildBattleCommand} = await import('data:text/javascript;base64,' +
  Buffer.from(battleCommandBuild.outputFiles[0].contents).toString('base64'));

test('AP 이동만 좌표를 싣고 자동 행동 해제와 구형 공격은 턴 유지 필드를 생략한다', () => {
  const currentBattleState = {id: 'one', turnId: 3, rulesVersion: '1.4.0'};
  const selectedFieldPosition = {column: 1, row: 2};
  assert.deepEqual(buildBattleCommand(currentBattleState, {type: 'MOVE', position: selectedFieldPosition}).action,
    {battleId: 'one', turnId: 3, type: 'MOVE', position: selectedFieldPosition, endTurn: false});
  assert.deepEqual(buildBattleCommand(currentBattleState, {type: 'AUTO_PLAY', enabled: false, position: selectedFieldPosition}).action,
    {battleId: 'one', turnId: 3, type: 'AUTO_PLAY', enabled: false});
  assert.deepEqual(buildBattleCommand({...currentBattleState, rulesVersion: '1.3.0'}, {type: 'ATTACK', targetId: 'two'}).action,
    {battleId: 'one', turnId: 3, type: 'ATTACK', targetId: 'two'});
});
