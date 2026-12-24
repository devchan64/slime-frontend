import {actorArtworkDirections} from './monster-settings-catalog';
import {BOARD_ACTOR_SCREEN_DIRECTION} from '@slime/engine/actor/facing';
export * from '@slime/engine/actor/facing';
/** 원본 그림 방향은 클립의 논리 방향과 다를 수 있다. */
export function resolveActorArtworkDirection(currentActorKind: string): "down_left" | "down_right" {
  return actorArtworkDirections[currentActorKind] ?? BOARD_ACTOR_SCREEN_DIRECTION;
}
