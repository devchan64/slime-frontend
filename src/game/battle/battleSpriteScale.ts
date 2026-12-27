import {battleSheetScale} from '@slime/engine/battle/actionLayout';
import {hasActorHeightProfile} from '../animation/actorScale';
import {combatGuideHeights} from '../animation/monster-source-catalog';
import {battleSheetScales} from '../animation/monster-settings-catalog';
import {battleMonsterKind} from '../animation/monsterProfiles';
import {ACTOR_APPEARANCE_ID} from '../../client/actorContract';
import {ACTOR_CLIP_ACTION} from '../animation/clipContract';

export function battleSpriteScale(kind:string,action:'ready'|'attack'|'hurt',version:string):number {
  const baseVersion=version.split('.edit-')[0];
  return battleSheetScales[`${battleMonsterKind(kind)}/${action}-${baseVersion}`] ?? 1;
}

/** 전투자 체급과 시트별 기준 신체 높이를 양쪽 화면에 같은 방식으로 적용한다. */
export function calculateBattleActorSheetScale(options:{actorKind:string;action:'idle'|'attack'|'hurt';version:string;bodyHeight:number;baseScale:number;playerAttackBodyHeight:number}):number {
  if(options.actorKind===ACTOR_APPEARANCE_ID.human||options.actorKind===ACTOR_APPEARANCE_ID.player){
    if(options.action===ACTOR_CLIP_ACTION.attack){
      if(!Number.isFinite(options.playerAttackBodyHeight)||options.playerAttackBodyHeight<=0)throw Error('공격 시트의 기준 신체 높이가 올바르지 않습니다.');
      return battleSheetScale(options.bodyHeight,options.playerAttackBodyHeight);
    }
    return options.baseScale;
  }
  const kind=battleMonsterKind(options.actorKind);
  const action=options.action===ACTOR_CLIP_ACTION.idle?'ready':options.action;
  // 머리 기준과 배치 앵커로 보정한 신장에는 이전 시트 배율을 중복 적용하지 않는다.
  const guide=combatGuideHeights[`${kind}/${action}-${options.version.split('.edit-')[0]}`];
  return battleSheetScale(options.bodyHeight,hasActorHeightProfile(kind)?guide:undefined,
    options.baseScale,battleSpriteScale(kind,action,options.version));
}
