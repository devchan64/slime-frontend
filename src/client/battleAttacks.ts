import type {Battle} from './types';

// 서버가 보낸 동작 ID는 그대로 돌려보내고, 구형 응답도 동일한 공격 메뉴로 분류한다.
export const AP_BATTLE_VERSION = '1.4.0';
const BASIC_ATTACK_LOW_AP = 'INSUFFICIENT_AP';
export const LONGSWORD_SKILL_IDS = ['longsword_technique', 'two_handed_swordsmanship'];

// 서버의 무기·레벨·AP 검증을 통과한 후보만 사용한다. 기본 공격과 롱소드 검술의 사거리는 다를 수 있다.
export function battleAttackOptions(currentBattleState: Battle) {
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
  return activeBattleUnit?.basicAttackAvailable === false ? longswordAttackOptions : [basicAttackOption, ...longswordAttackOptions];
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

const attackMessages = {
  NOT_YOUR_TURN: 'battle.attackWait',
  ALREADY_ACTED: 'battle.attackUsed',
  [BASIC_ATTACK_LOW_AP]: 'battle.attackLowAp',
  NO_TARGET: 'battle.noTarget',
  WEAPON_BROKEN: 'battle.attackBroken',
  SKILL_UNLEARNED: 'battle.attackUnlearned',
  SLOT_MISSING: 'battle.attackSlotMissing',
  WEAPON_MISMATCH: 'battle.attackMismatch',
  DATA_MISMATCH: 'battle.attackDataMismatch',
} as const;

export type AttackBlocker = keyof typeof attackMessages;

export function attackHint(battle: Battle, hasTargets: boolean) {
  if (!battle.tactics.canAct) return attackMessages.NOT_YOUR_TURN;
  if (battle.rulesVersion !== AP_BATTLE_VERSION && battle.acted) return attackMessages.ALREADY_ACTED;
  const blocker = battle.tactics.attackBlocker;
  // 기본 공격의 비용 부족은 서버가 별도로 허용한 검술까지 막지 않는다.
  if (blocker === BASIC_ATTACK_LOW_AP && hasTargets && !battle.tactics.attacks?.length && battle.tactics.skillActions?.some(
    currentSkillAction => LONGSWORD_SKILL_IDS.includes(currentSkillAction.skillId) && currentSkillAction.targets.length > 0
  )) return null;
  if (blocker) return Object.hasOwn(attackMessages, blocker) ? attackMessages[blocker] : attackMessages.DATA_MISMATCH;
  if (hasTargets) return null;
  return blocker === undefined ? attackMessages.NO_TARGET : attackMessages.DATA_MISMATCH;
}
