import type {Battle} from './types';

type BattleMoveOption = Battle['tactics']['moves'][number];

/** 확정 추가 비용으로 도달할 수 없는 구간은 표시에서만 제외하고 요청 좌표는 유지한다. */
export function reachableBattlePath(currentMoveOption: BattleMoveOption) {
  const {path, maxReachableSteps} = currentMoveOption;
  return maxReachableSteps === undefined ? path : path.slice(0, maxReachableSteps);
}
