import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const responseModuleBuild = await build({
  entryPoints: ['src/client/response.ts'], bundle: true, write: false, format: 'esm', platform: 'node',
});
const responseModuleCode = responseModuleBuild.outputFiles[0].contents;
const { readApiResponse, readApiMessage, ApiError, WorldUnavailableError } = await import(`data:text/javascript;base64,${Buffer.from(responseModuleCode).toString('base64')}`);
const json = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'application/json' } });

test('빈 프록시 오류를 API 서버 안내로 표시한다', async () => {
  await assert.rejects(readApiResponse(new Response('', { status: 500 })), error =>
    error instanceof ApiError && error.status === 500 && error.message.includes('API 서버 연결'));
});
test('HTML·잘린 JSON·빈 성공 응답은 성공 데이터로 처리하지 않는다', async () => {
  for (const response of [new Response('<html>error</html>', { status: 502 }), json('{'), json(''), json('null')])
    await assert.rejects(readApiResponse(response), error => error.code === 'INVALID_API_RESPONSE');
});
test('정상 객체·목록과 서버 오류 메시지를 보존한다', async () => {
  assert.deepEqual(await readApiResponse(json('{"ok":true}')), { ok: true });
  assert.deepEqual(await readApiResponse(json('[]')), []);
  await assert.rejects(readApiResponse(json('{"code":"INSUFFICIENT_CP","message":"CP가 부족합니다."}', 409)),
    error => error.code === 'INSUFFICIENT_CP' && error.message === 'CP가 부족합니다.');
});

test('선택 언어의 서버 오류·성공 메시지를 사용하며 다른 필드는 유지한다', async () => {
  const body = JSON.stringify({code:'INSUFFICIENT_SP', message:'SP가 부족합니다.', messages:{ko:'SP가 부족합니다.', en:'Not enough SP.'}});
  await assert.rejects(readApiResponse(json(body,409), 'en'), error => error.message === 'Not enough SP.' && error.code === 'INSUFFICIENT_SP');
  await assert.rejects(readApiResponse(json(body,409), 'ko'), error => error.message === 'SP가 부족합니다.');
  const result = await readApiResponse(json(body), 'en');
  assert.equal(result.message, 'Not enough SP.');
  assert.equal(result.messages.ko, 'SP가 부족합니다.');
});
test('언어가 누락되거나 추가된 messages는 원문으로 숨기지 않는다', async () => {
  for (const messages of [{ko:'안내'}, {ko:'안내',en:''}, {ko:'안내',en:'Notice',ja:'案内'}, ['안내','Notice'], null]) {
    await assert.rejects(readApiResponse(json(JSON.stringify({message:'안내',messages}),409),'en'), error => error.code === 'INVALID_API_RESPONSE');
  }
});
test('영문 선택 시 프록시 오류도 영문으로 안내한다', async () => {
  await assert.rejects(readApiResponse(new Response('', {status:502}), 'en'), error => error.message.includes('Check the API connection'));
});

test('WebSocket 오류에도 같은 두 언어 계약을 사용한다', () => {
  const frame = {type:'error', code:'SESSION_EXPIRED', message:'만료', messages:{ko:'세션이 만료되었습니다.', en:'Your session has expired.'}};
  assert.equal(readApiMessage(frame, 'en'), 'Your session has expired.');
  assert.equal(readApiMessage(frame, 'ko'), '세션이 만료되었습니다.');
  assert.throws(() => readApiMessage({...frame, messages:{ko:'만료'}}, 'en'));
  assert.equal(readApiMessage({message:'이전 서버 안내'}, 'en'), '이전 서버 안내');
});

test('로그인 직후 게임 상태의 빈 채팅과 기존 채팅을 번역 메시지로 해석하지 않는다', async () => {
  for (const messages of [[], [{id:'chat1',name:'플레이어',text:'안녕하세요',at:1}]]) {
    const state = {protocolVersion:2,generation:2,epoch:1,cursor:0,me:{id:'player'},messages};
    for (const locale of ['ko','en']) {
      assert.deepEqual(await readApiResponse(json(JSON.stringify(state)),locale,'state'),state);
    }
  }
});
test('게임 상태 요청 실패는 번역 오류 계약을 유지하며 잘못된 상태는 거절한다', async () => {
  await assert.rejects(readApiResponse(json(JSON.stringify({code:'SESSION_EXPIRED',messages:{ko:'만료',en:'Expired'}}),401),'en','state'),
    error => error.code === 'SESSION_EXPIRED' && error.message === 'Expired');
  for (const state of [{protocolVersion:2,messages:{}},{protocolVersion:1,messages:[]},{protocolVersion:3,messages:[]},{}]) {
    await assert.rejects(readApiResponse(json(JSON.stringify(state)),'ko','state'), error => error.code === 'INVALID_API_RESPONSE');
  }
});

