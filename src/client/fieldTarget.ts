import {PLAYER_GAME_MODE} from './gameContract';
import type {State} from './types';

export const FIELD_TARGET_PREFIX = {
  monster: 'monster:', member: 'member:', building: 'building:', connection: 'connection:',
} as const;
export const MONSTER_COOLDOWN_STATE = 'COOLDOWN';
export {MONSTER_AVAILABLE_STATE} from './scout-receipt.mjs';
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

type NamedFieldTarget = {id: string; name: string; position: {column: number; row: number}};

// 출구가 포함된 명시적인 두 후보만 처리한다. 일반 시설과 배우 목록은 건드리지 않는다.
export function cityOverlapPair(currentGameState:State, pickedTargetIds:readonly string[], resolveFacilityName:(currentFacilityKind:string)=>string,
  resolveExitName:(currentCityExit:State['map']['connections'][number])=>string): NamedFieldTarget[] | undefined {
  if (pickedTargetIds.length !== 2 || !pickedTargetIds.some(currentTargetId=>currentTargetId.startsWith(FIELD_TARGET_PREFIX.connection)) ||
      !pickedTargetIds.some(currentTargetId=>currentTargetId.startsWith(FIELD_TARGET_PREFIX.building))) return;
  if (!currentGameState.map.safeTown || currentGameState.battle) return [];
  const currentCityBuilding = currentGameState.map.buildings?.find(currentBuildingRecord=>pickedTargetIds.includes(FIELD_TARGET_PREFIX.building+currentBuildingRecord.id));
  const currentCityExit = currentGameState.map.connections.find(currentExitRecord=>pickedTargetIds.includes(FIELD_TARGET_PREFIX.connection+currentExitRecord.id));
  if (!currentCityBuilding || !currentCityExit) return [];
  return [
    {id:FIELD_TARGET_PREFIX.building+currentCityBuilding.id, name:resolveFacilityName(currentCityBuilding.facilityKind), position:currentCityBuilding.entrance},
    {id:FIELD_TARGET_PREFIX.connection+currentCityExit.id, name:resolveExitName(currentCityExit), position:{column:currentCityExit.column,row:currentCityExit.row}},
  ];
}

export function sharedMonsterCoordinates(target: NamedFieldTarget, candidates: readonly NamedFieldTarget[]) {
  const sharedName = target.id.startsWith(FIELD_TARGET_PREFIX.monster) && candidates.some(other =>
    other.id !== target.id && other.id.startsWith(FIELD_TARGET_PREFIX.monster) && other.name === target.name);
  return sharedName ? `(${target.position.column}, ${target.position.row})` : '';
}

export function fieldPickButtonLabel(target: NamedFieldTarget, candidates: readonly NamedFieldTarget[]) {
  if (candidates.length===2 && candidates.some(currentPickTarget=>currentPickTarget.id.startsWith(FIELD_TARGET_PREFIX.connection)) &&
      candidates.some(currentPickTarget=>currentPickTarget.id.startsWith(FIELD_TARGET_PREFIX.building))) {
    return target.name + ' · (' + target.position.column + ', ' + target.position.row + ')';
  }
  const coordinates = sharedMonsterCoordinates(target, candidates);
  if (!coordinates) return target.name;
  // 같은 칸에 겹친 동명 개체만 현재 목록 순번으로 구별한다. 선택에는 원래 ID를 쓴다.
  const sameCell = candidates.filter(other => other.id.startsWith(FIELD_TARGET_PREFIX.monster)
    && other.name === target.name && other.position.column === target.position.column
    && other.position.row === target.position.row);
  const ordinal = sameCell.length > 1 ? ` #${sameCell.findIndex(other => other.id === target.id) + 1}` : '';
  return `${target.name} · ${coordinates}${ordinal}`;
}
