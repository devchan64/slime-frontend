const ACCOUNT_REWARDS_PATH = '/v1/accounts/me/rewards';
const REWARD_AFTER_QUERY = '?after=';
const REWARD_CLAIM_SUFFIX = '/claim';
export const CLAIM_ALL_REWARDS_PATH = ACCOUNT_REWARDS_PATH + '/claim-all';
const REWARD_NAME_LOCALES = ['ko', 'en'];

export function accountRewardPagePath(afterRewardIdentifier) {
  return ACCOUNT_REWARDS_PATH + (afterRewardIdentifier ? REWARD_AFTER_QUERY + encodeURIComponent(afterRewardIdentifier) : '');
}

export function accountRewardClaimPath(accountRewardIdentifier) {
  return ACCOUNT_REWARDS_PATH + '/' + encodeURIComponent(accountRewardIdentifier) + REWARD_CLAIM_SUFFIX;
}

function validateRewardMaterials(receivedMaterialEntries) {
  if (!Array.isArray(receivedMaterialEntries)) throw new Error('보상 재료 목록이 올바르지 않습니다.');
  const seenMaterialIdentifiers = new Set();
  for (const receivedMaterialEntry of receivedMaterialEntries) {
    if (typeof receivedMaterialEntry?.materialId !== 'string' || !receivedMaterialEntry.materialId.trim()
        || seenMaterialIdentifiers.has(receivedMaterialEntry.materialId)
        || !Number.isSafeInteger(receivedMaterialEntry.quantity) || receivedMaterialEntry.quantity <= 0) {
      throw new Error('보상 재료 ID·수량이 올바르지 않습니다.');
    }
    seenMaterialIdentifiers.add(receivedMaterialEntry.materialId);
  }
}

// 목록에는 번역과 표시 가능한 만료 시각이 필요하다. 수령 영수증에는 ID와 수량만 있다.
export function parseAccountRewardPage(receivedRewardPage) {
  if (!Number.isFinite(receivedRewardPage?.serverTime) || !Array.isArray(receivedRewardPage.entries)
      || !(receivedRewardPage.nextCursor === null || typeof receivedRewardPage.nextCursor === 'string' && receivedRewardPage.nextCursor.trim())) {
    throw new Error('계정 보관함 응답 형식이 올바르지 않습니다.');
  }
  const seenRewardIdentifiers = new Set();
  for (const storedRewardEntry of receivedRewardPage.entries) {
    if (typeof storedRewardEntry?.id !== 'string' || !storedRewardEntry.id || seenRewardIdentifiers.has(storedRewardEntry.id)
        || !Number.isFinite(storedRewardEntry.storedAt) || !Number.isFinite(storedRewardEntry.expiresAt)
        || storedRewardEntry.expiresAt <= storedRewardEntry.storedAt
        || !Number.isFinite(new Date(storedRewardEntry.expiresAt * 1000).getTime())) {
      throw new Error('계정 보관함 보상 정보가 올바르지 않습니다.');
    }
    seenRewardIdentifiers.add(storedRewardEntry.id);
    validateRewardMaterials(storedRewardEntry.materials);
    if (!storedRewardEntry.materials.length) throw new Error('보관 보상 재료가 비어 있습니다.');
    for (const storedMaterialEntry of storedRewardEntry.materials) {
      if (!REWARD_NAME_LOCALES.every(currentLocaleCode =>
        typeof storedMaterialEntry.nameTranslations?.[currentLocaleCode] === 'string'
        && storedMaterialEntry.nameTranslations[currentLocaleCode].trim())) {
        throw new Error('보상 재료 이름이 올바르지 않습니다.');
      }
    }
  }
  return receivedRewardPage;
}

export function parseAccountRewardClaim(receivedClaimResult) {
  if (!Number.isSafeInteger(receivedClaimResult?.claimedCount) || receivedClaimResult.claimedCount < 0) {
    throw new Error('보상 수령 결과가 올바르지 않습니다.');
  }
  validateRewardMaterials(receivedClaimResult.materials);
  let claimedMaterialQuantity = 0;
  for (const receivedMaterialEntry of receivedClaimResult.materials) {
    claimedMaterialQuantity += receivedMaterialEntry.quantity;
    if (!Number.isSafeInteger(claimedMaterialQuantity)) throw new Error('수령 재료 합계가 허용 범위를 벗어났습니다.');
  }
  if ((receivedClaimResult.claimedCount === 0) !== (claimedMaterialQuantity === 0)) {
    throw new Error('보상 수령 건수와 재료가 일치하지 않습니다.');
  }
  return {claimedCount: receivedClaimResult.claimedCount, materialQuantity: claimedMaterialQuantity};
}
