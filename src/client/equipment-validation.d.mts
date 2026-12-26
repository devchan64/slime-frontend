import type {EquipmentInventoryPage} from './equipment';
export const LOADOUT_SLOT_NAMES:readonly ['main_hand','body','back','feet','tool'];
export const EQUIPMENT_SLOT_NAMES:readonly [...typeof LOADOUT_SLOT_NAMES,'off_hand'];
export function parseEquipmentInventory(currentResponseValue:unknown):EquipmentInventoryPage;

export function formatEquipmentItemName(currentItemEntry:import('./equipment').EquipmentInstanceEntry,currentLanguageCode:'ko'|'en'):string;

export const EQUIPMENT_LOADOUT_PATH: string;
export function validateEquipmentLoadoutReceipt(
  currentCommandResult: unknown, currentRequestBody: import('./equipment').EquipmentLoadoutCommand,
  originalPlayerState: Pick<import('./types').State, 'me' | 'generation'>,
): number;
