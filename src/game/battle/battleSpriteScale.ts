/** 공격 기준 외형보다 크게 생성된 시트는 전환 시 동일한 몸체 크기로 표시한다. */
const BATTLE_SPRITE_SCALE:Record<string,number> = {
  'giant/hurt-v1': 349 / 415,
};
export function battleSpriteScale(kind:string,action:'ready'|'attack'|'hurt',version:string):number {
  const baseVersion=version.split('.edit-')[0];
  return BATTLE_SPRITE_SCALE[`${kind==='ash-fox-combat'?'ash-fox':kind}/${action}-${baseVersion}`] ?? 1;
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
