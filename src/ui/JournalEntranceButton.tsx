import type {Position, State} from '../client/types';
import {useTranslation} from '../i18n';
import {CITY_FACILITY_SERVICES} from './cityFacilityServices';

type Recipient = {cityId:string; facilityId:string} & ({id:string} | {npcId:string});
export type ShowDestinationCity = (cityId: string, trigger: HTMLButtonElement) => void;
export type EntrancePreview = (entrance:Position) => void;

// 도시·시설·NPC가 모두 일치하는 단일 입구만 선택한다. 이동과 납품은 별도 조작이다.
function localDeliveryBuilding(map: State['map'] | undefined, receiver: Recipient) {
  if (!map?.safeTown || receiver.cityId !== map.id || !receiver.facilityId) return null;
  const npcId = 'npcId' in receiver ? receiver.npcId : receiver.id;
  const matches = map.buildings?.filter(building => building.npcs?.some(npc => npc.id === npcId));
  if (matches?.length !== 1 || matches[0].facilityId !== receiver.facilityId) return null;
  const {entrance} = matches[0];
  if (!entrance || !Number.isSafeInteger(entrance.column) || !Number.isSafeInteger(entrance.row) ||
      entrance.column < 0 || entrance.row < 0 || entrance.column >= map.columns || entrance.row >= map.rows) return null;
  return matches[0];
}

export function JournalEntranceButton({map, position, receiver, disabled, preview, onShowDestinationCity}: {
  map?: State['map']; position?: Position; receiver: Recipient; disabled: boolean; preview?: EntrancePreview;
  onShowDestinationCity?: ShowDestinationCity;
}) {
  const {t, locale} = useTranslation();
  const building = localDeliveryBuilding(map, receiver);
  if (!preview || !building) {
    return onShowDestinationCity ? <button type="button" class="secondary compact" disabled={disabled}
      onClick={event => onShowDestinationCity(receiver.cityId, event.currentTarget)}>{t('journal.showDestination')}</button> : null;
  }
  const {entrance, facilityKind, name} = building;
  const label = locale === 'en' && Object.hasOwn(CITY_FACILITY_SERVICES, facilityKind)
    ? t(`city.${facilityKind as keyof typeof CITY_FACILITY_SERVICES}`) : name;
  const atEntrance = position?.column === entrance.column && position.row === entrance.row;
  return <button type="button" class="secondary compact" disabled={disabled} onClick={() => preview(entrance)}>
    {t(atEntrance ? 'city.viewCurrentFacility' : 'city.showFacilityEntrance', {name:label})}
  </button>;
}
