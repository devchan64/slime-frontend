export const GUILD_RECRUITMENT_PATH = '/v1/game/guild-recruitments';
const GUILD_FACILITY_PREFIX = '/v1/game/guilds/';
const GUILD_REGISTRATION_SUFFIX = '/registration';

export function guildRegistrationPath(currentFacilityIdentifier) {
  return GUILD_FACILITY_PREFIX + encodeURIComponent(currentFacilityIdentifier) + GUILD_REGISTRATION_SUFFIX;
}

// 변경 직후에는 영수증보다 오래된 목록으로 등록 여부를 되돌리지 않는다.
export function parseGuildRecruitmentPage(currentResponseValue, minimumPlayerVersion = 0){
  if(!currentResponseValue||!Number.isSafeInteger(currentResponseValue.playerVersion)||currentResponseValue.playerVersion<minimumPlayerVersion||!Array.isArray(currentResponseValue.entries))
    throw new Error('모집 후보 등록 응답 형식이 올바르지 않습니다.');
  const currentCityIdentifiers=new Set();
  for(const currentRegistrationEntry of currentResponseValue.entries){
    if(!currentRegistrationEntry||typeof currentRegistrationEntry.cityId!=='string'||!currentRegistrationEntry.cityId.trim()||currentCityIdentifiers.has(currentRegistrationEntry.cityId)
      ||!Number.isFinite(currentRegistrationEntry.registeredAt)||currentRegistrationEntry.registeredAt<0
      ||!Number.isFinite(new Date(currentRegistrationEntry.registeredAt*1000).getTime()))throw new Error('모집 후보 등록 항목이 올바르지 않습니다.');
    currentCityIdentifiers.add(currentRegistrationEntry.cityId);
  }
  return currentResponseValue;
}
export function validateGuildRegistrationResult(currentResponseValue,currentCityIdentifier,currentRegistrationEnabled){
  if(!currentResponseValue||currentResponseValue.cityId!==currentCityIdentifier||currentResponseValue.registered!==currentRegistrationEnabled
    ||!Number.isSafeInteger(currentResponseValue.playerVersion)||currentResponseValue.playerVersion<0)throw new Error('모집 후보 변경 응답이 요청과 다릅니다.');
}
