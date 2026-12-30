import test from 'node:test';
import assert from 'node:assert/strict';
import {storyActionBackground} from '../src/game/battle/battleBackgroundSelection.mjs';

test('하부 회랑만 전용 공격 배경을 사용한다', () => {
  const scene = 'CS-GARAM-SC0229';
  const field = 'broken-quarry-field-7';
  assert.equal(storyActionBackground(scene, field), 'quarry-maintenance-corridor-main');
  assert.equal(storyActionBackground(scene, 'broken-quarry-field-8'), null);
  assert.equal(storyActionBackground(scene, 'broken-quarry-field-3'), null);
  assert.equal(storyActionBackground(undefined, field), null);
  assert.equal(storyActionBackground('CS-GARAM-SC0230', field), null);
});

test('산길 접근조와 비탈 호위전 배경은 전용 전장에서만 표시한다', () => {
  const field = 'dry-creek-field-5';
  for (const scene of ['CS-GARAM-SC0245', 'CS-GARAM-SC0248']) {
    assert.equal(storyActionBackground(scene, field), 'dry-creek-slope-main');
    assert.equal(storyActionBackground(scene, 'dry-creek-field-1'), null);
  }
  assert.equal(storyActionBackground(undefined, field), null);
  assert.equal(storyActionBackground('CS-GARAM-SC0246', field), null);
});
