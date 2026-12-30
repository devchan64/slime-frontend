import {validateRawBatches} from './rawBatches';
import {hasValidBagAction} from './bag-use-validation.mjs';
import {hasValidBagGrade, isBagItemKind, validateProductionBagItem} from './production-bag-validation.mjs';
import {validateTravelerPermitSummary, type TravelerPermitSummary} from './travelerPermits';
import type { State } from './types';
import {LocalizedError} from './notice';
import { canAcceptEquipmentPage, parseEquipmentInventory, type EquipmentInventoryPage } from './equipment';

export type BagInventoryPage = EquipmentInventoryPage & {bag: NonNullable<State['me']['bag']>; travelerPermitSummary?: TravelerPermitSummary};

const BAG_INVENTORY_CHANGED = 'app.bagChanged';

export function assertBagPageContinuity(previousInventoryPage: BagInventoryPage | null,
  receivedInventoryPage: BagInventoryPage, requestedEquipmentCursors: readonly string[], preserveInventoryVersion = true) {
  if (!canAcceptEquipmentPage(previousInventoryPage, receivedInventoryPage, requestedEquipmentCursors, preserveInventoryVersion)) {
    throw new LocalizedError(BAG_INVENTORY_CHANGED);
  }
}

export function parseBagInventory(currentResponseValue: unknown, currentPlayerIdentifier?: string): BagInventoryPage {
  const currentInventoryPage = parseEquipmentInventory(currentResponseValue) as BagInventoryPage;
  const currentBagSummary = currentInventoryPage.bag;
  if (!currentBagSummary || !Array.isArray(currentBagSummary.items)
      || ![currentBagSummary.capacityG,currentBagSummary.knownWeightG,currentBagSummary.unknownWeightQuantity]
        .every(currentNumberValue => Number.isSafeInteger(currentNumberValue) && currentNumberValue >= 0)) {
    throw new Error('가방 합계 응답이 올바르지 않습니다.');
  }
  const currentMaterialIdentifiers = new Set<string>();
  let calculatedKnownWeight = currentInventoryPage.knownEquipmentWeightG;
  let calculatedUnknownQuantity = 0;
  if (currentInventoryPage.travelerPermitSummary !== undefined) {
    calculatedUnknownQuantity += validateTravelerPermitSummary(currentInventoryPage.travelerPermitSummary,
      currentInventoryPage.serverTime, currentPlayerIdentifier).records.length;
  }
  for (const currentMaterialEntry of currentBagSummary.items) {
    if (!currentMaterialEntry || !isBagItemKind(currentMaterialEntry.kind) || typeof currentMaterialEntry.id !== 'string'
        || !currentMaterialEntry.id || currentMaterialIdentifiers.has(currentMaterialEntry.id)
        || !Number.isSafeInteger(currentMaterialEntry.quantity) || currentMaterialEntry.quantity < 1
        || typeof currentMaterialEntry.nameTranslations?.ko !== 'string' || typeof currentMaterialEntry.nameTranslations?.en !== 'string'
        || typeof currentMaterialEntry.description !== 'string'
        || !(currentMaterialEntry.weightG === null || Number.isSafeInteger(currentMaterialEntry.weightG) && currentMaterialEntry.weightG >= 0)) {
      throw new Error('가방 재료 응답이 올바르지 않습니다.');
    }
    if (!hasValidBagGrade(currentMaterialEntry)) throw new Error('정제 재료 등급이 올바르지 않습니다.');
    validateProductionBagItem(currentMaterialEntry);
    validateRawBatches(currentMaterialEntry);
    currentMaterialIdentifiers.add(currentMaterialEntry.id);
    if (!hasValidBagAction(currentMaterialEntry)) throw new Error('소모품 사용 응답이 올바르지 않습니다.');
    if (currentMaterialEntry.weightG === null) calculatedUnknownQuantity += currentMaterialEntry.quantity;
    else calculatedKnownWeight += currentMaterialEntry.quantity * currentMaterialEntry.weightG;
  }
  if (calculatedKnownWeight !== currentBagSummary.knownWeightG || calculatedUnknownQuantity !== currentBagSummary.unknownWeightQuantity) {
    throw new Error('가방 합계와 소지품 정보가 일치하지 않습니다.');
  }
  return currentInventoryPage;
}
