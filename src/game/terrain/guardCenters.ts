import {MAP_TILE_WIDTH} from '@slime/engine/camera/renderMetrics';
import {GUARD_CENTER_FOOTPRINT_SIZE} from '@slime/engine/field/guard-placement';
import type Phaser from 'phaser';
import {parseGuardCenterCatalog} from './guardCenterCatalog';
import guardCenterCatalogSource from '../../../../slime-assets/assets/ui/guard-centers.yaml?raw';

const ASSET_ROOT = '../../../../slime-assets/';
const GUARD_CENTER_IMAGES = import.meta.glob<string>([
  '../../../../slime-assets/assets/buildings/guard-center-*-main.png',
  '../../../../slime-assets/assets/buildings/guard-center-*-v1.png',
], {eager:true,query:'?url',import:'default'});
const guardTextureKey = (style:string) => `guard-center-${style}`;
const GUARD_CENTER_VISUAL_CATALOG = parseGuardCenterCatalog(guardCenterCatalogSource);
// 모든 등록 경로를 먼저 확인해 누락 시 일부 이미지만 대기열에 남지 않게 한다.
const guardTextures = Object.entries(GUARD_CENTER_VISUAL_CATALOG.styles).map(([style,record]) => {
  const url = GUARD_CENTER_IMAGES[ASSET_ROOT + record.path];
  if (!url) throw Error('경비센터 이미지 누락: '+record.path);
  return {key:guardTextureKey(style),url};
});

export function preloadGuardCenterSprites(scene:Phaser.Scene) {
  for (const {key,url} of guardTextures) scene.load.image(key,url);
}
export function drawGuardCenterSprite(currentGameScene:Phaser.Scene,currentCityIdentifier:string,currentScreenPosition:{x:number;y:number}) {
  const currentStyleName = GUARD_CENTER_VISUAL_CATALOG.cities[currentCityIdentifier];
  if(!currentStyleName) throw new Error(`경비센터 외형 미등록: ${currentCityIdentifier}`);
  const currentStyleRecord = GUARD_CENTER_VISUAL_CATALOG.styles[currentStyleName];
  const currentTextureKey = guardTextureKey(currentStyleName);
  if(!currentGameScene.textures.exists(currentTextureKey)) throw new Error('경비센터 이미지 로드 실패');
  const currentGuardImage = currentGameScene.add.image(currentScreenPosition.x+currentStyleRecord.offsetX,currentScreenPosition.y+currentStyleRecord.offsetY,currentTextureKey);
  return currentGuardImage.setOrigin(currentStyleRecord.anchorX,currentStyleRecord.anchorY).setScale((MAP_TILE_WIDTH*GUARD_CENTER_FOOTPRINT_SIZE)/currentGuardImage.width);
}
