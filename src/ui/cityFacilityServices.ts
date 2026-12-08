import type {CityBuilding} from '../client/types';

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
