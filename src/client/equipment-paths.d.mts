export const EQUIPMENT_INVENTORY_PATH: '/v1/game/equipment';
export const EQUIPMENT_LOADOUT_PATH: string;
export function equipmentInventoryPath(afterInstanceIdentifier?: string | null): string;
export function equipmentHistoryPath(currentInstanceIdentifier: string, beforeInstanceVersion?: number | string): string;
