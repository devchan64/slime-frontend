import type {State} from '../client/types';

// 증서는 도시명만 확인하는 데 쓴다. 만료 여부나 납품 자격은 이름으로 판단하지 않는다.
export function journalReceiverName(me: State['me'] | undefined, receiver: {cityId:string; name:string}) {
  if (!me || me.openWorldOnly) return receiver.name;
  const city = me.citizenshipSummary?.records.find(record => record.cityId === receiver.cityId)?.cityName
    ?? me.travelerPermitSummary?.records.find(record => record.cityId === receiver.cityId)?.cityName;
  return city ? `${receiver.name} · ${city}` : receiver.name;
}
