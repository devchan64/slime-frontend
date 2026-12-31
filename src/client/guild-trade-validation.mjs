const PURCHASED_CITIZENSHIP_SOURCE = 'purchase';
const GUILD_SALE_IDENTIFIER = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const CITIZENSHIP_QUOTE_FIELDS = 'cityId,expiresAt,policyVersion,priceP,serverTime';
// 이전 서버와 현행 서버의 견적 범위를 섞어 승인하지 않는다.
const CITIZENSHIP_PRICE_RANGES = new Map([
    [1, [100, 300]], [2, [100, 300]], [3, [100, 300]], [4, [25, 75]],
]);

function matchesCitizenshipPriceRange({policyVersion, priceP}) {
    const range = CITIZENSHIP_PRICE_RANGES.get(policyVersion);
    return !!range && priceP >= range[0] && priceP <= range[1];
}

function requireGuildResponseCondition(currentValidationResult) {
    if (!currentValidationResult)
        throw new Error('길드 거래 응답 형식이 올바르지 않습니다.');
}
function isGuildPositiveInteger(currentNumericValue) { return Number.isSafeInteger(currentNumericValue) && Number(currentNumericValue) > 0; }
export function parseGuildMaterialCatalog(currentResponseValue) {
    requireGuildResponseCondition(currentResponseValue && Number.isSafeInteger(currentResponseValue.playerVersion) && currentResponseValue.playerVersion >= 0
        && isGuildPositiveInteger(currentResponseValue.policyVersion) && isGuildPositiveInteger(currentResponseValue.maximumQuantity) && Array.isArray(currentResponseValue.items));
    const currentMaterialIdentifiers = new Set();
    function validateMaterialIdentity(currentMaterialEntry) {
        requireGuildResponseCondition(currentMaterialEntry && typeof currentMaterialEntry.materialId === 'string' && currentMaterialEntry.materialId.length > 0 && !currentMaterialIdentifiers.has(currentMaterialEntry.materialId)
            && typeof currentMaterialEntry.nameTranslations?.ko === 'string' && typeof currentMaterialEntry.nameTranslations?.en === 'string');
        currentMaterialIdentifiers.add(currentMaterialEntry.materialId);
    }
    for (const item of currentResponseValue.items) {
        validateMaterialIdentity(item);
        requireGuildResponseCondition(isGuildPositiveInteger(item.quantity) && isGuildPositiveInteger(item.unitPriceP));
    }
    const {unavailableMaterials = []} = currentResponseValue;
    requireGuildResponseCondition(Array.isArray(unavailableMaterials));
    for (const item of unavailableMaterials) {
        validateMaterialIdentity(item);
        requireGuildResponseCondition(item.quantity === 0 && isGuildPositiveInteger(item.totalQuantity)
            && Array.isArray(item.rawBatches) && item.unitPriceP === undefined);
    }
    return currentResponseValue;
}
export function parseGuildMaterialQuote(currentResponseValue, currentMaterialIdentifier, currentSaleQuantity) {
    requireGuildResponseCondition(currentResponseValue && Number.isSafeInteger(currentResponseValue.playerVersion) && currentResponseValue.playerVersion >= 0
        && isGuildPositiveInteger(currentResponseValue.policyVersion) && isGuildPositiveInteger(currentResponseValue.maximumQuantity)
        && currentResponseValue.materialId === currentMaterialIdentifier && currentResponseValue.quantity === currentSaleQuantity
        && isGuildPositiveInteger(currentResponseValue.unitPriceP) && isGuildPositiveInteger(currentResponseValue.totalPriceP)
        && currentSaleQuantity <= currentResponseValue.maximumQuantity && currentResponseValue.totalPriceP === currentSaleQuantity * currentResponseValue.unitPriceP);
    return currentResponseValue;
}
export function validateGuildSaleReceipt(currentReceiptValue, currentOriginalRequest, currentFacilityIdentifier) {
    requireGuildResponseCondition(currentReceiptValue && typeof currentReceiptValue.saleId === 'string' && GUILD_SALE_IDENTIFIER.test(currentReceiptValue.saleId)
        && currentReceiptValue.facilityId === currentFacilityIdentifier && Number.isFinite(currentReceiptValue.completedAt) && currentReceiptValue.completedAt >= 0
        && currentReceiptValue.totalPriceP === Number(currentOriginalRequest.quantity) * Number(currentOriginalRequest.unitPriceP));
    if (currentReceiptValue.rawBatch !== undefined || currentOriginalRequest.rawBatch !== undefined) {
        for (const field of ['batchId', 'version', 'source'])
            requireGuildResponseCondition(currentOriginalRequest.rawBatch?.[field] !== undefined
                && currentReceiptValue.rawBatch?.[field] === currentOriginalRequest.rawBatch[field]);
    }
    for (const currentFieldName of ['requestId', 'materialId', 'quantity', 'policyVersion', 'unitPriceP'])
        requireGuildResponseCondition(currentReceiptValue[currentFieldName] === currentOriginalRequest[currentFieldName]);
}
export function parseCitizenshipPriceQuote(currentResponseValue, currentCityIdentifier) {
    if (!currentResponseValue || Object.keys(currentResponseValue).sort().join(',') !== CITIZENSHIP_QUOTE_FIELDS
        || currentResponseValue.cityId !== currentCityIdentifier || !isGuildPositiveInteger(currentResponseValue.policyVersion)
        || !isGuildPositiveInteger(currentResponseValue.priceP)
        || !matchesCitizenshipPriceRange(currentResponseValue)
        || !Number.isFinite(currentResponseValue.serverTime) || currentResponseValue.serverTime < 0
        || !Number.isFinite(currentResponseValue.expiresAt * 1000) || currentResponseValue.expiresAt <= currentResponseValue.serverTime
        || !Number.isFinite(currentResponseValue.expiresAt)) {
        throw new Error('시민권 견적 응답이 올바르지 않습니다.');
    }
    return currentResponseValue;
}

