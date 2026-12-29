import type Phaser from 'phaser';
import {parse} from 'yaml';
import {GAME_TOWER_TEXTURE} from '../../../packages/field-renderer/surface-policy.mjs';
import towerCatalogSource from '../../../../slime-assets/assets/ui/ward-towers.yaml?raw';

const TOWER_ASSET_ROOT = '../../../../slime-assets/';
const TOWER_TEXTURE_PREFIX = 'structure-ward-tower-';
const LEGACY_TOWER_URL = new URL('../../../../slime-assets/assets/buildings/ward-tower-v1.png', import.meta.url).href;
const managedTowerImages = import.meta.glob<string>('../../../../slime-assets/assets/buildings/ward-tower-*-main.png',
  {eager:true,query:'?url',import:'default'});
type TowerVisualProperties = {anchorX:number;anchorY:number;displayWidthAdjustment:number;displayHeightAdjustment:number};
type ManagedTowerCatalog = {schema_version:number;maps:Record<string,string>;styles:Record<string,TowerVisualProperties & {path:string}>};

function loadManagedTowers(currentCatalog:ManagedTowerCatalog) {
  if(currentCatalog.schema_version!==1) throw Error('결계탑 카탈로그 버전 오류');
  const managedTowerStyles = new Map<string,{key:string;url:string;properties:TowerVisualProperties}>();
  for(const [currentCityId,{path,...properties}] of Object.entries(currentCatalog.styles)){
    const currentTowerUrl=managedTowerImages[TOWER_ASSET_ROOT+path];
    if(!currentTowerUrl || path!==`assets/buildings/ward-tower-${currentCityId}-main.png` ||
       ![properties.anchorX,properties.anchorY].every(value=>value>=0 && value<=1) ||
       ![properties.displayWidthAdjustment,properties.displayHeightAdjustment].every(Number.isFinite))
      throw Error('결계탑 외형 오류: '+currentCityId);
    managedTowerStyles.set(currentCityId,{key:TOWER_TEXTURE_PREFIX+currentCityId,url:currentTowerUrl,properties});
  }
  const fieldManagementCities=new Map(Object.entries(currentCatalog.maps));
  for(const currentCityId of fieldManagementCities.values()){
    if(!managedTowerStyles.has(currentCityId))throw Error('관리 도시 결계탑 누락: '+currentCityId);
  }
  return {managedTowerStyles,fieldManagementCities};
}

const {managedTowerStyles,fieldManagementCities}=loadManagedTowers(parse(towerCatalogSource,{maxAliasCount:0}));

export function resolveManagedTower(currentMapId:string) {
  const currentCityId=fieldManagementCities.get(currentMapId);
  return currentCityId ? managedTowerStyles.get(currentCityId) : undefined;
}

export function isWardTowerTexture(currentTextureKey:string) {
  return currentTextureKey.startsWith(TOWER_TEXTURE_PREFIX);
}

// 동적 맵 로더가 기존 탑을 준비한 경우에도 관리 도시별 이미지는 별도 키로 유지한다.
export function preloadSafeTower(currentGameScene:Phaser.Scene,includeLegacyTower=true) {
  if(includeLegacyTower)currentGameScene.load.image(GAME_TOWER_TEXTURE,LEGACY_TOWER_URL);
  for(const {key,url} of managedTowerStyles.values())currentGameScene.load.image(key,url);
}
