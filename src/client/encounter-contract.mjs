export const REALTIME_TICKET_PATH = '/v1/realtime/tickets';
export const REALTIME_STREAM_PATH = '/v1/realtime';
export const REALTIME_PROTOCOL_VERSION = 2;
export const ENCOUNTER_RESERVATION_PATH = '/v1/game/encounters/reserve';
export const BATTLE_COMMAND_PATH = '/v1/game/battle/commands';
export const PREPARING_BATTLE_STATUS = 'PREPARING';
export const ACTIVE_BATTLE_STATUS = 'ACTIVE';
export const BATTLE_READY_ACTION = 'READY';
export const BATTLE_END_TURN_ACTION = 'END_TURN';
export const BATTLE_SURRENDER_ACTION = 'SURRENDER';
export const BATTLE_AUTO_PLAY_ACTION = 'AUTO_PLAY';
export const REALTIME_SNAPSHOT_MESSAGE = 'snapshot';
export const REALTIME_UPDATE_MESSAGE = 'state';
export const REALTIME_HEARTBEAT_MESSAGE = 'heartbeat';

// 도주 표는 준비부터 전투 종료까지 유지된다. 현재 참전자 명단에 있는 표만 한 번씩 센다.
export function partySurrenderStatus(currentBattleState, currentPlayerId) {
  const {participants, votes} = currentBattleState;
  if (!Array.isArray(participants) || !participants.includes(currentPlayerId)) return null;
  const battleParticipantIds = new Set(participants);
  if (battleParticipantIds.size < 2) return null;
  const consentingPlayerIds = new Set(Array.isArray(votes) ? votes.filter(playerId => battleParticipantIds.has(playerId)) : []);
  return {count:consentingPlayerIds.size, total:battleParticipantIds.size, agreed:consentingPlayerIds.has(currentPlayerId)};
}
