import {
  REALTIME_TICKET_PATH,
  REALTIME_STREAM_PATH,
  REALTIME_PROTOCOL_VERSION,
  REALTIME_SNAPSHOT_MESSAGE,
  REALTIME_UPDATE_MESSAGE,
  REALTIME_HEARTBEAT_MESSAGE,
  PREPARING_BATTLE_STATUS
} from '../src/client/encounter-contract.mjs';
const MINIMUM_BATTLE_LOADING_MS = 1500;
const BATTLE_CONNECTION_TIMEOUT_MS = 8000;
const BATTLE_HEARTBEAT_INTERVAL_MS = 3000;
const BATTLE_ROOM_KIND = 'BATTLE';
const FIELD_ROOM_KIND = 'FIELD';
const createBattleChangeError = () => new Error('전투 또는 연결이 바뀌었습니다. state로 현재 전투를 확인하세요.');

function singlePartyLeader(receivedPlayerState) {
  return receivedPlayerState?.location?.kind === FIELD_ROOM_KIND && !receivedPlayerState.battle && !receivedPlayerState.reservation &&
    receivedPlayerState.party?.members?.length === 1 && receivedPlayerState.party.members[0] === receivedPlayerState.me.id &&
    receivedPlayerState.party.leader === receivedPlayerState.me.id && receivedPlayerState.me.partyId === receivedPlayerState.party.id;
}

function matchesBattleRoom(selectedBattleState, currentPlayerState) {
  return currentPlayerState?.me?.id === selectedBattleState.me.id && currentPlayerState.generation === selectedBattleState.generation &&
    currentPlayerState.epoch === selectedBattleState.epoch && currentPlayerState.location?.kind === selectedBattleState.location?.kind && currentPlayerState.location.roomReady &&
    currentPlayerState.location.id === selectedBattleState.location.id && currentPlayerState.location.chatRoomId === selectedBattleState.location.chatRoomId &&
    currentPlayerState.battle?.id === selectedBattleState.battle?.id;
}

function matchesBattlePreparation(selectedBattleState, currentPlayerState) {
  return selectedBattleState.location?.kind === BATTLE_ROOM_KIND && matchesBattleRoom(selectedBattleState, currentPlayerState) && currentPlayerState.battle.status === PREPARING_BATTLE_STATUS &&
    currentPlayerState.battle.version === selectedBattleState.battle.version && currentPlayerState.cursor >= selectedBattleState.cursor &&
    currentPlayerState.battle.participants?.includes(selectedBattleState.me.id) && !currentPlayerState.battle.ready?.includes(selectedBattleState.me.id);
}

export function closeBattleLink(textGameClient) {
  const activeBattleConnection = textGameClient.activeBattleLink;
  textGameClient.activeBattleLink = null;
  activeBattleConnection?.stopBattleConnection();
}

export function checkBattleRoom(textGameClient, receivedPlayerState) {
  if (textGameClient.activeBattleLink && !matchesBattleRoom(textGameClient.activeBattleLink.origin, receivedPlayerState)) closeBattleLink(textGameClient);
}

