import {fieldPlaybackSettings} from './field-playback-catalog';
import {createBoardActorAnimation as createAnimation} from '@slime/engine/actor/boardAnimation';
export {retimeActorClip} from '@slime/engine/actor/boardAnimation';
export const BOARD_ANIMATION_FRAME_RATE = fieldPlaybackSettings.fps;
export const BOARD_ANIMATION_FRAME_DURATION = 1000 / BOARD_ANIMATION_FRAME_RATE;

export function createBoardActorAnimation(sourceAnimationMetadata: unknown, playbackFrameRate = BOARD_ANIMATION_FRAME_RATE) {
  return createAnimation(sourceAnimationMetadata, playbackFrameRate);
}
