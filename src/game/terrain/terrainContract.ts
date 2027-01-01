import {courtyardTown} from '../../../packages/field-renderer/surface-policy.mjs';
// 지형 종류는 원본 셀의 값이다. 지도가 선택한 텍스처 이름은 textures에서 결정한다.
export const FIELD_TERRAIN_KIND = {
  furrows: 'tilled-furrows', stone: 'stone', grass: 'grass', paving: 'paving', reedBed: 'reed-bed', flowers: 'flowers',
  water: 'water', shallowWater: 'shallow-water', deepWater: 'deep-water',
  road: 'road', dirtRoad: 'dirt-road', stoneRoad: 'stone-road',
  drySoilBranches: 'dry-soil-branches', rock: 'rock', thicket: 'thicket', treeBase: 'tree-base',
} as const;

export const TERRAIN_SOURCE_PREFIX = 'terrain-source-';
export const DIRT_ROAD_TEXTURE = TERRAIN_SOURCE_PREFIX + FIELD_TERRAIN_KIND.dirtRoad;

export const TERRAIN_MAP_ID = {
  meadow: 'meadow', brineBank: 'brine-bank', iseulon: 'iseulon', saltford: 'saltford',
  waterknot: 'waterknot', potpass: courtyardTown,
  stonewarm: 'stonewarm', reedhaven: 'reedhaven', grainstead: 'grainstead',
} as const;

export const RESIDENTIAL_FACILITY_KIND = 'residence';
export const EXIT_LABEL_KIND = 'exit';

export function isWaterTerrainKind(currentTerrainKind: string) {
  return currentTerrainKind === FIELD_TERRAIN_KIND.water
    || currentTerrainKind === FIELD_TERRAIN_KIND.shallowWater
    || currentTerrainKind === FIELD_TERRAIN_KIND.deepWater;
}

export const WARD_TOWER_KIND = 'ward-tower';
