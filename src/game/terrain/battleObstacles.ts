import type {FieldSceneryRecord} from '../../../packages/field-renderer/field-renderer.mjs';
import type {Position} from '../../client/types';

// 차단 지형의 외형만 보강한다. 이동 판정은 항상 전투의 blocked 좌표를 따른다.
const BATTLE_OBSTACLE_TEXTURES: Readonly<Record<string, readonly string[]>> = {
  rock: ['quarry-weathered-boulders-v1', 'pebble-shore-rounded-boulders-v1', 'quarry-fallen-limestone-v1', 'quarry-collapse-fan-v1'],
  boulder: ['quarry-weathered-boulders-v1', 'pebble-shore-rounded-boulders-v1', 'quarry-fallen-limestone-v1', 'quarry-collapse-fan-v1'],
  cactus: ['quarry-weathered-boulders-v1', 'pebble-shore-rounded-boulders-v1', 'quarry-fallen-limestone-v1', 'quarry-collapse-fan-v1'],
  thicket: ['bramble-clump-v1', 'bramble-variant-1-v1'],
  'tree-base': ['old-stump-v1', 'stump-variant-1-v1', 'stump-variant-2-v1'],
};
const CINDER_BATTLE_BOULDER_TEXTURES = [...BATTLE_OBSTACLE_TEXTURES.boulder, 'cinder-path-cooled-rocks-v1'];
const resolveObstaclePositionHash = (currentPosition: Position) =>
  ((currentPosition.column * 73856093) ^ (currentPosition.row * 19349663)) >>> 0;

export function createBattleObstacleRecords(
  currentFieldCells: ReadonlyArray<Position & {terrain:string}>,
  currentBlockedPositions: ReadonlyArray<Position>,
  currentExistingObjects: ReadonlyArray<FieldSceneryRecord> = [],
  currentSourceMapIdentifier?: string,
): Array<Extract<FieldSceneryRecord, {kind:'decoration'}>> {
  const currentBlockedKeys = new Set(currentBlockedPositions.map(currentPosition => `${currentPosition.column},${currentPosition.row}`));
  const currentOccupiedKeys = new Set(currentExistingObjects.map(currentObject => `${currentObject.position.column},${currentObject.position.row}`));
  const currentPlacedTextures = new Map<string, string>();
  // 입력 셀 순서에 영향을 받지 않도록 같은 좌표는 항상 같은 순서로 선택한다.
  const currentOrderedCells = [...currentFieldCells].sort((currentFirstCell, currentSecondCell) =>
    currentFirstCell.row - currentSecondCell.row || currentFirstCell.column - currentSecondCell.column);
  return currentOrderedCells.flatMap(currentCell => {
    const currentCellKey = `${currentCell.column},${currentCell.row}`;
    const currentTextureOptions = currentSourceMapIdentifier === 'cinder-path' && currentCell.terrain === 'boulder'
      ? CINDER_BATTLE_BOULDER_TEXTURES : BATTLE_OBSTACLE_TEXTURES[currentCell.terrain];
    if (!currentTextureOptions || !currentBlockedKeys.has(currentCellKey) || currentOccupiedKeys.has(currentCellKey)) return [];
    const currentPositionHash = resolveObstaclePositionHash(currentCell);
    // 후보가 4종일 때 좌표 해시의 하위 비트만 쓰면 인접 칸에 규칙적인 줄무늬가 생긴다.
    const currentTextureHash = currentTextureOptions.length === 4 ?
      (currentPositionHash ^ (currentPositionHash >>> 16)) >>> 0 : currentPositionHash;
    const currentNearbyTextures = [[-1, 0], [0, -1], [-1, -1], [1, -1]].map(([currentColumnOffset, currentRowOffset]) =>
      currentPlacedTextures.get(`${currentCell.column + currentColumnOffset},${currentCell.row + currentRowOffset}`));
    const currentOptionOrder = currentTextureOptions.map((_, currentOptionIndex) =>
      currentTextureOptions[(currentTextureHash + currentOptionIndex) % currentTextureOptions.length]);
    const currentTextureKey = currentOptionOrder.reduce((currentBestTexture, currentCandidateTexture) =>
      currentNearbyTextures.filter(currentTexture => currentTexture === currentCandidateTexture).length <
      currentNearbyTextures.filter(currentTexture => currentTexture === currentBestTexture).length ? currentCandidateTexture : currentBestTexture);
    currentPlacedTextures.set(currentCellKey, currentTextureKey);
    // 이어진 차단 칸도 바닥만 남지 않도록 각각 표시하고, 인접 형상의 겹침을 줄인다.
    const currentHasBlockedNeighbor = [-1, 0, 1].some(currentRowOffset => [-1, 0, 1].some(currentColumnOffset =>
      (currentRowOffset !== 0 || currentColumnOffset !== 0) &&
      currentBlockedKeys.has(`${currentCell.column + currentColumnOffset},${currentCell.row + currentRowOffset}`)));
    const currentIsVegetation = currentCell.terrain === 'thicket' || currentCell.terrain === 'tree-base';
    const currentDisplayHeight = currentIsVegetation ? (currentHasBlockedNeighbor ? 100 : 120) :
      currentHasBlockedNeighbor ? (currentTextureKey === 'pebble-shore-rounded-boulders-v1' ? 40 : 60) :
      (currentTextureKey === 'pebble-shore-rounded-boulders-v1' ? 60 :
        currentTextureKey === 'quarry-fallen-limestone-v1' ? 75 : 100);
    return [{id:`battle-obstacle-${currentCell.column}-${currentCell.row}`, kind:'decoration' as const,
      position:{column:currentCell.column,row:currentCell.row}, textureKey:currentTextureKey,
      displayHeight:currentDisplayHeight, anchorX:0.5, anchorY:0.85}];
  });
}
