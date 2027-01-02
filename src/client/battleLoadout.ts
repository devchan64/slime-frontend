import {ATTACK_SKILL_ID} from "./gameContract";
import {LONGSWORD_SKILL_IDS} from './battleAttacks';
import type {State} from './types';

type PlayerLoadout = Pick<State['me'], 'skills' | 'skillDefinitions' | 'battleSkillLoadout' | 'battleActionLoadout' | 'availableBattleActionIds' | 'learnedActionIds' | 'inheritedBattleActionIds'>;

// 이전 저장본은 습득한 지식 순서로 펼치고, 명시적으로 해제한 빈 목록은 그대로 둔다.
export function battleLoadout(player: PlayerLoadout) {
  const eligible = player.availableBattleActionIds && new Set(player.availableBattleActionIds);
  const learned = player.learnedActionIds && new Set(player.learnedActionIds);
  const choices = Object.values(player.skillDefinitions ?? {}).flatMap(skill =>
    (skill.actions ?? []).filter(action =>
      (!learned || learned.has(action.actionId)) && action.actionId !== ATTACK_SKILL_ID.physicalGuard &&
      (player.skills[skill.id] ?? 0) >= action.requiredLevel && (!eligible || eligible.has(action.actionId)))
      .map(action => ({...action, skillId: skill.id})));
  const byId = new Map(choices.map(action => [action.actionId, action]));
  const selected = player.battleActionLoadout ?? player.inheritedBattleActionIds ?? (player.battleSkillLoadout ?? []).flatMap(skillId =>
    choices.filter(action => action.skillId === skillId).map(action => action.actionId));
  const equipped = selected.flatMap(id => {
    const action = byId.get(id);
    return action ? [action] : [];
  });
  return {choices, selected, equipped, byId};
}

// 편집 중인 슬롯을 기준으로 표시한다. 무기 교체 시에도 저장된 액션은 유지된다.
export function hasLongswordAction(selected: string[], byId: ReadonlyMap<string, {skillId: string}>) {
  return selected.some(id => {
    const action = byId.get(id);
    return action && LONGSWORD_SKILL_IDS.includes(action.skillId);
  });
}

// 미습득 동작은 슬롯 후보에 없다. 따라서 복기 표시는 서버가 준 전체 동작 정의에서 찾는다.
export function battleReviewGroups(me: Pick<State['me'], 'skillDefinitions' | 'battleLearningChoices' | 'learnedActionIds'>) {
  const definitions = Object.values(me.skillDefinitions ?? {}).flatMap(skill => skill.actions ?? []);
  const byId = new Map(definitions.map(action => [action.actionId, action]));
  return (me.battleLearningChoices ?? []).flatMap(({battleId, actionIds}) => {
    const actions = actionIds.flatMap(id => {
      const action = byId.get(id);
      return action && !me.learnedActionIds?.includes(id) ? [action] : [];
    });
    return actions.length ? [{battleId, actions}] : [];
  });
}

// 전투 중에는 사본의 명시적 빈 편성도 보존한다. 구 서버 응답만 캐릭터 기록으로 보완한다.
export function battleSlots(snapshot: string[] | undefined, playerSlots: string[] | undefined) {
  return snapshot ?? playerSlots;
}

type LearningState = Pick<State['me'], 'learnedActionIds' | 'availableBattleActionIds' |
  'actionLearningShortfalls' | 'knowledgeReadOnly'>;

export function actionProgress(me: LearningState, selected: readonly string[], id: string, meetsLevel: boolean) {
  if (!me.learnedActionIds || id === ATTACK_SKILL_ID.physicalGuard) {
    return meetsLevel ? 'player.actionUnlocked' : 'player.actionUnlockLevel';
  }
  if (me.learnedActionIds.includes(id)) {
    if (me.availableBattleActionIds && !me.availableBattleActionIds.includes(id)) return 'player.actionNotAvailable';
    return selected.includes(id) ? 'player.actionSlotted' : 'player.actionUnslotted';
  }
  if (me.knowledgeReadOnly) return 'player.learningOnHold';
  if (!meetsLevel) return 'player.needsKnowledge';
  if (Object.keys(me.actionLearningShortfalls?.[id] ?? {}).length) return 'player.needsPrerequisites';
  return 'player.needsLesson';
}

// 장착한 동작만 슬롯 순으로 앞에 두고 나머지는 기존 목록 순서를 유지한다.
export function orderedActionChoices<T extends {actionId:string}>(choices:T[], selected:string[]) {
  const slots = new Map(selected.map((id,index) => [id,index]));
  return [...choices].sort((a,b) =>
    (slots.get(a.actionId) ?? selected.length) - (slots.get(b.actionId) ?? selected.length));
}

export function needsSwordNotice(me: Pick<State['me'],'longswordEquipped'>, selected:string[],
  byId:ReadonlyMap<string,{skillId:string}>) {
  return me.longswordEquipped !== true && hasLongswordAction(selected,byId);
}
