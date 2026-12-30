// 시즌 소포는 확인한 지급 가능 순번 전체를 요청 ID에 묶는다.
export const PARCEL_READY = 'ready';
export const PARCEL_STATES = {
  [PARCEL_READY]:'parcels.ready',paid:'parcels.paid',ended:'parcels.ended',
  waiting:'parcels.waiting',review:'parcels.review',restricted:'parcels.restricted',
};

const PARCEL_STATE_LABELS = {ready:'수령 가능',paid:'수령 완료',ended:'시즌 지급 종료',
  waiting:'대상 시즌 시작 전',review:'지급 근거 확인 중',restricted:'현재 캐릭터로 수령 불가'};

export function parcelNumbers(entry) {
  return entry.attachmentStates?.flatMap((state,index)=>state===PARCEL_READY?[index+1]:[]);
}
const PARCEL_IDENTIFIER_PATTERN=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const ACCOUNT_PARCEL_STORAGE = 'ACCOUNT';
const ACCOUNT_PARCEL_FACILITY = 'account-storage';
const PARCEL_FACILITY_PATTERN=/^[a-z][a-z0-9-]{0,99}$/;
const PARCEL_ITEM_CATEGORIES=new Set(['material','collection','refined_material','consumable','equipment','skill_card']);
function requireParcelCondition(currentConditionValue){if(!currentConditionValue)throw new Error('소포 응답 형식이 올바르지 않습니다.');}
export const PARCEL_ATTACHMENT_KIND = {money:'money', costume:'costume', item:'item'};
const PARCEL_ATTACHMENT_FIELDS = {
  money:'amountP,kind', costume:'costumeId,kind', item:'category,itemId,kind,quantity',
};
const PARCEL_ATTACHMENT_ID = /^[a-zA-Z0-9_-]+$/;
const PARCEL_PAGE_SIZE = 100;
const PARCEL_NAME_LOCALES = ['en','ko'];

export function isParcelIdentifier(currentParcelIdentifier) {
  return typeof currentParcelIdentifier === 'string' && PARCEL_IDENTIFIER_PATTERN.test(currentParcelIdentifier);
}

function validateAttachmentEntries(currentAttachmentEntries) {
  requireParcelCondition(Array.isArray(currentAttachmentEntries) && currentAttachmentEntries.length > 0);
  for (const currentAttachmentRecord of currentAttachmentEntries) {
    requireParcelCondition(currentAttachmentRecord && typeof currentAttachmentRecord === 'object');
    const currentAttachmentFields = Object.keys(currentAttachmentRecord).sort().join(',');
    const currentAttachmentKind = currentAttachmentRecord.kind;
    requireParcelCondition(Object.hasOwn(PARCEL_ATTACHMENT_FIELDS, currentAttachmentKind)
      && currentAttachmentFields === PARCEL_ATTACHMENT_FIELDS[currentAttachmentKind]);
    if (currentAttachmentKind === PARCEL_ATTACHMENT_KIND.money) {
      requireParcelCondition(Number.isSafeInteger(currentAttachmentRecord.amountP) && currentAttachmentRecord.amountP > 0);
    } else if (currentAttachmentKind === PARCEL_ATTACHMENT_KIND.costume) {
      requireParcelCondition(typeof currentAttachmentRecord.costumeId === 'string' && PARCEL_ATTACHMENT_ID.test(currentAttachmentRecord.costumeId));
    } else {
      requireParcelCondition(currentAttachmentKind === PARCEL_ATTACHMENT_KIND.item
        && PARCEL_ITEM_CATEGORIES.has(currentAttachmentRecord.category)
        && typeof currentAttachmentRecord.itemId === 'string' && PARCEL_ATTACHMENT_ID.test(currentAttachmentRecord.itemId)
        && Number.isSafeInteger(currentAttachmentRecord.quantity) && currentAttachmentRecord.quantity > 0);
    }
  }
}

function formatParcelAttachment(currentAttachmentRecord, translatedAttachmentName) {
  if (currentAttachmentRecord.kind === PARCEL_ATTACHMENT_KIND.money) return currentAttachmentRecord.amountP + 'P';
  const sanitizedAttachmentName = translatedAttachmentName?.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ');
  if (currentAttachmentRecord.kind === PARCEL_ATTACHMENT_KIND.costume) {
    return '코스튬 ' + (sanitizedAttachmentName ?? currentAttachmentRecord.costumeId);
  }
  return (sanitizedAttachmentName ?? currentAttachmentRecord.itemId) + ' × ' + currentAttachmentRecord.quantity;
}

// 기존 수령 결과 출력 호출부는 검증된 항목의 표시 문자열 배열을 사용한다.
export function validateParcelAttachments(currentAttachmentEntries) {
  validateAttachmentEntries(currentAttachmentEntries);
  return currentAttachmentEntries.map(currentAttachmentRecord => formatParcelAttachment(currentAttachmentRecord));
}

