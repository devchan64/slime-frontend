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
