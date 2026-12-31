export type WorkshopWaterOffer = {
  unitPriceP:number; policyVersion:number; playerVersion:number; availableQuantity:number; ownedCoins:number;
};
export const CLEAN_WATER_MATERIAL:string;
export const WATER_PURCHASE_SUFFIX:string;
export function readWorkshopWaterOffer(currentCatalogResponse:unknown):WorkshopWaterOffer|null;
