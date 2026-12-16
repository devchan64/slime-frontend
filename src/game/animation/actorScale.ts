import {fieldPlaybackSettings} from './field-playback-catalog';
/** 몬스터 대기 프레임에 적용하는 게임의 기준 배율. */
export function calculateMonsterIdleScale(actorDisplayHeight: number, idleFrameHeight: number): number {
  return actorDisplayHeight / (idleFrameHeight * fieldPlaybackSettings.monster_height_ratio);
}
