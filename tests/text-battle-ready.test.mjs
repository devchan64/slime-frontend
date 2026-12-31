import test from 'node:test';
import assert from 'node:assert/strict';
import {ApiFailure, TextClient, formatState} from '../scripts/text-client-core.mjs';

function createBattleFixture(testRunContext) {
  const initialBattleState = {protocolVersion:2, generation:2,epoch:3,cursor:4,serverTime:100,
    me:{id:'hero',version:7},location:{kind:'BATTLE',id:'room',chatRoomId:'room',roomReady:true},
    battle:{status:'PREPARING',id:'fight',version:1,turnId:1,participants:['hero'],ready:[],preparationDeadline:130}};
  const originalSocketConstructor = globalThis.WebSocket;
  const openedBattleSockets = [];
  globalThis.WebSocket = class {
    static OPEN = 1;
    constructor(requestedSocketUrl) { this.url=requestedSocketUrl; openedBattleSockets.push(this); }
    send(submittedRequestData) {this.last=JSON.parse(submittedRequestData);}
    close() {this.closed=true;}
    receiveBattleSnapshot(serverBattleState) {this.onmessage({data:JSON.stringify({type:'snapshot',state:serverBattleState})});}
  };
  const encounterTestClient = new TextClient('https://example.invalid');
  testRunContext.after(()=>{encounterTestClient.closeBattleConnection();globalThis.WebSocket=originalSocketConstructor;});
  encounterTestClient.setTokens({access_token:'first',refresh_token:'refresh'});
  encounterTestClient.accept(initialBattleState);
  const requestedApiPaths=[];
  encounterTestClient.request=async requestedApiPath=>{
    requestedApiPaths.push(requestedApiPath);
    if(requestedApiPath==='/v1/realtime/tickets')return {ticket:'t'.repeat(43)};
    return {state:initialBattleState};
  };
  return {initialBattleState,encounterTestClient,requestedApiPaths,openedBattleSockets};
}
test('파티 도주 동의 재전송 뒤 옛 준비 영수증보다 최신 필드 복귀를 우선한다',async testRunContext=>{
  const {initialBattleState,encounterTestClient}=createBattleFixture(testRunContext);
  const partyBattleState={...initialBattleState.battle,participants:['hero','friend'],votes:[],units:[],order:['hero','friend'],index:0};
  const beforeVoteState={...initialBattleState,battle:partyBattleState};
  const voteReceiptState={...beforeVoteState,cursor:5,me:{id:'hero',version:8},battle:{...partyBattleState,votes:['hero']}};
  const returnedFieldState={...beforeVoteState,cursor:6,serverTime:101,me:{id:'hero',version:9,hp:1},battle:null,location:{kind:'FIELD'}};
  const submittedRequestIds=[];
  encounterTestClient.accept(beforeVoteState);
  encounterTestClient.request=async(requestedApiPath,submittedCommandBody)=>{
    if (requestedApiPath==='/v1/game/state') return returnedFieldState;
    assert.equal(submittedCommandBody.action.type,'SURRENDER');
    submittedRequestIds.push(submittedCommandBody.requestId);
    if (submittedRequestIds.length===1) throw new Error('응답 유실');
    return {state:voteReceiptState};
  };
  await encounterTestClient.execute('surrender');
  assert.equal(encounterTestClient.state.battle,null);
  assert.equal(encounterTestClient.state.me.hp,1);
  assert.ok(submittedRequestIds[0]);
  assert.deepEqual(submittedRequestIds,[submittedRequestIds[0],submittedRequestIds[0]]);
  assert.match(formatState(beforeVoteState),/surrender.*전원.*20%/);
  assert.match(formatState(voteReceiptState),/1\/2.*내 동의.*전투 시작 후에도 유지/);
  assert.match(formatState({...voteReceiptState,battle:{...voteReceiptState.battle,status:'ACTIVE'}}),/1\/2.*내 동의/);
  assert.doesNotMatch(formatState({...beforeVoteState,battle:{...partyBattleState,participants:['hero']}}),/전원 동의/);
});
test('티켓 대기 중 취소와 토큰 교체는 늦은 연결을 만들지 않는다',async testRunContext=>{
  const {encounterTestClient,openedBattleSockets}=createBattleFixture(testRunContext);
  for(const cancelPendingConnection of [()=>encounterTestClient.closeBattleConnection(),()=>encounterTestClient.setTokens({...encounterTestClient.tokens,access_token:'next'})]){
    const pendingReadyRequest=encounterTestClient.execute('ready');
    cancelPendingConnection();
    await assert.rejects(pendingReadyRequest);
    assert.equal(openedBattleSockets.length,0);
  }
});
test('준비 중 세대·방·전투 교체와 마감 임박은 READY를 보내지 않는다',async testRunContext=>{
  const {initialBattleState,encounterTestClient,requestedApiPaths,openedBattleSockets}=createBattleFixture(testRunContext);
  for(const changedStateFields of [{generation:4},{epoch:4},{location:{...initialBattleState.location,id:'another'}},
    {location:{...initialBattleState.location,chatRoomId:'different'}},{battle:{...initialBattleState.battle,id:'new'}},
    {battle:{...initialBattleState.battle,ready:['hero']}},{serverTime:129}]){
    const pendingReadyRequest=encounterTestClient.execute('ready');
    await Promise.resolve();
    const currentBattleSocket=openedBattleSockets.at(-1);
    assert.equal(currentBattleSocket.url.href,'wss://example.invalid/v1/realtime');
    currentBattleSocket.onopen();
    assert.deepEqual(currentBattleSocket.last,{ticket:'t'.repeat(43),protocolVersion:2});
    currentBattleSocket.receiveBattleSnapshot({...initialBattleState,...changedStateFields});
    await assert.rejects(pendingReadyRequest);
    assert.ok(currentBattleSocket.closed);
    assert.equal(encounterTestClient.state,initialBattleState);
  }
  assert.ok(requestedApiPaths.every(requestedApiPath=>requestedApiPath==='/v1/realtime/tickets'));
});
test('열린 연결이 지연·실패하거나 중복 입력되어도 준비 명령을 자동 재전송하지 않는다',async testRunContext=>{
  const {encounterTestClient,requestedApiPaths,openedBattleSockets,initialBattleState}=createBattleFixture(testRunContext);
  testRunContext.mock.timers.enable({apis:['setTimeout']});
  const pendingReadyRequest=encounterTestClient.execute('ready');
  await assert.rejects(encounterTestClient.execute('ready'));
  testRunContext.mock.timers.tick(8001);
  await assert.rejects(pendingReadyRequest);
  const secondReadyRequest=encounterTestClient.execute('ready');
  await Promise.resolve();
  const currentBattleSocket=openedBattleSockets.at(-1);
  currentBattleSocket.readyState=1;
  currentBattleSocket.receiveBattleSnapshot(initialBattleState);
  currentBattleSocket.onerror();
  await assert.rejects(secondReadyRequest);
  assert.equal(requestedApiPaths.length,2);
  assert.ok(openedBattleSockets.every(openedBattleSocket=>openedBattleSocket.closed));
});
test('터미널 종료 중 늦은 활동 응답은 준비를 시작하지 않는다', async testRunContext=>{
  const {encounterTestClient,requestedApiPaths}=createBattleFixture(testRunContext);
  const terminalAbortController=new AbortController();
  const pendingTerminalInteraction=encounterTestClient.interact('ready',terminalAbortController.signal);
  terminalAbortController.abort();
  await assert.rejects(pendingTerminalInteraction);
  assert.deepEqual(requestedApiPaths,['/v1/sessions/activity']);
});
test('혼자 남은 파티장의 조우는 기존 방의 파티와 버전 확인 뒤 한 번만 전송한다',async testRunContext=>{
  const {encounterTestClient,initialBattleState,requestedApiPaths,openedBattleSockets}=createBattleFixture(testRunContext);
  const initialFieldState={...initialBattleState,me:{...initialBattleState.me,partyId:'p'},battle:null,location:{id:'f',kind:'FIELD',roomReady:true,chatRoomId:'f'},
    party:{id:'p',leader:'hero',members:['hero']}};
  encounterTestClient.accept(initialFieldState);
  const staleEncounterRequest=encounterTestClient.execute('encounter frog');
  await Promise.resolve();
  openedBattleSockets[0].receiveBattleSnapshot({...initialFieldState,party:{...initialFieldState.party,members:['hero','other']}});
  await assert.rejects(staleEncounterRequest);
  const validEncounterRequest=encounterTestClient.execute('encounter frog');
  await Promise.resolve();
  openedBattleSockets[1].receiveBattleSnapshot(initialFieldState);
  await validEncounterRequest;
  assert.ok(openedBattleSockets.every(currentBattleSocket=>currentBattleSocket.closed));
  assert.deepEqual(requestedApiPaths,['/v1/realtime/tickets','/v1/realtime/tickets','/v1/game/encounters/reserve']);
});
test('세대·방 갱신 후 이전 연결 콜백은 새 티켓을 해제하지 않는다',async testRunContext=>{
  const {encounterTestClient,initialBattleState,openedBattleSockets}=createBattleFixture(testRunContext);
  const firstReadyRequest=encounterTestClient.execute('ready');
  await Promise.resolve();
  encounterTestClient.accept({...initialBattleState,generation:3});
  await assert.rejects(firstReadyRequest);
  const secondReadyRequest=encounterTestClient.execute('ready');
  await Promise.resolve();
  openedBattleSockets[0].onclose();
  assert.ok(!openedBattleSockets[1].closed);
  encounterTestClient.accept({...initialBattleState,generation:3,location:{...initialBattleState.location,id:'another'}});
  await assert.rejects(secondReadyRequest);
  assert.ok(openedBattleSockets[1].closed);
});
test('예약 취소는 기존 예약 ID만 보내며 전투 준비를 취소로 대체하지 않는다',async testRunContext=>{
  const {encounterTestClient,initialBattleState}=createBattleFixture(testRunContext);
  const requestedApiPaths=[];
  encounterTestClient.request=async(requestedApiPath,submittedCommandBody)=>{requestedApiPaths.push([requestedApiPath,submittedCommandBody]);return {state:encounterTestClient.state};};
  await assert.rejects(encounterTestClient.execute('cancel'));
  encounterTestClient.accept({...initialBattleState,battle:null,reservation:{id:'original'}});
  await encounterTestClient.execute('cancel');
  assert.equal(requestedApiPaths.length,1);
  assert.equal(requestedApiPaths[0][0],'/v1/game/encounters/cancel');
  assert.equal(requestedApiPaths[0][1].reservationId,'original');
});
test('READY 미도달 뒤 같은 요청이 확정 거절되면 이전 연결을 닫고 다음 준비를 허용한다', async testRunContext=>{
  const {encounterTestClient,initialBattleState,openedBattleSockets}=createBattleFixture(testRunContext);
  testRunContext.mock.timers.enable({apis:['setTimeout']});
  const submittedRequestIds=[];
  const originalApiRequest=encounterTestClient.request;
  encounterTestClient.request=async (requestedApiPath,submittedCommandBody)=>{
    if(submittedCommandBody?.action?.type!=='READY')return originalApiRequest(requestedApiPath,submittedCommandBody);
    submittedRequestIds.push(submittedCommandBody.requestId);
    if(submittedRequestIds.length<=2)throw new Error('미도달');
    throw new ApiFailure('PARTY_OFFLINE','접속 확인 실패',409);
  };
  const pendingReadyRequest=encounterTestClient.execute('ready');
  await new Promise(setImmediate);
  openedBattleSockets[0].readyState=1;
  openedBattleSockets[0].receiveBattleSnapshot(initialBattleState);
  testRunContext.mock.timers.tick(1500);
  await assert.rejects(pendingReadyRequest,/retry/);
  assert.ok(encounterTestClient.pendingCommandRequest && encounterTestClient.activeBattleLink);
  await assert.rejects(encounterTestClient.execute('retry'),{code:'PARTY_OFFLINE'});
  assert.ok(submittedRequestIds[0]);
  assert.deepEqual(submittedRequestIds,[submittedRequestIds[0],submittedRequestIds[0],submittedRequestIds[0]]);
  assert.ok(!encounterTestClient.pendingCommandRequest && !encounterTestClient.activeBattleLink && openedBattleSockets[0].closed);
  const nextReadyRequest=encounterTestClient.execute('ready');
  await new Promise(setImmediate);
  assert.equal(openedBattleSockets.length,2);
  encounterTestClient.closeBattleConnection();
  await assert.rejects(nextReadyRequest);
});
test('준비 전과 수락 후 자동전투 안내를 구분하고 ACTIVE에서만 설정을 보낸다', async testRunContext=>{
  const {encounterTestClient,initialBattleState,requestedApiPaths}=createBattleFixture(testRunContext);
  const battleTurnPreview = {order:['hero'],index:0,units:[]};
  for (const preparationTurnId of [1, 0]) {
    const pendingBattleState = {...initialBattleState.battle,...battleTurnPreview,turnId:preparationTurnId};
    const beforeReadyText = formatState({...initialBattleState,battle:pendingBattleState});
    const afterReadyText = formatState({...initialBattleState,battle:{...pendingBattleState,ready:['hero']}});
    assert.match(beforeReadyText,/ready 입력/);
    assert.match(afterReadyText,/준비 완료.*state/);
    assert.doesNotMatch(afterReadyText,/ready 입력/);
    for (const preparationStatusText of [beforeReadyText,afterReadyText]) {
      assert.doesNotMatch(preparationStatusText,/턴 [01] |현재 hero|이동 가능:|공격 가능:/);
    }
  }
  await assert.rejects(encounterTestClient.execute('auto on'),/ready/);
  encounterTestClient.accept({...initialBattleState,battle:{...initialBattleState.battle,ready:['hero']}});
  await assert.rejects(encounterTestClient.execute('auto on'),/전투 시작 후/);
  assert.deepEqual(requestedApiPaths,[]);
  encounterTestClient.accept({...initialBattleState,battle:{...initialBattleState.battle,status:'ACTIVE'}});
  assert.match(formatState({...initialBattleState,battle:{...encounterTestClient.state.battle,...battleTurnPreview}}),/턴 1 \| 현재 hero/);
  await encounterTestClient.execute('auto on');
  assert.deepEqual(requestedApiPaths,['/v1/game/battle/commands']);
});
