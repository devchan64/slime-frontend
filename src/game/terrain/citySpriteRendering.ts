import {FACILITY_LABEL_OWNER} from './exitLabelPick';
import {buildingDisplayTexture} from '../../../packages/field-renderer/town-display';
import Phaser from 'phaser';
import type {CityBuilding,Position} from '../../client/types';
import {t} from '../../i18n';
import {drawWaypointMarker} from './waypoint';
import {drawCityBuildingSprite as drawBuilding, type CityBuildingRegion} from '@slime/engine/town';
import {RESIDENTIAL_FACILITY_KIND} from './terrainContract';
import {cityBuildingProjection} from './cityBuildingPlacement';

export {resolveCityBuildingFrontDepth, type CityBuildingRegion} from '@slime/engine/town';

type CityScreenPoint = {x:number;y:number};
export function drawCityBuildingSprite(currentMapScene:Phaser.Scene,currentCityBuilding:CityBuilding,
 projectTerrainPosition:(currentCellPosition:Position)=>CityScreenPoint,
 calculateTerrainDepth:(currentCellPosition:Position)=>number,currentAnnotationDepth:number,_currentBuildingSelected:boolean,currentAmbientSurface?:import('./elevation').Surface,currentMapRotation=0):CityBuildingRegion {
 const facility = currentCityBuilding.facilityKind;
 const sprite = currentCityBuilding.sprite;
 const textureKey = buildingDisplayTexture(currentMapScene.textures, sprite.textureKey);
 const displayBuilding = {...currentCityBuilding, sprite: {...sprite, textureKey}};
 const projectBuildingPosition = cityBuildingProjection(currentCityBuilding, currentMapRotation, projectTerrainPosition);
 const region = drawBuilding(Phaser, currentMapScene, displayBuilding, projectBuildingPosition,
   calculateTerrainDepth, currentAmbientSurface, currentMapRotation,
   facility === RESIDENTIAL_FACILITY_KIND ? undefined : point =>
     drawWaypointMarker(currentMapScene, t(`city.${facility}`), point.x, point.y, 'building').setData(FACILITY_LABEL_OWNER, currentCityBuilding.id).setDepth(currentAnnotationDepth));
 return {...region, appliedTextureIdentifiers: [sprite.textureKey]};
}
