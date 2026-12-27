export const BAG_ITEM_KIND = Object.freeze({
  material: 'material',
  consumable: 'consumable',
  collection: 'collection',
  refined: 'refined_material',
});
export const PRODUCTION_BATCH_PREFIX = 'production-batch:';
const KNOWN_BAG_KINDS = new Set(Object.values(BAG_ITEM_KIND));
const BAG_REFINING_GRADES = new Set(['low', 'medium', 'high']);
const PRODUCTION_BATCH_FIELDS = ['batchId', 'definitionId', 'itemLevel', 'performanceVersion'];
const SUPPORTED_ITEM_LEVELS = new Set([1, 2]);

export function isBagItemKind(receivedItemKind) {
  return KNOWN_BAG_KINDS.has(receivedItemKind);
}

export function hasValidBagGrade(currentItemEntry) {
  return currentItemEntry.kind === BAG_ITEM_KIND.refined
    ? BAG_REFINING_GRADES.has(currentItemEntry.grade)
    : currentItemEntry.grade === undefined;
}

// 구형 품목은 배치 필드가 없다. 일부만 받은 경우에는 구형으로 간주하지 않는다.
export function validateProductionBagItem(currentItemEntry) {
  if (!PRODUCTION_BATCH_FIELDS.some(currentFieldName => currentItemEntry[currentFieldName] !== undefined)) return;
  const isProductionMaterial = currentItemEntry.kind === BAG_ITEM_KIND.material && currentItemEntry.useAction === undefined;
  const validProductionKind = isProductionMaterial || currentItemEntry.kind === BAG_ITEM_KIND.consumable;
  const validBatchIdentity = typeof currentItemEntry.batchId === 'string' && currentItemEntry.batchId.trim().length > 0
    && currentItemEntry.id === PRODUCTION_BATCH_PREFIX + currentItemEntry.batchId
    && typeof currentItemEntry.definitionId === 'string' && currentItemEntry.definitionId.trim().length > 0;
  const validProductionLevel = SUPPORTED_ITEM_LEVELS.has(currentItemEntry.itemLevel)
    && Number.isSafeInteger(currentItemEntry.performanceVersion) && currentItemEntry.performanceVersion >= 1;
  if (!validProductionKind || !validBatchIdentity || !validProductionLevel) {
    throw new Error('생산 배치 가방 응답이 올바르지 않습니다.');
  }
}
