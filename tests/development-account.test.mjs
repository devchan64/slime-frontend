import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

async function loadAccountClient(currentEnvironmentValues) {
  const currentClientBuild = await build({
    entryPoints:['src/client/api.ts'], bundle:true, write:false, format:'esm', platform:'node',
    define:{'import.meta.env':JSON.stringify(currentEnvironmentValues)},
    plugins:[{name:'test-locale',setup(currentBuildContext){
      currentBuildContext.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'test'}));
      currentBuildContext.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const getLocale=()=>"ko";'}));
    }}]
  });
  const {Client} = await import('data:text/javascript;base64,' + Buffer.from(currentClientBuild.outputFiles[0].contents).toString('base64'));
  const currentTestClient = new Client();
  currentTestClient.connect = async () => {};
  return currentTestClient;
}

test('자체 계정은 로컬 game-dev에서만 인증하고 첫 로그인에 가람을 생성하고 필드에 입장한다', async currentTestContext => {
  globalThis.location = new URL('http://localhost:8080');
  currentTestContext.after(() => {delete globalThis.location;});
  const receivedApiRequests = [];
  let hasCreatedPlayer = false;
  const currentTestSession = {user_id:'player',generation:2};
  currentTestContext.mock.method(globalThis, 'fetch', async (currentRequestPath,currentRequestOptions) => {
    receivedApiRequests.push(currentRequestPath);
    if (currentRequestPath === '/v1/auth/community/login') {
      assert.equal(currentRequestOptions.headers.Authorization, undefined);
      assert.deepEqual(JSON.parse(currentRequestOptions.body),{login_name:'visitor', password:'test-input'});
      return Response.json({access_token:'test-token',user_id:'owner',expires_in:3600});
    }
    assert.equal(currentRequestOptions.headers.Authorization, 'Bearer test-token');
    if (currentRequestPath === '/v1/auth/me') return Response.json(currentTestSession);
    if (currentRequestPath === '/v1/game/state') return hasCreatedPlayer
      ? Response.json({protocolVersion:2, generation:2, messages:[], serverTime:1,location:{id:'lobby'},me:{id:'player',mode:'LOBBY',version:1}})
      : Response.json({code:'PLAYER_REQUIRED'},{status:409});
    if (currentRequestPath === '/v2/players/me') {
      const currentCreationBody = JSON.parse(currentRequestOptions.body);
      assert.equal(currentCreationBody.expectedVersion,0);
      assert.equal(currentCreationBody.nickname,'초행자');
      assert.ok(currentCreationBody.requestId);
      hasCreatedPlayer = true;
      return Response.json({state:{me:{mode:'LOBBY',version:1}}});
    }
    if (currentRequestPath === '/v1/world/enter') {
      assert.equal(JSON.parse(currentRequestOptions.body).expectedVersion,1);
      return Response.json({state:{protocolVersion:2,generation:2,messages:[],serverTime:1,
        location:{id:'field'},me:{id:'player',name:'초행자',protagonistNames:{ko:'가람'},mode:'FIELD',storyPrologue:{sceneId:'opening'}}}});
    }
    if (currentRequestPath === '/v1/auth/logout') return new Response(null,{status:204});
    assert.fail(currentRequestPath);
  });
  for (const currentEnvironmentValues of [{DEV:false,MODE:'game-dev'},{DEV:true,MODE:'development'},
    {DEV:true,MODE:'community'},{DEV:true,MODE:'game-dev',VITE_API_BASE_URL:'https://example.invalid'}]) {
    const currentBlockedClient = await loadAccountClient(currentEnvironmentValues);
    await assert.rejects(currentBlockedClient.loginDevelopmentAccount('visitor','test-input'), /localOriginRequired/);
  }
  assert.equal(receivedApiRequests.length,0);
  const currentGameClient = await loadAccountClient({DEV:true,MODE:'game-dev'});
  assert.equal(await currentGameClient.authenticateDevelopmentAccount('visitor','test-input'),true);
  assert.deepEqual(receivedApiRequests,['/v1/auth/community/login']);
  assert.equal(await currentGameClient.requestCommunityAccessToken(),'test-token');
  assert.equal(await currentGameClient.startAuthenticatedGame(),'create');
  assert.equal(currentGameClient.tokens,null);
  assert.equal(hasCreatedPlayer,false);
  assert.equal(await currentGameClient.createDevelopmentPlayer(' 초행자 '),true);
  assert.equal(currentGameClient.state.me.name,'초행자');
  assert.equal(currentGameClient.state.me.protagonistNames.ko,'가람');
  assert.equal(currentGameClient.state.me.storyPrologue.sceneId,'opening');
  assert.equal(currentGameClient.tokens.user_id,'player');
  assert.equal(await currentGameClient.logout(),true);
  assert.equal(currentGameClient.tokens,null);
  assert.equal(await currentGameClient.loginDevelopmentAccount('visitor','test-input'),true);
  await currentGameClient.logout();
  assert.equal(receivedApiRequests.filter(path=>path==='/v2/players/me').length,1);
  assert.equal(receivedApiRequests.filter(path=>path==='/v1/world/enter').length,1);
  currentTestSession.generation++;
  await assert.rejects(currentGameClient.loginDevelopmentAccount('visitor','test-input'), /invalidAccountSession/);
  assert.equal(currentGameClient.tokens,null);
});

