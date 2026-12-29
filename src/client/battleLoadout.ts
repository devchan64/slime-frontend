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
