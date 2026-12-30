import type {Client} from './api';
import {GAME_STATE_PATH} from './travelContract';
import {LocalizedError} from './notice';

import {equipmentInventoryPath} from './equipment-paths.mjs';
import {EQUIPMENT_SLOT_NAMES,LOADOUT_SLOT_NAMES,isRepairCandidate,parseEquipmentInventory} from './equipment-validation.mjs';
export {ACCESSORY_SLOTS, fitsEquipmentSlot, preferredEquipmentSlot, EQUIPMENT_SLOT_NAMES,LOADOUT_SLOT_NAMES,parseEquipmentInventory,formatEquipmentItemName} from './equipment-validation.mjs';
export const EQUIPMENT_INVENTORY_CHANGED = 'equipment.inventoryChanged';
const EQUIPMENT_SYNC_FAILED = 'equipment.syncFailed';
const REPAIR_HINT = {
  workshop: 'equipment.repairWorkshop',
  unequip: 'equipment.repairUnequip',
  wornOut: 'equipment.repairWornOut',
} as const;

// 장착을 풀었을 때 공방 목록에 들어가는 장비만 해제를 안내한다.
export function brokenEquipmentHint(item: EquipmentInstanceEntry) {
  if (item.currentDurability !== 0 || item.reserved) return;
  if (isRepairCandidate(item)) return REPAIR_HINT.workshop;
  if (item.equippedSlot && isRepairCandidate({...item, equippedSlot: null})) return REPAIR_HINT.unequip;
  return REPAIR_HINT.wornOut;
}

export type EquipmentSlotName = typeof LOADOUT_SLOT_NAMES[number];
type StoredEquipmentSlot = typeof EQUIPMENT_SLOT_NAMES[number];
export type EquipmentInstanceEntry = {
  instanceId: string; definitionId: string; definitionVersion: number; stateVersion: number;
  nameTranslations: {ko: string; en: string}; description: string; slot: StoredEquipmentSlot;
  equippedSlot: StoredEquipmentSlot | null; reserved: boolean;
  category?: string;
  weaponSkill?: {id: string; nameTranslations: {ko: string; en: string}} | null;
  itemLevel?:number; performanceVersion?:number;
  currentDurability: number; maxDurability: number; weightG: number;
  statBonus: {attackFlat: number; defenseFlat: number};
};
export type AttackWeightLimit = {
  cost: number; missingBaseHundredths: number; maximumWeightG?: number; reduceWeightG?: number;
};
type WorldAttackBudget = {
  baseHundredths: number; effectiveHundredths: number; gramsPerAp: number;
  basic: AttackWeightLimit; preserve: AttackWeightLimit;
};
export function equipmentMaximum(summary: EquipmentActionPointSummary) {
  return summary.worldAttackBudget ? summary.worldAttackBudget.effectiveHundredths / 100 : summary.effectiveMaxAp;
}
export type EquipmentActionPointSummary = {worldAttackBudget?:WorldAttackBudget;policyVersion:1;minimumEffectiveAp?:number;totalWeightG:number;baseMaxAp:number;penaltyAp:number;effectiveMaxAp:number};
export type EquipmentInventoryPage = {
  actionPoints?:EquipmentActionPointSummary;
  accessoryActionPoints?:Record<string,Partial<Record<EquipmentSlotName,EquipmentActionPointSummary>>>;
  equipActionPoints?:Record<string,EquipmentActionPointSummary>;
  unequipActionPoints?:Partial<Record<StoredEquipmentSlot,EquipmentActionPointSummary>>;
  serverTime: number; playerVersion: number; items: EquipmentInstanceEntry[];
  slots: Partial<Record<StoredEquipmentSlot, EquipmentInstanceEntry>>;
  knownEquipmentWeightG: number; nextCursor: string | null;
};
export type BagEquipmentSelection = {slot: EquipmentSlotName; instanceId: string; pageCursors: string[]};
export type EquipmentLoadoutCommand = {
  requestId: string; expectedVersion: number; slot: EquipmentSlotName;
  instanceId: string | null; expectedInstanceVersion: number | null;
};
// 뒤로 갈 때는 잘라낸 커서를 제외하므로 방금 떠난 페이지로 다시 전진할 수 있다.
export function canAcceptEquipmentPage(
  previousInventoryPage: EquipmentInventoryPage | null,
  receivedInventoryPage: EquipmentInventoryPage,
  requestedEquipmentCursors: readonly string[],
  preserveInventoryVersion: boolean,
) {
  const nextPageCursor = receivedInventoryPage.nextCursor;
  if (nextPageCursor !== null && requestedEquipmentCursors.includes(nextPageCursor)) return false;
  if (!preserveInventoryVersion) return true;
  return previousInventoryPage !== null && areEquipmentPagesCompatible(previousInventoryPage, receivedInventoryPage);
}

// 가방은 앞뒤로 이동하고 장비 목록은 뒤에 덧붙인다. 양쪽 모두 같은 버전의 서로 다른 행만 받는다.
function areEquipmentPagesCompatible(previousInventoryPage: EquipmentInventoryPage, receivedInventoryPage: EquipmentInventoryPage) {
  if (previousInventoryPage.playerVersion !== receivedInventoryPage.playerVersion) return false;
  const previousInstanceIdentifiers = new Set(previousInventoryPage.items.map(currentItemEntry => currentItemEntry.instanceId));
  return !receivedInventoryPage.items.some(currentItemEntry => previousInstanceIdentifiers.has(currentItemEntry.instanceId));
}