// 소켓은 연결과 준비 대상만 확인한다. 늦은 프레임으로 명령 영수증이나 HTTP 조회 상태를 덮지 않는다.
function openBattleLink(textGameClient, selectedBattleState) {
  const checkingPartyLeader = singlePartyLeader(selectedBattleState);
  const selectedSessionTokens = textGameClient.tokens;
  const {promise: connectionReadyPromise, resolve: confirmBattleConnection, reject: rejectBattleConnection} = Promise.withResolvers();
  let battleRoomSocket, preparationDelayTimer, heartbeatIntervalTimer, connectionWaitCompleted = false;
  const activeBattleConnection = {origin: selectedBattleState, promise: connectionReadyPromise, stopBattleConnection() {
    clearTimeout(connectionTimeoutTimer);
    clearTimeout(preparationDelayTimer);
    clearInterval(heartbeatIntervalTimer);
    battleRoomSocket?.close();
    rejectBattleConnection(createBattleChangeError());
  }};
  textGameClient.activeBattleLink = activeBattleConnection;
  const currentSessionMatches = () => textGameClient.activeBattleLink === activeBattleConnection && textGameClient.tokens === selectedSessionTokens && matchesBattleRoom(selectedBattleState, textGameClient.state);
  function rejectLostConnection(connectionFailureReason) {
    if (textGameClient.activeBattleLink !== activeBattleConnection) return;
    rejectBattleConnection(connectionFailureReason instanceof Error ? connectionFailureReason : createBattleChangeError());
    closeBattleLink(textGameClient);
  }
  const connectionTimeoutTimer = setTimeout(rejectLostConnection, BATTLE_CONNECTION_TIMEOUT_MS);
  function sendBattleHeartbeat() {
    if (!currentSessionMatches() || battleRoomSocket.readyState !== WebSocket.OPEN) return rejectLostConnection();
    battleRoomSocket.send(JSON.stringify({type:REALTIME_HEARTBEAT_MESSAGE}));
  }
  function receiveBattleFrame(socketMessageEvent) {
    try {
      const receivedSocketFrame = JSON.parse(socketMessageEvent.data);
      if (!currentSessionMatches()) return rejectLostConnection();
      if (heartbeatIntervalTimer && receivedSocketFrame.type === REALTIME_HEARTBEAT_MESSAGE && receivedSocketFrame.generation === selectedBattleState.generation && receivedSocketFrame.epoch === selectedBattleState.epoch) return;
      if (receivedSocketFrame.type !== REALTIME_SNAPSHOT_MESSAGE && !(heartbeatIntervalTimer && receivedSocketFrame.type === REALTIME_UPDATE_MESSAGE)) return rejectLostConnection();
      const receivedPlayerState = receivedSocketFrame.state;
      if (!matchesBattleRoom(selectedBattleState, receivedPlayerState)) return rejectLostConnection();
      if (checkingPartyLeader) {
        if (!singlePartyLeader(receivedPlayerState) || receivedPlayerState.party.id !== selectedBattleState.party.id || receivedPlayerState.me.version !== selectedBattleState.me.version) return rejectLostConnection();
        clearTimeout(connectionTimeoutTimer);
        confirmBattleConnection();
        return;
      }
      if (!connectionWaitCompleted && !matchesBattlePreparation(selectedBattleState, receivedPlayerState)) return rejectLostConnection();
      if (heartbeatIntervalTimer) return;
      const remainingPreparationMs = (receivedPlayerState.battle.preparationDeadline - receivedPlayerState.serverTime) * 1000;
      if (!Number.isFinite(remainingPreparationMs) || remainingPreparationMs <= MINIMUM_BATTLE_LOADING_MS)
        return rejectLostConnection(new Error('전투 준비 시간이 부족합니다. state로 복귀를 확인하세요.'));
      const preparationExpiresAt = performance.now() + remainingPreparationMs;
      heartbeatIntervalTimer = setInterval(sendBattleHeartbeat, BATTLE_HEARTBEAT_INTERVAL_MS);
      sendBattleHeartbeat();
      preparationDelayTimer = setTimeout(() => {
        if (!currentSessionMatches() || battleRoomSocket.readyState !== WebSocket.OPEN || performance.now() >= preparationExpiresAt ||
            !matchesBattlePreparation(selectedBattleState, textGameClient.state)) return rejectLostConnection();
        clearTimeout(connectionTimeoutTimer);
        connectionWaitCompleted = true;
        confirmBattleConnection();
      }, MINIMUM_BATTLE_LOADING_MS);
    } catch { rejectLostConnection(); }
  }
  textGameClient.request(REALTIME_TICKET_PATH, {}).then(({ticket: connectionTicketValue}) => {
    if (!currentSessionMatches() || typeof connectionTicketValue !== 'string' || connectionTicketValue.length !== 43) return rejectLostConnection();
    const battleSocketUrl = new URL(textGameClient.baseUrl + REALTIME_STREAM_PATH);
    battleSocketUrl.protocol = battleSocketUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    battleRoomSocket = new WebSocket(battleSocketUrl);
    battleRoomSocket.onerror = battleRoomSocket.onclose = rejectLostConnection;
    battleRoomSocket.onopen = () => {
      if (!currentSessionMatches()) return rejectLostConnection();
      battleRoomSocket.send(JSON.stringify({ticket: connectionTicketValue, protocolVersion:REALTIME_PROTOCOL_VERSION}));
    };
    battleRoomSocket.onmessage = receiveBattleFrame;
  }).catch(rejectLostConnection);
  return activeBattleConnection;
}

// 명시적 ready 한 번에만 연결한다. 토큰·방 교체, 종료 및 실패 시 이전 입력을 재실행하지 않는다.
export async function sendBattleReady(textGameClient, submitBattleCommand) {
  const selectedBattleState = textGameClient.state;
  if (!textGameClient.tokens || !matchesBattlePreparation(selectedBattleState, selectedBattleState)) throw createBattleChangeError();
  if (textGameClient.activeBattleLink) throw new Error('이미 전투 준비를 요청했습니다. state로 확인하세요.');
  const activeBattleConnection = openBattleLink(textGameClient, selectedBattleState);
  try {
    await activeBattleConnection.promise;
    if (textGameClient.activeBattleLink !== activeBattleConnection || !matchesBattlePreparation(selectedBattleState, textGameClient.state)) throw createBattleChangeError();
    return await submitBattleCommand();
  } catch (connectionFailureReason) {
    // 응답만 잃은 READY는 기존 연결에서 같은 요청을 확인한다. 방 교체·종료 시에는 즉시 해제한다.
    const pendingBattleCommand = textGameClient.pendingCommandRequest;
    const awaitingReadyConfirmation = pendingBattleCommand?.requiresEncounterRefresh && pendingBattleCommand.payload.action?.battleId === selectedBattleState.battle.id;
    if (!awaitingReadyConfirmation && textGameClient.activeBattleLink === activeBattleConnection) closeBattleLink(textGameClient);
    throw connectionFailureReason;
  }
}

// 기존 파티에 혼자 남은 파티장은 조우 요청 시점에도 접속 확인이 필요하다.
export async function reserveFieldEncounter(textGameClient, submitBattleCommand) {
  const selectedBattleState = textGameClient.state;
  if (!singlePartyLeader(selectedBattleState)) return submitBattleCommand();
  if (!textGameClient.tokens || textGameClient.activeBattleLink) throw createBattleChangeError();
  const activeBattleConnection = openBattleLink(textGameClient, selectedBattleState);
  try {
    await activeBattleConnection.promise;
    if (textGameClient.activeBattleLink !== activeBattleConnection || !matchesBattleRoom(selectedBattleState, textGameClient.state) || !singlePartyLeader(textGameClient.state) ||
        textGameClient.state.party.id !== selectedBattleState.party.id || textGameClient.state.me.version !== selectedBattleState.me.version) throw createBattleChangeError();
    return await submitBattleCommand();
  } finally {
    if (textGameClient.activeBattleLink === activeBattleConnection) closeBattleLink(textGameClient);
  }
}
