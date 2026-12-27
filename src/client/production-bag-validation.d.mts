export const BAG_ITEM_KIND: Readonly<{
  material: 'material';
  consumable: 'consumable';
  collection: 'collection';
  refined: 'refined_material';
}>;
export const PRODUCTION_BATCH_PREFIX: string;
export function isBagItemKind(receivedItemKind: unknown): boolean;
export function hasValidBagGrade(currentItemEntry: Record<string, unknown>): boolean;
export function validateProductionBagItem(currentItemEntry: Record<string, unknown>): void;