test('game-cognito는 로컬 PKCE 토큰을 1회 교환하고 게임 API에는 세션 토큰만 사용한다', async currentTestContext => {
  globalThis.location = new URL('http://localhost:8080');
  globalThis.window = {location};
  currentTestContext.after(() => {delete globalThis.location; delete globalThis.window;});
  const currentGameClient = await loadAccountClient({DEV:true, MODE:'game-cognito'});
  const receivedApiPaths = [];
  currentTestContext.mock.method(globalThis, 'fetch', async (currentRequestPath, currentRequestOptions) => {
    receivedApiPaths.push(currentRequestPath);
    if (currentRequestPath === 'http://127.0.0.1:18765/oauth2/token') {
      assert.equal(currentRequestOptions.body.get('client_id'),'slime-local-game');
      if (currentRequestOptions.body.get('grant_type') === 'refresh_token') {
        assert.equal(currentRequestOptions.body.get('refresh_token'),'local-refresh');
        return Response.json({access_token:'renewal-proof',expires_in:900});
      }
      assert.equal(currentRequestOptions.body.get('code_verifier'),'test-verifier');
      return Response.json({access_token:'local-ticket',refresh_token:'local-refresh',expires_in:900});
    }
    if (currentRequestPath === '/v1/auth/local/session') {
      assert.equal(currentRequestOptions.headers.Authorization,'Bearer local-ticket');
      return Response.json({access_token:'game-session',user_id:'owner',expires_in:3600});
    }
    assert.equal(currentRequestOptions.headers.Authorization,'Bearer game-session');
    if (currentRequestPath === '/v1/auth/local/session/renew') {
      assert.deepEqual(JSON.parse(currentRequestOptions.body),{ticket:'renewal-proof'});
      return Response.json({expires_in:3600});
    }
    if (currentRequestPath === '/v1/auth/me') return Response.json({user_id:'player',generation:1});
    if (currentRequestPath === '/v1/game/state')
      return Response.json({protocolVersion:2, generation:1, messages:[], serverTime:1,location:{id:'lobby'},me:{id:'player',mode:'LOBBY',version:1}});
    if (currentRequestPath === '/v1/auth/logout') return new Response(null,{status:204});
    assert.fail(currentRequestPath);
  });
  await assert.rejects(currentGameClient.loginDevelopmentAccount('visitor','test-input'), /localOriginRequired/);
  assert.equal(await currentGameClient.authenticateWithCognito({code:'test-code',code_verifier:'test-verifier'}),true);
  await currentGameClient.resumeSession();
  assert.deepEqual(receivedApiPaths,['http://127.0.0.1:18765/oauth2/token']);
  assert.equal(currentGameClient.tokens,null);
  assert.equal(currentGameClient.state,null);
  assert.equal(currentGameClient.communityAccessToken,undefined);
  assert.equal(await currentGameClient.requestCommunityAccessToken(),'renewal-proof');
  assert.ok(!receivedApiPaths.includes('/v1/auth/local/session'));
  assert.equal(await currentGameClient.startAuthenticatedGame(),true);
  assert.equal(currentGameClient.welcomeExpiresAt,0);
  currentTestContext.after(()=>currentGameClient.disconnect());
  assert.ok(currentGameClient.refreshTimer);
  await Promise.all([currentGameClient.resumeSession(),currentGameClient.resumeSession()]);
  assert.equal(currentGameClient.tokens.refresh_token,'local-refresh');
  assert.equal(currentGameClient.tokens.access_token,'game-session');
  assert.equal(await currentGameClient.requestCommunityAccessToken(),'renewal-proof');
  assert.equal(currentGameClient.tokens.user_id,'player');
  assert.equal(receivedApiPaths.filter(path=>path.endsWith('/renew')).length,1);
  assert.equal(await currentGameClient.logout(),true);
  assert.equal(await currentGameClient.requestCommunityAccessToken(),undefined);
  assert.equal(receivedApiPaths.length,9);
});

