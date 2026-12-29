import {airShadowForIdleSheet} from '../terrain/monsterField';
import {registeredMonsterSources} from '../animation/monster-source-catalog';

import {validateBattleShadowSettings, DEFAULT_BATTLE_SPRITE_SHADOW, type BattleShadowSettings} from '@slime/engine/battle/battleShadow';
export * from '@slime/engine/battle/battleShadow';

const currentShadowImageFiles = import.meta.glob<string>('../../../../slime-assets/assets/sprites/monsters/registered/*/*/sheet.png',{eager:true,query:'?url',import:'default'});
const currentShadowProfiles = new Map<string,BattleShadowSettings>();
for (const [currentSourcePath,currentSourceRecord] of Object.entries(registeredMonsterSources)) {
  const currentImageUrl = currentShadowImageFiles['../../../../slime-assets/'+currentSourcePath];
  if ('battleShadow' in currentSourceRecord && currentSourceRecord.battleShadow && currentImageUrl)
    currentShadowProfiles.set(new URL(currentImageUrl,import.meta.url).href,validateBattleShadowSettings(currentSourceRecord.battleShadow));
}
export function resolveBattleSpriteShadow(currentImageUrl:string,idleUrl:string=currentImageUrl):BattleShadowSettings {
  return currentShadowProfiles.get(new URL(currentImageUrl,import.meta.url).href) ?? airShadowForIdleSheet(idleUrl) ?? DEFAULT_BATTLE_SPRITE_SHADOW;
}
