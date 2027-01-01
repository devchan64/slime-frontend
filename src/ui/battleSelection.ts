import {BATTLE_UNIT_SIDE} from '../client/actorContract';
import {SAENYEOK_SEASON} from '../client/worldSeriesContract';
import {ACTIVE_BATTLE_STATUS, BATTLE_ACTION_TYPE, PHYSICAL_ACTIVITY_SKILL} from '../client/gameContract';
import {PRESERVE_STRIKE, AP_BATTLE_VERSION, attackHint, resolveBattleAttack} from '../client/battleAttacks';
import {isHealthDepleted} from '../client/health-state.mjs';
import type {Battle, Position} from '../client/types';
export type BattleMode = typeof BATTLE_ACTION_TYPE.move | typeof BATTLE_ACTION_TYPE.attack | typeof BATTLE_ACTION_TYPE.endTurn;

type BattleConfirmationInput = {
  mode: BattleMode | null;
  canAct: boolean;
  hasMove: boolean;
  targetId?: string;
  actionId: string | null;
};

// 공격 메뉴의 검술은 서버가 지정한 동작 ID로 실행한다. 이동과 턴 종료에는 이전 공격 대상을 싣지 않는다.
export function resolveConfirmedAction({mode, canAct, hasMove, targetId, actionId}: BattleConfirmationInput) {
  if (!canAct || !mode) return null;
  if (mode === BATTLE_ACTION_TYPE.move && !hasMove) return null;
  if (mode !== BATTLE_ACTION_TYPE.attack) return {type: mode};
  if (!targetId) return null;
  if (actionId === PRESERVE_STRIKE) return {type: mode, targetId, actionId};
  return actionId ? {type: BATTLE_ACTION_TYPE.skill, targetId, actionId} : {type: mode, targetId};
}

// 전투 기록에는 이탈한 유닛의 마지막 좌표가 남으므로 생존자만 칸을 점유한다.
export function findLivingBattleUnitAt(currentBattleState: Battle, selectedTilePosition: Position | null) {
  if (!selectedTilePosition) return undefined;
  return currentBattleState.units.find(currentBattleUnit =>
    currentBattleUnit.position.column === selectedTilePosition.column &&
    currentBattleUnit.position.row === selectedTilePosition.row && !isHealthDepleted(currentBattleUnit));
}

export function defaultBattleMode(battle: Battle, actor: string): BattleMode | null {
  if (battle.units.some(currentUnitRecord => currentUnitRecord.id === actor && currentUnitRecord.automaticPlay === true) || battle.status !== ACTIVE_BATTLE_STATUS || !battle.tactics.canAct || battle.order[battle.index] !== actor) return null;
  const ap = battle.rulesVersion === AP_BATTLE_VERSION;
  const hasAttackTarget = attackHint(battle, resolveBattleAttack(battle,null).targets.length > 0) === null;
  if (ap && battle.moved && hasAttackTarget) return BATTLE_ACTION_TYPE.attack;
  if ((ap || !battle.moved) && battle.tactics.moves.length) return BATTLE_ACTION_TYPE.move;
  if ((ap || !battle.acted) && hasAttackTarget) return BATTLE_ACTION_TYPE.attack;
  return null;
}

// 대상 자동 선택은 공격 진입 시에만 수행하며 공격 명령은 전송하지 않는다.
export function singleAttackTarget(battle: Battle, selectedAttackId: string | null = null): Position | null {
  const currentAttackTargets = resolveBattleAttack(battle,selectedAttackId).targets;
  if (currentAttackTargets.length !== 1 || attackHint(battle, true) !== null) return null;
  const target = battle.units.find(u => u.id === currentAttackTargets[0].targetId && !isHealthDepleted(u));
  return target ? target.position : null;
}

/** 현재 실행 효과가 정의된 스킬만 서버 전술 후보를 통해 행동으로 연결한다. */
export function availableSkillAction(battle: Battle, actor: string, skill: string | null, level: number): 'ATTACK' | null {
  if (battle.units.some(currentUnitRecord => currentUnitRecord.id === actor && currentUnitRecord.automaticPlay === true) || skill !== PHYSICAL_ACTIVITY_SKILL || !Number.isInteger(level) || level < 1
      || battle.status !== ACTIVE_BATTLE_STATUS || !battle.tactics.canAct || battle.order[battle.index] !== actor
      || (battle.rulesVersion !== AP_BATTLE_VERSION && battle.acted) || !battle.tactics.attacks.length) return null;
  return BATTLE_ACTION_TYPE.attack;
}