test('로컬 세션 48분 갱신은 일시 장애 후 재시도하고 만료 시 로그인만 요구한다', async t => {
  globalThis.location = new URL('http://localhost:8080');
  globalThis.window = {location};
  const client = await loadAccountClient({DEV:true, MODE:'game-cognito'});
  t.after(() => {client.disconnect(); delete globalThis.location; delete globalThis.window;});
  client.stopped = false;
  client.tokens = {access_token:'game',refresh_token:'refresh',expires_in:3600,user_id:'player'};
  let retryCount = 0;
  let loginCount = 0;
  let scheduled;
  client.recoverConnection = () => { retryCount++; };
  client.onStatus = (_, message, login) => { if (login) loginCount++; };
  const originalTimer = globalThis.setTimeout;
  t.mock.method(globalThis,'setTimeout',(callback,delay,...args)=>{
    if (delay !== 48 * 60 * 1000) return originalTimer(callback,delay,...args);
    scheduled = callback;
    return 1;
  });
  const results = [503,200,401];
  t.mock.method(globalThis,'fetch',async (path,options)=>{
    if (path === 'http://127.0.0.1:18765/oauth2/token')
      return Response.json({access_token:'proof',expires_in:900});
    assert.equal(path,'/v1/auth/local/session/renew');
    assert.equal(options.headers.Authorization,'Bearer game');
    const status = results.shift();
    return Response.json(status===200 ? {expires_in:3600} : {code:status===401?'SESSION_EXPIRED':'UNAVAILABLE'}, {status});
  });
  client.scheduleRefresh();
  await scheduled();
  assert.equal(retryCount,1);
  assert.equal(client.refreshPending,true);
  assert.equal(loginCount,0);
  assert.equal(await client.refreshTokens(),true);
  assert.equal(client.refreshPending,false);
  await scheduled();
  assert.equal(loginCount,1);
  assert.equal(client.stopped,true);
  assert.equal(retryCount,1);
  assert.deepEqual(results,[]);
});

test('전투 서버 오류는 명령을 반복하지 않고 연결만 복구한다', async currentTestContext => {
  const currentGameClient = await loadAccountClient({});
  currentGameClient.stopped = false;
  currentGameClient.state = {me: {version: 2}, battle: {version: 7}};
  const recoverGameConnection = currentTestContext.mock.method(currentGameClient, 'recoverConnection', () => {});
  const sendBattleRequest = currentTestContext.mock.method(globalThis, 'fetch', async () =>
    Response.json({code: 'BATTLE_UNAVAILABLE'}, {status: 503}));
  await assert.rejects(currentGameClient.command('/v1/game/battle/commands'), {status: 503});
  assert.equal(sendBattleRequest.mock.callCount(), 1);
  assert.equal(recoverGameConnection.mock.callCount(), 1);
});

