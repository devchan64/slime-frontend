import {validateRawBatches, type RawBatch} from './rawBatches';
import {BAG_ITEM_KIND} from './production-bag-validation.mjs';
import {parseGuildMaterialCatalog as parseCatalog} from './guild-trade-validation.mjs';

type GuildMaterialStock = {
  materialId:string;
  quantity:number;
  nameTranslations:{ko:string;en:string};
};
export type GuildMaterialCatalog = {
  playerVersion:number;
  policyVersion:number;
  maximumQuantity:number;
  items:(GuildMaterialStock & {unitPriceP:number;rawBatches?:RawBatch[];totalQuantity?:number})[];
  unavailableMaterials?:(GuildMaterialStock & {quantity:0;rawBatches:RawBatch[];totalQuantity:number})[];
};

export function countGuildRawMaterials(rows: RawBatch[]) {
  const counts = {available:0, protected:0, reserved:0};
  for (const row of rows) {
    counts.available += row.availableQuantity;
    counts.reserved += row.reservedQuantity;
    if (row.protected) counts.protected += row.quantity - row.reservedQuantity;
  }
  return counts;
}

export type GuildMaterialQuote={playerVersion:number;policyVersion:number;materialId:string;quantity:number;unitPriceP:number;totalPriceP:number;maximumQuantity:number};
export {parseGuildMaterialQuote,validateGuildSaleReceipt,parseCitizenshipPriceQuote,canUseCitizenshipQuote,validateCitizenshipPurchaseReceipt} from './guild-trade-validation.mjs';

export function parseGuildMaterialCatalog(value: unknown) {
  const catalog = parseCatalog(value);
  for (const item of [...catalog.items, ...(catalog.unavailableMaterials ?? [])]) {
    if (item.rawBatches === undefined && item.totalQuantity === undefined) continue;
    if (!Number.isSafeInteger(item.totalQuantity) || !item.totalQuantity) throw new Error('원물 보유량을 확인하세요.');
    validateRawBatches({kind:BAG_ITEM_KIND.material, quantity:item.totalQuantity,
      availableQuantity:item.quantity, rawBatches:item.rawBatches});
  }
  return catalog;
}
