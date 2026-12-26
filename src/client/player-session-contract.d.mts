export const PLAYER_SESSION_PATHS:Readonly<{session:'/v1/auth/session';profile:'/v1/auth/me';logout:'/v1/auth/logout'}>;
export const GAME_STATE_PATH:'/v1/game/state';
export function isValidPlayerSession(receivedSessionRecord:unknown):boolean;
export function matchesSelectedPlayerSession(selectedPlayerProfile:unknown, receivedGameState:unknown):boolean;
