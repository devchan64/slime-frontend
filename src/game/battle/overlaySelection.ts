import {resolveBattleAttack} from '../../client/battleAttacks';
import {reachableBattlePath} from '../../client/battleMovement';
import {BATTLE_ACTION_TYPE, type BattleOverlayMode} from '../../client/gameContract';
import {isHealthDepleted} from '../../client/health-state.mjs';
import type {Position, State, Unit} from '../../client/types';

type OverlaySelectionInput = {
  state: State;
  mode: BattleOverlayMode | null;
  selectedPosition: Position | null;
  selectedAttackId: string | null;
};

export function battleCellKey(currentCellPosition: Position) {
  return `${currentCellPosition.column},${currentCellPosition.row}`;
}

// 이동 후 예상 공격은 대상이 현재 장면에도 남아 있는 경우에만 표시한다.
function collectArrivalTargets(currentBattleUnits: Unit[], currentTargetEntries: {targetId: string}[] = []) {
  const arrivalTargetCells = new Set<string>();
  for (const currentTargetEntry of currentTargetEntries) {
    const currentTargetUnit = currentBattleUnits.find(currentBattleUnit => currentBattleUnit.id === currentTargetEntry.targetId);
    if (currentTargetUnit) arrivalTargetCells.add(battleCellKey(currentTargetUnit.position));
  }
  return arrivalTargetCells;
}

export function resolveBattleOverlay(currentOverlayInput: OverlaySelectionInput) {
  const {state, mode, selectedPosition, selectedAttackId} = currentOverlayInput;
  const currentBattleState = state.battle;
  const currentBattleUnits = currentBattleState?.units ?? [];
  const availableMoveOptions = mode === BATTLE_ACTION_TYPE.move ? currentBattleState?.tactics.moves ?? [] : [];
  const reachableBattleCells = new Set<string>();
  for (const currentMoveOption of availableMoveOptions) {
    if (currentMoveOption.maxReachableSteps === undefined)
      reachableBattleCells.add(battleCellKey(currentMoveOption.position));
  }
  // 출발 칸을 포함해야 플레이어 발밑에 내부 경계가 생기지 않는다.
  const movingPlayerUnit = currentBattleUnits.find(currentBattleUnit => currentBattleUnit.id === state.me.id);
  if (reachableBattleCells.size && movingPlayerUnit) reachableBattleCells.add(battleCellKey(movingPlayerUnit.position));
  const selectedMove = availableMoveOptions.find(currentMoveOption =>
    selectedPosition?.column === currentMoveOption.position.column && selectedPosition.row === currentMoveOption.position.row);
  const selectedBattlePath = selectedMove && reachableBattlePath(selectedMove);
  const currentAttackOption = currentBattleState?.tactics.canAct && mode === BATTLE_ACTION_TYPE.attack
    ? resolveBattleAttack(currentBattleState, selectedAttackId) : undefined;
  const selectedSkillAction = currentBattleState?.tactics.canAct && mode === BATTLE_ACTION_TYPE.skill
    ? currentBattleState.tactics.skillActions?.find(currentSkillAction => currentSkillAction.actionId === selectedAttackId)
    : undefined;
  const currentTargetEntries = currentAttackOption?.targets ?? selectedSkillAction?.targets ?? [];
  const selectedTargetIds = new Set(currentTargetEntries.map(currentTargetEntry => currentTargetEntry.targetId));
  const targetUnits = new Map<string, Unit>();
  for (const currentBattleUnit of currentBattleUnits) {
    if (selectedTargetIds.has(currentBattleUnit.id) && !isHealthDepleted(currentBattleUnit))
      targetUnits.set(battleCellKey(currentBattleUnit.position), currentBattleUnit);
  }
  return {
    reachableBattleCells, selectedMove, selectedBattlePath, targetUnits,
    playerBattlePosition: movingPlayerUnit?.position,
    activeAttackId: currentAttackOption ? currentAttackOption.actionId : selectedAttackId,
    previewPath: new Set((selectedBattlePath ?? []).map(battleCellKey)),
    arrivalRange: new Set((selectedMove?.attackRange ?? []).map(battleCellKey)),
    arrivalTargets: collectArrivalTargets(currentBattleUnits, selectedMove?.attacks),
    conditionalTargetCells: collectArrivalTargets(currentBattleUnits, selectedMove?.conditionalAttacks),
  };
}