// 서버는 발송 시각과 ID의 오름차순으로 조회하며 기준 행은 다음 페이지에 포함하지 않는다.
function followsParcelBoundary(currentParcelEntry, previousParcelEntry) {
  return currentParcelEntry.sentAt > previousParcelEntry.sentAt
    || (currentParcelEntry.sentAt === previousParcelEntry.sentAt && currentParcelEntry.parcelId > previousParcelEntry.parcelId);
}

export function validateParcelListing(currentListingRecord, previousParcelEntry = null) {
  requireParcelCondition(currentListingRecord && Number.isSafeInteger(currentListingRecord.playerVersion)
    && currentListingRecord.playerVersion >= 0 && Number.isFinite(currentListingRecord.serverTime)
    && currentListingRecord.serverTime >= 0 && Array.isArray(currentListingRecord.entries)
    && currentListingRecord.entries.length <= PARCEL_PAGE_SIZE);
  const currentSeenIdentifiers = new Set(previousParcelEntry ? [previousParcelEntry.parcelId] : []);
  let lastParcelBoundary = previousParcelEntry;
  for (const currentParcelRecord of currentListingRecord.entries) {
    requireParcelCondition(currentParcelRecord && isParcelIdentifier(currentParcelRecord.parcelId)
      && !currentSeenIdentifiers.has(currentParcelRecord.parcelId)
      && Number.isFinite(currentParcelRecord.sentAt) && currentParcelRecord.sentAt >= 0
      && Number.isFinite(currentParcelRecord.expiresAt)
      && currentParcelRecord.expiresAt > Math.max(currentParcelRecord.sentAt, currentListingRecord.serverTime)
      && Number.isFinite(new Date(currentParcelRecord.expiresAt * 1000).getTime()));
    if (lastParcelBoundary) requireParcelCondition(followsParcelBoundary(currentParcelRecord, lastParcelBoundary));
    lastParcelBoundary = currentParcelRecord;
    currentSeenIdentifiers.add(currentParcelRecord.parcelId);
    validateAttachmentEntries(currentParcelRecord.attachments);
    if (Object.hasOwn(currentParcelRecord,'attachmentStates')) {
      const states = currentParcelRecord.attachmentStates;
      requireParcelCondition(Array.isArray(states) && states.length===currentParcelRecord.attachments.length
        && states.every(value=>typeof value==='string' && Object.hasOwn(PARCEL_STATES,value)));
    }
  }
  requireParcelCondition(currentListingRecord.nextCursor === null
    || (currentListingRecord.entries.length === PARCEL_PAGE_SIZE
      && currentListingRecord.nextCursor === currentListingRecord.entries.at(-1).parcelId));
  return currentListingRecord;
}

export function validateNamedParcelListing(currentListingRecord, previousParcelEntry = null) {
  validateParcelListing(currentListingRecord, previousParcelEntry);
  for (const currentParcelRecord of currentListingRecord.entries) {
    const receivedAttachmentNames = currentParcelRecord.attachmentNames;
    requireParcelCondition(Array.isArray(receivedAttachmentNames)
      && receivedAttachmentNames.length === currentParcelRecord.attachments.length);
    currentParcelRecord.attachments.forEach((currentAttachmentRecord, currentAttachmentIndex) => {
      const currentNameRecord = receivedAttachmentNames[currentAttachmentIndex];
      if (currentAttachmentRecord.kind === PARCEL_ATTACHMENT_KIND.money) {
        requireParcelCondition(currentNameRecord === null);
        return;
      }
      // 서버의 품목 이름 조회 대상에 없는 코스튬은 검증된 디자인 ID를 대신 표시한다.
      if (currentAttachmentRecord.kind === PARCEL_ATTACHMENT_KIND.costume && currentNameRecord === null) return;
      requireParcelCondition(currentNameRecord && Object.keys(currentNameRecord).sort().join(',') === PARCEL_NAME_LOCALES.join(',')
        && PARCEL_NAME_LOCALES.every(currentLocaleCode => typeof currentNameRecord[currentLocaleCode] === 'string'
          && currentNameRecord[currentLocaleCode].trim().length > 0));
    });
  }
  return currentListingRecord;
}

export function formatParcelListing(currentListingRecord, currentNameLocale = null, previousParcelEntry = null) {
  if (currentNameLocale === null) validateParcelListing(currentListingRecord, previousParcelEntry);
  else {
    requireParcelCondition(PARCEL_NAME_LOCALES.includes(currentNameLocale));
    validateNamedParcelListing(currentListingRecord, previousParcelEntry);
  }
  const currentOutputLines = currentListingRecord.entries.map(currentParcelRecord => {
    const currentAttachmentLabels = currentParcelRecord.attachments.map((currentAttachmentRecord, currentAttachmentIndex) =>
      formatParcelAttachment(currentAttachmentRecord, currentNameLocale === null ? null
        : currentParcelRecord.attachmentNames[currentAttachmentIndex]?.[currentNameLocale])
        + (currentParcelRecord.attachmentStates ? ' · '+PARCEL_STATE_LABELS[currentParcelRecord.attachmentStates[currentAttachmentIndex]] : ''));
    const currentExpiryDate = new Date(currentParcelRecord.expiresAt * 1000);
    return currentParcelRecord.parcelId + ' · ' + currentAttachmentLabels.join(', ') + ' · 만료 ' + currentExpiryDate.toISOString();
  });
  const currentCursorText = currentListingRecord.nextCursor ? '\n다음 커서: ' + currentListingRecord.nextCursor : '';
  return (currentOutputLines.join('\n') || '수령 가능한 소포가 없습니다.') + currentCursorText;
}

