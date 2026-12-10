import type Phaser from 'phaser';
export const BATTLE_BACKGROUND_TEXTURE_KEY='battle-forest-clearing-v1';
export const BATTLE_BACKGROUND_SOURCE_URL=new URL('../../../../slime-assets/assets/backgrounds/battle/forest-clearing-v1.png',import.meta.url).href;
export const BATTLE_HEALING_TEXTURE_KEY='battle-healing-v1';
export const BATTLE_IMPACT_TEXTURE_KEY='battle-impact-v1';
export const BATTLE_HEALING_SOURCE_URL=new URL('../../../../slime-assets/assets/sprites/effects/battle/healing-v1.png',import.meta.url).href;
export const BATTLE_IMPACT_SOURCE_URL=new URL('../../../../slime-assets/assets/sprites/effects/battle/impact-v1.png',import.meta.url).href;
const BATTLE_BACKGROUND_DIRECTORY = '../../../../slime-assets/assets/backgrounds/battle/';
const FIELD_BACKGROUND_SOURCES = import.meta.glob<string>(
  '../../../../slime-assets/assets/backgrounds/battle/*-v1.png',
  { eager: true, query: '?url', import: 'default' },
);

export function queueFieldBattleBackground(currentRenderScene: Phaser.Scene, currentFieldMapId: string) {
  // 숲 공터는 기존 기본 배경을 공유한다.
  if (currentFieldMapId === 'grove') return BATTLE_BACKGROUND_TEXTURE_KEY;
  const currentBackgroundUrl = FIELD_BACKGROUND_SOURCES[BATTLE_BACKGROUND_DIRECTORY + currentFieldMapId + '-v1.png'];
  if (!currentBackgroundUrl) return BATTLE_BACKGROUND_TEXTURE_KEY;
  const currentTextureKey = 'battle-' + currentFieldMapId + '-v1';
  if (!currentRenderScene.textures.exists(currentTextureKey)) currentRenderScene.load.image(currentTextureKey, currentBackgroundUrl);
  return currentTextureKey;
}

export function preloadBattleActionEffects(currentRenderScene:Phaser.Scene){
  if(!currentRenderScene.textures.exists(BATTLE_BACKGROUND_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_BACKGROUND_TEXTURE_KEY,BATTLE_BACKGROUND_SOURCE_URL);
  if(!currentRenderScene.textures.exists(BATTLE_HEALING_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_HEALING_TEXTURE_KEY,BATTLE_HEALING_SOURCE_URL);
  if(!currentRenderScene.textures.exists(BATTLE_IMPACT_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_IMPACT_TEXTURE_KEY,BATTLE_IMPACT_SOURCE_URL);
}
