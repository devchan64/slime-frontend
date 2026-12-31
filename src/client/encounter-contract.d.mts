export const REALTIME_TICKET_PATH: '/v1/realtime/tickets';
export const REALTIME_STREAM_PATH: '/v1/realtime';
export const REALTIME_PROTOCOL_VERSION: 2;
export const ENCOUNTER_RESERVATION_PATH: '/v1/game/encounters/reserve';
export const BATTLE_COMMAND_PATH: '/v1/game/battle/commands';
export const PREPARING_BATTLE_STATUS: 'PREPARING';
export const ACTIVE_BATTLE_STATUS: 'ACTIVE';
export const BATTLE_READY_ACTION: 'READY';
export const BATTLE_END_TURN_ACTION: 'END_TURN';
export const BATTLE_SURRENDER_ACTION: 'SURRENDER';
export const BATTLE_AUTO_PLAY_ACTION: 'AUTO_PLAY';
export const REALTIME_SNAPSHOT_MESSAGE: 'snapshot';
export const REALTIME_UPDATE_MESSAGE: 'state';
export const REALTIME_HEARTBEAT_MESSAGE: 'heartbeat';
export function partySurrenderStatus(currentBattleState: {participants: string[]; votes?: string[]}, currentPlayerId: string):
  {count: number; total: number; agreed: boolean} | null;
