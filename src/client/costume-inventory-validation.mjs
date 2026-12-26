import {COSTUME_IDENTIFIER_PATTERN, requireCostumeRecord, validateCostumeDefinition} from './costume-catalog-validation.mjs';

export const COSTUME_ACQUISITION_SOURCE = {parcel:'parcel', shop:'shop'};
const INVENTORY_PAGE_FIELDS = ['defaultCostumeId', 'entries', 'playerVersion'];
const VALID_ACQUISITION_SOURCES = new Set(Object.values(COSTUME_ACQUISITION_SOURCE));

// 획득 시점의 정의를 검증한다. 현재 카탈로그와 버전이 달라도 원래 외형과 설명을 유지한다.
function validateOwnedCostumeEntry(currentOwnedEntry) {
  if (!currentOwnedEntry || typeof currentOwnedEntry !== 'object' || Array.isArray(currentOwnedEntry)) {
    throw new Error('코스튬 소유 항목이 올바르지 않습니다.');
  }
  const {source, acquiredAt, ...acquiredCostumeDefinition} = currentOwnedEntry;
  validateCostumeDefinition(acquiredCostumeDefinition);
  if (!VALID_ACQUISITION_SOURCES.has(source) || !Number.isFinite(acquiredAt) || acquiredAt < 0
      || !Number.isFinite(new Date(acquiredAt * 1000).getTime())) {
    throw new Error('코스튬 획득 기록이 올바르지 않습니다.');
  }
}

export function parseCostumeInventory(currentResponseRecord) {
  requireCostumeRecord(currentResponseRecord, INVENTORY_PAGE_FIELDS);
  const {playerVersion, defaultCostumeId, entries} = currentResponseRecord;
  if (!Number.isSafeInteger(playerVersion) || playerVersion < 0 || !Array.isArray(entries)
      || typeof defaultCostumeId !== 'string' || !COSTUME_IDENTIFIER_PATTERN.test(defaultCostumeId)) {
    throw new Error('코스튬 소유 목록이 올바르지 않습니다.');
  }
  const ownedCostumeIdentifiers = new Set();
  for (const currentOwnedEntry of entries) {
    validateOwnedCostumeEntry(currentOwnedEntry);
    if (ownedCostumeIdentifiers.has(currentOwnedEntry.costumeId)) throw new Error('중복된 코스튬 ID입니다.');
    ownedCostumeIdentifiers.add(currentOwnedEntry.costumeId);
  }
  return currentResponseRecord;
}
