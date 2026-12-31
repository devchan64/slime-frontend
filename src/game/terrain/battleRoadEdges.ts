import {composeBattleRoad as blendRoad} from '@slime/engine/field/roadBlend';
export {roadCoverage} from '@slime/engine/field/roadBlend';
import type Phaser from 'phaser';
import type {Battlefield, Position} from '../../client/types';
import {FIELD_TERRAIN_KIND,DIRT_ROAD_TEXTURE,TERRAIN_SOURCE_PREFIX} from './terrainContract';


// 평지의 두 재질은 전용 도로 마스크로 연결하고 복합 지형은 공통 지면 혼합을 사용한다.

export function battleRoadEdges(field: Battlefield, toView: (cell: Position) => Position) {
  if (!field.cells || field.cells.length !== field.columns * field.rows ||
      field.groundDecals?.length || field.ramps?.length || field.elevationTiles?.length ||
      field.elevations?.some(row => row.some(height => height !== 0))) return;

  const key = ({column, row}: Position) => column + ',' + row;
  const overrides = new Map(field.groundOverrides?.map(item => [key(item.position), item.textureKey]));
  const roads = new Set<string>();
  let background = '';
  let maxX = 0, maxY = 0;
  for (const cell of field.cells) {
    const view = toView(cell);
    maxX = Math.max(maxX, view.column);
    maxY = Math.max(maxY, view.row);
    const material = overrides.get(key(cell)) ?? cell.terrain;
    if (material === FIELD_TERRAIN_KIND.dirtRoad) roads.add(key(view));
    else if ((material === FIELD_TERRAIN_KIND.grass || material === FIELD_TERRAIN_KIND.drySoilBranches) && (!background || background === material)) background = material;
    else return;
  }
  if (!background || !roads.size) return;

  // 화면 UV 순서로 3×3 이웃을 읽고 맵 밖에는 끝 칸을 연장한다.
  return (column: number, row: number) => {
    let mask = 0;
    for (let y = -1; y <= 1; y++) {
      for (let x = -1; x <= 1; x++) {
        const position = {column: Math.max(0, Math.min(maxX, column+x)), row: Math.max(0, Math.min(maxY, row+y))};
        if (roads.has(key(position))) mask |= 1 << (4 + 3*y + x);
      }
    }
    if (mask && mask !== 511) return {mask, background: TERRAIN_SOURCE_PREFIX + background};
  };
}

const ROAD_EDGE_PREFIX = 'battle-road-edge-';

export function composeBattleRoad(scene: Phaser.Scene, edge:{mask:number;background:string}) {
  return blendRoad(scene,DIRT_ROAD_TEXTURE,ROAD_EDGE_PREFIX+edge.background+'-'+edge.mask,edge);
}
