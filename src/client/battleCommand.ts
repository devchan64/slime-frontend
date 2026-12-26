import type {Battle, Position} from './types';
import {AP_BATTLE_VERSION} from './battleAttacks';
import {BATTLE_ACTION_TYPE, continuousBattleActions} from './gameContract';

type BattleCommandSelection = {
  type: string;
  targetId?: string;
  actionId?: string;
  enabled?: boolean;
  position: Position | null;
};

// AP 방식의 연속 행동만 턴을 유지한다. 자동 행동 해제(false)와 설정 생략을 구분한다.
export function buildBattleCommand(currentBattleState: Battle | null | undefined, selectedBattleAction: BattleCommandSelection) {
  const {type, targetId, actionId, enabled, position} = selectedBattleAction;
  const keepCurrentTurn = currentBattleState?.rulesVersion === AP_BATTLE_VERSION &&
    continuousBattleActions.some(actionTypeValue => actionTypeValue === type);
  return {action: {
    type,
    battleId: currentBattleState?.id,
    turnId: currentBattleState?.turnId,
    ...(keepCurrentTurn ? {endTurn: false} : {}),
    ...(enabled !== undefined ? {enabled} : {}),
    ...(targetId ? {targetId} : {}),
    ...(actionId ? {actionId} : {}),
    ...(type === BATTLE_ACTION_TYPE.move ? {position} : {}),
  }};
}
