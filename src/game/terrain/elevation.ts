import type {SurfacePosition as Position} from '@slime/engine/surface';
import {canTraverseBridgeEdge} from '@slime/engine/surface/terrain-bridges';
import {inBounds, heightAt, type Surface} from '@slime/engine/camera/elevation';
export * from '@slime/engine/camera/elevation';
const same = (a: Position, b: Position) => a.column === b.column && a.row === b.row;
export function canStep(currentStartPosition:Position,currentEndPosition:Position,currentMapSurface:Surface) {
  if (!inBounds(currentStartPosition,currentMapSurface) || !inBounds(currentEndPosition,currentMapSurface) || Math.abs(currentStartPosition.column-currentEndPosition.column)+Math.abs(currentStartPosition.row-currentEndPosition.row)!==1) return false;
  if((currentMapSurface.objects??[]).some(currentObjectRecord=>{
    if(currentObjectRecord.groundFootprintColumns!==3||currentObjectRecord.groundFootprintRows!==2)return false;
    const currentMiddleColumn=currentObjectRecord.position.column+1,currentFirstRow=currentObjectRecord.position.row;
    return currentStartPosition.column===currentMiddleColumn&&currentEndPosition.column===currentMiddleColumn&&Math.min(currentStartPosition.row,currentEndPosition.row)===currentFirstRow;
  }))return false;
  if(!canTraverseBridgeEdge(currentStartPosition,currentEndPosition,currentMapSurface))return false;
  const currentMovementVersion=currentMapSurface.terrainMovementVersion??1;
  if(currentMovementVersion!==1&&currentMovementVersion!==2)throw new Error('지원하지 않는 지형 이동 규칙 버전');
  const currentElevationDifference=Math.abs(heightAt(currentStartPosition,currentMapSurface)-heightAt(currentEndPosition,currentMapSurface));
  if(currentMovementVersion===2)return currentElevationDifference<=1;
  if(currentElevationDifference===0)return true;
  return (currentMapSurface.ramps??[]).some(currentTerrainLink=>
    same(currentTerrainLink.start,currentStartPosition)&&same(currentTerrainLink.end,currentEndPosition)||
    same(currentTerrainLink.end,currentStartPosition)&&same(currentTerrainLink.start,currentEndPosition));
}
