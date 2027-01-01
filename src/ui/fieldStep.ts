import {isHealthDepleted} from '../client/health-state.mjs';
import {LocalizedError} from '../client/notice';
import type {Position, State} from '../client/types';
import {canAffordFieldStep} from './terrainMovementCost';

const MOVEMENT_FP_ERROR = 'app.movementFpError';

class StepShortage extends LocalizedError {
  constructor(readonly mapId: State['map']['id'], readonly next: Position) {
    super(MOVEMENT_FP_ERROR);
  }
}

// 관리자 충전 성공 후에도 중단한 칸의 기본 비용이 충족된 경우에만 안내를 지운다.
export function resolvedStepShortage(error: unknown, state: State | null | undefined) {
  return error instanceof StepShortage && state?.map.id === error.mapId && state.me.fp !== undefined &&
    canAffordFieldStep(state.map, state.me.fp, error.next);
}

export function isFieldStepFpError(error: unknown): boolean {
  return error instanceof LocalizedError && error.key === MOVEMENT_FP_ERROR;
}

// 재접속이나 충돌로 같은 칸을 재시도할 때도 동기화된 상태에서 비용과 이동 가능 여부를 다시 확인한다.
export function assertFieldStepAllowed(currentGameState: State, nextFieldPosition: Position) {
  const currentPlayerState = currentGameState.me;
  if (currentPlayerState.fieldRest?.active) throw new LocalizedError('field.stopRestToMove');
  if (currentPlayerState.healthRecoveryPending) throw new LocalizedError('field.recoveryPending');
  if (isHealthDepleted(currentPlayerState)) throw new LocalizedError('field.healthDepleted');
  if (!canAffordFieldStep(currentGameState.map, currentPlayerState.fp, nextFieldPosition)) throw new StepShortage(currentGameState.map.id, {...nextFieldPosition});
}
