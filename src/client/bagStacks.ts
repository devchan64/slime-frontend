import {BAG_USE_ACTION} from './bag-use-validation.mjs';
import type {BagInventoryPage} from './bag';

type BagSupplyEntry = BagInventoryPage['bag']['items'][number];
type BagSupplyStack = {item: BagSupplyEntry; quantity: number; usableItemId?: string};

// 표시 수량만 합친다. 사용 명령은 한 번의 소비를 감당할 수 있는 실제 재고 행에 보낸다.
export function groupBagSupplies(items: BagSupplyEntry[]) {
  const stacks = new Map<string, BagSupplyStack>();
  for (const item of items) {
    const action = item.useAction;
    const key = JSON.stringify([item.kind, item.definitionId ?? item.id, item.grade, item.itemLevel,
      item.performanceVersion, item.weightG, action?.type, action?.consumedOnSuccess,
      action?.type === BAG_USE_ACTION.restoreHp ? action.restorationHp : [action?.markerKind, action?.validSeconds]]);
    let stack = stacks.get(key);
    if (!stack) {
      stack = {item, quantity: 0};
      stacks.set(key, stack);
    }
    stack.quantity += item.quantity;
    if (action && item.quantity >= action.consumedOnSuccess) stack.usableItemId ??= item.id;
  }
  return Array.from(stacks.values());
}
