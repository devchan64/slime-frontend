import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
// 모든 요청은 아래 테스트의 fetcher가 처리한다.
process.env.COGNITO_DOMAIN = 'https://auth.example.invalid';
process.env.COGNITO_CLIENT_ID = 'session-test';
const testAuthorizationRequest = {code:'test-code',code_verifier:'v'.repeat(43)};
function createSessionState(currentPlayerIdentifier,currentSessionGeneration){
 return {protocolVersion:2,generation:currentSessionGeneration,epoch:1,cursor:0,me:{id:currentPlayerIdentifier,version:1,mode:'FIELD'}};
}
for(const currentResponseMode of ['success','network','rejection']){
 test(`이전 세션의 ${currentResponseMode} 응답은 새 세션에 반영하거나 재전송하지 않는다`,async()=>{
  let resolvePendingResponse;
  let rejectPendingResponse;
  let currentRequestCount=0;
  const currentDelayedResponse=new Promise((currentResolveCallback,currentRejectCallback)=>{
   resolvePendingResponse=currentResolveCallback;rejectPendingResponse=currentRejectCallback;
  });
  const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>{currentRequestCount++;return currentDelayedResponse;}});
  currentTextClient.tokens={user_id:'first',access_token:'first-token'};
  currentTextClient.accept(createSessionState('first',1));
  const currentOldCommand=currentTextClient.command('/v1/game/move',{position:{column:1,row:1}});
  currentTextClient.tokens={user_id:'second',access_token:'second-token'};
  currentTextClient.state=createSessionState('second',2);
  const currentNewPending={path:'/new-session-request'};
  currentTextClient.pendingCommandRequest=currentNewPending;
  if(currentResponseMode==='network')rejectPendingResponse(new TypeError('응답 유실'));
  else if(currentResponseMode==='rejection')resolvePendingResponse(Response.json({code:'STATE_CHANGED',message:'상태 변경'},{status:409}));
  else resolvePendingResponse(Response.json({state:createSessionState('first',99)}));
  await assert.rejects(currentOldCommand,/계정·플레이어·세션/);
  assert.equal(currentRequestCount,1);
  assert.equal(currentTextClient.state.me.id,'second');
  assert.equal(currentTextClient.state.generation,2);
  assert.equal(currentTextClient.pendingCommandRequest,currentNewPending);
 });
}


test('다른 계정으로 로그인하면 이전 계정의 높은 세대와 상태를 비교하지 않는다',async()=>{
 const currentResponses=[{access_token:'second-token',refresh_token:'second-refresh',expires_in:900},
  {user_id:'second',generation:1},
  createSessionState('second',1)];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>Response.json(currentResponses.shift())});
 currentTextClient.tokens={user_id:'first',access_token:'first-token',refresh_token:'first-refresh'};
 currentTextClient.accept(createSessionState('first',99));
 await currentTextClient.login({client:'cli',code:'test-code',code_verifier:'v'.repeat(43)});
 assert.equal(currentTextClient.state.me.id,'second');
 assert.equal(currentTextClient.state.generation,1);
});

for(const currentSessionChange of ['login','logout']){
 test(`이전 상태 조회 응답은 ${currentSessionChange} 이후 상태를 덮어쓰지 않는다`,async()=>{
  let resolveSnapshotResponse;
  const currentDelayedResponse=new Promise(currentResolveCallback=>{resolveSnapshotResponse=currentResolveCallback;});
  const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>currentDelayedResponse});
  currentTextClient.tokens={user_id:'first',access_token:'first-token'};
  currentTextClient.accept(createSessionState('first',1));
  const currentPendingSnapshot=currentTextClient.snapshot();
  currentTextClient.tokens=currentSessionChange==='login'?{user_id:'second',access_token:'second-token'}:null;
  currentTextClient.state=currentSessionChange==='login'?createSessionState('second',1):null;
  const currentExpectedState=currentTextClient.state;
  resolveSnapshotResponse(Response.json(createSessionState('first',99)));
  await assert.rejects(currentPendingSnapshot,/로그인 정보가 변경/);
  assert.equal(currentTextClient.state,currentExpectedState);
 });
}

