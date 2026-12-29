import { findLivingBattleUnitAt } from './battleSelection';
import type { Battle, Position, Unit } from '../client/types';
import {BATTLE_UNIT_SIDE} from '../client/actorContract';

const LEGACY_GUARD_AP = 1;
const LEGACY_ATTACK_AP = 3;

/** 이전 응답에 비용이 없을 때만 당시의 고정값을 사용한다. */
export function battleActionCosts(currentBattleTactics: Battle["tactics"], currentActorAp?: number) {
  const {guardApCost = LEGACY_GUARD_AP, basicAttackApCost = LEGACY_ATTACK_AP} = currentBattleTactics;
  if (!Number.isSafeInteger(guardApCost) || guardApCost < 1 ||
      !Number.isSafeInteger(basicAttackApCost) || basicAttackApCost < 1) {
    throw new Error('전투 행동 비용이 올바르지 않습니다.');
  }
  return {guardApCost, basicAttackApCost, canGuard: (!currentBattleTactics.skillDefense || !!currentBattleTactics.guardActionId) && currentActorAp !== undefined && currentActorAp >= guardApCost};
}

type ActionPoints = { value: number; maximum?: number };

export function actionPoints(unit: Unit): ActionPoints | null {
  if (unit.ap === undefined) return null;
  if (!Number.isInteger(unit.ap) || (unit.maxAp !== undefined &&
      (!Number.isInteger(unit.maxAp) || unit.maxAp < 0 || unit.ap > unit.maxAp))) {
    throw new Error('전투 AP 잔고가 올바르지 않습니다.');
  }
  if (unit.nextTurnAp !== undefined && (!Number.isSafeInteger(unit.nextTurnAp) ||
      unit.maxAp === undefined || unit.nextTurnAp > unit.maxAp)) {
    throw new Error('다음 턴 예상 AP가 올바르지 않습니다.');
  }
  // 지형 추가 비용은 잔고를 음수로 만들 수 있으며 다음 턴 회복에 반영된다.
  return { value: unit.ap, maximum: unit.maxAp };
}

// 선택한 아군을 우선하고, 이동 목적지·적 선택 중에는 현재 행동 아군을 유지한다.
export function actionPointSubject(battle: Battle, selected: Position | null) {
  const selectedBattleUnit = findLivingBattleUnitAt(battle, selected);
  if (selectedBattleUnit?.side === BATTLE_UNIT_SIDE.ally) return { unit: selectedBattleUnit, labelKey: 'battle.selectedUnit' };
  const current = battle.units.find(unit => unit.id === battle.order[battle.index] && unit.side === BATTLE_UNIT_SIDE.ally);
  return current ? { unit: current, labelKey: 'battle.activeUnit' } : null;
}

export function calculateTurnApRecovery(currentBattleRecord: Battle,currentMaximumPoints: number): number {
  const currentRecoveryPolicy=currentBattleRecord.apRecoveryPolicyVersion===undefined?1:currentBattleRecord.apRecoveryPolicyVersion;
  if (![1,2].includes(currentRecoveryPolicy)||!Number.isSafeInteger(currentMaximumPoints)||currentMaximumPoints<0) {
    throw new Error('AP 회복 정책 또는 최대 AP가 올바르지 않습니다.');
  }
  return Math.floor((currentMaximumPoints+(currentRecoveryPolicy===1?1:0))/2);
}

// 상한에 가려진 초과 회복량은 응답에 없다. 방어 비용이 다음 턴에 미칠 수 있는 범위만 표시한다.
export function turnEndForecast(actor: Unit, cost: number, carryRemainingPoints: boolean) {
  const {nextTurnAp, maxAp} = actor;
  if (nextTurnAp === undefined || maxAp === undefined) return undefined;
  if (!carryRemainingPoints || cost === 0) return String(nextTurnAp);
  const minimum = nextTurnAp - cost;
  return nextTurnAp === maxAp ? `${minimum}–${maxAp}` : String(minimum);
}
