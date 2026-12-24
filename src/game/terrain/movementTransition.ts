/** 전투·필드는 한 칸 4프레임, 세 칸 12프레임을 6 FPS로 재생한다. */
const HUMAN_WALK_FRAME_COUNT = 12;
import {BOARD_ANIMATION_FRAME_RATE} from '../animation/boardAnimation';
export const TILE_MOVEMENT_DURATION_MS = HUMAN_WALK_FRAME_COUNT * 1000 / BOARD_ANIMATION_FRAME_RATE;
const FIELD_MOVEMENT_BATCH_TILES = 3;
export const FIELD_TILE_MOVEMENT_DURATION_MS = TILE_MOVEMENT_DURATION_MS / FIELD_MOVEMENT_BATCH_TILES;
export const BATTLE_TILE_MOVEMENT_DURATION_MS = TILE_MOVEMENT_DURATION_MS / FIELD_MOVEMENT_BATCH_TILES;
const FIELD_MOVEMENT_SETTLE_MILLISECONDS = 90;
// 서버는 칸별 이동 승인 사이에 최소 250ms를 요구한다. 애니메이션 배속과 독립적이다.
const FIELD_STEP_REQUEST_MILLISECONDS = 250;
/** 세 칸까지 먼저 확정하되 각 칸은 서버에서 독립 판정한다. */
export function calculateFieldMovementPause(currentCompletedSteps: number, currentHasNextStep: boolean): number {
  if (currentCompletedSteps % FIELD_MOVEMENT_BATCH_TILES === 0)
    return TILE_MOVEMENT_DURATION_MS + FIELD_MOVEMENT_SETTLE_MILLISECONDS - FIELD_STEP_REQUEST_MILLISECONDS * (FIELD_MOVEMENT_BATCH_TILES - 1);
  const currentBatchStepCount = currentCompletedSteps % FIELD_MOVEMENT_BATCH_TILES;
  return currentHasNextStep ? FIELD_STEP_REQUEST_MILLISECONDS
    : currentBatchStepCount * FIELD_TILE_MOVEMENT_DURATION_MS + FIELD_MOVEMENT_SETTLE_MILLISECONDS
      - (currentBatchStepCount - 1) * FIELD_STEP_REQUEST_MILLISECONDS;
}

import {resumeWalkingPhase} from '@slime/engine/actor/movementTransition';
export {sampleGroundSegment, calculateTileMovementProgress} from '@slime/engine/actor/movementTransition';

export function calculateResumedAnimationStart(now:number, started:number, animationStart:number, count:number) {
  return resumeWalkingPhase(now, started, animationStart, count, FIELD_TILE_MOVEMENT_DURATION_MS, TILE_MOVEMENT_DURATION_MS);
}
