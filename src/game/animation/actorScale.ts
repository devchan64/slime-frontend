import {fieldPlaybackSettings} from './field-playback-catalog';
import {registeredMonsterSources} from './monster-source-catalog';

// 인간형 적의 전투 준비와 공격 보정 배율은 서 있는 신장을 기준으로 제작됐다.
export function monsterReferenceHeight(actorKind:string, actionName:'idle'|'walk', frameHeight:number) {
  if(actorKind==='guard'||actorKind==='captain'||actorKind==='pursuer'||actorKind==='serk'){
    return registeredMonsterSources[`assets/sprites/monsters/registered/${actorKind}/${actionName}-v1/sheet.png`].referenceBodyHeight;
  }
  return frameHeight * fieldPlaybackSettings.monster_height_ratio;
}

/** 몬스터 대기 프레임에 적용하는 게임의 기준 배율. */
export function calculateMonsterIdleScale(actorDisplayHeight: number, idleFrameHeight: number, actorKind: string = ''): number {
  return actorDisplayHeight / monsterReferenceHeight(actorKind,'idle',idleFrameHeight);
}
