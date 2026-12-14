/** 공격 기준 외형보다 크게 생성된 시트는 전환 시 동일한 몸체 크기로 표시한다. */
const BATTLE_SPRITE_SCALE:Record<string,number> = {
  'giant/hurt-v1': 349 / 415,
};
export function battleSpriteScale(kind:string,action:'ready'|'attack'|'hurt',version:string):number {
  const baseVersion=version.split('.edit-')[0];
  return BATTLE_SPRITE_SCALE[`${kind==='ash-fox-combat'?'ash-fox':kind}/${action}-${baseVersion}`] ?? 1;
}
