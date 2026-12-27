export {sampleGroundSegment, calculateTileMovementProgress} from '@slime/engine/actor/movementTransition';

// 이동 속도는 초당 1.5칸이다. 시트 프레임 수와 재생 속도는 이동 시간에 영향을 주지 않는다.
const WALK_TILES_PER_SECOND = 1.5;
export const FIELD_TILE_MOVEMENT_DURATION_MS = 1000 / WALK_TILES_PER_SECOND;
export const BATTLE_TILE_MOVEMENT_DURATION_MS = FIELD_TILE_MOVEMENT_DURATION_MS;
const FIELD_MOVEMENT_SETTLE_MILLISECONDS = 90;
const FIELD_STEP_REQUEST_MILLISECONDS = 250;

/** 경로마다 하나씩 만든다. 확정된 이동이 약 417ms 남았을 때 다음 요청을 준비한다.
 * 응답 지연은 남은 시간에서 차감하고 이전 이동이 끝났다면 새 확정 시각부터 계산한다. */
export function createFieldMovementSchedule() {
  let expectedArrivalTime = 0;
  return function calculateMovementDelay(confirmedAtMilliseconds: number, hasNextStep: boolean) {
    expectedArrivalTime = Math.max(expectedArrivalTime, confirmedAtMilliseconds) + FIELD_TILE_MOVEMENT_DURATION_MS;
    const remainingMovementTime = expectedArrivalTime - confirmedAtMilliseconds;
    if (!hasNextStep) return remainingMovementTime + FIELD_MOVEMENT_SETTLE_MILLISECONDS;
    return Math.max(FIELD_STEP_REQUEST_MILLISECONDS,
      remainingMovementTime - FIELD_TILE_MOVEMENT_DURATION_MS + FIELD_STEP_REQUEST_MILLISECONDS);
  };
}

export function createFieldMovementPause() {
  const calculateMovementDelay = createFieldMovementSchedule();
  return (_completedStepCount: number, hasNextStep = true) => new Promise<void>(resolveMovementPause =>
    setTimeout(resolveMovementPause, calculateMovementDelay(performance.now(), hasNextStep)));
}
