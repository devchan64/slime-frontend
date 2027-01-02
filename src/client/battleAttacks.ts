import {BATTLE_UNIT_SIDE} from './actorContract';
import {isHealthDepleted} from './health-state.mjs';
import {ATTACK_SKILL_ID} from './gameContract';
import type {Battle} from './types';

// 서버가 보낸 동작 ID는 그대로 돌려보내고, 구형 응답도 동일한 공격 메뉴로 분류한다.
export const PRESERVE_STRIKE = 'preserve_strike';
export const AP_BATTLE_VERSION = '1.4.0';
export const BASIC_ATTACK_OUT_OF_RANGE = 'battle.saenyeokOutOfRange';
const BASIC_ATTACK_LOW_AP = 'INSUFFICIENT_AP';
export const LONGSWORD_SKILL_IDS = ['longsword_technique', 'two_handed_swordsmanship'];

// 서버의 무기·레벨·AP 검증을 통과한 후보만 사용한다. 기본 공격과 길바람의 사거리는 다를 수 있다.
export function battleAttackOptions(currentBattleState: Battle, preserveName: string | null = null) {
  const currentBattleTactics = currentBattleState.tactics;
  const basicAttackOption = {actionId:null, name:null,
    apCost:currentBattleTactics.basicAttackApCost ?? currentBattleTactics.attacks[0]?.apCost,
    targets:currentBattleTactics.attacks};
  const longswordAttackOptions = (currentBattleTactics.skillActions ?? [])
    .filter(currentSkillAction => LONGSWORD_SKILL_IDS.includes(currentSkillAction.skillId))
    .map(currentSkillAction => ({...currentSkillAction, targets:currentSkillAction.targets.map(currentTargetEntry =>
      ({...currentTargetEntry, apCost:currentSkillAction.apCost}))}));
  const activeBattleUnit = currentBattleState.units.find(currentBattleUnit =>
    currentBattleUnit.id === currentBattleState.order[currentBattleState.index]);
  if (activeBattleUnit?.basicAttackAvailable === false) return longswordAttackOptions;
  const preserve = currentBattleTactics.preserveStrike;
  const special = preserve?.actionId === PRESERVE_STRIKE ? [{...preserve, name: preserveName}] : [];
  return [basicAttackOption, ...special, ...longswordAttackOptions];
}

export function resolveBattleAttack(currentBattleState: Battle, selectedAttackId: string | null) {
  return selectBattleAttack(battleAttackOptions(currentBattleState), selectedAttackId);
}

export function selectBattleAttack(availableAttackOptions: ReturnType<typeof battleAttackOptions>, selectedAttackId: string | null) {
  return availableAttackOptions.find(currentAttackOption => currentAttackOption.actionId === selectedAttackId && currentAttackOption.targets.length)
    ?? availableAttackOptions.find(currentAttackOption => currentAttackOption.targets.length)
    ?? availableAttackOptions[0] ?? {actionId:null,name:null,targets:[]};
}

export const skillBlockerMessages = {
  recovery: 'battle.skillResting',
  requirements: 'battle.skillRequirements',
  ap: 'battle.skillLowAp',
  target: 'battle.skillNoTarget',
} as const;

export function skillBlockerMessage(reason?: keyof typeof skillBlockerMessages) {
  return reason && Object.hasOwn(skillBlockerMessages, reason) ? skillBlockerMessages[reason] : 'battle.skillUnavailable';
}

const BROKEN_WEAPON = 'WEAPON_BROKEN';
export const SKILL_REQUIREMENTS = 'requirements';

// 스토리에서는 정상 롱소드도 기본 공격이 비활성화될 수 있다. 파손 여부는 장착 슬롯에서 별도로 확인한다.
export function shouldCheckLongsword(battle: Battle, actorId: string, checkWithoutSlash = false) {
  const {canAct, attacks, attackBlocker, skillActions} = battle.tactics;
  if (!canAct || battle.order[battle.index] !== actorId || attacks.length) return false;
  if (attackBlocker) return attackBlocker === BROKEN_WEAPON;
  return battle.units.some(unit => unit.id === actorId && unit.basicAttackAvailable === false)
    && (checkWithoutSlash || !!skillActions?.some(action => action.actionId === ATTACK_SKILL_ID.longswordCut
      && action.unavailableReason === SKILL_REQUIREMENTS && !action.targets.length));
}

