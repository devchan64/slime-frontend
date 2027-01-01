import {CLEAN_WATER_MATERIAL} from './workshop-water.mjs';
import type {WorkshopBatchSlot} from './workshop';

export const WOVEN_CLOTH_MATERIAL = 'woven-cloth';
export const REED_THREAD_MATERIAL = 'reed-thread-low';
export const RABBIT_THREAD_MATERIAL = 'rabbit-thread-low';

// 공방이 실제 선택지로 제공한 배치만 센다. 원물·미수령 계약·다른 등급의 실은 합산하지 않는다.
export function missingWorkshopBatchCount(currentBatchSlot: WorkshopBatchSlot, requestedProductQuantity: number) {
  const availableBatchQuantity = currentBatchSlot.choices.reduce(
    (availableMaterialCount, currentBatchChoice) => availableMaterialCount + currentBatchChoice.ownedQuantity, 0);
  return Math.max(0, currentBatchSlot.requiredQuantity * requestedProductQuantity - availableBatchQuantity);
}

// 의뢰별 예시 수량은 현재 플레이어의 납품 의무나 예약 수량으로 사용하지 않는다.
const collectionUseMessages = new Map([
  ['boar-bristle', 'workshop.useBoarBristle'],
  ['crab-shell', 'workshop.useCrabShell'],
  ['crystal-grit', 'workshop.useCrystalGrit'],
  ['crystal-wing-fiber', 'workshop.useCrystalWingFiber'],
  ['ember-ash', 'workshop.useEmberAsh'],
  ['ember-spine', 'workshop.useEmberSpine'],
  ['grain', 'workshop.useGrain'],
  ['herb', 'workshop.useHerb'],
  ['hide', 'workshop.useHide'],
  ['iron-ore', 'workshop.useIronOre'],
  ['mist-membrane', 'workshop.useMistMembrane'],
  ['moss-shell', 'workshop.useMossShell'],
  ['moth-dust', 'workshop.useMothDust'],
  ['protein-jelly', 'workshop.useProteinJelly'],
  ['rabbit-fiber', 'workshop.useRabbitFiber'],
  ['reed-fiber', 'workshop.useReedFiber'],
  ['salt', 'workshop.useSalt'],
  ['sand-chitin', 'workshop.useSandChitin'],
  ['timber', 'workshop.useTimber'],
  ['poison-cap', 'workshop.useSnailDrop'],
  ['snail-mucus', 'workshop.useSnailDrop'],
  ['snail-shell', 'workshop.useSnailDrop'],
  [CLEAN_WATER_MATERIAL, 'workshop.useWater'],
] as const);

const productionUseMessages = new Map<string, 'workshop.useCloth' | 'workshop.useThread'>([
  [WOVEN_CLOTH_MATERIAL, 'workshop.useCloth'],
  [REED_THREAD_MATERIAL, 'workshop.useThread'],
  [RABBIT_THREAD_MATERIAL, 'workshop.useThread'],
]);

export function materialUseMessage(currentMaterialId:string, isOpenWorldPlayer?:boolean) {
  if (!isOpenWorldPlayer) return;
  return collectionUseMessages.get(currentMaterialId) ?? productionUseMessages.get(currentMaterialId);
}

export function hasGuildSaleGuide(currentMaterialId:string) {
  return collectionUseMessages.has(currentMaterialId);
}
