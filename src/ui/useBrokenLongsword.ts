import {useEffect, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {EQUIPMENT_INVENTORY_PATH} from '../client/equipment-paths.mjs';
import {LOADOUT_SLOT_NAMES, parseEquipmentInventory} from '../client/equipment-validation.mjs';

const [MAIN_HAND] = LOADOUT_SLOT_NAMES;
const LONGSWORD_CATEGORY = 'longsword';

export function equippedLongswordIsBroken(response: unknown, playerVersion: number) {
  const inventory = parseEquipmentInventory(response);
  const weapon = inventory.slots[MAIN_HAND];
  return inventory.playerVersion >= playerVersion && weapon?.category === LONGSWORD_CATEGORY
    && weapon.currentDurability === 0;
}

// 전투 준비 또는 공격 제한이 발생한 화면에서만 장착 정보를 조회한다.
// 다른 캐릭터·화면의 응답이나 조회 실패는 기존 안내와 전투 규칙에 영향을 주지 않는다.
export function useBrokenLongsword(client: Client, screenKey: string | null, playerVersion: number) {
  const [brokenKey, setBrokenKey] = useState<string | null>(null);
  useEffect(() => {
    setBrokenKey(null);
    if (!screenKey) return;
    let active = true;
    client.request(EQUIPMENT_INVENTORY_PATH)
      .then(response => {
        if (active && equippedLongswordIsBroken(response, playerVersion)) setBrokenKey(screenKey);
      })
      .catch(() => { if (active) setBrokenKey(null); });
    return () => { active = false; };
  }, [client, screenKey, playerVersion]);
  return screenKey !== null && brokenKey === screenKey;
}
