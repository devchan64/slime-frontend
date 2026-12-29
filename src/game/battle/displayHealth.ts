import type {Battle} from '../../client/types';
import {isHealthDepleted} from '../../client/health-state.mjs';

/** 카드 재생 중에는 쓰러질 대상의 마지막 생존 체력만 보존한다. 이동과 서버 판정은 최신 상태를 쓴다. */
export function battleDisplayHealth(current: Battle, previous: Battle | null, playing: boolean): Battle {
  if (!playing || !previous || previous.id !== current.id) return current;
  let held = false;
  const units = current.units.map(unit => {
    if (!isHealthDepleted(unit)) return unit;
    const before = previous.units.find(candidate => candidate.id === unit.id);
    if (!before || isHealthDepleted(before)) return unit;
    held = true;
    return {...unit, hp: before.hp, healthDepleted: false, healthFull: before.healthFull};
  });
  return held ? {...current, units} : current;
}
