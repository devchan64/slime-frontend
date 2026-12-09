import type {CityBuilding, State} from '../client/types';

export const CITY_FACILITY_SERVICES = {
  guild: [
    ['formation', 'city.formation'], ['recruitment', 'city.recruitment'],
    ['citizenship', 'city.citizenship'], ['trade', 'city.materialSale'],
  ],
  bookshop: [['cards', 'cards.shop']],
  workshop: [['workshop', 'city.workshopServices']],
  market: [],
  inn: [],
} as const satisfies Record<Exclude<CityBuilding['facilityKind'], 'residence'>, readonly (readonly [string, string])[]>;

export function canUseFacilityServices(currentGameState: State) {
  return currentGameState.me.mode === 'FIELD' && !currentGameState.me.battleId && !currentGameState.battle && !currentGameState.reservation;
}

export function canOpenFacilityService(currentServiceIdentifier: string, facilityInteractionAvailable: boolean) {
  return facilityInteractionAvailable || currentServiceIdentifier === 'formation' || currentServiceIdentifier === 'recruitment';
}
