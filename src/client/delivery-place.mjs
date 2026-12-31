// 현재 지도의 단일 NPC 배치와 응답이 일치할 때만 입구를 안내한다.
export function deliveryPlace(map, receiver) {
  const id = receiver?.npcId ?? receiver?.id;
  if (!map?.id || !id || !Array.isArray(map.buildings) ||
      (receiver.cityId !== undefined && receiver.cityId !== map.id)) return;
  const matches = map.buildings.filter(building =>
    Array.isArray(building?.npcs) && building.npcs.some(npc => npc?.id === id));
  if (matches.length !== 1) return;
  const building = matches[0];
  if (!building.facilityId || (receiver.facilityId !== undefined && receiver.facilityId !== building.facilityId)) return;
  const {column, row} = building.entrance ?? {};
  if (![column,row].every(value => Number.isSafeInteger(value) && value >= 0) ||
      column >= map.columns || row >= map.rows) return;
  const clean = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').trim() : '';
  const name = clean(building.name);
  const city = clean(map.nameTranslations?.ko) || clean(map.name);
  const npc = clean(building.npcs.find(item => item?.id === id).name);
  if (name && city && npc) return {name, city, npc, kind:building.facilityKind, column, row};
}

export function deliveryLabel(map, receiver) {
  const place = deliveryPlace(map, receiver);
  return place && place.city+' · '+place.name+' 입구 ('+place.column+','+place.row+') · '+place.npc;
}
