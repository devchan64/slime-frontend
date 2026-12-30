import {LONGSWORD_SKILL_IDS} from './battleAttacks';
import type {State} from './types';

type PlayerLoadout = Pick<State['me'], 'skills' | 'skillDefinitions' | 'battleSkillLoadout' | 'battleActionLoadout' | 'availableBattleActionIds'>;

// 이전 저장본은 습득한 스킬 순서로 펼치고, 명시적으로 해제한 빈 목록은 그대로 둔다.
export function battleLoadout(player: PlayerLoadout) {
  const eligible = player.availableBattleActionIds && new Set(player.availableBattleActionIds);
  const choices = Object.values(player.skillDefinitions ?? {}).flatMap(skill =>
    (skill.actions ?? []).filter(action =>
      (player.skills[skill.id] ?? 0) >= action.requiredLevel && (!eligible || eligible.has(action.actionId)))
      .map(action => ({...action, skillId: skill.id})));
  const byId = new Map(choices.map(action => [action.actionId, action]));
  const selected = player.battleActionLoadout ?? (player.battleSkillLoadout ?? []).flatMap(skillId =>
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
