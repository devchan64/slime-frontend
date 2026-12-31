/** 게임 구현을 그대로 배포한다. 검수기는 등록 에셋을 아래 논리 경로에 연결한다. */
export {drawCityBuildingSprite,resolveCityBuildingFrontDepth} from '../../src/game/terrain/citySpriteRendering';
export {createTerrainAtlas,TERRAIN_ATLAS,resolveGrassFrameForMap,resolvePavingFrameForMap,resolveReedFrameForMap} from '../../src/game/terrain/textures';
export {cellDepth,resolveCityGroundDepth,TERRAIN_DEPTH,mapAnnotationDepth} from '../../src/game/terrain/elevation';
export {resolveMapTileSize} from '@slime/engine/camera/renderMetrics';
export {selectFieldRoadFrame,roadConnections,waterConnections} from '../../src/game/terrain/roadTiles';
import {preloadTerrain} from '../../src/game/terrain/textures';
import type Phaser from 'phaser';
export function collectTerrainTextureSources():Record<string,string> {
 const registeredTextureSources:Record<string,string>={};
 preloadTerrain({load:{image(currentTextureKey:string,currentAssetPath:string){registeredTextureSources[currentTextureKey]=currentAssetPath;}}} as unknown as Phaser.Scene);
 return registeredTextureSources;
}
export {BUILDING_RENDER_BLOCK_HEIGHT,buildRenderedBlockFaces} from '@slime/engine/town/blockGeometry';

export {createTownTerrainBlend,createTownWaterBlend,resolveCityTileTextures,resolveFieldTileTextures,resolveFieldTerrainFrame} from '../../src/game/terrain/fieldTileRendering';

export {drawWaypoint,updateWaypointLabels} from '../../src/game/terrain/waypoint';

export {resolveTownGroundFrame} from "../../src/game/terrain/textures";

export {isFieldRoadTerrain} from '@slime/engine/field/road-materials';

export {collectMapResourceKeys,loadMapResourceImages} from './map-resource-plan';

import {preloadFieldScenery} from '../../src/game/terrain/scenery';
import {preloadWaypointGuide} from '../../src/game/terrain/waypoint';
import {addGroundTextureSourceAliases} from './map-resource-plan';
export function collectMapTextureSources():Record<string,string>{
 const currentTextureSources=collectTerrainTextureSources();
 // 지면 외형은 원본 ID를 쓰지만 지형 로더는 같은 이미지를 terrain-source 접두어로 등록한다.
 addGroundTextureSourceAliases(currentTextureSources);
 const currentSourceCollector={load:{image(currentTextureKey:string,currentAssetPath:string){currentTextureSources[currentTextureKey]=currentAssetPath;}}} as unknown as Phaser.Scene;
 preloadFieldScenery(currentSourceCollector);
 preloadWaypointGuide(currentSourceCollector);
 return currentTextureSources;
}

export {BACKDROP_KEY, MAP_BACKGROUND_COLOR, createBackdrop, fitMapBackdrop} from '../../src/game/terrain/backdrop';
export {drawGardenTile, drawCourtyardBend} from '../../src/game/terrain/cityDecorations';
export {drawCityDetails,gardenDecorationDisplay,gardenHouseDisplay} from '../../src/game/terrain/cityDetails';
export {drawCliffs, addCliffWallPatterns} from '../../src/game/terrain/terraces';
