import {fieldActorHeightPercent} from './ledger.generated';
import {fieldPlaybackSettings} from './field-playback-catalog';
import {registeredMonsterSources} from './monster-source-catalog';

const actorHeightPercentages = new Map<string, number>(Object.entries(fieldActorHeightPercent));

export function hasActorHeightProfile(actorId:string){
  return actorHeightPercentages.has(actorId);
}

// 화면별 기준 신장에 인물 비율을 한 번 적용한다. 미등록 몬스터는 기존 체급을 사용한다.
export function resolveActorDisplayHeight(referenceBodyHeight:number, actorProfileId?:string, defaultSizeRatio=1){
  const registeredHeightPercent = actorProfileId && actorHeightPercentages.get(actorProfileId);
  return registeredHeightPercent ? referenceBodyHeight * registeredHeightPercent / 100 : referenceBodyHeight * defaultSizeRatio;
}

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
