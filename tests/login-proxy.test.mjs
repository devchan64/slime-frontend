import test from 'node:test';
import assert from 'node:assert/strict';
import {loadConfigFromFile} from 'vite';

async function proxyTarget(mode) {
  const {config} = await loadConfigFromFile({command: 'serve', mode}, 'vite.config.ts');
  return path => {
    const rule = Object.entries(config.server.proxy).find(([key]) =>
      key.startsWith('^') ? new RegExp(key).test(path) : path.startsWith(key));
    return rule?.[1].target;
  };
}

test('개발 인증 모드에서만 로그인 요청을 게임 API와 분리한다', async () => {
  const local = await proxyTarget('game-cognito');
  const standard = await proxyTarget('game-dev');
  for (const path of ['/v1/auth/local/ready', '/v1/auth/local/session', '/v1/auth/local/session/renew',
    '/v1/auth/logout', '/v1/auth/session', '/v1/auth/community/login']) {
    assert.equal(local(path), 'http://127.0.0.1:18766');
    assert.equal(standard(path), 'http://127.0.0.1:18080');
  }
  for (const path of ['/v1/auth/me', '/v1/game/state', '/v2/players/me', '/readyz']) {
    assert.equal(local(path), 'http://127.0.0.1:18080');
  }
});
