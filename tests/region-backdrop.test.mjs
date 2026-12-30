import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'vite';

const [{output}] = await build({
  configFile: false, logLevel: 'error',
  build: {write: false, lib: {entry: 'src/game/terrain/backdrop.ts', formats: ['es']}},
});
const {fitBackdrop, fitMapBackdrop} = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));

test('별우물 도시·스토리 필드와 흰소금벌 인근 지역에 배경색을 전달한다', () => {
  for (const [map, tint] of Object.entries({
    starwell: 0xbac4de, 'starwell-terrace': 0xbac4de,
    whiteridge: 0xd4dfd5, 'whiteridge-pass': 0xd4dfd5,
    windknot: 0xb5caca, 'windknot-road': 0xb5caca,
    jaeul: 0xc9b79b, 'jaeul-road': 0xc9b79b,
    'jaeul-sluice': 0x839ca7,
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

test('게임과 검수는 직사각형 맵의 회전된 중심과 같은 불투명도를 사용한다', () => {
  const image = {
    width: 800, height: 600, displayWidth: 800, displayHeight: 600,
    setPosition(x, y) { Object.assign(this, {x, y}); return this; },
    setScale(scale) { this.scale = scale; return this; },
    setTint(tint) { this.tint = tint; },
    setAlpha(alpha) { this.alpha = alpha; },
  };
  const camera = {width: 800, height: 600, zoom: 1, setBounds() {}};
  fitMapBackdrop(image, camera, {columns: 32, rows: 16}, {width: 80, height: 40},
    ({column, row}) => ({x: -(row + column) * 40, y: (column - row) * 20}), 'windknot');
  assert.deepEqual([image.x, image.y, image.scale, image.tint, image.alpha], [-920, 160, 2.76, 0xb5caca, 0.5]);
});
