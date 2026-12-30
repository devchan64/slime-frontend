import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/ui/battleMapLayout.ts'], write: false, format: 'esm',
});
const {battleMapMaxWidth, observeBattleMapLayout} = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')
);

test('1440×900 선공 배너와 고정 상태바 사이에 지도 전체를 배치한다', () => {
  const mapBottom = (top, width) => top + 2 + (width - 2) * 3 / 4;
  const footer = 857;
  const oldWidth = 880;
  assert.ok(mapBottom(241,oldWidth) > footer);
  for (const top of [173, 241, 261.5, 299]) {
    const width = Math.min(oldWidth, battleMapMaxWidth(top,footer));
    assert.ok(mapBottom(top,width) <= footer - 8);
    if (top === 173) assert.equal(width,oldWidth);
  }
});

test('558px 폭의 줄바꿈과 가로 전환 뒤에도 4:3 지도와 카메라 조작 영역을 확보한다', () => {
  for (const [top, bottom] of [[190,814], [225,614], [173,365]]) {
    const width = Math.min(532, battleMapMaxWidth(top,bottom));
    const height = (width - 2) * 3 / 4;
    assert.ok(top + height + 2 <= bottom - 8);
    // 한 줄에 들어가지 않아도 44px 버튼 두 줄과 간격을 놓을 수 있다.
    assert.ok(height >= 44 * 2 + 6 + 16);
  }
});

test('배너 줄바꿈·해제와 창 크기 변경에 반응하고 전투 종료 시 관찰을 해제한다', t => {
  const originalWindow = globalThis.window, originalObserver = globalThis.ResizeObserver;
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalObserver === undefined) delete globalThis.ResizeObserver;
    else globalThis.ResizeObserver = originalObserver;
  });
  let top = 241, bottom = 857, footerHeight = 43;
  const listeners = new Map(), watched = new Set();
  globalThis.window = {
    innerHeight: 900, scrollY: 0,
    addEventListener: (name, fn) => listeners.set(name,fn),
    removeEventListener: (name, fn) => { if (fn === listeners.get(name)) listeners.delete(name); },
  };
  let notify;
  globalThis.ResizeObserver = class {
    constructor(callback) { notify = callback; }
    observe(element) { watched.add(element); }
    disconnect() { watched.clear(); }
  };
  const footer = {getBoundingClientRect: () => ({top:bottom,height:footerHeight})};
  const shell = {
    querySelector: () => footer,
    querySelectorAll: selector => selector.split(',').map(part => part.trim()),
  };
  const world = {scrollTop:0, closest: () => shell};
  const card = {
    querySelector: () => null,
    style:{removeProperty() { delete this.maxWidth; }},
    getBoundingClientRect: () => ({top:top-window.scrollY-world.scrollTop}),
    closest: () => world,
  };
  const cleanup = observeBattleMapLayout({closest: () => card});
  assert.ok(watched.has(':scope > .result'));
  assert.ok(watched.has(':scope > footer'));
  const original = card.style.maxWidth;
  // 결정타 직후 조작 패널이 빠지고 결과 카드가 들어오기 전 상태바만 위로 이동한다.
  bottom = 475;
  notify();
  assert.equal(card.style.maxWidth,original);
  bottom = 857;
  footerHeight += 10;
  notify();
  assert.equal(card.style.maxWidth,battleMapMaxWidth(top,847)+'px');
  footerHeight -= 10;
  top += 24;
  notify();
  assert.ok(parseFloat(card.style.maxWidth) < parseFloat(original));
  top -= 24;
  window.scrollY = 55;
  world.scrollTop = 17;
  notify();
  assert.equal(card.style.maxWidth,original);
  top = 173;
  notify();
  assert.ok(parseFloat(card.style.maxWidth) > parseFloat(original));
  window.innerHeight = 720;
  bottom = 677;
  listeners.get('resize')();
  assert.equal(card.style.maxWidth,battleMapMaxWidth(top,bottom)+'px');
  cleanup();
  assert.equal(card.style.maxWidth,undefined);
  assert.equal(watched.size + listeners.size,0);
  assert.equal(observeBattleMapLayout({closest: () => null}),undefined);
});

test('전장과 하단 조작부가 겹치지 않도록 4:3 지도 아래에 한 줄을 확보한다',()=>{
  for (const [top,bottom] of [[175,920],[241,857],[173,365]]) {
    const controls = 55;
    const width = battleMapMaxWidth(top,bottom,controls);
    const mapHeight = (width-2)*3/4;
    assert.ok(mapHeight>0);
    assert.ok(top+mapHeight+2+controls<=bottom-8);
  }
});
