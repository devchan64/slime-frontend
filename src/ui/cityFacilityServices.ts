import type {CityBuilding, State} from '../client/types';
import {RESIDENTIAL_FACILITY_KIND} from '../game/terrain/terrainContract';
import {FIELD_MODE} from '../client/travelContract';
const PARTY_FACILITY_SERVICE = {
  formation: 'formation',
  recruitment: 'recruitment',
} as const;

export const GUILD_FACILITY_KIND = 'guild';
export const CITY_FACILITY_SERVICES = {
  [GUILD_FACILITY_KIND]: [
    [PARTY_FACILITY_SERVICE.formation, 'city.formation'], [PARTY_FACILITY_SERVICE.recruitment, 'city.recruitment'],
    ['citizenship', 'city.citizenship'], ['trade', 'city.materialSale'],
  ],
  bookshop: [['cards', 'cards.shop']],
  workshop: [['workshop', 'city.workshopServices']],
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
