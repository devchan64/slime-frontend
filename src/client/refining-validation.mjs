import {WORKSHOP_CONTRACT_STATUS, expectedWorkshopStatus} from './workshop-kinds.mjs';
export const MATERIAL_PROCESSING_METHOD = Object.freeze({
  smelting: 'smelting',
  refining: 'refining',
});
export const PROCESSING_OUTPUT_KIND = Object.freeze({
  essence: 'essence',
  material: 'material',
});
const SUPPORTED_PROCESSING_METHODS = Object.values(MATERIAL_PROCESSING_METHOD);
const UNASSIGNED_CITY_SIZE = 'CITY_SIZE_UNASSIGNED';

const REFINING_STATUS_VALUES = Object.values(WORKSHOP_CONTRACT_STATUS);
function isRefiningInteger(currentNumericValue) { return Number.isSafeInteger(currentNumericValue) && Number(currentNumericValue) >= 0; }
function validateProcessingMetadata(currentRecipeValue) {
    if (Object.hasOwn(currentRecipeValue, 'processingMethod') && !SUPPORTED_PROCESSING_METHODS.includes(currentRecipeValue.processingMethod))
        throw new Error('가공 방식이 올바르지 않습니다.');
    const currentOutputMaterial = currentRecipeValue.outputMaterial;
    const currentMaterialKeys = Object.keys(currentOutputMaterial);
    const currentHasMetadata = Object.hasOwn(currentOutputMaterial, 'materialKind') || Object.hasOwn(currentOutputMaterial, 'essenceAttribute');
    const currentAllowedKeys = currentHasMetadata ? ['materialId', 'name', 'englishName', 'materialKind', 'essenceAttribute'] : ['materialId', 'name', 'englishName'];
    // 일반 가공재도 분류 정보 없이 중량만 포함할 수 있다.
    if (Object.hasOwn(currentOutputMaterial, 'weightG')) {
        const currentWeight = currentOutputMaterial.weightG;
        if (currentWeight !== null && (!Number.isSafeInteger(currentWeight) || currentWeight < 1))
            throw new Error('가공재 중량이 올바르지 않습니다.');
        currentAllowedKeys.push('weightG');
    }
    if (currentMaterialKeys.length !== currentAllowedKeys.length || currentMaterialKeys.some(currentFieldName => !currentAllowedKeys.includes(currentFieldName)))
        throw new Error('가공재 정보 필드가 올바르지 않습니다.');
    if (!currentHasMetadata)
        return; // 이전 v1 응답·계약은 분류를 추측하지 않고 보존한다.
    if (currentOutputMaterial.materialKind === PROCESSING_OUTPUT_KIND.material && currentOutputMaterial.essenceAttribute === null)
        return;
    if (currentOutputMaterial.materialKind === PROCESSING_OUTPUT_KIND.essence && typeof currentOutputMaterial.essenceAttribute === 'string'
        && /^[a-z][a-z0-9-]*$/.test(currentOutputMaterial.essenceAttribute) && currentOutputMaterial.name.endsWith('정수'))
        return;
    throw new Error('가공재 종류와 정수 속성이 일치하지 않습니다.');
}
export function parseRefiningContracts(currentResponseValue) {
    const currentContractIdentifiers = new Set();
    if (!currentResponseValue || !Number.isFinite(currentResponseValue.serverTime) || currentResponseValue.serverTime < 0
        || !isRefiningInteger(currentResponseValue.playerVersion) || !Array.isArray(currentResponseValue.entries)
        || !(currentResponseValue.nextCursor === null || typeof currentResponseValue.nextCursor === 'string' && currentResponseValue.nextCursor.trim()))
        throw new Error('정제 계약 목록이 올바르지 않습니다.');
    for (const currentContractEntry of currentResponseValue.entries) {
        const currentSavedQuote = currentContractEntry?.quote;
        if (!currentContractEntry || typeof currentContractEntry.contractId !== 'string' || !currentContractEntry.contractId.trim()
            || currentContractIdentifiers.has(currentContractEntry.contractId) || typeof currentContractEntry.facilityId !== 'string' || !currentContractEntry.facilityId.trim()
            || ![currentContractEntry.startedAt, currentContractEntry.readyAt].every(currentTimeValue => Number.isFinite(currentTimeValue) && currentTimeValue >= 0)
            || currentContractEntry.readyAt <= currentContractEntry.startedAt || !REFINING_STATUS_VALUES.includes(currentContractEntry.status)
            || !currentSavedQuote || !['low', 'medium', 'high'].includes(currentSavedQuote.grade)
            || ![currentSavedQuote.outputQuantity, currentSavedQuote.inputQuantity, currentSavedQuote.costP, currentSavedQuote.durationSeconds].every(currentNumberValue => isRefiningInteger(currentNumberValue) && currentNumberValue > 0)
            || currentContractEntry.readyAt !== currentContractEntry.startedAt + currentSavedQuote.durationSeconds
            || !['materialId', 'name', 'englishName'].every(currentFieldName => typeof currentSavedQuote.outputMaterial?.[currentFieldName] === 'string' && currentSavedQuote.outputMaterial[currentFieldName].trim()))
            throw new Error('정제 계약 내용이 올바르지 않습니다.');
        validateProcessingMetadata(currentSavedQuote);
        if (currentContractEntry.claimedAt !== null && (!Number.isFinite(currentContractEntry.claimedAt) || currentContractEntry.claimedAt < currentContractEntry.readyAt || currentContractEntry.claimedAt > currentResponseValue.serverTime))
            throw new Error('정제 수령 시각이 올바르지 않습니다.');
        const expectedContractStatus = expectedWorkshopStatus(currentContractEntry, currentResponseValue.serverTime);
        if (currentContractEntry.status !== expectedContractStatus)
            throw new Error('정제 계약 상태가 일치하지 않습니다.');
        currentContractIdentifiers.add(currentContractEntry.contractId);
    }
    return currentResponseValue;
}
function validateRefiningRecipe(currentRecipeValue) {
    if (!currentRecipeValue || typeof currentRecipeValue.collectionId !== 'string' || !currentRecipeValue.collectionId.trim()
        || !['low', 'medium', 'high'].includes(currentRecipeValue.grade)
        || ![currentRecipeValue.outputQuantity, currentRecipeValue.inputQuantity, currentRecipeValue.costP, currentRecipeValue.durationSeconds].every(currentNumericValue => isRefiningInteger(currentNumericValue) && currentNumericValue > 0)
        || !['materialId', 'name', 'englishName'].every(currentFieldName => typeof currentRecipeValue.outputMaterial?.[currentFieldName] === 'string' && currentRecipeValue.outputMaterial[currentFieldName].trim()))
        throw new Error('정제 레시피가 올바르지 않습니다.');
    validateProcessingMetadata(currentRecipeValue);
}
export function parseRefiningCatalog(currentResponseValue) {
    if (!currentResponseValue || typeof currentResponseValue.facilityId !== 'string' || !currentResponseValue.facilityId.trim()
        || typeof currentResponseValue.available !== 'boolean' || !Array.isArray(currentResponseValue.entries) || !Array.isArray(currentResponseValue.grades)
        || currentResponseValue.grades.some((currentGradeValue) => !['low', 'medium', 'high'].includes(String(currentGradeValue)))
        || new Set(currentResponseValue.grades).size !== currentResponseValue.grades.length
        || (currentResponseValue.available ? currentResponseValue.unavailableReason !== null || !currentResponseValue.grades.length :
            currentResponseValue.unavailableReason !== UNASSIGNED_CITY_SIZE || currentResponseValue.entries.length || currentResponseValue.grades.length))
        throw new Error('정제 목록이 올바르지 않습니다.');
    const currentRecipeKeys = new Set();
    for (const currentRecipeEntry of currentResponseValue.entries) {
        validateRefiningRecipe(currentRecipeEntry);
        const currentRecipeKey = currentRecipeEntry.collectionId + ':' + currentRecipeEntry.grade;
        if (currentRecipeEntry.outputQuantity !== 1 || !currentResponseValue.grades.includes(currentRecipeEntry.grade) || currentRecipeKeys.has(currentRecipeKey))
            throw new Error('정제 목록 등급이 일치하지 않습니다.');
        currentRecipeKeys.add(currentRecipeKey);
    }
    return currentResponseValue;
}
export function parseRefiningQuote(currentResponseValue) {
    validateRefiningRecipe(currentResponseValue?.quote);
    if (!/^[0-9a-f]{64}$/.test(currentResponseValue.quoteToken) || ![currentResponseValue.playerVersion, currentResponseValue.ownedCoins, currentResponseValue.quote.ownedQuantity].every(isRefiningInteger))
        throw new Error('정제 견적이 올바르지 않습니다.');
    return currentResponseValue;
}

