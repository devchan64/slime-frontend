import {isHealthDepleted} from '../client/health-state.mjs';
import {LocalizedError} from '../client/notice';
import type {Position, State} from '../client/types';
import {canAffordFieldStep} from './terrainMovementCost';

// 재접속이나 충돌로 같은 칸을 재시도할 때도 동기화된 상태에서 비용과 이동 가능 여부를 다시 확인한다.
export function assertFieldStepAllowed(currentGameState: State, nextFieldPosition: Position) {
  const currentPlayerState = currentGameState.me;
  if (currentPlayerState.fieldRest?.active) throw new LocalizedError('field.stopRestToMove');
  if (currentPlayerState.healthRecoveryPending) throw new LocalizedError('field.recoveryPending');
  if (isHealthDepleted(currentPlayerState)) throw new LocalizedError('field.healthDepleted');
  if (!canAffordFieldStep(currentGameState.map, currentPlayerState.fp, nextFieldPosition)) throw new LocalizedError('app.movementFpError');
}