test('다른 플레이어의 상태 조회 응답은 현재 상태를 보존한다',async()=>{
 const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>Response.json(createSessionState('other',99))});
 currentTextClient.tokens={user_id:'first',access_token:'first-token'};
 const currentExpectedState=createSessionState('first',1);
 currentTextClient.accept(currentExpectedState);
 await assert.rejects(currentTextClient.snapshot(),/플레이어/);
 assert.equal(currentTextClient.state,currentExpectedState);
});


for(const currentAuthenticationAction of ['login','refresh','logout']){
 test(`늦은 ${currentAuthenticationAction} 응답은 새 로그인·상태·대기 명령을 보존한다`,async()=>{
  let resolveAuthenticationResponse;
  const currentDelayedResponse=new Promise(currentResolveCallback=>{resolveAuthenticationResponse=currentResolveCallback;});
  let currentRequestCount=0;
  const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>{currentRequestCount++;return currentDelayedResponse;}});
  currentTextClient.tokens={user_id:'first',access_token:'first-token',refresh_token:'first-refresh'};
  currentTextClient.accept(createSessionState('first',1));
  const currentPendingAuthentication=currentTextClient[currentAuthenticationAction](testAuthorizationRequest);
  const currentNewTokens={user_id:'second',access_token:'second-token',refresh_token:'second-refresh'};
  const currentNewState=createSessionState('second',1);
  const currentNewCommand={path:'/new-request'};
  currentTextClient.tokens=currentNewTokens;
  currentTextClient.state=currentNewState;
  currentTextClient.pendingCommandRequest=currentNewCommand;
  resolveAuthenticationResponse(Response.json(currentAuthenticationAction==='logout'?{}:
   {user_id:'first',access_token:'old-renewed',refresh_token:'old-refresh',expires_in:900}));
  await assert.rejects(currentPendingAuthentication,/로그인 정보가 변경/);
  assert.equal(currentTextClient.tokens,currentNewTokens);
  assert.equal(currentTextClient.state,currentNewState);
  assert.equal(currentTextClient.pendingCommandRequest,currentNewCommand);
  assert.equal(currentRequestCount,1);
 });
}

test('세션 발급 대기 중 계정이 바뀌면 이전 플레이어의 상태를 조회하지 않는다',async()=>{
 let resolveSessionResponse;
 const currentSessionResponse = new Promise(resolve => {resolveSessionResponse=resolve;});
 let notifySessionRequest;
 const currentSessionRequest = new Promise(resolve => {notifySessionRequest=resolve;});
 const requestedSessionPaths=[];
 const currentTextClient=new TextClient('http://localhost',{
  fetcher:async currentRequestUrl=>{
   requestedSessionPaths.push(new URL(currentRequestUrl).pathname);
   if(requestedSessionPaths.length===1)return Response.json({access_token:'first-token',refresh_token:'first-refresh',expires_in:900});
   notifySessionRequest();
   return currentSessionResponse;
  },
 });
 const currentPendingTransition=currentTextClient.login(testAuthorizationRequest);
 await currentSessionRequest;
 const nextSessionTokens={user_id:'second',access_token:'second-token'};
 currentTextClient.tokens=nextSessionTokens;
 resolveSessionResponse(Response.json({user_id:'first',generation:1}));
 await assert.rejects(currentPendingTransition,/로그인 정보가 변경/);
 assert.equal(currentTextClient.tokens,nextSessionTokens);
 assert.deepEqual(requestedSessionPaths,['/oauth2/token','/v1/auth/session']);
});

test('계정과 다른 선택 캐릭터는 최초 상태에서 프로필과 세대를 확인하고 이후 카드 목록을 동기화한다',async()=>{
 const receivedRequestPaths=[];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
  const currentRequestPath=new URL(currentRequestUrl).pathname;
  receivedRequestPaths.push(currentRequestPath);
  if(currentRequestPath==='/v1/auth/me')return Response.json({ok:true,user_id:'hero',generation:2});
  if(currentRequestPath==='/v1/accounts/me/skill-cards')return Response.json({playerVersion:2,cards:[]});
  const currentPlayerState=createSessionState('hero',2);
  if(currentTextClient.state)currentPlayerState.me.version=2;
  return Response.json(currentPlayerState);
 }});
 currentTextClient.tokens={user_id:'account',generation:2};
 await currentTextClient.snapshot();
 await currentTextClient.execute('cards list');
 assert.equal(currentTextClient.tokens.user_id,'account');
 assert.equal(currentTextClient.state.me.version,2);
 assert.deepEqual(receivedRequestPaths,['/v1/game/state','/v1/auth/me','/v1/accounts/me/skill-cards','/v1/game/state']);
});

