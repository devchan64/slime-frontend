import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// 실제 진입점의 Vite 이벤트 등록과 콜백을 검사한다. 앱 렌더링은 호출하지 않는다.
const bundle = await build({
  entryPoints: ['src/main.tsx'], bundle: true, write: false, format: 'iife', jsxFactory: 'createElement',
  define: {'import.meta.hot':'hot', 'import.meta.env.MODE':'"development"'},
  plugins: [{name:'entry-shell', setup(builder) {
    builder.onResolve({filter:/^(preact|.*\.css|\.\/ui\/App|\.\/ui\/CommunityWorld)$/},
      args => ({path:args.path, namespace:'shell'}));
    builder.onLoad({filter:/.*/, namespace:'shell'}, () => ({
      contents:'export function render() {} export function App() {} export function CommunityWorld() {}'
    }));
  }}],
});

function start() {
  let active = false;
  let reloads = 0;
  const events = new Map();
  const window = new EventTarget();
  const root = {querySelector: selector => {
    assert.equal(selector, '[data-preserve-session]');
    return active ? root : null;
  }};
  const location = {pathname:'/', hash:'', reload:() => reloads++};
  const register = (name, listener) => events.set(name, listener);
  runInNewContext(bundle.outputFiles[0].text, {
    createElement:() => null, document:{getElementById:() => root}, location, window,
    hot:{on:register, accept:register}, console:{info() {}},
  });
  return {
    location, window, count:() => reloads, session:value => { active = value; },
    update:() => events.get('./ui/App')(), dispatch:name => events.get(name)(),
  };
}

test('커뮤니티 로그인 복귀로 주소가 /가 되어도 앱 변경 시 세션을 유지한다', () => {
  const app = start();
  app.update();
  assert.equal(app.count(), 1);
  app.session(true);
  app.update();
  app.update();
  assert.equal(app.count(), 1);
  app.session(false);
  app.update();
  assert.equal(app.count(), 2);
});

test('인증 콜백과 플레이 주소는 화면을 만들기 전부터 보호한다', () => {
  const app = start();
  app.location.pathname = '/auth/callback';
  app.update();
  app.location.pathname = '/';
  app.location.hash = '#/players';
  app.update();
  assert.equal(app.count(), 0);
});

for (const event of ['vite:ws:disconnect', 'vite:beforeFullReload']) {
  test(event + '에서 로그인한 화면만 페이지를 떠날 때까지 자동 갱신을 보류한다', async () => {
    const app = start();
    assert.equal(app.dispatch(event), undefined);
    app.session(true);
    let released = false;
    const pending = app.dispatch(event).then(() => { released = true; });
    await Promise.resolve();
    assert.equal(released, false);
    app.window.dispatchEvent(new Event('pagehide'));
    await pending;
    assert.equal(released, true);
  });
}
