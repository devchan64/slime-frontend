import type Phaser from 'phaser';
import type {SurfacePosition, SurfaceRecord} from '@slime/engine/surface';
import {gardenBed} from './cityDetails';
import {gardenTexture} from './gardenTexture';
import {resolveFieldTerrainFrame, TERRAIN_SOURCE_PREFIX} from './fieldTileRendering';
import {FIELD_TERRAIN_KIND} from './terrainContract';

type Center = {x: number; y: number};
type Size = {width: number; height: number};

// 평지 도시에서 작물이 그려진 칸만 기본 지면을 대체한다.
export function drawGardenTile(scene: Phaser.Scene, map: SurfaceRecord & {id: string},
  cell: SurfacePosition, kind: string, center: Center, size: Size, rotation: number, depth: number) {
  if (!gardenBed(map, cell, kind)) return;
  const soil = TERRAIN_SOURCE_PREFIX + resolveFieldTerrainFrame(FIELD_TERRAIN_KIND.furrows, map.id);
  const planted = gardenTexture(scene, soil, cell, rotation);
  return scene.add.image(center.x, center.y, planted).setDisplaySize(size.width, size.height).setDepth(depth);
}

export {drawCourtyardBend} from './courtyardBend';
