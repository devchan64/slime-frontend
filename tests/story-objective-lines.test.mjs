import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['src/client/characterStoryStep.ts'], bundle:true, write:false, format:'esm', platform:'node'});
const {storyObjectiveLines} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

test('전투 목표가 행동명으로 시작하면 추가 안내를 한 번만 표시한다', () => {
  const objective = '수로 입구의 추격조를 물리친다';
  const detail = '전투 전에 휴식해 HP를 모두 회복하세요.';
  assert.deepEqual(storyObjectiveLines(objective + ' ' + detail, objective, true), {objective, detail});
  assert.deepEqual(storyObjectiveLines(objective, objective, true), {objective, detail:undefined});
});

test('단어 일부가 같거나 이동 목표이면 원래 설명과 별도 행동명을 보존한다', () => {
  const objective = '수로 입구로 간다';
  assert.deepEqual(storyObjectiveLines(objective,'수',true), {objective, detail:'수'});
  assert.deepEqual(storyObjectiveLines(objective,'수로',false), {objective, detail:'수로'});
});
