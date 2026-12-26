import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const sporePlaybackBundle = await build({
  entryPoints: ['src/game/animation/sporePlayback.ts'], bundle: true, write: false, format: 'esm', platform: 'node',
});
const sporePlaybackSource = Buffer.from(sporePlaybackBundle.outputFiles[0].text).toString('base64');
const {BattleSporePlayback} = await import(`data:text/javascript;base64,${sporePlaybackSource}`);
const sampleClipData = {clips: [{frames: [{durationMs: 167}, {durationMs: 166}]}]};
const hideMonsterSheet = {key: 'hide', animation: {data: sampleClipData}};
const releaseMonsterSheet = {key: 'release', animation: {data: sampleClipData}};
const createSporePlayback = () => new BattleSporePlayback({snail: hideMonsterSheet}, {snail: releaseMonsterSheet});
const createBattleSnapshot = (sporePhase, hp = 28) => ({id: 'battle', units: [{id: 'enemy', monsterTypeId: 'snail', hp, sporePhase}]});

test('예고와 준비가 이어지면 숨기 마지막 프레임을 유지하고 방출은 한 번만 재생한다', () => {
  const currentSporePlayback = createSporePlayback();
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot());
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('warning'));
  assert.deepEqual(currentSporePlayback.sampleSporeFrame('enemy', 400, false), {selectedMonsterSheet: hideMonsterSheet, elapsedTimeMs: 0});
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('ready'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 1000, false).elapsedTimeMs, 332);
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('spent'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 2000, false).selectedMonsterSheet, releaseMonsterSheet);
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('spent'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 2333, false), undefined);
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('spent'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 2400, false), undefined);
});

test('재접속, 쓰러짐, 동작 줄이기와 미등록 시트를 처리한다', () => {
  const currentSporePlayback = createSporePlayback();
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('warning'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 500, false).elapsedTimeMs, 332);
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('spent'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 600, true), undefined);
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('warning'));
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('warning', 0));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 700, false), undefined);
  currentSporePlayback.synchronizeBattleUnits(null);
  currentSporePlayback.synchronizeBattleUnits(createBattleSnapshot('spent'));
  assert.equal(currentSporePlayback.sampleSporeFrame('enemy', 800, false), undefined);
  const missingSporeSheets = new BattleSporePlayback({}, {});
  missingSporeSheets.synchronizeBattleUnits(createBattleSnapshot('warning'));
  assert.equal(missingSporeSheets.sampleSporeFrame('enemy', 100, false), undefined);
});
