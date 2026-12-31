export const SCOUT_COMMAND_PATH:'/v1/game/skills/scout';
export const MONSTER_AVAILABLE_STATE:'AVAILABLE';

import type {State} from "./types";
export function staleScoutSnapshot(currentPlayerState:State|null,scoutReceiptState:State):boolean;
export function needsScoutRefresh(currentPlayerState:State,scoutReceiptState:State):boolean;
export function coversScoutReceipt(currentPlayerState:State,latestPlayerState:State,scoutReceiptState:State):boolean;
