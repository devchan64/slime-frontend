import type {Battle} from './types';

// 서버가 보낸 동작 ID는 그대로 돌려보내고, 구형 응답도 동일한 공격 메뉴로 분류한다.
export const LONGSWORD_SKILL_IDS = ['longsword_technique', 'two_handed_swordsmanship'];

// 서버의 무기·레벨·AP 검증을 통과한 후보만 사용한다. 기본 공격과 롱소드 검술의 사거리는 다를 수 있다.
export function battleAttackOptions(currentBattleState: Battle) {
  const currentBattleTactics = currentBattleState.tactics;
  const basicAttackOption = {actionId:null, name:null, apCost:currentBattleTactics.attacks[0]?.apCost,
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
  const availableAttackOptions = battleAttackOptions(currentBattleState);
  return availableAttackOptions.find(currentAttackOption => currentAttackOption.actionId === selectedAttackId && currentAttackOption.targets.length)
    ?? availableAttackOptions.find(currentAttackOption => currentAttackOption.targets.length)
    ?? availableAttackOptions[0] ?? {actionId:null,name:null,targets:[]};
}

const attackMessages = {
  NOT_YOUR_TURN: 'battle.attackWait',
  ALREADY_ACTED: 'battle.attackUsed',
  INSUFFICIENT_AP: 'battle.attackLowAp',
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
  if (battle.rulesVersion !== '1.4.0' && battle.acted) return attackMessages.ALREADY_ACTED;
  const blocker = battle.tactics.attackBlocker;
  if (blocker) return Object.hasOwn(attackMessages, blocker) ? attackMessages[blocker] : attackMessages.DATA_MISMATCH;
  if (hasTargets) return null;
  return blocker === undefined ? attackMessages.NO_TARGET : attackMessages.DATA_MISMATCH;
}
