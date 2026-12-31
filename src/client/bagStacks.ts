import {BATTLE_WIN} from './gameContract';
import {BAG_ITEM_KIND} from './production-bag-validation.mjs';
import type {State} from './types';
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

// 획득 기록은 현재 보유량과 독립적이다. 여러 등급이나 원물 묶음에 중복 표시하지 않는다.
export function recentLootByStack(result: State['me']['lastResult'], stacks: BagSupplyStack[]) {
  const received = new Map<string, number>();
  if (result?.result !== BATTLE_WIN) return received;
  const totals = new Map<string, number>();
  const entries = result.rewardDistribution
    ? result.rewardDistribution.materials.map(({materialId, mineQuantity}) => ({materialId, quantity:mineQuantity}))
    : result.materials ?? [];
  for (const {materialId, quantity} of entries) {
    if (Number.isSafeInteger(quantity) && quantity > 0)
      totals.set(materialId, (totals.get(materialId) ?? 0) + quantity);
  }
  for (const [materialId, count] of totals) {
    const matches = stacks.filter(({item}) => (item.definitionId ?? item.id) === materialId &&
      (item.kind === BAG_ITEM_KIND.material || item.kind === BAG_ITEM_KIND.collection));
    if (matches.length === 1) received.set(matches[0].item.id, count);
  }
  return received;
}
