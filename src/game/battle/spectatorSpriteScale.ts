import {fieldReferenceHeights} from '../animation/monster-source-catalog';
import {fieldPlaybackSettings} from '../animation/field-playback-catalog';
import {calculateMonsterIdleScale,hasActorHeightProfile,resolveActorDisplayHeight} from '../animation/actorScale';
import {calculateBattleActorSheetScale} from './battleSpriteScale';

export function spectatorSpriteScale(options:{
  kind:string; profileId?:string; referenceHeight:number; frameHeight:number;
  standingFrameHeight:number; action:'board'|'idle'|'attack'|'hurt'; version:string;
  companionBodyHeight?:number; humanIdleHeight:number; humanAttackHeight:number;
}){
  const {kind,action,version,companionBodyHeight,humanIdleHeight,humanAttackHeight}=options;
  const bodyHeight=resolveActorDisplayHeight(options.referenceHeight,options.profileId);
  // 관전 응답에는 체급이 없으므로 신장 미등록 몬스터는 기존 셀 크기를 유지한다.
  if(kind!=='human' && !hasActorHeightProfile(kind)){
    const fieldHeight=action==='board' && fieldReferenceHeights[kind];
    return bodyHeight/(fieldHeight ? fieldHeight/fieldPlaybackSettings.monster_height_ratio : options.frameHeight);
  }
  if(companionBodyHeight!==undefined)return bodyHeight/companionBodyHeight;
  // 공격 셀의 여백과 무기 궤적은 신장 기준이 아니다. 일반 전투처럼 준비 자세에서 배율을 고정한다.
  const baseScale=kind==='human'?bodyHeight/humanIdleHeight
    :calculateMonsterIdleScale(bodyHeight,options.standingFrameHeight,kind);
  if(action==='board')return baseScale;
  return calculateBattleActorSheetScale({actorKind:kind,action,version,bodyHeight,baseScale,playerAttackBodyHeight:humanAttackHeight});
}
