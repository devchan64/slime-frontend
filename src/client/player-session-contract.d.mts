export const PLAYER_SESSION_PATHS:Readonly<{session:'/v1/auth/session';profile:'/v1/auth/me';logout:'/v1/auth/logout';activity:'/v1/sessions/activity';heartbeat:'/v1/sessions/heartbeat'}>;
export const GAME_STATE_PATH:'/v1/game/state';
export function isValidPlayerSession(receivedSessionRecord:unknown):boolean;
export function matchesSelectedPlayerSession(selectedPlayerProfile:unknown, receivedGameState:unknown):boolean;
export const SESSION_END_CODES:Readonly<{sessionExpired:'SESSION_EXPIRED';idleDisconnected:'IDLE_DISCONNECTED'}>;
export function requiresSessionLoginForCode(currentErrorCode:unknown):boolean;