test('선택 캐릭터 또는 세대가 프로필과 다르면 첫 상태를 적용하지 않는다',async()=>{
 for(const selectedPlayerProfile of [{user_id:'other',generation:2},{user_id:'hero',generation:1}]){
  const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>
   Response.json(currentRequestUrl.endsWith('/auth/me')?{ok:true,...selectedPlayerProfile}:createSessionState('hero',2))});
  currentTextClient.tokens={user_id:'account',generation:2};
  await assert.rejects(currentTextClient.snapshot(),/플레이어/);
  assert.equal(currentTextClient.state,null);
 }
});

test('손상된 로그인 세션은 상태를 조회하거나 기존 계정 정보를 교체하지 않는다',async()=>{
 for(const invalidAccountSession of [{},{user_id:' ',generation:1},{user_id:'hero'},{user_id:'hero',generation:-1},{user_id:'hero',generation:1,ok:false}]){
  const receivedRequestPaths=[];
  const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
   const currentRequestPath=new URL(currentRequestUrl).pathname;
   receivedRequestPaths.push(currentRequestPath);
   if(currentRequestPath==='/oauth2/token')return Response.json({access_token:'new',refresh_token:'new-refresh',expires_in:900});
   if(currentRequestPath==='/v1/auth/session')return Response.json(invalidAccountSession);
   return Response.json(createSessionState('hero',1));
  }});
  const originalLoginTokens={user_id:'first',access_token:'old'};
  currentTextClient.tokens=originalLoginTokens;
  await assert.rejects(currentTextClient.login(testAuthorizationRequest),/로그인 세션/);
  assert.equal(currentTextClient.tokens,originalLoginTokens);
  assert.deepEqual(receivedRequestPaths,['/oauth2/token','/v1/auth/session']);
 }
});

test('새 로그인에서 선택 캐릭터 확인이 실패하면 기존 상태와 재시도 정보를 유지한다',async()=>{
 const pendingLoginResponses=[
  {access_token:'new',refresh_token:'new-refresh',expires_in:900},
  {user_id:'account',generation:2},createSessionState('hero',2),{ok:true,user_id:'other',generation:2},
 ];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async(currentRequestUrl,currentRequestOptions)=>{
  if(!currentRequestUrl.endsWith('/oauth2/token'))assert.equal(currentRequestOptions.headers.Authorization,'Bearer new');
  return Response.json(pendingLoginResponses.shift());
 }});
 const originalLoginTokens={user_id:'first',access_token:'old'};
 const originalPlayerState=createSessionState('first',1);
 const originalPendingCommand={path:'/pending'};
 currentTextClient.tokens=originalLoginTokens;
 currentTextClient.state=originalPlayerState;
 currentTextClient.pendingCommandRequest=originalPendingCommand;
 await assert.rejects(currentTextClient.login(testAuthorizationRequest),/플레이어/);
 assert.equal(currentTextClient.state,originalPlayerState);
 assert.equal(currentTextClient.tokens,originalLoginTokens);
 assert.equal(currentTextClient.pendingCommandRequest,originalPendingCommand);
});

test('음수 상태 순번은 유효한 세션의 최초 상태로 설치하지 않는다',async()=>{
 for(const invalidStateField of ['generation','epoch','cursor','version']){
  const receivedPlayerState=createSessionState('hero',1);
  if(invalidStateField==='version')receivedPlayerState.me.version=-1;
  else receivedPlayerState[invalidStateField]=-1;
  const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>Response.json(receivedPlayerState)});
  await assert.rejects(currentTextClient.snapshot(),/불완전한 상태/);
  assert.equal(currentTextClient.state,null);
 }
});

