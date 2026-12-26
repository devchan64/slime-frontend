import type {SurfacePosition as Position} from '@slime/engine/surface';
import {canTraverseBridgeEdge} from '@slime/engine/surface/terrain-bridges';
import {inBounds, heightAt, type Surface as EngineTerrainSurface} from '@slime/engine/camera/elevation';
export * from '@slime/engine/camera/elevation';

type FieldMovementEdge = {start: Position; end: Position};
export type Surface = EngineTerrainSurface & {blockedEdges?: FieldMovementEdge[]};

function sameCellPosition(firstCellPosition: Position, secondCellPosition: Position) {
  return firstCellPosition.column === secondCellPosition.column && firstCellPosition.row === secondCellPosition.row;
}

function connectsBothCells(currentTerrainLink: FieldMovementEdge, currentStartPosition: Position, currentEndPosition: Position) {
  return (sameCellPosition(currentTerrainLink.start, currentStartPosition) && sameCellPosition(currentTerrainLink.end, currentEndPosition))
    || (sameCellPosition(currentTerrainLink.end, currentStartPosition) && sameCellPosition(currentTerrainLink.start, currentEndPosition));
}

/** 명시된 빈 목록도 서버 판정이다. 목록이 없는 이전 응답만 3×2 장식물 중앙을 차단한다. */
export function fieldBlockedEdges(currentMapSurface: Surface): FieldMovementEdge[] {
  if (currentMapSurface.blockedEdges !== undefined) return currentMapSurface.blockedEdges;
  const legacyBlockedEdges: FieldMovementEdge[] = [];
  for (const currentObjectRecord of currentMapSurface.objects ?? []) {
    if (currentObjectRecord.groundFootprintColumns !== 3 || currentObjectRecord.groundFootprintRows !== 2) continue;
    const currentMiddleColumn = currentObjectRecord.position.column + 1;
    const currentFirstRow = currentObjectRecord.position.row;
    legacyBlockedEdges.push({
      start: {column: currentMiddleColumn, row: currentFirstRow},
      end: {column: currentMiddleColumn, row: currentFirstRow + 1},
    });
  }
  return legacyBlockedEdges;
}

export function canStep(currentStartPosition:Position,currentEndPosition:Position,currentMapSurface:Surface) {
  if (!inBounds(currentStartPosition,currentMapSurface) || !inBounds(currentEndPosition,currentMapSurface) || Math.abs(currentStartPosition.column-currentEndPosition.column)+Math.abs(currentStartPosition.row-currentEndPosition.row)!==1) return false;
  if (fieldBlockedEdges(currentMapSurface).some(currentBlockedEdge =>
    connectsBothCells(currentBlockedEdge, currentStartPosition, currentEndPosition))) return false;
  if(!canTraverseBridgeEdge(currentStartPosition,currentEndPosition,currentMapSurface))return false;
  const currentMovementVersion=currentMapSurface.terrainMovementVersion??1;
  if(currentMovementVersion!==1&&currentMovementVersion!==2)throw new Error('지원하지 않는 지형 이동 규칙 버전');
  const currentElevationDifference=Math.abs(heightAt(currentStartPosition,currentMapSurface)-heightAt(currentEndPosition,currentMapSurface));
  if(currentMovementVersion===2)return currentElevationDifference<=1;
  if(currentElevationDifference===0)return true;
  return (currentMapSurface.ramps ?? []).some(currentTerrainLink =>
    connectsBothCells(currentTerrainLink, currentStartPosition, currentEndPosition));
}