// 정렬한 사본을 비교해 첨부 순서는 무시하고 동일 품목의 중복 개수는 보존한다.
function canonicalParcelAttachments(currentAttachmentEntries) {
  return JSON.stringify(currentAttachmentEntries.map(currentAttachmentRecord =>
    JSON.stringify(Object.keys(currentAttachmentRecord).sort().map(currentFieldName =>
      [currentFieldName, currentAttachmentRecord[currentFieldName]]))).sort());
}

export function validateParcelReceipt(currentReceiptRecord, currentParcelIdentifier, currentPlayerIdentifier, currentExpectedAttachments) {
  requireParcelCondition(currentReceiptRecord && isParcelIdentifier(currentParcelIdentifier)
    && currentReceiptRecord.parcelId === currentParcelIdentifier && currentReceiptRecord.playerId === currentPlayerIdentifier
    && typeof currentReceiptRecord.facilityId === 'string' && PARCEL_FACILITY_PATTERN.test(currentReceiptRecord.facilityId)
    && Number.isFinite(currentReceiptRecord.claimedAt) && currentReceiptRecord.claimedAt >= 0
    && Number.isFinite(new Date(currentReceiptRecord.claimedAt * 1000).getTime()));
  // 이전 길드 영수증에는 storage가 없다. 계정 수령처가 명시되면 두 필드 모두 확인한다.
  if (Object.hasOwn(currentReceiptRecord, 'storage') || currentReceiptRecord.facilityId === ACCOUNT_PARCEL_FACILITY) {
    requireParcelCondition(currentReceiptRecord.storage === ACCOUNT_PARCEL_STORAGE
      && currentReceiptRecord.facilityId === ACCOUNT_PARCEL_FACILITY);
  }
  validateAttachmentEntries(currentReceiptRecord.attachments);
  if (currentExpectedAttachments !== undefined) {
    validateAttachmentEntries(currentExpectedAttachments);
    requireParcelCondition(canonicalParcelAttachments(currentReceiptRecord.attachments) === canonicalParcelAttachments(currentExpectedAttachments));
  }
  return currentReceiptRecord;
}

export class ParcelAlreadyClaimedError extends Error {}

// 같은 소포의 재수령은 저장한 영수증과 조회 시점의 상태를 반환한다. 버전은 최초 요청 이후에도 오를 수 있다.
export function validateParcelClaimResult(receivedClaimResult, originalClaimContext) {
  const receivedPlayerState = receivedClaimResult?.state;
  requireParcelCondition(receivedPlayerState?.me?.id === originalClaimContext.playerId
    && receivedPlayerState.generation === originalClaimContext.generation
    && Number.isSafeInteger(receivedPlayerState.me.version)
    && receivedPlayerState.me.version >= originalClaimContext.expectedVersion
    && (!Object.hasOwn(receivedClaimResult, 'ok') || receivedClaimResult.ok === true));
  // 이전 길드 기록과 손상된 응답은 계속 재확인한다. 계정 영수증 전체가 일치해야 종료한다.
  const originalReceipt = receivedClaimResult.receipt;
  const previousPlayerId = originalReceipt?.playerId;
  if (originalReceipt?.storage === ACCOUNT_PARCEL_STORAGE && typeof previousPlayerId === 'string'
      && previousPlayerId.trim() && previousPlayerId !== originalClaimContext.playerId) {
    requireParcelCondition(receivedPlayerState.protocolVersion === 2
      && [receivedPlayerState.epoch, receivedPlayerState.cursor].every(stateSequence => Number.isSafeInteger(stateSequence) && stateSequence >= 0));
    validateParcelReceipt(originalReceipt, originalClaimContext.parcelId, previousPlayerId, originalClaimContext.attachments);
    throw new ParcelAlreadyClaimedError('다른 캐릭터가 이미 수령한 소포입니다.');
  }
  if (originalClaimContext.requestId || receivedClaimResult.receipt?.requestId) {
    requireParcelCondition(isParcelIdentifier(originalClaimContext.requestId)
      && originalClaimContext.requestId===receivedClaimResult.receipt?.requestId
      && Array.isArray(originalClaimContext.attachmentNumbers)
      && originalClaimContext.attachmentNumbers.length===receivedClaimResult.receipt.attachments?.length
      && JSON.stringify(originalClaimContext.attachmentNumbers)===JSON.stringify(receivedClaimResult.receipt.attachmentNumbers));
  }
  validateParcelReceipt(receivedClaimResult.receipt, originalClaimContext.parcelId, originalClaimContext.playerId, originalClaimContext.attachments);
}