test('같은 계정에서 로그인이 겹쳐도 먼저 시작한 요청이 새 시도를 취소하지 않는다',async()=>{
 const delayedTokenResponses=[];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
  if(currentRequestUrl.endsWith('/oauth2/token'))return new Promise(resolve=>delayedTokenResponses.push(resolve));
  if(currentRequestUrl.endsWith('/auth/session'))return Response.json({user_id:'hero',generation:1});
  return Response.json(createSessionState('hero',1));
 }});
 const previousLoginResult=currentTextClient.login(testAuthorizationRequest);
 const latestLoginResult=currentTextClient.login(testAuthorizationRequest);
 delayedTokenResponses[0](Response.json({access_token:'old',refresh_token:'first',expires_in:900}));
 await assert.rejects(previousLoginResult,/최근에 시작/);
 assert.equal(currentTextClient.tokens,null);
 delayedTokenResponses[1](Response.json({access_token:'new',refresh_token:'second',expires_in:900}));
 await latestLoginResult;
 assert.equal(currentTextClient.tokens.access_token,'new');
});

test('활동 요청을 기다리던 이전 입력은 새 플레이어의 명령으로 전송하지 않는다',async()=>{
 const receivedRequestPaths=[];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
  receivedRequestPaths.push(new URL(currentRequestUrl).pathname);
  currentTextClient.tokens={user_id:'second'};
  currentTextClient.state=createSessionState('second',2);
  return Response.json({state:currentTextClient.state});
 }});
 currentTextClient.tokens={user_id:'first'};
 currentTextClient.state=createSessionState('first',1);
 await assert.rejects(currentTextClient.interact('enter'),/세션이 변경/);
 assert.deepEqual(receivedRequestPaths,['/v1/sessions/activity']);
 assert.equal(currentTextClient.pendingCommandRequest??null,null);
});

test('이전 명령 대기 중 재로그인해도 새 요청은 한 번만 전송하고 이전 응답은 새 잠금을 풀지 않는다',async()=>{
 const pendingCommandResponses=[];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
  if(currentRequestUrl.endsWith('/oauth2/token'))return Response.json({access_token:'new',refresh_token:'fresh',expires_in:900});
  if(currentRequestUrl.endsWith('/auth/session'))return Response.json({user_id:'second',generation:2});
  if(currentRequestUrl.endsWith('/game/state'))return Response.json(createSessionState('second',2));
  return new Promise(resolve=>pendingCommandResponses.push(resolve));
 }});
 currentTextClient.tokens={user_id:'first'};
 currentTextClient.state=createSessionState('first',1);
 const previousCommandResult=currentTextClient.command('/old');
 await currentTextClient.login(testAuthorizationRequest);
 const currentCommandResult=currentTextClient.command('/new');
 currentCommandResult.catch(()=>{});
 assert.equal(pendingCommandResponses.length,2);
 pendingCommandResponses[0](Response.json({state:createSessionState('first',1)}));
 await assert.rejects(previousCommandResult,/세션이 변경/);
 await assert.rejects(currentTextClient.execute('retry'),/기다리는 중/);
 assert.equal(pendingCommandResponses.length,2);
 pendingCommandResponses[1](Response.json({state:createSessionState('second',2)}));
 await currentCommandResult;
 assert.equal(currentTextClient.pendingCommandRequest,null);
});

test('로그아웃은 빈 성공 응답과 세션 종료 확인에만 로컬 정보를 정리한다',async()=>{
 for(const responseStatusCode of [204,401,503]){
  const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
   assert.ok(currentRequestUrl.endsWith('/v1/auth/logout'));
   if(responseStatusCode===204)return new Response(null,{status:204});
   return Response.json({code:responseStatusCode===401?'SESSION_EXPIRED':'UNAVAILABLE'},{status:responseStatusCode});
  }});
  const originalLoginTokens={user_id:'first',access_token:'token'};
  currentTextClient.tokens=originalLoginTokens;
  currentTextClient.state=createSessionState('first',1);
  currentTextClient.pendingCommandRequest={path:'/pending'};
  if(responseStatusCode===503){
   await assert.rejects(currentTextClient.logout(),error=>error.status===503);
   assert.equal(currentTextClient.tokens,originalLoginTokens);
   assert.ok(currentTextClient.pendingCommandRequest);
  }else{
   await currentTextClient.logout();
   assert.equal(currentTextClient.tokens,null);
   assert.equal(currentTextClient.state,null);
   assert.equal(currentTextClient.pendingCommandRequest,null);
  }
 }
});

