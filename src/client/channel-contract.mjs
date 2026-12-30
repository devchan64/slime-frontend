export const CHANNEL_LIST_PATH = '/v1/channels';
export const CHANNEL_JOIN_PATH = '/v1/channels/joins';
export const CHANNEL_LIST_STATUS = {open: 'OPEN', draining: 'DRAINING', closed: 'CLOSED'};
export const CHANNEL_ADDRESS_INPUT_PATTERN = /^([A-Za-z]+)([0-9]+)$/;
const CHANNEL_IDENTIFIER_INPUT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const WORLD_SCOPE_PART = /^[\p{L}\p{N}-]+$/u;
const WORLD_CHANNEL_TAG = 'ow';

export function worldChannelPrefix(id) {
  if (typeof id!=='string' || id.length>CHANNEL_TEXT_MAX_LENGTH) return null;
  const [tag,world,season,channel,...extra]=id.split(':');
  if (tag!==WORLD_CHANNEL_TAG || extra.length || !channel || !CHANNEL_IDENTIFIER_INPUT_PATTERN.test(channel)) return null;
  if (![world,season].every(part=>WORLD_SCOPE_PART.test(part) && part.replaceAll('-',''))) return null;
  return [tag,world,season,''].join(':');
}

export const CHANNEL_TEXT_MAX_LENGTH = 100;
const CHANNEL_LIST_REQUIRED_FIELDS = ['id','address','mapDefinitionId','status'];
const CHANNEL_POPULATION_FIELD_NAMES = ['onlineUsers','reservedSeats','capacity'];

export function normalizeChannelAddressInput(currentAddressInput) {
  const currentAddressMatch=typeof currentAddressInput==='string' && CHANNEL_ADDRESS_INPUT_PATTERN.exec(currentAddressInput);
  if(!currentAddressMatch || currentAddressMatch[0]!==currentAddressInput || currentAddressInput.length>CHANNEL_TEXT_MAX_LENGTH)
    throw new Error('채널 주소는 a1, aa22처럼 영문 열과 양의 정수 행으로 입력하세요.');
  const currentRowDigits=currentAddressMatch[2].replace(/^0+/,'');
  if(!currentRowDigits)throw new Error('채널 주소의 행 번호는 1 이상이어야 합니다.');
  return currentAddressMatch[1].toLowerCase()+currentRowDigits;
}

export function validateChannelIdentifierInput(currentIdentifierInput) {
  if(typeof currentIdentifierInput!=='string' || !currentIdentifierInput || currentIdentifierInput.length>CHANNEL_TEXT_MAX_LENGTH
    || (CHANNEL_IDENTIFIER_INPUT_PATTERN.exec(currentIdentifierInput)?.[0]!==currentIdentifierInput
      && !worldChannelPrefix(currentIdentifierInput)))
    throw new Error('채널 ID 형식이 올바르지 않습니다.');
  return currentIdentifierInput;
}

// 일반 상태 갱신 중에도 목록은 유효하다. 같은 맵에서 위치 채널이 달라지면 이전 조회를 버린다.
export function channelListingContext(currentGameState) {
  if (!currentGameState) return null;
  return JSON.stringify([currentGameState.me.id, currentGameState.generation, currentGameState.epoch,
    currentGameState.map?.id, currentGameState.location?.id]);
}

function validateChannelPopulation(currentChannelEntry) {
  const receivedPopulationFields = CHANNEL_POPULATION_FIELD_NAMES.filter(currentFieldName => currentFieldName in currentChannelEntry);
  // 직전 v1 목록은 인원 정보를 생략한다. 0명인 채널과 구별한다.
  if (!receivedPopulationFields.length) return;
  if (receivedPopulationFields.length !== CHANNEL_POPULATION_FIELD_NAMES.length
    || receivedPopulationFields.some(currentFieldName => !Number.isSafeInteger(currentChannelEntry[currentFieldName])
      || currentChannelEntry[currentFieldName] < 0)
    || currentChannelEntry.capacity < 2 || currentChannelEntry.onlineUsers > currentChannelEntry.reservedSeats) {
    throw new Error('채널 인원 응답이 올바르지 않습니다.');
  }
}

export function validateChannelListing(currentListingResponse) {
  if (!Array.isArray(currentListingResponse)) throw new Error('채널 목록 응답이 올바르지 않습니다.');
  const receivedChannelIdentifiers = new Set();
  const receivedChannelAddresses = new Set();
  const allowedChannelFields = new Set([...CHANNEL_LIST_REQUIRED_FIELDS, ...CHANNEL_POPULATION_FIELD_NAMES]);
  return currentListingResponse.map(currentChannelEntry => {
    if (!currentChannelEntry || typeof currentChannelEntry !== 'object' || Array.isArray(currentChannelEntry)
      || Object.keys(currentChannelEntry).some(currentFieldName => !allowedChannelFields.has(currentFieldName))
      || CHANNEL_LIST_REQUIRED_FIELDS.some(currentFieldName => typeof currentChannelEntry[currentFieldName] !== 'string')) {
      throw new Error('채널 목록 응답이 올바르지 않습니다.');
    }
    validateChannelIdentifierInput(currentChannelEntry.id);
    validateChannelIdentifierInput(currentChannelEntry.mapDefinitionId);
    if (!CHANNEL_IDENTIFIER_INPUT_PATTERN.test(currentChannelEntry.mapDefinitionId))
      throw new Error('지도 식별자에 채널 범위를 사용할 수 없습니다.');
    if (normalizeChannelAddressInput(currentChannelEntry.address) !== currentChannelEntry.address
      || !Object.values(CHANNEL_LIST_STATUS).includes(currentChannelEntry.status)
      || receivedChannelIdentifiers.has(currentChannelEntry.id) || receivedChannelAddresses.has(currentChannelEntry.address)) {
      throw new Error('채널 목록 응답이 올바르지 않습니다.');
    }
    validateChannelPopulation(currentChannelEntry);
    receivedChannelIdentifiers.add(currentChannelEntry.id);
    receivedChannelAddresses.add(currentChannelEntry.address);
    return {...currentChannelEntry};
  });
}
