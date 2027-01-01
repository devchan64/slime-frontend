import type {CityBuilding, State} from '../client/types';
import {RESIDENTIAL_FACILITY_KIND} from '../game/terrain/terrainContract';
import {FIELD_MODE} from '../client/travelContract';
const PARTY_FACILITY_SERVICE = {
  formation: 'formation',
  recruitment: 'recruitment',
} as const;

export const GUILD_FACILITY_KIND = 'guild';
// 현재 지도에서 실제로 이용할 길드가 하나로 정해질 때만 입구를 안내한다.
export function localGuildEntrance(buildings: CityBuilding[] | undefined) {
  const guilds = buildings?.filter(building => building.facilityKind === GUILD_FACILITY_KIND && building.facilityId);
  return guilds?.length === 1 ? guilds[0].entrance : undefined;
}

const WORKSHOP_KIND = 'workshop';

export function localWorkshopEntrance(map?: State['map']) {
  if (!map?.safeTown) return;
  const workshops = map.buildings?.filter(building => building.facilityKind === WORKSHOP_KIND && building.facilityId);
  if (workshops?.length !== 1) return;
  const point = workshops[0].entrance;
  if (point && Number.isSafeInteger(point.column) && Number.isSafeInteger(point.row) &&
      point.column >= 0 && point.column < map.columns && point.row >= 0 && point.row < map.rows) return point;
}

export const CITY_FACILITY_SERVICES = {
  [GUILD_FACILITY_KIND]: [
    [PARTY_FACILITY_SERVICE.formation, 'city.formation'], [PARTY_FACILITY_SERVICE.recruitment, 'city.recruitment'],
    ['citizenship', 'city.citizenship'], ['trade', 'city.materialSale'],
  ],
  bookshop: [['cards', 'cards.shop']],
  [WORKSHOP_KIND]: [['workshop', 'city.workshopServices']],
  market: [],
  inn: [],
} as const satisfies Record<Exclude<CityBuilding['facilityKind'], 'residence'>, readonly (readonly [string, string])[]>;

export function canUseFacilityServices(currentGameState: State) {
  return currentGameState.me.mode === FIELD_MODE && !currentGameState.me.battleId && !currentGameState.battle && !currentGameState.reservation;
}

export function canOpenFacilityService(currentServiceIdentifier: string, facilityInteractionAvailable: boolean) {
  return facilityInteractionAvailable || currentServiceIdentifier === PARTY_FACILITY_SERVICE.formation || currentServiceIdentifier === PARTY_FACILITY_SERVICE.recruitment;
}

export function hasFacilityServices(building: CityBuilding) {
  if (building.npcs?.length) return true;
  return building.facilityKind !== RESIDENTIAL_FACILITY_KIND
    && CITY_FACILITY_SERVICES[building.facilityKind].length > 0;
}
