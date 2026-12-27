// 견적 요청과 응답 검증이 같은 종류와 수량 규칙을 사용한다.
export const WORKSHOP_CONTRACT_KIND = Object.freeze({
  craft: 'craft',
  repair: 'repair',
  consumable: 'consumable',
  material: 'material',
});
export const WORKSHOP_CONTRACT_VALUES = Object.freeze(Object.values(WORKSHOP_CONTRACT_KIND));
export const INVENTORY_MATERIAL_SOURCE = 'inventory_material';

export function requiresWorkshopQuantity(currentContractKind) {
  return currentContractKind === WORKSHOP_CONTRACT_KIND.consumable
    || currentContractKind === WORKSHOP_CONTRACT_KIND.material;
}

export const WORKSHOP_CONTRACT_STATUS = Object.freeze({
  claimed: 'CLAIMED', ready: 'READY', inProgress: 'IN_PROGRESS',
});

// 화면 시계와 무관하게 서버 응답 시각으로 판정하며, 수령 기록이 있으면 완료 시각보다 우선한다.
export function expectedWorkshopStatus(currentContractRecord, currentServerTime) {
  if (currentContractRecord.claimedAt !== null) return WORKSHOP_CONTRACT_STATUS.claimed;
  return currentServerTime >= currentContractRecord.readyAt
    ? WORKSHOP_CONTRACT_STATUS.ready : WORKSHOP_CONTRACT_STATUS.inProgress;
}
