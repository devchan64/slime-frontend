import {BAG_ITEM_KIND} from './production-bag-validation.mjs';

const BATTLE_SOURCE = 'battle';

export const RAW_SOURCE_LABEL = {
  workshopPurchase: 'app.rawWorkshopPurchase',
  legacy: 'app.rawLegacy',
  [BATTLE_SOURCE]: 'app.rawBattle',
  parcel: 'app.rawParcel',
  substituteHunt: 'app.rawSubstitute',
  supportReward: 'app.rawSupport',
} as const;

export const PRESERVATION_LABEL = {
  unrecorded: 'app.rawUnknownQuality',
  damaged: 'app.rawDamaged',
  normal: 'app.rawNormal',
  intact: 'app.rawIntact',
} as const;

export function preservationLabel(batch: RawBatch) {
  return PRESERVATION_LABEL[batch.preservation ?? 'unrecorded'];
}

export type RawBatch = {
  deliveryQuantity?: number;
  direct?: boolean;
  preservation?: keyof typeof PRESERVATION_LABEL;
  batchId: string;
  version: number;
  source: keyof typeof RAW_SOURCE_LABEL;
  quantity: number;
  protected: boolean;
  reservedQuantity: number;
  availableQuantity: number;
};
export type ProtectionChange = {
  materialId: string;
  batchId: string;
  batchVersion: number;
  quantity: number;
  protected: boolean;
};

export function validateRawBatches(item: {
  kind: string; quantity: number; rawBatches?: RawBatch[]; availableQuantity?: number;
}) {
  if (item.rawBatches === undefined && item.availableQuantity === undefined) return;
  const invalid = () => new Error('원물 배치 수량과 보호 상태를 확인하세요.');
  if (!Array.isArray(item.rawBatches) ||
      (item.kind !== BAG_ITEM_KIND.material && item.kind !== BAG_ITEM_KIND.collection)) throw invalid();
  const seen = new Set<string>();
  let total = 0;
  let available = 0;
  for (const row of item.rawBatches) {
    if (!row || typeof row.batchId !== 'string' || !row.batchId || seen.has(row.batchId)
        || typeof row.source !== 'string' || !Object.prototype.hasOwnProperty.call(RAW_SOURCE_LABEL, row.source)
        || (row.direct !== undefined && typeof row.direct !== 'boolean')
        || (row.direct && row.source !== BATTLE_SOURCE)
        || (row.deliveryQuantity !== undefined && (!Number.isSafeInteger(row.deliveryQuantity)
          || row.deliveryQuantity < 0 || row.deliveryQuantity > row.availableQuantity
          || (row.deliveryQuantity > 0 && !row.direct)))
        || (row.preservation !== undefined && (typeof row.preservation !== 'string'
          || !Object.prototype.hasOwnProperty.call(PRESERVATION_LABEL, row.preservation)))
        || !Number.isSafeInteger(row.version) || row.version < 1 || typeof row.protected !== 'boolean'
        || !Number.isSafeInteger(row.quantity) || row.quantity < 1
        || !Number.isSafeInteger(row.reservedQuantity) || row.reservedQuantity < 0 || row.reservedQuantity > row.quantity
        || row.availableQuantity !== (row.protected ? 0 : row.quantity - row.reservedQuantity)) throw invalid();
    seen.add(row.batchId);
    total += row.quantity;
    available += row.availableQuantity;
  }
  if (total !== item.quantity || available !== item.availableQuantity) throw invalid();
}

export function protectionChange(materialId: string, batch: RawBatch, quantity: number): ProtectionChange | null {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > batch.quantity - batch.reservedQuantity) return null;
  return {materialId, batchId: batch.batchId, batchVersion: batch.version, quantity, protected: !batch.protected};
}
