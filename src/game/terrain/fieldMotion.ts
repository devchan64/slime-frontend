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

import {FieldMotion as EngineFieldMotion, type FieldActor} from '@slime/engine/actor/fieldMotion';
import {FIELD_TILE_MOVEMENT_DURATION_MS} from './movementTransition';
import {FIELD_MODE} from '../../client/travelContract';

export type {FieldActor} from '@slime/engine/actor/fieldMotion';

// 접지 오프셋을 전부 적용하면 카메라 중심의 몸통까지 걸음마다 앞뒤로 흔들린다.
const FIELD_CONTACT_WEIGHT = 0.25;

export class FieldMotion extends EngineFieldMotion {
  // 경로와 그림자는 정속으로 이동하고 6fps 접지 계산은 걷기 자세에만 사용한다.
  private readonly poses = new EngineFieldMotion(FIELD_TILE_MOVEMENT_DURATION_MS, {walkingFps: BOARD_ANIMATION_FRAME_RATE});

  constructor() {
    super(FIELD_TILE_MOVEMENT_DURATION_MS);
  }

  override clear() {
    super.clear();
    this.poses.clear();
  }

  override sync(space: string, actors: FieldActor[], now: number) {
    super.sync(space, actors, now);
    this.poses.sync(space, actors, now);
  }

  override walkingContact(id: string, now: number) {
    const contact = this.poses.walkingContact(id, now);
    if (!contact) return;
    return {...contact, shiftX: contact.shiftX * FIELD_CONTACT_WEIGHT, shiftY: contact.shiftY * FIELD_CONTACT_WEIGHT};
  }
}
