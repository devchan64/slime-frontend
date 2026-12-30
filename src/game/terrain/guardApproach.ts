import {resolveGuardDisplayPlacement} from '@slime/engine/field/guard-placement';

const QUARRY_EXIT = {
  mapId: 'broken-quarry', connectionId: 'broken-quarry-to-stonewarm',
  preferredCenter: {column: 12.5, row: 30.5},
};

type GuardMap = Parameters<typeof resolveGuardDisplayPlacement>[1];
type GuardGate = {connectionId: string; position: {column: number; row: number}};

// 길 왼편 기단이 여전히 유효할 때만 문을 오른쪽으로 돌린다. 실제 출구는 이동하지 않는다.
export function guardApproach(map: GuardMap, gate: GuardGate) {
  if (map.id === QUARRY_EXIT.mapId && gate.connectionId === QUARRY_EXIT.connectionId) {
    const preferred = QUARRY_EXIT.preferredCenter;
    const placement = resolveGuardDisplayPlacement(preferred, map);
    if (placement.position.column === preferred.column && placement.position.row === preferred.row) {
      return {placement, flipX: true};
    }
  }
  return {placement: resolveGuardDisplayPlacement(gate.position, map), flipX: false};
}
