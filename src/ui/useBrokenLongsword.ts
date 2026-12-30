import {useEffect, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {EQUIPMENT_INVENTORY_PATH} from '../client/equipment-paths.mjs';
import {LOADOUT_SLOT_NAMES, parseEquipmentInventory} from '../client/equipment-validation.mjs';

const [MAIN_HAND] = LOADOUT_SLOT_NAMES;
const LONGSWORD_CATEGORY = 'longsword';

export function longswordCondition(response: unknown, playerVersion: number) {
  const inventory = parseEquipmentInventory(response);
  const weapon = inventory.slots[MAIN_HAND];
  const current = inventory.playerVersion >= playerVersion;
  const equippedBroken = current && weapon?.category === LONGSWORD_CATEGORY && weapon.currentDurability === 0;
  const storedBroken = current && !weapon && inventory.items.some(item =>
    item.category === LONGSWORD_CATEGORY && item.currentDurability === 0 && !item.equippedSlot && !item.reserved);
  return {equippedBroken, needsRepair: equippedBroken || storedBroken};
}

// 전투 준비 또는 공격 제한이 발생한 화면에서만 장착 정보를 조회한다.
// 다른 캐릭터·화면의 응답이나 조회 실패는 기존 안내와 전투 규칙에 영향을 주지 않는다.
export function useBrokenLongsword(client: Client, screenKey: string | null, playerVersion: number) {
  const [result, setResult] = useState<({key:string} & ReturnType<typeof longswordCondition>) | null>(null);
  useEffect(() => {
    setResult(null);
    if (!screenKey) return;
    let active = true;
    client.request(EQUIPMENT_INVENTORY_PATH)
      .then(response => {
        if (active) setResult({key:screenKey, ...longswordCondition(response, playerVersion)});
      })
      .catch(() => { if (active) setResult(null); });
    return () => { active = false; };
  }, [client, screenKey, playerVersion]);
  return result?.key === screenKey ? result : {equippedBroken:false, needsRepair:false};
}
