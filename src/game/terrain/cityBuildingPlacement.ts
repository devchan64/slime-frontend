import {TOWN_TILE_HEIGHT, TOWN_TILE_WIDTH} from '@slime/engine/camera/renderMetrics';
import type {CityBuilding, Position} from '../../client/types';

type TerrainPointProjector = (terrainCellPosition:Position) => {x:number; y:number};
const reversedCityView = 2;
const windknotBuildingOffsets = new Map([
  ['windknot-market', {x:-.6 * TOWN_TILE_WIDTH, y:-.9 * TOWN_TILE_HEIGHT}],
  ['windknot-inn', {x:.1 * TOWN_TILE_WIDTH, y:TOWN_TILE_HEIGHT}],
]);

/** 바람매듭을 반 바퀴 돌리면 여관 지붕이 시장 진열대를 덮는다.
 * 그림과 접지 그림자만 벌리고 입구 표식은 실제 이용 칸에 놓는다. */
export function cityBuildingProjection(
  currentCityBuilding:CityBuilding,
  currentMapRotation:number,
  projectTerrainPosition:TerrainPointProjector,
):TerrainPointProjector {
  if (currentMapRotation !== reversedCityView) return projectTerrainPosition;
  const buildingScreenOffset = windknotBuildingOffsets.get(currentCityBuilding.id);
  if (!buildingScreenOffset) return projectTerrainPosition;
  const actualEntranceCell = currentCityBuilding.entrance;
  return terrainCellPosition => {
    const projectedTerrainPoint = projectTerrainPosition(terrainCellPosition);
    if (terrainCellPosition.column === actualEntranceCell.column && terrainCellPosition.row === actualEntranceCell.row) {
      return projectedTerrainPoint;
    }
    return {
      x:projectedTerrainPoint.x + buildingScreenOffset.x,
      y:projectedTerrainPoint.y + buildingScreenOffset.y,
    };
  };
}
