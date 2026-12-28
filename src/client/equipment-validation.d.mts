import type {EquipmentInventoryPage} from './equipment';
export const ACCESSORY_SLOTS:readonly ['accessory_1','accessory_2','accessory_3','accessory_4'];
export const LOADOUT_SLOT_NAMES:readonly ['main_hand','body',...typeof ACCESSORY_SLOTS];
export function fitsEquipmentSlot(itemType:string, slot:string):boolean;
export function preferredEquipmentSlot(item:import('./equipment').EquipmentInstanceEntry, slots:EquipmentInventoryPage['slots']):typeof LOADOUT_SLOT_NAMES[number] | undefined;
export const EQUIPMENT_SLOT_NAMES:readonly [...typeof LOADOUT_SLOT_NAMES,'back','feet','tool','accessory','off_hand'];
export function parseEquipmentInventory(currentResponseValue:unknown):EquipmentInventoryPage;

export function formatEquipmentItemName(currentItemEntry:import('./equipment').EquipmentInstanceEntry,currentLanguageCode:'ko'|'en'):string;

export function isRepairCandidate(currentEquipmentItem: import('./equipment').EquipmentInstanceEntry): boolean;
export function validateEquipmentLoadoutReceipt(
  currentCommandResult: unknown, currentRequestBody: import('./equipment').EquipmentLoadoutCommand,
  originalPlayerState: Pick<import('./types').State, 'me' | 'generation'>,
): number;
