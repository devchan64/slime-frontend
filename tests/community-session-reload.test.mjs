import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// 실제 진입점의 Vite 이벤트 등록과 콜백을 검사한다. 앱 모듈 로드 실패는 별도로 재현한다.
const bundle = await build({
  entryPoints: ['src/main.tsx'], bundle: true, write: false, format: 'iife', jsxFactory: 'createElement',
  define: {'import.meta.hot':'hot', 'import.meta.env.MODE':'"development"'},
  plugins: [{name:'entry-shell', setup(builder) {
    builder.onResolve({filter:/^(preact|.*\.css|\.\/ui\/App|\.\/ui\/CommunityWorld)$/},
      args => ({path:args.path, namespace:'shell'}));
    builder.onLoad({filter:/.*/, namespace:'shell'}, args => ({
      contents:args.path === './ui/App'
        ? 'if (failApp) throw new Error("module unavailable"); export function App() {}'
        : 'export function render(node) { capture(node) } export function CommunityWorld() {}'
    }));
  }}],
});

function start(failApp=false) {
  let screen;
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
    failApp, capture:node => { screen=node; },
    createElement:(tag,props,...children) => ({tag,props,children}), document:{getElementById:() => root}, location, window,
    hot:{on:register, accept:register}, console:{info() {}},
  });
  return {
    location, window, screen:() => screen, count:() => reloads, session:value => { active = value; },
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

test('앱 모듈을 불러오지 못하면 빈 화면 대신 사용자가 직접 다시 불러올 수 있다', async () => {
  const app = start(true);
  app.location.pathname = '/auth/callback';
  await new Promise(resolve => setImmediate(resolve));
  const [card] = app.screen().children;
  assert.equal(card.props.role, 'alert');
  const retry = card.children.find(node => node.tag === 'button');
  assert.match(JSON.stringify(retry), /다시 불러오기.*Reload/);
  assert.equal(app.count(), 0);
  retry.props.onClick();
  assert.equal(app.count(), 1);
  assert.equal(app.location.pathname, '/auth/callback');
});
