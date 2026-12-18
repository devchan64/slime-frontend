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
