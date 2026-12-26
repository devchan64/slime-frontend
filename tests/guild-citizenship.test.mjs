import test from 'node:test';
import assert from 'node:assert/strict';
import {hasLocalCitizenship} from '../src/client/citizenship-summary-validation.mjs';

test('현지 시민권이 유효한 동안만 길드 후보를 조회한다', () => {
  const record = {cityId:'stonewarm', startsAt:10, expiresAt:20, status:'VALID'};
  const summary = {records:[record]};
  assert.equal(hasLocalCitizenship(summary,'stonewarm',10),true);
  assert.equal(hasLocalCitizenship(summary,'stonewarm',20),false);
  assert.equal(hasLocalCitizenship(summary,'stonewarm',9),false);
  assert.equal(hasLocalCitizenship(summary,'reedhaven',15),false);
  assert.equal(hasLocalCitizenship(undefined,'stonewarm',15),false);
  assert.equal(hasLocalCitizenship({records:[]},'stonewarm',15),false);
});
