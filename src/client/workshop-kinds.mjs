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
