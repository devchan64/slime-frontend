import {GAME_BRIDGE_KEYS} from './surface-policy.mjs';
import {resolveBridgeTextureKeys} from '@slime/engine/field/bridge-geometry';
import {TERRAIN_SOURCE_PREFIX,resolveFieldTerrainFrame} from '../../src/game/terrain/fieldTileRendering';
import {resolveCityCliffTexture,resolveMapGroundFrame,CLIFF_WALL_TEXTURE,RAMP_TREAD_TEXTURE} from '../../src/game/terrain/textures';
import {TERRAIN_MAP_ID, FIELD_TERRAIN_KIND, RESIDENTIAL_FACILITY_KIND} from '../../src/game/terrain/terrainContract';
const RESOURCE_MAP_KIND = {battle: 'battle', field: 'field', town: 'town'} as const;

export {loadMapResourceImages} from './map-resource-loader.mjs';
export type MapResourceSurface={bridges?:{material:'timber'|'stone'|'farm-timber'}[];id:string;sourceMapId?:string;obstacleLayout?:'explicit';safeTown?:boolean;terrainRows?:string[];terrainCodes?:Record<string,string>;cells?:{terrain:string;column:number;row:number}[];blocked?:{column:number;row:number}[];objects?:{kind:string;textureKey?:string}[];cliffOverrides?:{position:{column:number;row:number};textureKey:string}[];cliffTextureKey?:string;groundDecals?:{textureKey:string}[];groundOverrides?:{textureKey:string}[];buildings?:{id:string;facilityKind:string;sprite:{textureKey:string}}[];connections?:unknown[];stairs?:unknown[]};

/** 지면 외형의 원본 ID와 지형 로더의 접두어 키를 같은 이미지에 연결한다. */
export function addGroundTextureSourceAliases(currentTextureSources:Record<string,string>):void{
 for(const [currentTextureKey,currentTexturePath] of Object.entries(currentTextureSources)){
  if(currentTextureKey.startsWith('terrain-source-')){
   const currentGroundTextureKey=currentTextureKey.slice('terrain-source-'.length);
   currentTextureSources[currentGroundTextureKey]??=currentTexturePath;
  }
 }
}
/** 렌더러의 재질 선택 함수를 재사용하여 선택 맵의 텍스처 키를 산출한다. */
export function collectMapResourceKeys(currentMapRecord:MapResourceSurface,currentMapKind:'field'|'town'|'battle'){
 if(!['field','town','battle'].includes(currentMapKind))throw Error('지원하지 않는 맵 종류');
 const currentTerrainNames=new Set<string>();
 if(currentMapKind===RESOURCE_MAP_KIND.battle){
  if(!currentMapRecord.cells?.length)throw Error('전투필드 셀이 없습니다.');
  currentMapRecord.cells.forEach(currentCellRecord=>currentTerrainNames.add(resolveBattleTerrainResourceFrame(currentCellRecord.terrain,currentCellRecord.column,currentCellRecord.row)));
 }else{
  if(!currentMapRecord.terrainRows?.length||!currentMapRecord.terrainCodes)throw Error('맵 지형 행·코드가 없습니다.');
  for(const currentTerrainRow of currentMapRecord.terrainRows)for(const currentTerrainCode of currentTerrainRow){const currentTerrainName=currentMapRecord.terrainCodes[currentTerrainCode];if(!currentTerrainName)throw Error('등록되지 않은 지형 코드: '+currentTerrainCode);currentTerrainNames.add(currentTerrainName);}
 }
 const currentTextureKeys=new Set<string>();
 for(const currentBridgeRecord of currentMapRecord.bridges??[])for(const currentTextureKey of resolveBridgeTextureKeys(currentBridgeRecord.material,GAME_BRIDGE_KEYS))currentTextureKeys.add(currentTextureKey);
 // 지형 아틀라스가 모든 맵에서 풀 타일을 기본 합성 원본으로 사용한다.
 currentTextureKeys.add('terrain-source-grass');
 if(currentMapKind===RESOURCE_MAP_KIND.town && currentMapRecord.id===TERRAIN_MAP_ID.waterknot){
  currentTextureKeys.add(TERRAIN_SOURCE_PREFIX+resolveFieldTerrainFrame(FIELD_TERRAIN_KIND.furrows,currentMapRecord.id));
 }
 for(const currentTerrainName of currentTerrainNames){
  const currentTerrainFrame = currentMapKind === RESOURCE_MAP_KIND.field || currentMapKind === RESOURCE_MAP_KIND.battle
    ? resolveFieldTerrainFrame(currentTerrainName, currentMapRecord.id)
    : resolveMapGroundFrame(currentTerrainName, currentMapRecord.id);
  currentTextureKeys.add('terrain-source-'+currentTerrainFrame);
  if(['water','boulder','flowers'].includes(currentTerrainName))currentTextureKeys.add('terrain-source-grass');
 }
 // 고도 벽과 계단은 셀 렌더러의 명시적 종속성이다.
 currentTextureKeys.add(currentMapKind===RESOURCE_MAP_KIND.town?resolveCityCliffTexture(currentMapRecord.id):CLIFF_WALL_TEXTURE);
 if(currentMapRecord.stairs?.length)currentTextureKeys.add(RAMP_TREAD_TEXTURE);
 if(currentMapRecord.cliffTextureKey)currentTextureKeys.add(currentMapRecord.cliffTextureKey);
 for(const currentObjectRecord of [...currentMapRecord.objects??[],...currentMapRecord.groundOverrides??[],...currentMapRecord.groundDecals??[],...currentMapRecord.cliffOverrides??[]])if(currentObjectRecord.textureKey)currentTextureKeys.add(currentObjectRecord.textureKey);
 if(currentMapRecord.connections?.length||currentMapRecord.buildings?.some(currentBuildingRecord=>currentBuildingRecord.facilityKind!==RESIDENTIAL_FACILITY_KIND))currentTextureKeys.add('waypoint-guide-v1');
 for(const currentBuildingRecord of currentMapRecord.buildings??[]){
  if(!currentBuildingRecord.sprite?.textureKey)throw Error('건물 스프라이트 지정이 없습니다: '+currentBuildingRecord.id);
  currentTextureKeys.add(currentBuildingRecord.sprite.textureKey);
 }
 return [...currentTextureKeys].sort();
}

export function resolveBattleTerrainResourceFrame(currentTerrainName:string,currentCellColumn:number,currentCellRow:number){
 return currentTerrainName===FIELD_TERRAIN_KIND.rock?`battle-rock-${['a','b','c'][(currentCellColumn+currentCellRow)%3]}`:currentTerrainName===FIELD_TERRAIN_KIND.thicket?'battle-thicket':currentTerrainName===FIELD_TERRAIN_KIND.treeBase?'grass':currentTerrainName;
}