test('전송 예외의 재시도는 요청 ID와 전투 버전을 유지한다', async () => {
  const currentGameClient = await loadAccountClient({});
  currentGameClient.state = {me: {version: 2}, battle: {version: 7}};
  const sentCommandPayloads = [];
  currentGameClient.request = async (currentCommandPath, currentCommandBody) => {
    sentCommandPayloads.push({...currentCommandBody});
    throw new TypeError('응답 유실');
  };
  await assert.rejects(currentGameClient.command('/v1/game/battle/commands'), TypeError);
  assert.equal(sentCommandPayloads.length, 2);
  assert.equal(sentCommandPayloads[0].expectedVersion, 7);
  assert.ok(sentCommandPayloads[0].requestId);
  assert.deepEqual(sentCommandPayloads[0], sentCommandPayloads[1]);
});

test('연결을 반복 종료해도 이전 소켓은 분리한 뒤 한 번만 닫는다', async () => {
  const currentGameClient = await loadAccountClient({});
  let socketCloseCount = 0;
  currentGameClient.socket = {close() {
    assert.equal(currentGameClient.socket, null);
    assert.equal(currentGameClient.stopped, true);
    socketCloseCount++;
  }};
  currentGameClient.disconnect();
  currentGameClient.disconnect();
  assert.equal(socketCloseCount, 1);
});

test('같은 맵에서도 방이 교체되면 이전 채팅 승인 대기를 끝내고 늦은 메시지를 버린다', async currentTestContext => {
  const currentGameClient = await loadAccountClient({});
  const originalWebSocketClass = globalThis.WebSocket;
  const connectedChatSockets = [];
  const receivedChatMessages = [];
  globalThis.location = new URL('http://localhost:8080');
  globalThis.WebSocket = class {
    static OPEN = 1;
    readyState = 1;
    constructor() { connectedChatSockets.push(this); }
    send() {}
    close() { this.readyState = 3; }
  };
  currentTestContext.after(() => {
    currentGameClient.disconnect();
    globalThis.WebSocket = originalWebSocketClass;
    delete globalThis.location;
  });
  currentGameClient.request = async () => ({ticket: 'local'});
  currentGameClient.stopped = false;
  currentGameClient.onChat = currentChatBatch => receivedChatMessages.push(...currentChatBatch);
  const currentChatState = {
    protocolVersion: 2, generation: 1, epoch: 2, cursor: 1, serverTime: 1,
    me: {id: 'player'}, location: {id: 'field', chatRoomId: 'old'},
  };
  currentGameClient.accept(currentChatState);
  const previousChatApproval = currentGameClient.connectChat();
  assert.equal(currentGameClient.connectChat(), previousChatApproval);
  await new Promise(resolveChatSetup => setImmediate(resolveChatSetup));
  const [previousChatSocket] = connectedChatSockets;
  const interruptedChatApproval = assert.rejects(previousChatApproval);
  currentGameClient.accept({...currentChatState, cursor: 2, location: {id: 'field', chatRoomId: 'next'}});
  assert.equal(previousChatSocket.readyState, 3);
  await interruptedChatApproval;
  const nextChatApproval = currentGameClient.connectChat();
  await new Promise(resolveChatSetup => setImmediate(resolveChatSetup));
  for (const [currentSocketIndex, currentRoomName] of ['old', 'next'].entries()) {
    connectedChatSockets[currentSocketIndex].onmessage({data: JSON.stringify({
      type: 'chat', generation: 1, epoch: 2, room: currentRoomName, messages: [currentRoomName],
    })});
  }
  await nextChatApproval;
  assert.deepEqual(receivedChatMessages, ['next']);
});

test('방이 바뀐 뒤 도착한 채팅 티켓은 소켓을 열지 않는다', async () => {
  const currentGameClient = await loadAccountClient({});
  currentGameClient.stopped = false;
  const initialChatState = {
    protocolVersion: 2, generation: 1, epoch: 2, cursor: 1, serverTime: 1,
    me: {id: 'player'}, location: {id: 'field', chatRoomId: 'old'},
  };
  currentGameClient.accept(initialChatState);
  let releaseDelayedTicket;
  currentGameClient.request = () => new Promise(resolveTicketRequest => { releaseDelayedTicket = resolveTicketRequest; });
  const previousChatApproval = currentGameClient.connectChat();
  currentGameClient.accept({...initialChatState, cursor: 2, location: {id: 'field', chatRoomId: 'new'}});
  releaseDelayedTicket({ticket: 'old'});
  await assert.rejects(previousChatApproval, /채팅 연결 중/);
  currentGameClient.disconnect();
});

