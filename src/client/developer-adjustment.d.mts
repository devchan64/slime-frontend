export const DEVELOPER_ADJUSTMENT_PATH: string;
export const DEVELOPER_ITEM_CATEGORY: {
  readonly batch: 'production_batch';
  readonly permit: 'traveler_permit';
  readonly equipment: 'equipment';
  readonly skillCard: 'skill_card';
};
export const DEVELOPER_ADJUSTMENT_OPERATION: {readonly add: 'ADD'; readonly remove: 'REMOVE'};
export type DeveloperAssetName = 'CP' | 'SP' | 'P';
export type DeveloperAdjustmentPayload = {
  requestId: string;
  expectedVersion: number;
  operation: 'ADD' | 'REMOVE';
  asset: DeveloperAssetName | 'ITEM';
  category?: string;
  itemId?: string;
  batchId?: string;
  itemLevel?: number;
  instanceId?: string;
  instanceVersion?: number;
  expectedInstanceVersion?: number;
  cityId?: string;
  issuerId?: string;
  quantity: number;
};
export type DeveloperReceiptRecord = {
  requestId: string;
  actorId: string;
  playerId: string;
  asset: DeveloperAssetName | 'ITEM';
  category?: string;
  itemId?: string;
  batchId?: string;
  itemLevel?: number;
  instanceId?: string;
  instanceVersion?: number;
  expectedInstanceVersion?: number;
  cityId?: string;
  issuerId?: string;
  operation: 'ADD' | 'REMOVE';
  quantity: number;
  before: number;
  after: number;
  version: number;
  createdAt: number;
  ok: boolean;
  batch?: {batchId: string; productionResult: {productId: string; itemLevel: number}};
  permit?: {playerId: string; cityId: string; issuerId: string};
};

export function matchesDeveloperReceipt(
  currentReceiptRecord: unknown,
  currentRequestBody: DeveloperAdjustmentPayload,
  currentOwnerContext: {owner?: string; playerId?: string; allowMissingBatchId?: boolean},
): currentReceiptRecord is DeveloperReceiptRecord;
