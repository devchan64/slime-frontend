export const WORKSHOP_CONTRACT_KIND: {
  readonly craft: 'craft'; readonly repair: 'repair'; readonly consumable: 'consumable'; readonly material: 'material';
};
type WorkshopContractKind = typeof WORKSHOP_CONTRACT_KIND[keyof typeof WORKSHOP_CONTRACT_KIND];
export const WORKSHOP_CONTRACT_VALUES: readonly WorkshopContractKind[];
export const INVENTORY_MATERIAL_SOURCE: 'inventory_material';
export function requiresWorkshopQuantity(currentContractKind: string): currentContractKind is 'consumable' | 'material';
export const WORKSHOP_CONTRACT_STATUS: {
  readonly claimed: 'CLAIMED'; readonly ready: 'READY'; readonly inProgress: 'IN_PROGRESS';
};
export function expectedWorkshopStatus(currentContractRecord: {claimedAt: number | null; readyAt: number}, currentServerTime: number):
  typeof WORKSHOP_CONTRACT_STATUS[keyof typeof WORKSHOP_CONTRACT_STATUS];
