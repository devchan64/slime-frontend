import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/client/garamStep.ts'], bundle: true, write: false, format: 'esm', platform: 'node',
});
const {garamObjective, outsideStoryRegion} = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')
);

test('원정 목적지는 같은 맵의 도착 칸에서만 현장 행동으로 바뀐다', () => {
  for (const [sceneId, stepId, expected] of [
    ['CS-GARAM-SC0348', 'road', 'journal.speakToShelteredWorkers'],
    ['CS-GARAM-SC0351', 'up', 'journal.upperGalleryLook'],
    ['CS-GARAM-SC0352', 'go', 'journal.cuttingExitLook'],
  ]) {
    const destination = {mapId: 'hills', column: 2, row: 4};
    const step = {sceneId, stepId, op: 'interact', action: stepId, objective: '현장으로 이동한다',
      region: {position: destination}};
    const labelAt = (mapId, position) =>
      garamObjective(step, outsideStoryRegion(step, mapId, position), key => key);
    assert.equal(labelAt('hills', {column: 1, row: 4}), step.objective);
    assert.equal(labelAt('meadow', destination), step.objective);
    assert.equal(labelAt('hills', destination), expected);
    assert.equal(labelAt('hills', {column: 3, row: 4}), step.objective);
    assert.equal(garamObjective({...step, sceneId: 'other'}, false, key => key), step.objective);
  }
});