test('공식 로그인 후 게임 시작 전까지 커뮤니티만 인증하고 로그아웃·만료 시 게임 연결을 막는다', async t => {
  globalThis.location = new URL('https://game.example');
  t.after(() => {delete globalThis.location;});
  const client = await loadAccountClient({DEV:false, VITE_COGNITO_DOMAIN:'https://auth.example',VITE_COGNITO_CLIENT_ID:'test'});
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url);
    assert.equal(url, 'https://auth.example/oauth2/token');
    return Response.json({access_token:'visitor-access',refresh_token:'visitor-refresh',expires_in:900});
  });
  const exchange = {code:'sample-code',code_verifier:'test-verifier'};
  assert.equal(await client.authenticateWithCognito(exchange),true);
  await client.resumeSession();
  assert.equal(client.communityAccessToken,'visitor-access');
  assert.equal(await client.requestCommunityAccessToken(),'visitor-access');
  assert.equal(client.tokens,null);
  assert.equal(client.state,null);
  assert.equal(await client.logout(),true);
  assert.equal(client.communityAccessToken,undefined);
  await assert.rejects(client.startAuthenticatedGame(),/requestExpired/);
  await client.authenticateWithCognito(exchange);
  const expired = client.welcomeExpiresAt+100;
  t.mock.method(Date,'now',()=>expired);
  await assert.rejects(client.startAuthenticatedGame(),/requestExpired/);
  assert.equal(requests.length,2);
});

test('시즌 전환 지연은 같은 캐릭터의 명단으로만 확인하고 수동 게임 시작으로 복귀한다', async currentTestContext => {
  globalThis.location = new URL('http://localhost:8080');
  currentTestContext.after(() => { delete globalThis.location; });
  const currentGameClient = await loadAccountClient({DEV:true, MODE:'game-dev'});
  const loginRequestPaths = [];
  const selectedWorldCharacter = {characterId:'world',selected:true,dedicated:true,worldSeries:{transitionPending:true}};
  const currentCharacterRoster = {playerId:'world',generation:17,characters:[selectedWorldCharacter]};
  let readCharacterRoster = () => Response.json(currentCharacterRoster);
  let seasonTransitionFinished = false;
  const currentLoginSession = {user_id:'world',generation:17};
  currentTestContext.mock.method(globalThis,'fetch',async (currentRequestPath,currentRequestOptions) => {
    loginRequestPaths.push(currentRequestPath);
    if (currentRequestPath === '/v1/auth/community/login')
      return Response.json({access_token:'token',user_id:'owner',expires_in:3600});
    assert.equal(currentRequestOptions.headers.Authorization,'Bearer token');
    if (currentRequestPath === '/v1/auth/me') return Response.json(currentLoginSession);
    if (currentRequestPath === '/v1/game/state') return seasonTransitionFinished
      ? Response.json({protocolVersion:2,generation:17,messages:[],serverTime:1,epoch:2,cursor:0,
          location:{id:'lobby'},me:{id:'world',mode:'LOBBY',version:9,worldInheritance:{sourceSeasonId:'first'}}})
      : Response.json({code:'WORLD_UNAVAILABLE',detail:'현재 채널과 시즌을 확인하세요.'},{status:403});
    if (currentRequestPath === '/v2/players/me/story-characters') return readCharacterRoster();
    if (currentRequestPath === '/v1/auth/logout') return Response.json({ok:true});
    assert.fail(currentRequestPath);
  });
  await currentGameClient.authenticateDevelopmentAccount('visitor','test-input');
  await assert.rejects(currentGameClient.startAuthenticatedGame(),{key:'auth.seasonTransitionPending'});
  assert.equal(currentGameClient.state,null);
  seasonTransitionFinished = true;
  assert.equal(await currentGameClient.startAuthenticatedGame(),true);
  assert.equal(currentGameClient.state.me.worldInheritance.sourceSeasonId,'first');
  assert.deepEqual(loginRequestPaths,['/v1/auth/community/login','/v1/auth/me','/v1/game/state',
    '/v2/players/me/story-characters','/v1/auth/me','/v1/game/state']);
  await currentGameClient.logout();
  seasonTransitionFinished = false;
  await currentGameClient.authenticateDevelopmentAccount('visitor','test-input');
  for (const currentRosterResponse of [
    () => Response.json({...currentCharacterRoster,generation:18}),
    () => Response.json({...currentCharacterRoster,playerId:'other'}),
    () => Response.json({...currentCharacterRoster,characters:[{...selectedWorldCharacter,selected:false}]}),
    () => Response.json({...currentCharacterRoster,characters:[{...selectedWorldCharacter,worldSeries:{}}]}),
    () => Response.json({code:'UNAVAILABLE'},{status:503})
  ]) {
    readCharacterRoster = currentRosterResponse;
    const previousRequestCount = loginRequestPaths.length;
    await assert.rejects(currentGameClient.startAuthenticatedGame(),{status:403,code:'WORLD_UNAVAILABLE'});
    assert.equal(loginRequestPaths.length-previousRequestCount,3);
  }
  let releaseRosterResponse;
  let notifyRosterRequested;
  const rosterRequestStarted = new Promise(resolve => {notifyRosterRequested=resolve;});
  readCharacterRoster = () => new Promise(resolve => {releaseRosterResponse=resolve;notifyRosterRequested();});
  const pendingGameStart = currentGameClient.startAuthenticatedGame();
  await rosterRequestStarted;
  await currentGameClient.logout();
  releaseRosterResponse(Response.json(currentCharacterRoster));
  assert.equal(await pendingGameStart,false);
  assert.equal(currentGameClient.state,null);
});