/** 다른 시점의 장비 상태를 하나의 목록으로 합치지 않는다. */
export function mergeEquipmentInventoryPages(previousInventoryPage: EquipmentInventoryPage | null,
  receivedInventoryPage: EquipmentInventoryPage, requestedPageCursor?: string): EquipmentInventoryPage {
  if (!requestedPageCursor) return receivedInventoryPage;
  if (!previousInventoryPage || previousInventoryPage.nextCursor !== requestedPageCursor
      || receivedInventoryPage.nextCursor === requestedPageCursor
      || !areEquipmentPagesCompatible(previousInventoryPage, receivedInventoryPage))
    throw new LocalizedError(EQUIPMENT_INVENTORY_CHANGED);
  const merged = {...receivedInventoryPage, items:[...previousInventoryPage.items, ...receivedInventoryPage.items]};
  if (receivedInventoryPage.equipActionPoints) {
    merged.equipActionPoints = {...previousInventoryPage.equipActionPoints, ...receivedInventoryPage.equipActionPoints};
  }
  if (receivedInventoryPage.accessoryActionPoints) {
    merged.accessoryActionPoints = {...previousInventoryPage.accessoryActionPoints, ...receivedInventoryPage.accessoryActionPoints};
  }
  return merged;
}

export function formatEquipmentDifference(currentBonusDifference: number) {
  return currentBonusDifference >= 0 ? `+${currentBonusDifference}` : String(currentBonusDifference);
}

// 장착 확정 후에는 상태 조회만 재시도한다. 다른 세션이나 확정 버전보다 오래된 응답을 적용하지 않는다.
export async function refreshEquipmentSnapshot(
  gameSessionClient: Pick<Client, 'request' | 'accept' | 'state'>,
  confirmedPlayerVersion: number,
  equipmentSessionMatches: () => boolean,
): Promise<boolean> {
  const originalPlayerState = gameSessionClient.state;
  if (!originalPlayerState || !equipmentSessionMatches()) return false;
  try {
    const receivedPlayerState = await gameSessionClient.request(GAME_STATE_PATH);
    if (!equipmentSessionMatches()) return false;
    if (receivedPlayerState?.me?.id !== originalPlayerState.me.id
        || receivedPlayerState.generation !== originalPlayerState.generation
        || !Number.isSafeInteger(receivedPlayerState.me.version)
        || receivedPlayerState.me.version < confirmedPlayerVersion) {
      throw new LocalizedError(EQUIPMENT_SYNC_FAILED);
    }
    gameSessionClient.accept(receivedPlayerState);
    return equipmentSessionMatches();
  } catch {
    throw new LocalizedError(EQUIPMENT_SYNC_FAILED);
  }
}

// 계약 조회와 장비 목록은 별도 요청이다. 다른 버전이나 중복 개체가 섞이면 부분 목록을 노출하지 않는다.
export async function loadRepairCandidates(
  gameSessionClient: Pick<Client, 'request'>, workshopSessionMatches: () => boolean, expectedPlayerVersion: number,
) {
  const availableRepairCandidates: Array<{id: string; nameTranslations: EquipmentInstanceEntry['nameTranslations']; repairItem: EquipmentInstanceEntry}> = [];
  const visitedInventoryCursors = new Set<string>();
  const observedInstanceIdentifiers = new Set<string>();
  let currentInventoryCursor: string | null = null;
  do {
    if (!workshopSessionMatches()) return [];
    const receivedInventoryData = await gameSessionClient.request(equipmentInventoryPath(currentInventoryCursor));
    if (!workshopSessionMatches()) return [];
    const receivedInventoryPage = parseEquipmentInventory(receivedInventoryData);
    if (receivedInventoryPage.playerVersion !== expectedPlayerVersion) throw new LocalizedError(EQUIPMENT_INVENTORY_CHANGED);
    for (const currentEquipmentItem of receivedInventoryPage.items) {
      const {instanceId, nameTranslations} = currentEquipmentItem;
      if (observedInstanceIdentifiers.has(instanceId)) throw new LocalizedError(EQUIPMENT_INVENTORY_CHANGED);
      observedInstanceIdentifiers.add(instanceId);
      if (isRepairCandidate(currentEquipmentItem)) availableRepairCandidates.push({id: instanceId, nameTranslations, repairItem: currentEquipmentItem});
    }
    currentInventoryCursor = receivedInventoryPage.nextCursor;
    if (currentInventoryCursor && visitedInventoryCursors.has(currentInventoryCursor)) throw new LocalizedError(EQUIPMENT_INVENTORY_CHANGED);
    if (currentInventoryCursor) visitedInventoryCursors.add(currentInventoryCursor);
  } while (currentInventoryCursor);
  return availableRepairCandidates;
}

// 내구도가 소진되면 장착 상태와 무관하게 전투 보너스가 사라진다.
function activeBonus(item?: EquipmentInstanceEntry) {
  return item && item.currentDurability > 0 ? item.statBonus : {attackFlat: 0, defenseFlat: 0};
}

export function compareEquipment(candidate: EquipmentInstanceEntry, equipped?: EquipmentInstanceEntry) {
  const next = activeBonus(candidate);
  const previous = activeBonus(equipped);
  return {
    attack: formatEquipmentDifference(next.attackFlat - previous.attackFlat),
    defense: formatEquipmentDifference(next.defenseFlat - previous.defenseFlat),
  };
}
