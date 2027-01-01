import type { CityBuilding, State } from './types';
export type MapNameTranslations = Record<'ko' | 'en', string>;

export function localizedMapName(original: string, translations: MapNameTranslations | undefined, locale: 'ko' | 'en'): string {
  if (translations === undefined) return original; // 이전 v1 원문 계약
  if (!translations || typeof translations !== 'object' || Object.keys(translations).sort().join() !== 'en,ko'
      || Object.values(translations).some(value => typeof value !== 'string' || !value.trim()))
    throw new Error('맵 이름에는 유효한 한국어·영어 번역이 필요합니다.');
  return translations[locale];
}

// 이전 지도 응답에는 시설·주민의 번역이 없다. 알려진 고유명만 ID로 연결한다.
const CITY_RESIDENT_NAMES = new Map([
  ['reedhaven-steward','Daon'], ['reedhaven-archivist','Seorin'],
  ['iseulon-registrar','Rine'], ['iseulon-grocer','Mora'],
  ['stonewarm-smith','Bruno'], ['stonewarm-factor','Roen'],
]);
const CITY_BUILDING_NAMES = new Map([
  ['starwell-bookshop','Observation Archive'], ['waterknot-market','Bazaar'],
  ['potpass-market','Basket Market'], ['saltford-salt-warehouse','Salt Warehouse'],
  ['grainstead-communal-granary','Communal Granary'],
]);

export function localizedCityResident(id:string, original:string, locale:'ko'|'en') {
  return locale === 'en' ? CITY_RESIDENT_NAMES.get(id) ?? original : original;
}

function englishCityBuilding(building:CityBuilding, mapId:string, translate:(key:string)=>string):CityBuilding {
  const categoryName = building.id === mapId + '-' + building.facilityKind
    ? translate('city.' + building.facilityKind) : building.name;
  return {...building, name:CITY_BUILDING_NAMES.get(building.id) ?? categoryName,
    ...(building.npcs && {npcs:building.npcs.map(npc=>({...npc,name:localizedCityResident(npc.id,npc.name,'en')}))})};
}

/** 표시용 복사본만 변환한다. 서버 상태·좌표·연결 ID는 유지한다. */
export function localizedFieldMap(map: State['map'], locale: 'ko' | 'en', translate?:(key:string)=>string): State['map'] {
  return {...map, name: localizedMapName(map.name, map.nameTranslations, locale),
    ...(locale === 'en' && translate && map.buildings &&
      {buildings:map.buildings.map(building=>englishCityBuilding(building,map.id,translate))}),
    connections: map.connections.map(gate => ({...gate,
      targetName: localizedMapName(gate.targetName ?? gate.target, gate.targetNameTranslations, locale)}))};
}