// 이전 응답은 state만 제공한다. 성공 표시나 영수증이 있으면 요청과 결과를 함께 확인한다.
function readRefiningReceipt(currentCommandResponse, originalPlayerState) {
  const receivedPlayerState = currentCommandResponse?.state;
  if (!originalPlayerState || receivedPlayerState?.me?.id !== originalPlayerState.me.id
      || receivedPlayerState.generation !== originalPlayerState.generation
      || !isRefiningInteger(receivedPlayerState.me.version)) {
    throw new Error('가공 결과가 현재 플레이어와 일치하지 않습니다.');
  }
  if (!Object.hasOwn(currentCommandResponse, 'receipt') && !Object.hasOwn(currentCommandResponse, 'ok')
      && !Object.hasOwn(currentCommandResponse, 'requestId')) return null;
  if ((Object.hasOwn(currentCommandResponse, 'ok') && currentCommandResponse.ok !== true)
      || (Object.hasOwn(currentCommandResponse, 'version') && currentCommandResponse.version !== receivedPlayerState.me.version)
      || !currentCommandResponse.receipt) {
    throw new Error('가공 처리 영수증을 확인할 수 없습니다.');
  }
  return currentCommandResponse.receipt;
}

export function validateRefiningCreation(currentCommandResponse, originalPlayerState, currentFacilityIdentifier, originalQuoteData, originalRequestIdentifier) {
  const currentCreationReceipt = readRefiningReceipt(currentCommandResponse, originalPlayerState);
  if (!currentCreationReceipt) return;
  const createdContractQuote = currentCreationReceipt.quote;
  const originalContractQuote = originalQuoteData.quote;
  if (currentCommandResponse.requestId !== originalRequestIdentifier
      || currentCreationReceipt.facilityId !== currentFacilityIdentifier
      || typeof currentCreationReceipt.contractId !== 'string' || !currentCreationReceipt.contractId
      || !createdContractQuote
      || (createdContractQuote.ownerId !== undefined && createdContractQuote.ownerId !== originalPlayerState.me.id)
      || (createdContractQuote.facilityId !== undefined && createdContractQuote.facilityId !== currentFacilityIdentifier)
      || createdContractQuote.collectionId !== originalContractQuote.collectionId
      || createdContractQuote.grade !== originalContractQuote.grade
      || createdContractQuote.outputMaterial?.materialId !== originalContractQuote.outputMaterial.materialId
      || createdContractQuote.outputQuantity !== originalContractQuote.outputQuantity
      || createdContractQuote.inputQuantity !== originalContractQuote.inputQuantity
      || createdContractQuote.costP !== originalContractQuote.costP
      || createdContractQuote.durationSeconds !== originalContractQuote.durationSeconds) {
    throw new Error('가공 계약 영수증이 요청한 작업장 또는 견적과 다릅니다.');
  }
}

export function validateRefiningClaim(currentCommandResponse, originalPlayerState, requestedContractIdentifier, expectedContractQuote) {
  const currentClaimReceipt = readRefiningReceipt(currentCommandResponse, originalPlayerState);
  if (!currentClaimReceipt) return;
  if (currentClaimReceipt.contractId !== requestedContractIdentifier
      || typeof currentClaimReceipt.materialId !== 'string' || !currentClaimReceipt.materialId
      || !isRefiningInteger(currentClaimReceipt.quantity) || currentClaimReceipt.quantity === 0
      || !Number.isFinite(currentClaimReceipt.claimedAt) || currentClaimReceipt.claimedAt < 0
      || (expectedContractQuote && (currentClaimReceipt.materialId !== expectedContractQuote.outputMaterial.materialId
        || currentClaimReceipt.quantity !== expectedContractQuote.outputQuantity))) {
    throw new Error('가공 수령 결과가 요청한 계약과 다릅니다.');
  }
}
