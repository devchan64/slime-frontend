import {PLAYER_GAME_MODE} from './gameContract';
import type {State} from './types';

export const FIELD_TARGET_PREFIX = {
  monster: 'monster:', member: 'member:', building: 'building:', connection: 'connection:',
} as const;
export const MONSTER_COOLDOWN_STATE = 'COOLDOWN';
export const MONSTER_AVAILABLE_STATE = 'AVAILABLE';
export const PASSIVE_MONSTER_DISPOSITION = 'PASSIVE';
export const AGGRESSIVE_MONSTER_DISPOSITION = 'AGGRESSIVE';

// 장면의 이동 키와 선택 후보 ID는 같은 대상을 가리킨다. 이름이나 좌표가 같아도 ID로 구분한다.
export function readFieldPickTargets(currentGameState: State, monsterName: (monster: State["monsters"][number]) => string) {
  return [
    ...currentGameState.monsters.filter(currentFieldMonster => currentFieldMonster.state !== MONSTER_COOLDOWN_STATE)
      .map(currentFieldMonster => ({
        id: FIELD_TARGET_PREFIX.monster + currentFieldMonster.id,
        name: monsterName(currentFieldMonster),
        position: currentFieldMonster.position,
      })),
    ...currentGameState.members.filter(currentFieldMember => currentFieldMember.mode !== PLAYER_GAME_MODE.inBattle)
      .map(currentFieldMember => ({
        id: FIELD_TARGET_PREFIX.member + currentFieldMember.id,
        name: currentFieldMember.name, position: currentFieldMember.position,
      })),
    ...(currentGameState.map.buildings ?? []).map(currentCityBuilding => ({
      id: FIELD_TARGET_PREFIX.building + currentCityBuilding.id,
      name: currentCityBuilding.name, position: currentCityBuilding.entrance,
    })),
  ];
}

export const MONSTER_RESERVED_STATE = 'RESERVED';
export const MONSTER_ENGAGED_STATE = 'ENGAGED';
