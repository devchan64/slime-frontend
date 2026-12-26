export const PERMIT_PRICE_P = 5;
const TRAVELER_PERMIT_DURATION_SECONDS = 7 * 24 * 60 * 60;
const TRAVELER_PERMIT_ITEM = 'city-traveler-permit';
const TRAVELER_PERMIT_STATUS = {pending:'PENDING',valid:'VALID',expired:'EXPIRED'};
const TRAVELER_QUOTE_FIELDS = 'cityId,expiresAt,guardCenterId,policyVersion,priceP,serverTime,validitySeconds';
const TRAVELER_PERMIT_RECORD_KEYS = 'cityId,cityName,expiresAt,instanceId,issuedAt,issuerId,itemId,nameTranslations,playerId,quantity,status,weightG';
const OPTIONAL_ISSUER_NAME = 'issuerName';
const INVALID_PERMIT_RESPONSE_MESSAGE = '여행자증명서 표시 정보가 올바르지 않습니다.';

function isPermitTimestamp(currentTimestampValue) {
  return Number.isFinite(currentTimestampValue) && currentTimestampValue >= 0
    && Number.isFinite(new Date(currentTimestampValue * 1000).getTime());
}

function isPermitText(currentTextValue) {
  return typeof currentTextValue === 'string' && !!currentTextValue.trim();
}

export function parseTravelerPermitQuote(currentQuoteResponse, currentGuardEntry) {
  if (!currentQuoteResponse || Object.keys(currentQuoteResponse).sort().join(',') !== TRAVELER_QUOTE_FIELDS
      || currentQuoteResponse.guardCenterId !== currentGuardEntry.id || currentQuoteResponse.cityId !== currentGuardEntry.cityId
      || currentQuoteResponse.priceP !== PERMIT_PRICE_P || currentQuoteResponse.validitySeconds !== TRAVELER_PERMIT_DURATION_SECONDS
      || !Number.isSafeInteger(currentQuoteResponse.policyVersion) || currentQuoteResponse.policyVersion < 1
      || !isPermitTimestamp(currentQuoteResponse.serverTime) || !isPermitTimestamp(currentQuoteResponse.expiresAt)
      || currentQuoteResponse.expiresAt <= currentQuoteResponse.serverTime) {
    throw new Error('여행자증명서 견적 응답이 올바르지 않습니다.');
  }
  return currentQuoteResponse;
}

function validateIssuedPermit(currentPermitRecord, currentPlayerIdentifier) {
  if (!currentPermitRecord || currentPermitRecord.itemId !== TRAVELER_PERMIT_ITEM
      || ![currentPermitRecord.instanceId, currentPermitRecord.playerId, currentPermitRecord.cityId, currentPermitRecord.issuerId].every(isPermitText)
      || (currentPlayerIdentifier !== undefined && currentPermitRecord.playerId !== currentPlayerIdentifier)
      || !isPermitTimestamp(currentPermitRecord.issuedAt) || !isPermitTimestamp(currentPermitRecord.expiresAt)
      || currentPermitRecord.expiresAt !== currentPermitRecord.issuedAt + TRAVELER_PERMIT_DURATION_SECONDS) {
    throw new Error(INVALID_PERMIT_RESPONSE_MESSAGE);
  }
}

function expectedPermitStatus(currentPermitRecord, currentServerTimestamp) {
  if (currentServerTimestamp < currentPermitRecord.issuedAt) return TRAVELER_PERMIT_STATUS.pending;
  if (currentServerTimestamp >= currentPermitRecord.expiresAt) return TRAVELER_PERMIT_STATUS.expired;
  return TRAVELER_PERMIT_STATUS.valid;
}

// 발급처 이름을 제공하지 않는 이전 목록도 허용하되 제공된 이름은 반드시 검증한다.
export function validateTravelerPermitSummary(currentSummaryValue, currentServerTimestamp, currentPlayerIdentifier) {
  if (!currentSummaryValue || Object.keys(currentSummaryValue).join(',') !== 'records'
      || !Array.isArray(currentSummaryValue.records) || !isPermitTimestamp(currentServerTimestamp)) {
    throw new Error(INVALID_PERMIT_RESPONSE_MESSAGE);
  }
  const currentInstanceIdentifiers = new Set();
  for (const currentPermitRecord of currentSummaryValue.records) {
    validateIssuedPermit(currentPermitRecord, currentPlayerIdentifier);
    const requiredPermitFields = Object.keys(currentPermitRecord).filter(currentFieldName => currentFieldName !== OPTIONAL_ISSUER_NAME);
    if (requiredPermitFields.sort().join(',') !== TRAVELER_PERMIT_RECORD_KEYS
        || (Object.hasOwn(currentPermitRecord, OPTIONAL_ISSUER_NAME) && !isPermitText(currentPermitRecord.issuerName))
        || !isPermitText(currentPermitRecord.cityName) || currentInstanceIdentifiers.has(currentPermitRecord.instanceId)
        || currentPermitRecord.quantity !== 1 || currentPermitRecord.weightG !== null
        || !currentPermitRecord.nameTranslations || Object.keys(currentPermitRecord.nameTranslations).sort().join(',') !== 'en,ko'
        || ![currentPermitRecord.nameTranslations.ko, currentPermitRecord.nameTranslations.en].every(isPermitText)
        || currentPermitRecord.status !== expectedPermitStatus(currentPermitRecord, currentServerTimestamp)) {
      throw new Error(INVALID_PERMIT_RESPONSE_MESSAGE);
    }
    currentInstanceIdentifiers.add(currentPermitRecord.instanceId);
  }
  return currentSummaryValue;
}
