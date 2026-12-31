export const CLEAN_WATER_MATERIAL = 'clean-water';
export const WATER_PURCHASE_SUFFIX = '/water-purchases';

// 이전 서버는 판매 제안을 보내지 않는다. 수량이나 가격이 불확실하면 구매를 표시하지 않는다.
export function readWorkshopWaterOffer(currentCatalogResponse) {
  const currentWaterOffer = currentCatalogResponse?.waterOffer;
  if (currentWaterOffer?.materialId !== CLEAN_WATER_MATERIAL) return null;
  const {unitPriceP, policyVersion, playerVersion, availableQuantity, ownedCoins} = currentWaterOffer;
  if (![unitPriceP, policyVersion, playerVersion, availableQuantity, ownedCoins].every(Number.isSafeInteger)
    || unitPriceP < 1 || policyVersion < 1 || playerVersion < 0 || availableQuantity < 0 || ownedCoins < 0) return null;
  return {unitPriceP, policyVersion, playerVersion, availableQuantity, ownedCoins};
}