test('도시 입장 서류가 없을 때만 경비센터 발급 방법을 안내한다', async () => {
  const denied = {code: 'CITY_ENTRY_PERMIT_REQUIRED', detail: '시민권 또는 여행자증명서가 필요합니다.'};
  for (const locale of ['ko', 'en']) {
    await assert.rejects(readApiResponse(json(JSON.stringify(denied), 403), locale), error =>
      error.code === denied.code && error.status === 403 && error.message === error.messages[locale]
      && error.message.includes(locale === 'ko' ? '경비센터' : 'guard center'));
  }
  await assert.rejects(readApiResponse(json('{"code":"OTHER"}', 403)), /HTTP 403/);
});

test('월드 정보 오류는 HTTP 번호 대신 복구 방법을 안내하고 서버 메시지를 보존한다', async () => {
  for (const locale of ['ko', 'en']) {
    await assert.rejects(readApiResponse(json('{"code":"WORLD_UNAVAILABLE"}', 409), locale), error =>
      error instanceof WorldUnavailableError && error.code === 'WORLD_UNAVAILABLE' && error.status === 409 &&
      error.message.includes(locale === 'ko' ? '다시 시도' : 'Try again'));
  }
  await assert.rejects(readApiResponse(json('{"code":"WORLD_UNAVAILABLE","message":"점검 중"}', 409)),
    error => !(error instanceof WorldUnavailableError) && error.message === '점검 중');
});

test('서점 자격 오류는 현지 길드를 안내하고 서버 번역이 있으면 보존한다', async () => {
  const denied = {code:'BOOKSHOP_ACCESS_REQUIRED', detail:'현지 시민권을 확인하세요.'};
  for (const locale of ['ko', 'en']) {
    await assert.rejects(readApiResponse(json(JSON.stringify(denied), 409), locale), error =>
      error.code === denied.code && error.status === 409 && error.message.includes(locale === 'ko' ? '길드' : 'guild'));
  }
  const messages = {ko:'별도 안내', en:'Specific guidance'};
  await assert.rejects(readApiResponse(json(JSON.stringify({...denied, messages}), 409), 'ko'),
    error => error.message === messages.ko);
});

test('도시 가격 집계 오류만 다음 집계 시각을 안내한다', async () => {
  for (const locale of ['ko', 'en']) {
    const retry = locale === 'ko' ? '오전 4시' : '04:00 KST';
    for (const code of ['TRANSACTION_UNAVAILABLE', 'OTHER_FAILURE']) {
      await assert.rejects(readApiResponse(json(JSON.stringify({code}), 503), locale), error =>
        error.status === 503 && error.code === code && error.message.includes(retry) === (code === 'TRANSACTION_UNAVAILABLE'));
    }
  }
});

test('수리 거절은 한영으로 내구도 조건을 안내한다',async()=>{
  for(const locale of ['ko','en']){
    await assert.rejects(readApiResponse(json(JSON.stringify({code:'INVALID_REPAIR',detail:'해제한 장비의 수리 가능 여부를 확인하세요.'}),409),locale),
      error=>error.code==='INVALID_REPAIR' && error.message.includes(locale==='ko'?'2 이상':'at least 2'));
  }
});

test('코드 없는 409 안내는 수리 견적에만 적용한다', async()=>{
  for(const kind of ['repair','craft']){
    const response=json('{"detail":"해제한 장비의 수리 가능 여부를 확인하세요."}',409);
    Object.defineProperty(response,'url',{value:'http://localhost/v1/game/workshops/town/quote?kind='+kind});
    await assert.rejects(readApiResponse(response),error=>error.code===(kind==='repair'?'INVALID_REPAIR':'REQUEST_FAILED'));
  }
});

test('탐색 대기 409는 구형 응답까지 한영 안내를 제공하고 다른 요청과 분리한다',async()=>{
  for(const locale of ['ko','en']) {
    for(const path of ['explore','scout']){
      const response=json(JSON.stringify({detail:'재탐색 대기시간이 남아 있습니다.'}),409);
      Object.defineProperty(response,'url',{value:'http://localhost/v1/game/skills/'+path});
      await assert.rejects(readApiResponse(response,locale),error=>path==='scout'
        ? error.code==='REQUEST_FAILED'
        : error.code==='EXPLORATION_COOLDOWN' && error.message.includes(locale==='ko'?'대기시간':'cooldown'));
    }
    await assert.rejects(readApiResponse(json('{"code":"EXPLORATION_COOLDOWN"}',409),locale),
      error=>error.code==='EXPLORATION_COOLDOWN' && !error.message.includes('HTTP'));
  }
});

test('관리자 맵 이동 거절은 해당 경로에서만 한영으로 안내한다',async()=>{
  for(const path of ['map-move','map-restore','inventory']){
    for(const locale of ['ko','en']){
      const response=json(JSON.stringify({detail:'스토리 캐릭터를 선택하세요.'}),409);
      Object.defineProperty(response,'url',{value:'http://localhost/v1/developer/'+path});
      await assert.rejects(readApiResponse(response,locale),error=>path==='inventory'
        ? error.message.includes('HTTP 409')
        : error.message===(locale==='ko'?'스토리 캐릭터를 선택하세요.':'Select a story character.'));
    }
  }
});
