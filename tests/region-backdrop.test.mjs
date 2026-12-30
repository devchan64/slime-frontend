import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'vite';

const [{output}] = await build({
  configFile: false, logLevel: 'error',
  build: {write: false, lib: {entry: 'src/game/terrain/backdrop.ts', formats: ['es']}},
});
const {fitBackdrop} = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));

test('흰소금벌 북쪽 두 도시와 연결 필드에 배경색을 전달한다', () => {
  for (const [map, tint] of Object.entries({
    whiteridge: 0xd4dfd5, 'whiteridge-pass': 0xd4dfd5,
    windknot: 0xb5caca, 'windknot-road': 0xb5caca,
  })) {
    const image = {
      width: 1280, height: 960, x: 0, y: 0, displayWidth: 1280, displayHeight: 960,
      setPosition() { return this; },
      setScale() { return this; },
      setTint(value) { this.tint = value; },
    };
    fitBackdrop(image, {width: 800, height: 600, zoom: 1, setBounds() {}}, {x:0, y:0}, 1280, 960, map);
    assert.equal(image.tint, tint, map);
  }
});
