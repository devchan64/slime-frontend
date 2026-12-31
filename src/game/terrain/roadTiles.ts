import {FIELD_TERRAIN_KIND} from './terrainContract';
import {roadConnections as connectRoads} from '@slime/engine/field/tileConnections';
export {waterConnections,ROAD_CONNECTIONS,ROAD_TILE_COUNT} from '@slime/engine/field/tileConnections';
import { canStep, type Surface } from "./elevation";
import type { Position } from "../../client/types";

export const roadFrame = (mask: number) => `${FIELD_TERRAIN_KIND.road}-${mask}`;

export function roadConnections(cell: Position, map: Surface, road: Set<string>): number {
  return connectRoads(cell,map,road,canStep);
}

// 야외 도로 재질은 지형 코드로 정하고 마을만 연결 프레임을 사용한다.

export function selectFieldRoadFrame(connectionMaskValue:number,_currentCellPosition:Position,currentMapIsTown:boolean,currentMapIdentifier:string=""):string {
  return currentMapIsTown ? roadFrame(connectionMaskValue) : FIELD_TERRAIN_KIND.road;
}
