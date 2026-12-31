import type {MainJournalPage} from './mainEventJournal';
import {QUEST_STATUS} from './quest-status.mjs';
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

// 판매 한도는 한 번의 거래에만 적용된다. 목록의 가용 수량에는 보호·예약분이 이미 제외돼 있다.
export function guildStockValue(items: GuildMaterialCatalog['items']): number | null {
  let value = 0;
  for (const item of items) {
    value += item.quantity * item.unitPriceP;
    if (!Number.isSafeInteger(value)) return null;
  }
  return value;
}

// 같은 재료를 여러 의뢰에 중복 납품할 수 없다. 견적과 의뢰장의 가용 재고가 다르면 판단을 보류한다.
export function guildDeliveryNeed(
  journal: MainJournalPage,
  sale: {expectedVersion:number; materialId:string},
  available: number,
): number | null {
  if (journal.playerVersion !== sale.expectedVersion) return null;
  let required = 0;
  for (const entry of journal.entries) {
    if (entry.status !== QUEST_STATUS.accepted) continue;
    for (const item of entry.items) {
      if (item.itemId !== sale.materialId) continue;
      if (item.owned !== available) return null;
      required += item.required;
    }
  }
  return Number.isSafeInteger(required) ? required : null;
}

// 견적과 잔액의 플레이어 버전이 다르면 서로 다른 시점의 금액을 합산하지 않는다.
export function guildBalancePreview(player: {coins:number; version:number} | undefined, version:number, change:number) {
  if (!player || player.version !== version || !Number.isSafeInteger(player.coins) || !Number.isSafeInteger(change)) return null;
  const after = player.coins + change;
  return Number.isSafeInteger(after) ? {before:player.coins, after} : null;
}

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

/** 사용자가 정한 잔액까지 선택한 배치만 팔 때의 예상치다. 판매를 요청하지 않는다. */
export function planGuildSale(target: number, balance: number, unit: number, limit: number) {
  if (![target, balance, unit, limit].every(Number.isSafeInteger) ||
      target <= 0 || balance < 0 || unit <= 0 || limit < 0) return null;
  const gap = Math.max(0, target - balance);
  const quantity = Math.min(limit, Math.ceil(gap / unit));
  const after = balance + quantity * unit;
  return Number.isSafeInteger(after) ? {quantity, after, remaining:Math.max(0, target - after)} : null;
}
