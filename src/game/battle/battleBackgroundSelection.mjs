/** 필드 배경이 없거나 푸른 숲이면 공통 기본 숲 배경을 사용한다. */
export function resolveBattleBackgroundId(mapId,availableIds){
  return mapId==='grove'||!availableIds.has(mapId)?'forest-clearing':mapId;
}

export function depotRoom(sceneId) {
  if (sceneId === 'CS-GARAM-SC0009') return 'passage';
  if (sceneId === 'CS-GARAM-SC0011') return 'corridor';
  return null;
}