export const NO_TARGET_HINT = 'battle.noTarget';
const attackMessages = {
  NOT_YOUR_TURN: 'battle.attackWait',
  ALREADY_ACTED: 'battle.attackUsed',
  [BASIC_ATTACK_LOW_AP]: 'battle.attackLowAp',
  NO_TARGET: NO_TARGET_HINT,
  [BROKEN_WEAPON]: 'battle.attackBroken',
  SKILL_UNLEARNED: 'battle.attackUnlearned',
  SLOT_MISSING: 'battle.attackSlotMissing',
  WEAPON_MISMATCH: 'battle.attackMismatch',
  DATA_MISMATCH: 'battle.attackDataMismatch',
} as const;

export type AttackBlocker = keyof typeof attackMessages;

export function attackHint(battle: Battle, hasTargets: boolean, brokenLongsword = false, saenyeok = false) {
  if (!battle.tactics.canAct) return attackMessages.NOT_YOUR_TURN;
  if (battle.rulesVersion !== AP_BATTLE_VERSION && battle.acted) return attackMessages.ALREADY_ACTED;
  const blocker = battle.tactics.attackBlocker;
  if (brokenLongsword && !hasTargets && (!blocker || blocker === BROKEN_WEAPON)) return saenyeok ? 'battle.saenyeokBrokenSword' : 'battle.longswordBroken';
  // 기본 공격의 비용 부족은 서버가 별도로 허용한 검술까지 막지 않는다.
  if (blocker === BASIC_ATTACK_LOW_AP && hasTargets && !battle.tactics.attacks?.length && battle.tactics.skillActions?.some(
    currentSkillAction => LONGSWORD_SKILL_IDS.includes(currentSkillAction.skillId) && currentSkillAction.targets.length > 0
  )) return null;
  if (blocker) return Object.hasOwn(attackMessages, blocker) ? attackMessages[blocker] : attackMessages.DATA_MISMATCH;
  if (hasTargets) return null;
  return blocker === undefined ? attackMessages.NO_TARGET : attackMessages.DATA_MISMATCH;
}

// 지형 추가 비용이 있으면 기본 비용으로 계산한 잔액은 상한이다.
// 이전 응답이나 서로 맞지 않는 비용 정보로는 제한 사유를 추정하지 않는다.
function arrivalApUpperBound(ap: number, move: Battle['tactics']['moves'][number]) {
  const {apCost, apAfter, expectedApCost, maximumApCost} = move;
  if (apCost === undefined || !Number.isSafeInteger(apCost) || apCost <= 0 || apCost > ap) return null;
  if (expectedApCost !== undefined || maximumApCost !== undefined) {
    if (expectedApCost === undefined || maximumApCost === undefined ||
        !Number.isFinite(expectedApCost) || !Number.isSafeInteger(maximumApCost) ||
        expectedApCost < apCost || expectedApCost > maximumApCost) return null;
  }
  if (apAfter === undefined) return ap - apCost;
  if (!Number.isSafeInteger(apAfter) || apAfter !== ap - (maximumApCost ?? apCost)) return null;
  return apAfter;
}

// 서버가 허용한 공격과 조건부 공격이 없을 때만 원인을 좁힌다.
// 확률 지형에서는 가장 적게 소모해도 공격 비용이 모자라는 경우만 부족으로 표시한다.
export function basicAttackLimit(battle: Battle, actor: Battle['units'][number], move?: Battle['tactics']['moves'][number]) {
  const {tactics} = battle;
  const cost = tactics.basicAttackApCost;
  const range = move ? move.attackRange : tactics.attackRange;
  if (battle.rulesVersion !== AP_BATTLE_VERSION || battle.apRecoveryPolicyVersion !== 2 ||
      !tactics.canAct || actor.basicAttackAvailable === false || actor.ap === undefined ||
      !Number.isSafeInteger(actor.ap) || cost === undefined || !Number.isSafeInteger(cost) || cost <= 0 ||
      !range?.length || move?.maxReachableSteps !== undefined ||
      (move ? move.attacks.length || move.conditionalAttacks?.length : tactics.attacks.length)) return null;
  if (tactics.attackBlocker && tactics.attackBlocker !== BASIC_ATTACK_LOW_AP) return null;
  const enemies = battle.units.filter(unit => unit.side === BATTLE_UNIT_SIDE.enemy && !isHealthDepleted(unit));
  if (!enemies.length) return null;
  const distant = !enemies.some(enemy => range.some(cell =>
    cell.column === enemy.position.column && cell.row === enemy.position.row));
  const best = move ? arrivalApUpperBound(actor.ap, move) : actor.ap;
  if (best === null) return null;
  if (best < cost) {
    return distant ? 'battle.saenyeokRangeAndAp' : 'battle.saenyeokLowAp';
  }
  return distant ? BASIC_ATTACK_OUT_OF_RANGE : null;
}
