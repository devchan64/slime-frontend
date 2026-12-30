import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';

for (const currentBrowserOrigin of ['http://localhost:8080','http://127.0.0.1:8080']) test(currentBrowserOrigin+' 브라우저 PKCE와 일회성 state를 확인하고 로그아웃 복귀 주소를 등록된 origin으로 만든다', async () => {
  const {outputFiles} = await build({entryPoints:['src/client/cognitoLogin.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.env':JSON.stringify({VITE_COGNITO_DOMAIN:'https://fixture.invalid',VITE_COGNITO_CLIENT_ID:'fixture'})}});
  const login = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const saved = new Map();
  let destination;
  globalThis.sessionStorage = {getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)};
  globalThis.location = {origin:currentBrowserOrigin,assign:url=>{destination=new URL(url);}};
  let restored;
  globalThis.history = {replaceState(_, __, path){restored = path;}};
  globalThis.location.hash = "#/community-login#groups";
  await login.startCognitoLogin('Kakao');
  assert.equal(destination.searchParams.get('identity_provider'),'Kakao');
  assert.equal(destination.pathname,'/oauth2/authorize');
  assert.equal(destination.searchParams.get('redirect_uri'),currentBrowserOrigin+'/auth/callback');
  const challenge = destination.searchParams.get('code_challenge');
  globalThis.location.search = '?code=example&state='+destination.searchParams.get('state');
  globalThis.location.hash = "";
  const result = login.consumeCognitoCallback();
  assert.equal(restored, "/#/community-login#groups");
  assert.equal(result.code,'example');
  assert.equal(createHash('sha256').update(result.code_verifier).digest('base64url'),challenge);
  assert.throws(()=>login.consumeCognitoCallback(),login.InvalidAuthorizationRequestError);
  await assert.rejects(login.startCognitoLogin('signup'),login.InvalidAuthorizationRequestError);
  await assert.rejects(login.startCognitoLogin('login'),login.InvalidAuthorizationRequestError);
  for (const provider of ['Google','Naver']) {
    await login.startCognitoLogin(provider);
    assert.equal(destination.searchParams.get('identity_provider'),provider);
    assert.equal(destination.pathname,'/oauth2/authorize');
  }
  assert.equal(destination.searchParams.get('redirect_uri'),currentBrowserOrigin+'/auth/callback');
  assert.equal(destination.searchParams.get('code_challenge_method'),'S256');
  globalThis.location.search='?code=example&state=wrong';
  assert.throws(()=>login.consumeCognitoCallback(),login.InvalidAuthorizationRequestError);
  login.finishCognitoLogout();
  assert.equal(destination.pathname,'/logout');
  assert.equal(destination.searchParams.get('logout_uri'),currentBrowserOrigin+'/');
});

test('로컬 발급자 주소는 개발 웹 origin과 명시적 활성화가 함께 있어야 허용된다',async t=>{
  const originalWindow=globalThis.window;
  t.after(()=>{if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;});
  for(const [development,enabled,origin,allowed] of [
    [true,'1','http://localhost:8080',true],
    [false,'1','http://localhost:8080',false],
    [true,'','http://localhost:8080',false],
    [true,'1','https://game.example',false]
  ]){
    globalThis.window={location:{origin}};
    const {outputFiles}=await build({entryPoints:['src/client/cognito-tokens.mjs'],bundle:true,format:'esm',write:false,
      define:{'import.meta.env':JSON.stringify({DEV:development,VITE_LOCAL_TEST_LOGIN:enabled})}});
    const {readCognitoProviderOrigin}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
    const check=()=>readCognitoProviderOrigin('http://127.0.0.1:18765','slime-local-game');
    if(allowed)assert.equal(check().origin,'http://127.0.0.1:18765');else assert.throws(check);
  }
});

test('로컬 인증 준비가 완료된 경우에만 PKCE를 시작한다', async currentTestContext => {
  const currentLoginBuild = await build({entryPoints:['src/client/cognitoLogin.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.env':JSON.stringify({DEV:true,MODE:'game-cognito'})}});
  const currentLoginModule = await import('data:text/javascript;base64,'+Buffer.from(currentLoginBuild.outputFiles[0].text).toString('base64'));
  const currentNavigationTargets = [];
  const pendingLoginRequests = new Map();
  globalThis.location = {origin:'http://localhost:8080',assign:target=>currentNavigationTargets.push(new URL(target))};
  globalThis.window = {location};
  globalThis.sessionStorage = {setItem:(key,value)=>pendingLoginRequests.set(key,value)};
  currentTestContext.after(()=>{delete globalThis.location;delete globalThis.window;delete globalThis.sessionStorage;});
  let elapsed = 0;
  currentTestContext.mock.method(performance, 'now', () => elapsed);
  currentTestContext.mock.method(globalThis, 'setTimeout', (resume, delay) => {
    elapsed += delay;
    resume();
  });
  let probe = () => new Response(null, {status: 404});
  currentTestContext.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/v1/auth/local/ready');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    return probe(options.signal);
  });
  await assert.rejects(currentLoginModule.startCognitoLogin(), /localModeMismatch/);
  for (const response of [new Response('<html>'), new Response(null, {status: 403}), Response.json({})]) {
    probe = () => response;
    await assert.rejects(currentLoginModule.startCognitoLogin('signup'), /localUnavailable/);
  }
  assert.equal(elapsed, 0);
  probe = () => new Response(null, {status: 503});
  await assert.rejects(currentLoginModule.startCognitoLogin(), /localUnavailable/);
  assert.ok(elapsed >= 39000 && elapsed <= 40000);
  assert.equal(pendingLoginRequests.size, 0);
  assert.equal(currentNavigationTargets.length, 0);

  // 커뮤니티에서 복귀했을 때 API가 약 27초간 재기동하더라도 로그인은 한 번만 연다.
  elapsed = 0;
  probe = () => {
    assert.equal(pendingLoginRequests.size, 0);
    assert.equal(currentNavigationTargets.length, 0);
    if (elapsed === 0) throw new TypeError('offline');
    if (elapsed < 25000) return new Response(null, {status: 502});
    return Response.json({ready: elapsed >= 27000});
  };
  await currentLoginModule.startCognitoLogin();
  assert.equal(elapsed, 27000);
  assert.equal(currentNavigationTargets[0].origin,'http://127.0.0.1:18765');
  assert.equal(pendingLoginRequests.size,1);
  currentLoginModule.finishCognitoLogout();
  assert.equal(currentNavigationTargets.length,1);
});
