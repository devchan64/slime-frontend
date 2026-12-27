import type { State } from '../client/types';
import {FIELD_MODE} from '../client/travelContract';

/** 한 지시가 시작된 공간·플레이어를 값으로 캡처한다. 후속 상태 객체를 보관하지 않는다. */
export function fieldActionContext(state: State) {
  return {
    playerId: state.me.id,
    generation: state.generation,
    epoch: state.epoch,
    locationId: state.location.id,
    interruptionId: state.me.lastFieldInterruption?.battleId,
  };
}

export function canContinueFieldAction(context: ReturnType<typeof fieldActionContext>, state: State | null): state is State {
  return !!state && state.me.mode === FIELD_MODE
    && state.me.id === context.playerId
    && state.generation === context.generation
    && state.epoch === context.epoch
    && state.location.id === context.locationId
    && state.me.lastFieldInterruption?.battleId === context.interruptionId;
}
