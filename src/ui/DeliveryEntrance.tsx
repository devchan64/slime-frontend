import {deliveryPlace} from '../client/delivery-place.mjs';
import {useTranslation} from '../i18n';
import {CITY_FACILITY_SERVICES} from './cityFacilityServices';

export function DeliveryEntrance({map,receiver}:{map:Parameters<typeof deliveryPlace>[0];receiver:Parameters<typeof deliveryPlace>[1]}) {
  const {t,locale}=useTranslation();
  const place=deliveryPlace(map,receiver);
  if(!place)return null;
  const city=map?.nameTranslations?.[locale] || place.city;
  const name=locale==='en' && Object.hasOwn(CITY_FACILITY_SERVICES,place.kind)
    ? t(`city.${place.kind as keyof typeof CITY_FACILITY_SERVICES}`) : place.name;
  return <p>{city} · {t('city.guideEntrance',{name,column:place.column,row:place.row})}{receiver.cityId ? '' : ' · '+place.npc}</p>;
}
