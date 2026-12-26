export const DEVELOPER_ADJUSTMENT_PATH = '/v1/developer/adjustments';
export const DEVELOPER_ITEM_CATEGORY = {
  batch: 'production_batch', permit: 'traveler_permit', equipment: 'equipment', skillCard: 'skill_card',
};
export const DEVELOPER_ADJUSTMENT_OPERATION = {add: 'ADD', remove: 'REMOVE'};

function matchesProductionBatch(currentReceiptRecord, currentRequestBody, allowMissingBatchId) {
  const currentBatchRecord = currentReceiptRecord.batch;
  if (typeof currentReceiptRecord.batchId !== 'string' || !currentBatchRecord?.productionResult) return false;
  // 구형 텍스트 응답은 최상위 배치 ID만 포함한다. 두 값이 있으면 항상 일치해야 한다.
  if ((!allowMissingBatchId || Object.hasOwn(currentBatchRecord, 'batchId')) &&
      currentBatchRecord.batchId !== currentReceiptRecord.batchId) return false;
  if (currentBatchRecord.productionResult.productId !== currentRequestBody.itemId) return false;
  return currentRequestBody.operation === DEVELOPER_ADJUSTMENT_OPERATION.remove
    ? currentReceiptRecord.batchId === currentRequestBody.batchId
    : currentBatchRecord.productionResult.itemLevel === currentRequestBody.itemLevel;
}

function matchesAdjustedItem(currentReceiptRecord, currentRequestBody, currentOwnerContext) {
  const isRemovalRequest = currentRequestBody.operation === DEVELOPER_ADJUSTMENT_OPERATION.remove;
  switch (currentRequestBody.category) {
    case DEVELOPER_ITEM_CATEGORY.batch:
      return matchesProductionBatch(currentReceiptRecord, currentRequestBody, currentOwnerContext.allowMissingBatchId);
    case DEVELOPER_ITEM_CATEGORY.permit: {
      const currentPermitRecord = currentReceiptRecord.permit;
      if (typeof currentReceiptRecord.instanceId !== 'string' || currentPermitRecord?.playerId !== currentOwnerContext.playerId)
        return false;
      return isRemovalRequest ? currentReceiptRecord.instanceId === currentRequestBody.instanceId
        : currentPermitRecord.cityId === currentRequestBody.cityId && currentPermitRecord.issuerId === currentRequestBody.issuerId;
    }
    case DEVELOPER_ITEM_CATEGORY.equipment:
      return typeof currentReceiptRecord.instanceId === 'string' && Number.isSafeInteger(currentReceiptRecord.instanceVersion) &&
        (!isRemovalRequest || (currentReceiptRecord.instanceId === currentRequestBody.instanceId &&
          currentReceiptRecord.instanceVersion === currentRequestBody.expectedInstanceVersion + 1));
    default:
      return true;
  }
}

// 검증이 끝난 영수증만 보관한다. 후속 상태 조회를 재시도할 때는 원래 조정을 다시 보내지 않는다.
export function matchesDeveloperReceipt(currentReceiptRecord, currentRequestBody, currentOwnerContext) {
  if (!currentOwnerContext.owner || !currentOwnerContext.playerId || currentReceiptRecord?.ok !== true ||
      currentReceiptRecord.actorId !== currentOwnerContext.owner || currentReceiptRecord.playerId !== currentOwnerContext.playerId ||
      currentReceiptRecord.requestId !== currentRequestBody.requestId ||
      currentReceiptRecord.version !== currentRequestBody.expectedVersion + 1) return false;
  if (currentReceiptRecord.asset !== currentRequestBody.asset || currentReceiptRecord.operation !== currentRequestBody.operation ||
      currentReceiptRecord.itemId !== currentRequestBody.itemId || currentReceiptRecord.category !== currentRequestBody.category ||
      currentReceiptRecord.quantity !== currentRequestBody.quantity) return false;
  if (![currentReceiptRecord.before, currentReceiptRecord.after].every(currentBalanceValue =>
    Number.isSafeInteger(currentBalanceValue) && currentBalanceValue >= 0)) return false;
  const expectedBalanceChange = currentRequestBody.operation === DEVELOPER_ADJUSTMENT_OPERATION.add
    ? currentRequestBody.quantity : -currentRequestBody.quantity;
  return currentReceiptRecord.after - currentReceiptRecord.before === expectedBalanceChange &&
    matchesAdjustedItem(currentReceiptRecord, currentRequestBody, currentOwnerContext);
}
