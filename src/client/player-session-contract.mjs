export const PROXY_CONNECTION_INTERRUPTED = 'DEV_API_INTERRUPTED';
export const REQUEST_TIMEOUT_NOTICE = 'network.requestTimeout';
export const PLAYER_FIELD_MODE = 'FIELD';
export const PLAYER_VERSION_CONFLICT = 'VERSION_CONFLICT';

export const PLAYER_SESSION_PATHS = {
  session: '/v1/auth/session',
  profile: '/v1/auth/me',
  logout: '/v1/auth/logout',
  activity: '/v1/sessions/activity',
  heartbeat: '/v1/sessions/heartbeat',
};
export const GAME_STATE_PATH = '/v1/game/state';

// 세션 발급에서는 계정, 프로필 조회에서는 선택 캐릭터가 user_id에 담긴다.
export function isValidPlayerSession(receivedSessionRecord) {
  return typeof receivedSessionRecord?.user_id === 'string' && !!receivedSessionRecord.user_id.trim()
    && Number.isSafeInteger(receivedSessionRecord.generation) && receivedSessionRecord.generation >= 0
    && (!Object.hasOwn(receivedSessionRecord, 'ok') || receivedSessionRecord.ok === true);
}

export function matchesSelectedPlayerSession(selectedPlayerProfile, receivedGameState) {
  return isValidPlayerSession(selectedPlayerProfile)
    && selectedPlayerProfile.user_id === receivedGameState?.me?.id
    && selectedPlayerProfile.generation === receivedGameState.generation;
}

export const SESSION_END_CODES = {
  sessionExpired: 'SESSION_EXPIRED',
  idleDisconnected: 'IDLE_DISCONNECTED',
};

export function requiresSessionLoginForCode(currentErrorCode) {
  return currentErrorCode === SESSION_END_CODES.sessionExpired || currentErrorCode === SESSION_END_CODES.idleDisconnected;
}
