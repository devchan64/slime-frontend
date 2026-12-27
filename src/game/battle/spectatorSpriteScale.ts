import {battleSheetScale} from '@slime/engine/battle/actionLayout';
import {fieldReferenceHeights} from '../animation/monster-source-catalog';
import {fieldPlaybackSettings} from '../animation/field-playback-catalog';
import {calculateMonsterReadyScale,calculateMonsterIdleScale,hasActorHeightProfile,resolveActorDisplayHeight} from '../animation/actorScale';
import {calculateBattleActorSheetScale} from './battleSpriteScale';
import {ACTOR_APPEARANCE_ID} from '../../client/actorContract';
const BOARD_SPRITE_ACTION = 'board';


export function spectatorSpriteScale(options:{
  sheetId?:string; defaultSizeRatio?:number; readyVersion?:string;
  kind:string; profileId?:string; referenceHeight:number; frameHeight:number;
  standingFrameHeight:number; action:'board'|'idle'|'attack'|'hurt'; version:string;
  companionBodyHeight?:number; humanIdleHeight:number; humanAttackHeight:number;
}){
  const {kind,action,version,companionBodyHeight,humanIdleHeight,humanAttackHeight}=options;
  const bodyHeight=resolveActorDisplayHeight(options.referenceHeight,options.profileId,options.defaultSizeRatio);
  if(action!==BOARD_SPRITE_ACTION && kind!==ACTOR_APPEARANCE_ID.human && options.sheetId){
    const baseScale=calculateMonsterReadyScale(bodyHeight,options.standingFrameHeight,options.sheetId,options.readyVersion);
    return calculateBattleActorSheetScale({actorKind:options.sheetId,action,version,bodyHeight,baseScale,playerAttackBodyHeight:humanAttackHeight});
  }
  // 기존 관전판과 시트 ID가 없는 호출에서 신장 미등록 몬스터는 기존 셀 크기를 유지한다.
  if(kind!==ACTOR_APPEARANCE_ID.human && !hasActorHeightProfile(kind)){
    const fieldHeight=action===BOARD_SPRITE_ACTION && fieldReferenceHeights[kind];
    return bodyHeight/(fieldHeight ? fieldHeight/fieldPlaybackSettings.monster_height_ratio : options.frameHeight);
  }
  if(companionBodyHeight!==undefined)return battleSheetScale(bodyHeight,companionBodyHeight);
  // 공격 셀의 여백과 무기 궤적은 신장 기준이 아니다. 일반 전투처럼 준비 자세에서 배율을 고정한다.
  const baseScale=kind===ACTOR_APPEARANCE_ID.human?battleSheetScale(bodyHeight,humanIdleHeight)
    :calculateMonsterIdleScale(bodyHeight,options.standingFrameHeight,kind);
  if(action===BOARD_SPRITE_ACTION)return baseScale;
  return calculateBattleActorSheetScale({actorKind:kind,action,version,bodyHeight,baseScale,playerAttackBodyHeight:humanAttackHeight});
}
