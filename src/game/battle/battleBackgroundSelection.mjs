const GROVE_FIELD_MAP = 'grove';
export const DEPOT_PASSAGE_SCENE = 'CS-GARAM-SC0009';
const DEPOT_CORRIDOR_SCENE = 'CS-GARAM-SC0011';
export const DEFAULT_BATTLE_BACKGROUND = 'forest-clearing';
export const DEPOT_ROOM_KIND = Object.freeze({passage: 'passage', corridor: 'corridor'});

// 전장 후보가 바뀌어도 조우 지역의 풍경은 유지한다. 전용 이미지가 생기면 먼저 사용한다.
const SHARED_LANDSCAPES = new Map([
  ['whiteridge-pass', 'wind-hills'],
  ['windknot-road', 'wind-hills'],
  ['jaeul-road', 'wind-hills'],
  ['jaeul-sluice', 'crystal-cut'],
  ['basket-road', 'mill-ridge'],
  ['first-hearth', 'cinder-path'],
  ['moonstone-flat', 'dry-creek'],
  ['reed-knee', 'reed-crossing'],
  ['rope-bank', 'clover-bank'],
  ['stone-slope', 'broken-quarry'],
  ['upper-valley', GROVE_FIELD_MAP],
  ['white-ledge', 'wind-hills'],
]);

export function landscapeId(mapId) {
  return SHARED_LANDSCAPES.get(mapId) ?? mapId;
}

export function resolveBattleBackgroundId(mapId, availableIds) {
  const id = availableIds.has(mapId) ? mapId : landscapeId(mapId);
  return id === GROVE_FIELD_MAP || !availableIds.has(id) ? DEFAULT_BATTLE_BACKGROUND : id;
}

const SLUICE_STORAGE_SCENE = 'CS-GARAM-SC0261';
const SLUICE_STORAGE_FIELD = 'crystal-cut-field-4';
const WAREHOUSE_SCENE = 'CS-GARAM-SC0246';
const WAREHOUSE_GUARD_FIELD = 'dry-creek-field-3';

export function depotRoom(sceneId, fieldId) {
  if (sceneId === SLUICE_STORAGE_SCENE && fieldId === SLUICE_STORAGE_FIELD) return DEPOT_ROOM_KIND.corridor;
  // 보관실 밖 측면 전투는 같은 장면에서 다른 전장을 사용한다.
  if (sceneId === WAREHOUSE_SCENE && fieldId === WAREHOUSE_GUARD_FIELD) return DEPOT_ROOM_KIND.passage;
  if (sceneId === DEPOT_PASSAGE_SCENE) return DEPOT_ROOM_KIND.passage;
  if (sceneId === DEPOT_CORRIDOR_SCENE) return DEPOT_ROOM_KIND.corridor;
  return null;
}

const SLOPE_SCENES = new Set(['CS-GARAM-SC0245', 'CS-GARAM-SC0248']);
const SLOPE_FIELD = 'dry-creek-field-5';
const SLOPE_TEXTURE = 'dry-creek-slope-main';
const LOWER_CORRIDOR_SCENE = 'CS-GARAM-SC0229';
const LOWER_CORRIDOR_FIELD = 'broken-quarry-field-7';
const LOWER_CORRIDOR_TEXTURE = 'quarry-maintenance-corridor-main';

// 같은 장면의 상부 분기와 기존 저장 전투는 지역 배경을 유지한다.
export function storyActionBackground(sceneId, fieldId) {
  if (SLOPE_SCENES.has(sceneId) && fieldId === SLOPE_FIELD) return SLOPE_TEXTURE;
  if (sceneId === LOWER_CORRIDOR_SCENE && fieldId === LOWER_CORRIDOR_FIELD) {
    return LOWER_CORRIDOR_TEXTURE;
  }
  return null;
}