// 타이머 표시가 갱신되기 전에도 실제 마감 시각부터는 새 발급을 막는다.
export function canUseCitizenshipQuote(selectedPriceQuote, currentPlayerVersion, currentMonotonicTime) {
    return Number.isSafeInteger(currentPlayerVersion) && selectedPriceQuote.playerVersion === currentPlayerVersion
        && currentMonotonicTime < selectedPriceQuote.deadline;
}

export function validateCitizenshipPurchaseReceipt(currentReceiptValue, currentOriginalRequest, currentFacilityIdentifier, currentCityIdentifier, currentPlayerIdentifier) {
    requireGuildResponseCondition(currentReceiptValue && currentReceiptValue.requestId === currentOriginalRequest.requestId
        && currentReceiptValue.facilityId === currentFacilityIdentifier && currentReceiptValue.cityId === currentCityIdentifier
        && currentReceiptValue.policyVersion === currentOriginalRequest.policyVersion && currentReceiptValue.priceP === currentOriginalRequest.priceP
        && Number.isFinite(currentReceiptValue.issuedAt) && currentReceiptValue.citizenship?.cityId === currentCityIdentifier
        && currentReceiptValue.citizenship?.source === PURCHASED_CITIZENSHIP_SOURCE
        && currentReceiptValue.citizenship.playerId === currentPlayerIdentifier
        && currentReceiptValue.issuedAt >= 0 && currentReceiptValue.issuedAt < currentOriginalRequest.quotedExpiresAt
        && Number.isFinite(currentReceiptValue.citizenship?.startsAt)
        && Number.isFinite(currentReceiptValue.citizenship?.expiresAt)
        && currentReceiptValue.citizenship.startsAt === currentReceiptValue.issuedAt
        && currentReceiptValue.citizenship.expiresAt > currentReceiptValue.citizenship.startsAt);
}
