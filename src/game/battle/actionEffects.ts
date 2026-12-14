import type Phaser from 'phaser';
import {resolveBattleBackgroundId} from './battleBackgroundSelection.mjs';
export const BATTLE_BACKGROUND_TEXTURE_KEY='battle-forest-clearing-v1';
export const BATTLE_BACKGROUND_SOURCE_URL=new URL('../../../../slime-assets/assets/backgrounds/battle/forest-clearing-v1.png',import.meta.url).href;
export const BATTLE_HEALING_TEXTURE_KEY='battle-healing-v1';
export const BATTLE_IMPACT_TEXTURE_KEY='battle-impact-v1';
export const BATTLE_HEALING_SOURCE_URL=new URL('../../../../slime-assets/assets/sprites/effects/battle/healing-v1.png',import.meta.url).href;
export const BATTLE_IMPACT_SOURCE_URL=new URL('../../../../slime-assets/assets/sprites/effects/battle/impact-burst-v1.png',import.meta.url).href;
const BATTLE_BACKGROUND_DIRECTORY = '../../../../slime-assets/assets/backgrounds/battle/';
const FIELD_BACKGROUND_SOURCES = import.meta.glob<string>(
  '../../../../slime-assets/assets/backgrounds/battle/*-v1.png',
  { eager: true, query: '?url', import: 'default' },
);
const FIELD_BACKGROUND_IDS=new Set(Object.keys(FIELD_BACKGROUND_SOURCES).map(path=>path.slice(BATTLE_BACKGROUND_DIRECTORY.length,-'-v1.png'.length)));

export function queueFieldBattleBackground(currentRenderScene: Phaser.Scene, currentFieldMapId: string) {
  const backgroundId=resolveBattleBackgroundId(currentFieldMapId,FIELD_BACKGROUND_IDS);
  if(backgroundId==='forest-clearing')return BATTLE_BACKGROUND_TEXTURE_KEY;
  const currentBackgroundUrl = FIELD_BACKGROUND_SOURCES[BATTLE_BACKGROUND_DIRECTORY + backgroundId + '-v1.png'];
  const currentTextureKey = 'battle-' + backgroundId + '-v1';
  if (!currentRenderScene.textures.exists(currentTextureKey)) currentRenderScene.load.image(currentTextureKey, currentBackgroundUrl);
  return currentTextureKey;
}

export function preloadBattleActionEffects(currentRenderScene:Phaser.Scene){
  if(!currentRenderScene.textures.exists(BATTLE_BACKGROUND_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_BACKGROUND_TEXTURE_KEY,BATTLE_BACKGROUND_SOURCE_URL);
  if(!currentRenderScene.textures.exists(BATTLE_HEALING_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_HEALING_TEXTURE_KEY,BATTLE_HEALING_SOURCE_URL);
  if(!currentRenderScene.textures.exists(BATTLE_IMPACT_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_IMPACT_TEXTURE_KEY,BATTLE_IMPACT_SOURCE_URL);
}
