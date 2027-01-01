import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({
  stdin: {contents: "export * from './src/ui/useLoginProgress'; export {LocalizedError} from './src/client/notice';", resolveDir: process.cwd()}, bundle: true, write: false, format: 'esm',
  plugins: [{name: 'login-hooks', setup(builder) {
    builder.onResolve({filter: /^preact\/hooks$/}, () => ({path: 'hooks', namespace: 'fixture'}));
    builder.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
      export const useState = init => globalThis.fixture.state(init);
      export const useEffect = effect => globalThis.fixture.effect(effect);
    `}));
  }}],
});
const {useLoginProgress, LocalizedError} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

function setup(pathname, development = false) {
  globalThis.location = {pathname};
  globalThis.window = new EventTarget();
  let phase, cleanup;
  globalThis.fixture = {
    state(init) {
      if (phase === undefined) phase = init();
      return [phase, next => { phase = typeof next === 'function' ? next(phase) : next; }];
    },
    effect(effect) { cleanup ??= effect(); },
  };
  return () => useLoginProgress(development);
}

test('인증 콜백 첫 렌더부터 주소 정리 후 게임 준비가 끝날 때까지 폼을 가린다', async () => {
  const render = setup('/auth/callback');
  assert.equal(render().pending, true);
  let finish;
  const task = render().prepareSession(() => new Promise(resolve => { finish = resolve; }));
  location.pathname = '/';
  assert.equal(render().pending, true);
  finish();
  await task;
  assert.equal(render().pending, false);
});

test('개발 로그인과 닉네임 입력, 인증 오류에서 안내가 끝난다', async () => {
  const render = setup('/', true);
  assert.equal(render().pending, false);
  const task = render().prepareSession(async () => {});
  assert.equal(render().pending, true);
  await task;
  assert.equal(render().pending, false);
  await assert.rejects(render().prepareSession(async () => { throw new Error('expired'); }), /expired/);
  assert.equal(render().pending, false);
});

test('계정 이동은 요청 반환 후에도 유지하고 뒤로 가기와 실패 시 해제한다', async () => {
  const render = setup('/');
  await render().redirect(async () => {});
  assert.equal(render().redirecting, true);
  window.dispatchEvent(Object.assign(new Event('pageshow'), {persisted: true}));
  assert.equal(render().pending, false);
  await assert.rejects(render().redirect(async () => { throw new Error('offline'); }), /offline/);
  assert.equal(render().pending, false);
});

test('게임 시작 시간 초과만 재시도를 안내하고 요청을 자동 반복하지 않는다', async () => {
  const render = setup('/', true);
  let attempts = 0;
  const timeout = async () => {
    attempts++;
    throw new LocalizedError('network.requestTimeout');
  };
  await assert.rejects(render().prepareGameStart(timeout), {key: 'auth.gameStartTimeout'});
  assert.equal(attempts, 1);
  assert.equal(render().pending, false);
  await assert.rejects(render().prepareSession(timeout), {key: 'network.requestTimeout'});
  await assert.rejects(render().prepareGameStart(async () => {
    throw new LocalizedError('auth.requestExpired');
  }), {key: 'auth.requestExpired'});
  await render().prepareGameStart(async () => {});
  assert.equal(render().pending, false);
});
