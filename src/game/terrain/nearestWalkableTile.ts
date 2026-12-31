import {resolveMapTileSize} from '@slime/engine/camera/renderMetrics';
import {findCityBuilding} from './cityBuildings';
import type {Position, State} from '../../client/types';

// 줌 역변환의 반올림으로 공유 경계가 한쪽으로 쏠리지 않도록 타일 크기로 정규화한 오차다.
const NORMALIZED_TILE_EDGE_TOLERANCE = 1e-9;
const TILE_HALF_EXTENT = 0.5;

function isCityInteractionTile(currentMapSurface: State['map'], currentTilePosition: Position) {
  return Boolean(findCityBuilding(currentMapSurface.buildings, currentTilePosition))
    || currentMapSurface.connections?.some(currentCityExit =>
      currentCityExit.column === currentTilePosition.column && currentCityExit.row === currentTilePosition.row);
}

// 절벽 위쪽 표면이 아래 통로를 덮을 수 있어 대각선까지 한 칸 이내의 급단차를 확인한다.
function hasAmbiguousSurfaceHeight(currentMapSurface: State['map'], currentSurfaceCell: Position, nearestTilePosition: Position) {
  const currentHeightGrid = currentMapSurface.elevations;
  const selectedSurfaceHeight = currentHeightGrid?.[currentSurfaceCell.row]?.[currentSurfaceCell.column];
  if (selectedSurfaceHeight !== currentHeightGrid?.[nearestTilePosition.row]?.[nearestTilePosition.column]) return true;
  if (selectedSurfaceHeight === undefined) return false;
  for (let adjacentRowIndex = currentSurfaceCell.row - 1; adjacentRowIndex <= currentSurfaceCell.row + 1; adjacentRowIndex++) {
    for (let adjacentColumnIndex = currentSurfaceCell.column - 1; adjacentColumnIndex <= currentSurfaceCell.column + 1; adjacentColumnIndex++) {
      const adjacentTileHeight = currentHeightGrid?.[adjacentRowIndex]?.[adjacentColumnIndex];
      if (adjacentTileHeight !== undefined && Math.abs(adjacentTileHeight - selectedSurfaceHeight) > 1) return true;
    }
  }
  return false;
}

/** 도시 지면 내부는 실제 누른 칸을 우선한다. 표면 정보가 없거나 입구·단차·경계이면 기존 중심 거리 판정을 유지한다. */
export function findNearestWalkableTile(
  currentClickPoint: {x:number; y:number},
  currentMapSurface: State['map'],
  projectTilePosition: (currentTilePosition: Position) => {x:number; y:number},
  currentSurfaceCell?: Position | null,
): Position | null {
  const currentBlockedKeys = new Set(currentMapSurface.blocked.map(currentBlockedPosition =>
    `${currentBlockedPosition.column},${currentBlockedPosition.row}`));
  let nearestTilePosition: Position | null = null;
  let nearestTileDistance = Infinity;
  for (let currentRowIndex = 0; currentRowIndex < currentMapSurface.rows; currentRowIndex++) {
    for (let currentColumnIndex = 0; currentColumnIndex < currentMapSurface.columns; currentColumnIndex++) {
      if (currentBlockedKeys.has(`${currentColumnIndex},${currentRowIndex}`)) continue;
      const currentTilePosition = {column: currentColumnIndex, row: currentRowIndex};
      const currentTilePoint = projectTilePosition(currentTilePosition);
      const currentTileDistance = (currentTilePoint.x - currentClickPoint.x) ** 2 + (currentTilePoint.y - currentClickPoint.y) ** 2;
      if (currentTileDistance < nearestTileDistance) {
        nearestTileDistance = currentTileDistance;
        nearestTilePosition = currentTilePosition;
      }
    }
  }
  if (!currentMapSurface.safeTown || !nearestTilePosition || !currentSurfaceCell) return nearestTilePosition;
  if (currentSurfaceCell.column === nearestTilePosition.column && currentSurfaceCell.row === nearestTilePosition.row) return nearestTilePosition;
  if (currentBlockedKeys.has(`${currentSurfaceCell.column},${currentSurfaceCell.row}`)) return nearestTilePosition;
  if (isCityInteractionTile(currentMapSurface, nearestTilePosition) || isCityInteractionTile(currentMapSurface, currentSurfaceCell)
    || hasAmbiguousSurfaceHeight(currentMapSurface, currentSurfaceCell, nearestTilePosition)) return nearestTilePosition;

  const selectedTileCenter = projectTilePosition(currentSurfaceCell);
  const currentTileDimensions = resolveMapTileSize(currentMapSurface);
  const normalizedDiamondDistance = Math.abs(selectedTileCenter.x - currentClickPoint.x) / currentTileDimensions.width
    + Math.abs(selectedTileCenter.y - currentClickPoint.y) / currentTileDimensions.height;
  return normalizedDiamondDistance < TILE_HALF_EXTENT - NORMALIZED_TILE_EDGE_TOLERANCE ? currentSurfaceCell : nearestTilePosition;
}
