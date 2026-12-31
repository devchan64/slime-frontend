import {INITIAL_STORY_SEASON, STORY_MODE} from './worldSeriesContract';

export {GAME_STATE_PATH, PLAYER_FIELD_MODE as FIELD_MODE, PLAYER_VERSION_CONFLICT as VERSION_CONFLICT} from './player-session-contract.mjs';
export const MOVE_PATH = '/v1/game/moves';
export const STALE_STATE = 'STALE_STATE';
export const ENTER_WORLD_PATH = '/v1/world/enter';
export const STORY_COMMAND_PATH = '/v1/game/story/prologue';

export const STORY_TRAVEL_ACTION = {
  arrive: 'ARRIVE',
  returnToEncounter: 'RETURN_TO_ENCOUNTER',
  returnToObjective: 'RETURN_TO_OBJECTIVE',
} as const;

export function isStoryReturnAction(currentObjectiveAction?: string | null) {
  return currentObjectiveAction === STORY_TRAVEL_ACTION.returnToEncounter ||
    currentObjectiveAction === STORY_TRAVEL_ACTION.returnToObjective;
}

export const START_FIELD_REST = '/v1/game/rest/start';
export const STOP_FIELD_REST = '/v1/game/rest/stop';

type WorldEntryLocation = {
  generation: number;
  epoch: number;
  me: {id: string; openWorldOnly?: boolean; playMode?: string; achievementSeasonId?: string; lastMapId?: string};
  map: {id: string; safeTown?: boolean};
};

export function isGaramTown({me, map}: WorldEntryLocation) {
  return me?.openWorldOnly !== true && me?.playMode === STORY_MODE &&
    me.achievementSeasonId === INITIAL_STORY_SEASON && map?.safeTown === true && me.lastMapId === map.id;
}

/** 이전 캐릭터나 맵의 입장 응답이 늦게 도착해도 현재 필드에 안내를 남기지 않는다. */
export function worldRecoveryKey(state: WorldEntryLocation) {
  return state.me.openWorldOnly || isGaramTown(state)
    ? JSON.stringify([state.me.id, state.generation, state.epoch, state.map.id]) : null;
}