test('상태 조회의 빈 본문은 로그아웃 성공으로 해석하지 않는다',async()=>{
 const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>new Response(null,{status:204})});
 await assert.rejects(currentTextClient.snapshot(),error=>error.code==='INVALID_API_RESPONSE');
});

test('갱신 중 일시 장애는 기존 인증과 미확정 요청을 보존하고 다음 주기에 복구한다',async()=>{
 const receivedRequestPaths=[];
 const providerResponseQueue=[Response.json({}, {status:503}),Response.json({access_token:'renewed',expires_in:100})];
 const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
  receivedRequestPaths.push(new URL(currentRequestUrl).pathname);
  return providerResponseQueue.shift();
 }});
 const originalLoginTokens={access_token:'old',refresh_token:'original',expires_in:100,user_id:'hero'};
 const originalPendingCommand={path:'/pending'};
 currentTextClient.tokens=originalLoginTokens;
 currentTextClient.pendingCommandRequest=originalPendingCommand;
 const currentClockValue={now:79999};
 const readCurrentTime=()=>currentClockValue.now;
 assert.deepEqual(await currentTextClient.refreshSessionIfDue(0,readCurrentTime),{refreshedAt:0,deferred:false});
 currentClockValue.now=80000;
 assert.deepEqual(await currentTextClient.refreshSessionIfDue(0,readCurrentTime),{refreshedAt:0,deferred:true});
 assert.equal(currentTextClient.tokens,originalLoginTokens);
 currentClockValue.now=90000;
 assert.deepEqual(await currentTextClient.refreshSessionIfDue(0,readCurrentTime),{refreshedAt:90000,deferred:false});
 assert.equal(currentTextClient.tokens.access_token,'renewed');
 assert.equal(currentTextClient.tokens.refresh_token,'original');
 assert.equal(currentTextClient.pendingCommandRequest,originalPendingCommand);
 assert.deepEqual(receivedRequestPaths,['/oauth2/token','/oauth2/token']);
});

test('인증 거절과 토큰 만료 시점의 장애는 갱신을 미루지 않는다',async()=>{
 for(const [responseStatusCode,elapsedMilliseconds] of [[400,80000],[503,100000]]){
  const currentTextClient=new TextClient('http://localhost',{fetcher:async()=>Response.json({},{status:responseStatusCode})});
  currentTextClient.tokens={access_token:'old',refresh_token:'original',expires_in:100};
  await assert.rejects(currentTextClient.refreshSessionIfDue(0,()=>elapsedMilliseconds),/인증/);
 }
});

for(const requestedRecordCommand of ['hunts','journal','achievements']){
 test(requestedRecordCommand+' 조회 도중 플레이어가 바뀌면 이전 결과와 후속 조회를 폐기한다',async()=>{
  const recordedRequestPaths=[];
  const currentTextClient=new TextClient('http://localhost',{fetcher:async currentRequestUrl=>{
   recordedRequestPaths.push(currentRequestUrl);
   currentTextClient.state=createSessionState('second',2);
   return Response.json({seasonId:'initial',entries:[]});
  }});
  currentTextClient.state=createSessionState('first',1);
  await assert.rejects(currentTextClient.execute(requestedRecordCommand),/세션이 변경/);
  assert.equal(recordedRequestPaths.length,1);
 });
}

test('자동전투 패턴은 이전 로그인 응답이나 손상된 목록을 표시하지 않는다',async()=>{
 const currentTextClient=new TextClient('http://localhost');
 currentTextClient.state=createSessionState('first',1);
 currentTextClient.request=async()=>{
  currentTextClient.tokens={user_id:'second'};
  return {playerVersion:1,pattern:null};
 };
 await assert.rejects(currentTextClient.execute('pattern show'),/세션이 변경/);
 for(const damagedPatternResponse of [{playerVersion:1},{playerVersion:1,pattern:{version:1,rules:[]}},{playerVersion:-1,pattern:null}]){
  currentTextClient.request=async()=>damagedPatternResponse;
  await assert.rejects(currentTextClient.execute('pattern show'),/패턴 응답/);
 }
 currentTextClient.request=async()=>({playerVersion:1,pattern:null});
 assert.match(await currentTextClient.execute('pattern show'),/없습니다/);
});
