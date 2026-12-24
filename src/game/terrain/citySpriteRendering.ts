import Phaser from 'phaser';
import type {CityBuilding,Position} from '../../client/types';
import {t} from '../../i18n';
import {drawWaypointMarker} from './waypoint';
import {drawCityBuildingSprite as drawBuilding, type CityBuildingRegion} from '@slime/engine/town';
export {resolveCityBuildingFrontDepth, type CityBuildingRegion} from '@slime/engine/town';

type CityScreenPoint = {x:number;y:number};
export function drawCityBuildingSprite(currentMapScene:Phaser.Scene,currentCityBuilding:CityBuilding,
 projectTerrainPosition:(currentCellPosition:Position)=>CityScreenPoint,
 calculateTerrainDepth:(currentCellPosition:Position)=>number,currentAnnotationDepth:number,_currentBuildingSelected:boolean,currentAmbientSurface?:import('./elevation').Surface,currentMapRotation=0):CityBuildingRegion {
 const facility = currentCityBuilding.facilityKind;
 return drawBuilding(Phaser, currentMapScene, currentCityBuilding, projectTerrainPosition,
   calculateTerrainDepth, currentAmbientSurface, currentMapRotation,
   facility === 'residence' ? undefined : point =>
     drawWaypointMarker(currentMapScene, t(`city.${facility}`), point.x, point.y, 'building').setDepth(currentAnnotationDepth));
}