// 두 번째 검격은 다른 작품에서 쓰던 상시 좌표 표기를 유지한다.
export function attackTargetLabel(currentBattleState: Battle, currentTargetUnit: Battle['units'][number],
  achievementSeasonId: string | undefined, isSecondStrike = false, targetDisplayName = currentTargetUnit.name) {
  if (!targetDisplayName) return targetDisplayName;
  const label = achievementSeasonId === SAENYEOK_SEASON
    ? battleRecordName(currentBattleState, currentTargetUnit.id, achievementSeasonId, targetDisplayName)
    : targetDisplayName;
  const showCoordinates = achievementSeasonId === SAENYEOK_SEASON
    ? currentTargetUnit.side === BATTLE_UNIT_SIDE.enemy && !isHealthDepleted(currentTargetUnit) &&
      currentBattleState.units.some(otherBattleUnit => otherBattleUnit.side === BATTLE_UNIT_SIDE.enemy &&
        otherBattleUnit.id !== currentTargetUnit.id && otherBattleUnit.name === currentTargetUnit.name &&
        !isHealthDepleted(otherBattleUnit))
    : isSecondStrike;
  if (!showCoordinates) return label;
  const {column, row} = currentTargetUnit.position;
  return `${label} (${column}, ${row})`;
}

// 과거 타격에 현재 좌표를 붙이지 않는다. 사망한 적도 전장 순번표에는 남는다.
export function battleRecordName(currentBattleState: Battle, recordedUnitId: string, achievementSeasonId?: string, displayName?: string) {
  const battleUnitRecords = currentBattleState.units;
  const recordedBattleUnit = battleUnitRecords.find(currentUnitRecord => currentUnitRecord.id === recordedUnitId);
  // 순번만 전장 자료에서 가져오고 호출부가 넘긴 번역명이나 가림 표시는 유지한다.
  const name = displayName ?? (recordedBattleUnit?.name || (achievementSeasonId === SAENYEOK_SEASON ? '' : recordedUnitId));
  const fieldBattle = !!currentBattleState.id && !currentBattleState.storySceneId;
  if ((!fieldBattle && achievementSeasonId !== SAENYEOK_SEASON) || recordedBattleUnit?.side !== BATTLE_UNIT_SIDE.enemy ||
      !recordedBattleUnit.name || !name) return name;
  const duplicateEnemyName = battleUnitRecords.some(otherBattleUnit =>
    otherBattleUnit.side === recordedBattleUnit.side && otherBattleUnit.id !== recordedUnitId &&
    otherBattleUnit.name === recordedBattleUnit.name);
  if (!duplicateEnemyName) return name;
  return numberedEnemyName(currentBattleState, recordedUnitId, name);
}

// 참전자 버튼은 화면의 행동 순번과 연결한다. 과거 기록과 달리 현재 보이는 대상끼리 비교한다.
export function rosterUnitLabel(battle: Battle, unit: Battle['units'][number], visible: Battle['units'], season?: string) {
  if (season === SAENYEOK_SEASON) return attackTargetLabel(battle, unit, season);
  if (unit.side !== BATTLE_UNIT_SIDE.enemy || !unit.name) return unit.name;
  const duplicate = visible.some(other => other.side === unit.side && other.id !== unit.id && other.name === unit.name);
  if (!duplicate) return unit.name;
  const label = numberedEnemyName(battle, unit.id, unit.name);
  if (label !== unit.name || isHealthDepleted(unit)) return label;
  return `${label} (${unit.position.column}, ${unit.position.row})`;
}

function numberedEnemyName(currentBattleState: Battle, recordedUnitId: string, name: string) {
  const battleUnitRecords = currentBattleState.units;
  const battleTurnOrder = currentBattleState.order;
  const participatingUnitIds = new Set(battleUnitRecords.map(currentUnitRecord => currentUnitRecord.id));
  if (!battleTurnOrder || battleTurnOrder.length !== battleUnitRecords.length ||
      participatingUnitIds.size !== battleTurnOrder.length || new Set(battleTurnOrder).size !== battleTurnOrder.length ||
      !battleTurnOrder.every(currentUnitId => participatingUnitIds.has(currentUnitId))) return name;
  return name + ' #' + (battleTurnOrder.indexOf(recordedUnitId) + 1);
}
