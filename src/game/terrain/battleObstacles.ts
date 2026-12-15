import type {FieldSceneryRecord} from '../../../packages/field-renderer/field-renderer.mjs';
import type {Position} from '../../client/types';
import {parseDocument} from 'yaml';
import spriteDisplayPropertiesSource from '../../../../slime-assets/assets/maps/sprite-display-properties.yaml?raw';

// 차단 지형의 외형만 보강한다. 이동 판정은 항상 전투의 blocked 좌표를 따른다.
const BATTLE_OBSTACLE_TEXTURES: Readonly<Record<string, readonly string[]>> = {
  rock: ['quarry-weathered-boulders-v1', 'pebble-shore-rounded-boulders-v1', 'quarry-fallen-limestone-v1', 'quarry-collapse-fan-v1'],
  boulder: ['quarry-weathered-boulders-v1', 'pebble-shore-rounded-boulders-v1', 'quarry-fallen-limestone-v1', 'quarry-collapse-fan-v1'],
  cactus: ['quarry-weathered-boulders-v1', 'pebble-shore-rounded-boulders-v1', 'quarry-fallen-limestone-v1', 'quarry-collapse-fan-v1'],
  thicket: ['bramble-clump-v1', 'bramble-variant-1-v1'],
  'tree-base': ['old-stump-v1', 'stump-variant-1-v1', 'stump-variant-2-v1'],
};
const resolveObstaclePositionHash = (currentPosition: Position) =>
  ((currentPosition.column * 73856093) ^ (currentPosition.row * 19349663)) >>> 0;
const currentSpritePropertiesDocument = parseDocument(spriteDisplayPropertiesSource, {uniqueKeys:true});
if (currentSpritePropertiesDocument.errors.length) throw new Error('빌보드 공용 속성 YAML 오류');
const currentSpritePropertyCatalog = currentSpritePropertiesDocument.toJS()?.data as Record<string, Record<string, unknown>> | undefined;
if (!currentSpritePropertyCatalog || typeof currentSpritePropertyCatalog !== 'object') throw new Error('빌보드 공용 속성이 없습니다.');

function resolveBattleObstacleProperties(currentTextureKey:string) {
  const currentProperties = currentSpritePropertyCatalog?.[currentTextureKey];
  if (!currentProperties || !Number.isFinite(currentProperties.displayHeight) || Number(currentProperties.displayHeight) <= 0 ||
      !Number.isFinite(currentProperties.anchorX) || !Number.isFinite(currentProperties.anchorY)) {
    throw new Error(`전장 장애물의 공용 표시 속성이 없습니다: ${currentTextureKey}`);
  }
  return currentProperties;
}

export function createBattleObstacleRecords(
  currentFieldCells: ReadonlyArray<Position & {terrain:string}>,
  currentBlockedPositions: ReadonlyArray<Position>,
  currentExistingObjects: ReadonlyArray<FieldSceneryRecord> = [],
  currentSourceMapIdentifier?: string,
): Array<Extract<FieldSceneryRecord, {kind:'decoration'}>> {
  const currentBlockedKeys = new Set(currentBlockedPositions.map(currentPosition => `${currentPosition.column},${currentPosition.row}`));
  // 장식은 차단 표식이 아니다. 통행 장식이 같은 칸에 있어도 차단물을 생략하지 않는다.
  const currentOccupiedKeys = new Set(currentExistingObjects.filter(currentObject => 'billboardBlocksMovement' in currentObject && currentObject.billboardBlocksMovement === true)
    .map(currentObject => `${currentObject.position.column},${currentObject.position.row}`));
  const currentPlacedTextures = new Map<string, string>();
  // 입력 셀 순서에 영향을 받지 않도록 같은 좌표는 항상 같은 순서로 선택한다.
  const currentOrderedCells = [...currentFieldCells].sort((currentFirstCell, currentSecondCell) =>
    currentFirstCell.row - currentSecondCell.row || currentFirstCell.column - currentSecondCell.column);
  return currentOrderedCells.flatMap(currentCell => {
    const currentCellKey = `${currentCell.column},${currentCell.row}`;
    const currentTextureOptions = BATTLE_OBSTACLE_TEXTURES[currentCell.terrain];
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
    const currentProperties = resolveBattleObstacleProperties(currentTextureKey);
    const currentPlacementAnchor = ['tile-bottom-center', 'tile-intersection'].includes(String(currentProperties.billboardAnchorMode))
      ? (Number(currentProperties.anchorY) < 0.5 ? 'top' as const : 'bottom' as const) : undefined;
    return [{id:`battle-obstacle-${currentCell.column}-${currentCell.row}`, kind:'decoration' as const,
      position:{column:currentCell.column,row:currentCell.row}, textureKey:currentTextureKey,
      ...currentProperties,
      billboardBlocksMovement:currentProperties.billboardBlocksMovement === true,
      ...(currentPlacementAnchor ? {billboardPlacementAnchor:currentPlacementAnchor} : {}),
      displayHeight:Number(currentProperties.displayHeight), anchorX:Number(currentProperties.anchorX), anchorY:Number(currentProperties.anchorY)}];
  });
}
