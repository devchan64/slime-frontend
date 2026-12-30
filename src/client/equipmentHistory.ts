import {EQUIPMENT_HISTORY_KINDS} from './equipment-history-validation.mjs';
export {EQUIPMENT_HISTORY_KINDS,parseEquipmentHistory} from './equipment-history-validation.mjs';
export type EquipmentHistorySnapshot = {ownerPlayerId:string; stateVersion:number; currentDurability:number; maxDurability:number; equippedSlot:string|null; reserved:boolean; retiredAt?:number|null};
export type EquipmentHistoryPage = {instanceId:string; nextBefore:number|null; items:Array<{
  recordId:string; kind:typeof EQUIPMENT_HISTORY_KINDS[number]; sourceId:string;
  before:EquipmentHistorySnapshot|null; after:EquipmentHistorySnapshot; createdAt:number;
}>};

export function historyDurability({before, after}: EquipmentHistoryPage['items'][number]) {
  const current = after.currentDurability + '/' + after.maxDurability;
  const changed = before && (before.currentDurability !== after.currentDurability || before.maxDurability !== after.maxDurability);
  return {
    value: changed ? before.currentDurability + '/' + before.maxDurability + ' → ' + current : current,
    depleted: !!before && before.currentDurability > 0 && after.currentDurability === 0,
  };
}
