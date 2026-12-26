export {GAME_STATE_PATH} from './player-session-contract.mjs';
export const MOVE_PATH = '/v1/game/moves';
export const FIELD_MODE = 'FIELD';
export const VERSION_CONFLICT = 'VERSION_CONFLICT';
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