test('공식 계정은 세션과 선택 프로필의 세대가 같아야 전환 대기를 안내한다', async currentTestContext => {
  globalThis.location = new URL('https://game.example');
  currentTestContext.after(() => { delete globalThis.location; });
  const currentGameClient = await loadAccountClient({DEV:false,VITE_COGNITO_DOMAIN:'https://auth.example',VITE_COGNITO_CLIENT_ID:'test'});
  currentTestContext.after(() => currentGameClient.disconnect());
  const loginRequestPaths = [];
  let selectedProfileGeneration = 18;
  let seasonTransitionFinished = false;
  currentTestContext.mock.method(globalThis,'fetch',async currentRequestPath => {
    loginRequestPaths.push(currentRequestPath);
    if (currentRequestPath === 'https://auth.example/oauth2/token')
      return Response.json({access_token:'visitor-access',refresh_token:'visitor-refresh',expires_in:900});
    if (currentRequestPath === '/v1/auth/session') return Response.json({generation:17,user_id:'owner'});
    if (currentRequestPath === '/v1/auth/me') return Response.json({generation:selectedProfileGeneration,user_id:'world'});
    if (currentRequestPath === '/v1/game/state') return seasonTransitionFinished
      ? Response.json({protocolVersion:2,generation:17,messages:[],serverTime:1,location:{id:'lobby'},me:{id:'world',mode:'LOBBY'}})
      : Response.json({code:'WORLD_UNAVAILABLE'},{status:403});
    if (currentRequestPath === '/v2/players/me/story-characters') return Response.json({
      generation:17,playerId:'world',characters:[{selected:true,dedicated:true,characterId:'world',worldSeries:{transitionPending:true}}]});
    assert.fail(currentRequestPath);
  });
  await currentGameClient.authenticateWithCognito({code:'sample-code',code_verifier:'test-verifier'});
  await assert.rejects(currentGameClient.startAuthenticatedGame(),{status:403,code:'WORLD_UNAVAILABLE'});
  selectedProfileGeneration = 17;
  await assert.rejects(currentGameClient.startAuthenticatedGame(),{key:'auth.seasonTransitionPending'});
  seasonTransitionFinished = true;
  assert.equal(await currentGameClient.startAuthenticatedGame(),true);
  const gameStartRequests = ['/v1/auth/session','/v1/game/state','/v1/auth/me'];
  assert.deepEqual(loginRequestPaths,['https://auth.example/oauth2/token',...gameStartRequests,
    ...gameStartRequests,'/v2/players/me/story-characters',...gameStartRequests]);
});
