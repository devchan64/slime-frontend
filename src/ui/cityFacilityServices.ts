import {workshopCitizenshipNotice} from '../client/workshop';
import {hasLocalCitizenship} from '../client/citizenship-summary-validation.mjs';
import type {CityBuilding, State} from '../client/types';
import {RESIDENTIAL_FACILITY_KIND} from '../game/terrain/terrainContract';
import {FIELD_MODE} from '../client/travelContract';
export const GUILD_SERVICE = {
  formation: 'formation',
  recruitment: 'recruitment',
  citizenship: 'citizenship',
} as const;

export const GUILD_FACILITY_KIND = 'guild';
// 현재 지도에서 실제로 이용할 길드가 하나로 정해질 때만 입구를 안내한다.
export function localGuildEntrance(buildings: CityBuilding[] | undefined) {
  const guilds = buildings?.filter(building => building.facilityKind === GUILD_FACILITY_KIND && building.facilityId);
  return guilds?.length === 1 ? guilds[0].entrance : undefined;
}

const BOOKSHOP_KIND = 'bookshop';
export const WORKSHOP_KIND = 'workshop';

export function localWorkshopEntrance(map?: State['map']) {
  return singleFacilityEntrance(map, WORKSHOP_KIND);
}

// 서점의 카드 목록만 시민권을 요구한다. 보관함과 NPC 대화는 계속 이용할 수 있다.
export function bookshopNeedsCitizenship(state: State, building?: CityBuilding) {
  if (building && (building.facilityKind !== BOOKSHOP_KIND || !building.facilityId)) return false;
  return !!(state.map.safeTown && state.map.id && state.me.citizenshipSummary &&
    Number.isFinite(state.serverTime) &&
    !hasLocalCitizenship(state.me.citizenshipSummary, state.map.id, state.serverTime));
}

export function localBookshopEntrance(map?: State['map']) {
  return singleFacilityEntrance(map, BOOKSHOP_KIND);
}

function singleFacilityEntrance(map: State['map'] | undefined, kind: typeof WORKSHOP_KIND | typeof BOOKSHOP_KIND) {
  if (!map?.safeTown) return;
  const facilities = map.buildings?.filter(building => building.facilityKind === kind && building.facilityId);
  if (facilities?.length !== 1) return;
  const point = facilities[0].entrance;
  if (point && Number.isSafeInteger(point.column) && Number.isSafeInteger(point.row) &&
      point.column >= 0 && point.column < map.columns && point.row >= 0 && point.row < map.rows) return point;
}

export const CITY_FACILITY_SERVICES = {
  [GUILD_FACILITY_KIND]: [
    [GUILD_SERVICE.formation, 'city.formation'], [GUILD_SERVICE.recruitment, 'city.recruitment'],
    [GUILD_SERVICE.citizenship, 'city.citizenship'], ['trade', 'city.materialSale'],
  ],
  [BOOKSHOP_KIND]: [['cards', 'cards.shop']],
  [WORKSHOP_KIND]: [['workshop', 'city.workshopServices']],
  market: [],
  inn: [],
} as const satisfies Record<Exclude<CityBuilding['facilityKind'], 'residence'>, readonly (readonly [string, string])[]>;

export function canUseFacilityServices(currentGameState: State) {
  return currentGameState.me.mode === FIELD_MODE && !currentGameState.me.battleId && !currentGameState.battle && !currentGameState.reservation;
}

export function canOpenFacilityService(currentServiceIdentifier: string, facilityInteractionAvailable: boolean) {
  return facilityInteractionAvailable || currentServiceIdentifier === GUILD_SERVICE.formation || currentServiceIdentifier === GUILD_SERVICE.recruitment;
}

export function hasFacilityServices(building: CityBuilding) {
  if (building.npcs?.length) return true;
  return building.facilityKind !== RESIDENTIAL_FACILITY_KIND
    && CITY_FACILITY_SERVICES[building.facilityKind].length > 0;
}

// 새 계약만 제한된다. 기존 계약을 찾으러 가는 이동은 그대로 허용한다.
export function facilityApproachHelp(state:State, building:CityBuilding) {
  if (!hasFacilityServices(building)) return 'city.noServices';
  if (bookshopNeedsCitizenship(state, building)) return 'city.bookshopEntryRequirement';
  if (state.map.safeTown && building.facilityId && building.facilityKind === WORKSHOP_KIND &&
      workshopCitizenshipNotice(state, false)?.showGuild) return 'city.workshopEntryRequirement';
  return undefined;
}

// 첫 화면이 시민권으로 잠긴 파티 편성일 때만 가격 조회로 안내한다.
export function initialFacilityService(entries: readonly {serviceIdentifier:string; serviceAvailable:boolean}[], citizen:boolean) {
  const first = entries[0]?.serviceIdentifier;
  if (citizen || first !== GUILD_SERVICE.formation) return first;
  return entries.find(entry => entry.serviceIdentifier === GUILD_SERVICE.citizenship &&
    entry.serviceAvailable)?.serviceIdentifier ?? first;
}
