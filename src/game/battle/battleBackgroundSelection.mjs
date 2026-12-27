const GROVE_FIELD_MAP = 'grove';
export const DEPOT_PASSAGE_SCENE = 'CS-GARAM-SC0009';
const DEPOT_CORRIDOR_SCENE = 'CS-GARAM-SC0011';
export const DEFAULT_BATTLE_BACKGROUND = 'forest-clearing';
export const DEPOT_ROOM_KIND = Object.freeze({passage: 'passage', corridor: 'corridor'});

/** 필드 배경이 없거나 푸른 숲이면 공통 기본 숲 배경을 사용한다. */
export function resolveBattleBackgroundId(mapId,availableIds){
  return mapId===GROVE_FIELD_MAP||!availableIds.has(mapId)?DEFAULT_BATTLE_BACKGROUND:mapId;
}

export function depotRoom(sceneId) {
  if (sceneId === DEPOT_PASSAGE_SCENE) return DEPOT_ROOM_KIND.passage;
  if (sceneId === DEPOT_CORRIDOR_SCENE) return DEPOT_ROOM_KIND.corridor;
  return null;
}
