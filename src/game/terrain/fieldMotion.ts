import {BOARD_ANIMATION_FRAME_RATE} from '../animation/boardAnimation';
import type { State as FieldSceneState } from '../../client/types';

// 솔로 접속에서도 이동·휴식·그리기는 동일한 본인 개체를 사용한다. 파티 원본은 유지한다.
export function withFieldPlayerActor(currentFieldState: FieldSceneState): FieldSceneState {
  const {me: localFieldPlayer, members: visibleFieldMembers} = currentFieldState;
  if (currentFieldState.battle || localFieldPlayer.mode !== FIELD_MODE ||
      visibleFieldMembers.some(fieldMemberRecord => fieldMemberRecord.id === localFieldPlayer.id)) {
    return currentFieldState;
  }
  return {...currentFieldState, members: [...visibleFieldMembers, {
    id: localFieldPlayer.id, name: localFieldPlayer.name ?? '', position: localFieldPlayer.position,
    mode: localFieldPlayer.mode, facing: localFieldPlayer.fieldFacing, costumeAppearance: localFieldPlayer.costumeAppearance,
  }]};
}

import {FieldMotion as EngineFieldMotion} from '@slime/engine/actor/fieldMotion';
import {FIELD_TILE_MOVEMENT_DURATION_MS} from './movementTransition';
import {FIELD_MODE} from '../../client/travelContract';

export type {FieldActor} from '@slime/engine/actor/fieldMotion';

export class FieldMotion extends EngineFieldMotion {
  constructor() {
    super(FIELD_TILE_MOVEMENT_DURATION_MS, {walkingFps:BOARD_ANIMATION_FRAME_RATE});
  }
}
