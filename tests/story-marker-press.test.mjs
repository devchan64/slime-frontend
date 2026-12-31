import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/game/terrain/storyMarkerPress.ts'], platform: 'node', format: 'esm', bundle: true, write: false,
});
const {StoryMarkerPress} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

test('같은 목표의 화면 갱신은 누른 상태를 보존한다', () => {
  const press = new StoryMarkerPress('A', 41);
  assert.equal(press.identifier, 41);
  assert.equal(press.observe('A'), true);
  assert.equal(press.observe('A'), true);
});

test('중간에 사라지거나 바뀐 목표는 다음 누름에서만 다시 선택한다', () => {
  for (const intermediate of [undefined, 'B']) {
    const press = new StoryMarkerPress('A', 41);
    assert.equal(press.observe(intermediate), false);
    assert.equal(press.observe('A'), false);
    assert.equal(new StoryMarkerPress('A', 41).observe('A'), true);
  }
});
