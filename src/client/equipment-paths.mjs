export const EQUIPMENT_INVENTORY_PATH = '/v1/game/equipment';
export const EQUIPMENT_LOADOUT_PATH = EQUIPMENT_INVENTORY_PATH + '/loadout';
const EQUIPMENT_HISTORY_SUFFIX = '/history';
const INVENTORY_AFTER_QUERY = '?after=';
const HISTORY_BEFORE_QUERY = '?before=';

export function equipmentInventoryPath(afterInstanceIdentifier) {
  return EQUIPMENT_INVENTORY_PATH + (afterInstanceIdentifier ? INVENTORY_AFTER_QUERY + encodeURIComponent(afterInstanceIdentifier) : '');
}

export function equipmentHistoryPath(currentInstanceIdentifier, beforeInstanceVersion) {
  const currentHistoryPath = EQUIPMENT_INVENTORY_PATH + '/' + encodeURIComponent(currentInstanceIdentifier) + EQUIPMENT_HISTORY_SUFFIX;
  return currentHistoryPath + (beforeInstanceVersion ? HISTORY_BEFORE_QUERY + encodeURIComponent(beforeInstanceVersion) : '');
}
