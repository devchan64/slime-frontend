import {battleSheetScales} from '../animation/monster-settings-catalog';
import {battleMonsterKind} from '../animation/monsterProfiles';
export function battleSpriteScale(kind:string,action:'ready'|'attack'|'hurt',version:string):number {
  const baseVersion=version.split('.edit-')[0];
  return battleSheetScales[`${battleMonsterKind(kind)}/${action}-${baseVersion}`] ?? 1;
}

/** 전투자 체급과 시트별 기준 신체 높이를 양쪽 화면에 같은 방식으로 적용한다. */
export function calculateBattleActorSheetScale(options:{actorKind:string;action:'idle'|'attack'|'hurt';version:string;bodyHeight:number;baseScale:number;playerAttackBodyHeight:number}):number {
  if(options.actorKind==='human'||options.actorKind==='player'){
    if(options.action==='attack'){
      if(!Number.isFinite(options.playerAttackBodyHeight)||options.playerAttackBodyHeight<=0)throw Error('공격 시트의 기준 신체 높이가 올바르지 않습니다.');
      return options.bodyHeight/options.playerAttackBodyHeight;
    }
    return options.baseScale;
  }
  return options.baseScale*battleSpriteScale(options.actorKind,options.action==='idle'?'ready':options.action,options.version);
}
