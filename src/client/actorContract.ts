// 전투 기록의 외형과 시트 ID가 다른 몬스터는 monsterProfiles에서 체급에 따라 선택한다.
export const ACTOR_APPEARANCE_ID = {
  human: 'human', restingHuman: 'human-rest', player: 'player', slime: 'slime',
  beast: 'beast', beastElder: 'beast-elder', ashFox: 'ash-fox',
  mossTurtle: 'moss-turtle', orchardMossTurtle: 'orchard-moss-turtle',
} as const;

export const GUILD_NOVICE_ROLE = 'guildNovice';
export const BATTLE_UNIT_SIDE = {ally: 'ally', enemy: 'enemy'} as const;

export function usesHumanRestSheet(currentActorKind: string) {
  return currentActorKind === ACTOR_APPEARANCE_ID.human || currentActorKind === ACTOR_APPEARANCE_ID.restingHuman;
}
