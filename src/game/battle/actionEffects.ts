import type Phaser from 'phaser';
import {storyActionBackground, DEFAULT_BATTLE_BACKGROUND, landscapeId, resolveBattleBackgroundId} from './battleBackgroundSelection.mjs';


export const BATTLE_BACKGROUND_TEXTURE_KEY='battle-forest-clearing-v1';
export const BATTLE_BACKGROUND_SOURCE_URL=new URL('../../../../slime-assets/assets/backgrounds/battle/forest-clearing-v1.png',import.meta.url).href;
export const BATTLE_HEALING_TEXTURE_KEY='battle-healing-v1';
export const BATTLE_IMPACT_TEXTURE_KEY='battle-impact-v1';
export const BATTLE_HEALING_SOURCE_URL=new URL('../../../../slime-assets/assets/sprites/effects/battle/healing-v1.png',import.meta.url).href;
export const BATTLE_IMPACT_SOURCE_URL=new URL('../../../../slime-assets/assets/sprites/effects/battle/impact-burst-v1.png',import.meta.url).href;
const BATTLE_BACKGROUND_DIRECTORY = '../../../../slime-assets/assets/backgrounds/battle/';
const ACTION_BACKGROUND_SOURCES = import.meta.glob<string>(
  '../../../../slime-assets/assets/backgrounds/battle/*-v1.png',
  { eager: true, query: '?url', import: 'default' },
);
const ACTION_BACKGROUND_IDS=new Set(Object.keys(ACTION_BACKGROUND_SOURCES).map(path=>path.slice(BATTLE_BACKGROUND_DIRECTORY.length,-'-v1.png'.length)));

const STORY_BACKGROUND_SOURCES = import.meta.glob<string>(
  '../../../../slime-assets/assets/backgrounds/battle/*-main.png',
  { eager: true, query: '?url', import: 'default' },
);
const PNG_EXTENSION = '.png';

// 전용 에셋이 없는 공개 샘플에서는 기존 지역 배경을 사용한다.
export function queueStoryBackground(scene: Phaser.Scene, sceneId: string | undefined, fieldId: string) {
  const key = storyActionBackground(sceneId, fieldId);
  if (!key || scene.textures.exists(key)) return;
  const url = STORY_BACKGROUND_SOURCES[BATTLE_BACKGROUND_DIRECTORY + key + PNG_EXTENSION];
  if (url) scene.load.image(key, url);
}

const TERRAIN_BACKGROUNDS = import.meta.glob<string>(
  '../../../../slime-assets/assets/backgrounds/battlefield/*-v1.png',
  { eager: true, query: '?url', import: 'default' },
);

export function queueBattleBackgrounds(scene: Phaser.Scene, mapId: string) {
  const action = queueActionBackground(scene, mapId);
  const version = 'v1';
  const terrainUrl = (id: string) => TERRAIN_BACKGROUNDS[`../../../../slime-assets/assets/backgrounds/battlefield/${id}-${version}.png`];
  const terrainId = terrainUrl(mapId) ? mapId : landscapeId(mapId);
  const url = terrainUrl(terrainId);
  if (!url) return { action, terrain: action };
  const terrain = `battlefield-${terrainId}-${version}`;
  if (!scene.textures.exists(terrain)) scene.load.image(terrain, url);
  return { action, terrain };
}

export function actionBackground(currentFieldMapId:string) {
  const backgroundId=resolveBattleBackgroundId(currentFieldMapId,ACTION_BACKGROUND_IDS);
  if(backgroundId===DEFAULT_BATTLE_BACKGROUND)return {key:BATTLE_BACKGROUND_TEXTURE_KEY,url:BATTLE_BACKGROUND_SOURCE_URL};
  const currentBackgroundUrl = ACTION_BACKGROUND_SOURCES[BATTLE_BACKGROUND_DIRECTORY + backgroundId + '-v1.png'];
  const currentTextureKey = 'battle-' + backgroundId + '-v1';
  return {key:currentTextureKey,url:currentBackgroundUrl};
}

function queueActionBackground(currentRenderScene: Phaser.Scene, currentFieldMapId: string) {
  const {key:currentTextureKey,url:currentBackgroundUrl}=actionBackground(currentFieldMapId);
  if (!currentRenderScene.textures.exists(currentTextureKey)) currentRenderScene.load.image(currentTextureKey, currentBackgroundUrl);
  return currentTextureKey;
}

export function preloadBattleActionEffects(currentRenderScene:Phaser.Scene){
  if(!currentRenderScene.textures.exists(BATTLE_BACKGROUND_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_BACKGROUND_TEXTURE_KEY,BATTLE_BACKGROUND_SOURCE_URL);
  if(!currentRenderScene.textures.exists(BATTLE_HEALING_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_HEALING_TEXTURE_KEY,BATTLE_HEALING_SOURCE_URL);
  if(!currentRenderScene.textures.exists(BATTLE_IMPACT_TEXTURE_KEY))currentRenderScene.load.image(BATTLE_IMPACT_TEXTURE_KEY,BATTLE_IMPACT_SOURCE_URL);
}
