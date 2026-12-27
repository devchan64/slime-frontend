import {battleSheetScale,battleBodyHeight} from '@slime/engine/battle/actionLayout';
import {fieldActorHeightPercent} from './ledger.generated';
import {fieldPlaybackSettings} from './field-playback-catalog';
import {combatGuideHeights,combatReferenceHeights,fieldReferenceHeights,registeredMonsterSources} from './monster-source-catalog';
import {ACTOR_CLIP_ACTION} from './clipContract';
const SCALED_STORY_ACTORS = ['guard', 'captain', 'pursuer', 'serk'] as const;


const actorHeightPercentages = new Map<string, number>(Object.entries(fieldActorHeightPercent));

export function hasActorHeightProfile(actorId:string){
  return actorHeightPercentages.has(actorId);
}

// 화면별 기준 신장에 인물 비율을 한 번 적용한다. 미등록 몬스터는 기존 체급을 사용한다.
export function resolveActorDisplayHeight(referenceBodyHeight:number, actorProfileId?:string, defaultSizeRatio=1){
  const registeredHeightPercent = actorProfileId ? actorHeightPercentages.get(actorProfileId) : undefined;
  return battleBodyHeight(referenceBodyHeight,registeredHeightPercent,defaultSizeRatio);
}

// 인간형 적의 전투 준비와 공격 보정 배율은 서 있는 신장을 기준으로 제작됐다.
export function monsterReferenceHeight(actorKind:string, actionName:'idle'|'walk', frameHeight:number) {
  if(actionName===ACTOR_CLIP_ACTION.idle && fieldReferenceHeights[actorKind])return fieldReferenceHeights[actorKind];
  const registeredActorKind = SCALED_STORY_ACTORS.find(currentActorKind => currentActorKind === actorKind);
  if (registeredActorKind) {
    return registeredMonsterSources[`assets/sprites/monsters/registered/${registeredActorKind}/${actionName}-v1/sheet.png`].referenceBodyHeight;
  }
  return frameHeight * fieldPlaybackSettings.monster_height_ratio;
}

/** 몬스터 대기 프레임에 적용하는 게임의 기준 배율. */
export function calculateMonsterIdleScale(actorDisplayHeight: number, idleFrameHeight: number, actorKind: string = ''): number {
  return battleSheetScale(actorDisplayHeight,monsterReferenceHeight(actorKind, ACTOR_CLIP_ACTION.idle, idleFrameHeight));
}

// 최적화 후에는 투명 여백을 포함한 셀 높이와 신체 기준 높이가 다르다.
export function calculateMonsterReadyScale(height:number, frameHeight:number, sheetId:string, version?:string){
  const guide=version && combatGuideHeights[sheetId+'/ready-'+version.split('.edit-')[0]];
  if(guide && hasActorHeightProfile(sheetId))return battleSheetScale(height,guide);
  const reference=combatReferenceHeights[sheetId+'/ready'];
  return reference && !hasActorHeightProfile(sheetId)
    ? battleSheetScale(height,reference) : calculateMonsterIdleScale(height,frameHeight,sheetId);
}

export function spectatorCombatFrameHeight(sheetId:string,action:'idle'|'attack'|'hurt',frameHeight:number){
  const reference=combatReferenceHeights[sheetId+'/'+(action===ACTOR_CLIP_ACTION.idle?ACTOR_CLIP_ACTION.ready:action)];
  return reference ? reference/fieldPlaybackSettings.monster_height_ratio : frameHeight;
}
