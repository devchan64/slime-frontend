import type {FieldSceneryRecord} from '../../../packages/field-renderer/field-renderer.mjs';
import type {Position} from '../../client/types';

// 차단 지형의 외형만 보강한다. 이동 판정은 항상 전투의 blocked 좌표를 따른다.
const BATTLE_OBSTACLE_TEXTURES: Readonly<Record<string, string>> = {
  rock: 'quarry-weathered-boulders-v1',
  boulder: 'quarry-weathered-boulders-v1',
  thicket: 'bramble-clump-v1',
};

export function createBattleObstacleRecords(
  currentFieldCells: ReadonlyArray<Position & {terrain:string}>,
  currentBlockedPositions: ReadonlyArray<Position>,
  currentExistingObjects: ReadonlyArray<FieldSceneryRecord> = [],
): Array<Extract<FieldSceneryRecord, {kind:'decoration'}>> {
  const currentBlockedKeys = new Set(currentBlockedPositions.map(currentPosition => `${currentPosition.column},${currentPosition.row}`));
  const currentOccupiedKeys = new Set(currentExistingObjects.map(currentObject => `${currentObject.position.column},${currentObject.position.row}`));
  const currentTerrainByPosition = new Map(currentFieldCells.map(currentCell => [`${currentCell.column},${currentCell.row}`, currentCell.terrain]));
  return currentFieldCells.flatMap(currentCell => {
    const currentCellKey = `${currentCell.column},${currentCell.row}`;
    const currentTextureKey = BATTLE_OBSTACLE_TEXTURES[currentCell.terrain];
    if (!currentTextureKey || !currentBlockedKeys.has(currentCellKey) || currentOccupiedKeys.has(currentCellKey)) return [];
    // 같은 장애물이 이어지는 곳은 격자를 비워 실루엣이 겹치지 않게 한다. 고립된 장애물은 유지한다.
    const currentHasSameNeighbor = [[1,0],[-1,0],[0,1],[0,-1]].some(([currentColumnOffset,currentRowOffset]) => {
      const currentNeighborKey = `${currentCell.column+currentColumnOffset},${currentCell.row+currentRowOffset}`;
      return currentBlockedKeys.has(currentNeighborKey) && currentTerrainByPosition.get(currentNeighborKey) === currentCell.terrain;
    });
    if (currentHasSameNeighbor && (currentCell.column + currentCell.row) % 2 !== 0) return [];
    return [{id:`battle-obstacle-${currentCell.column}-${currentCell.row}`, kind:'decoration' as const,
      position:{column:currentCell.column,row:currentCell.row}, textureKey:currentTextureKey,
      displayHeight:100, anchorX:0.5, anchorY:0.85}];
  });
}
