import type Phaser from 'phaser';
import type {SurfacePosition, SurfaceRecord} from '@slime/engine/surface';
import {courtyardWall, gardenBed, wallReturn} from './cityDetails';
import {drawWallBend} from './courtyardWall';
import {gardenTexture} from './gardenTexture';
import {resolveFieldTerrainFrame, TERRAIN_SOURCE_PREFIX} from './fieldTileRendering';
import {FIELD_TERRAIN_KIND} from './terrainContract';

type Center = {x: number; y: number};
type Size = {width: number; height: number};
type Decoration = {position: SurfacePosition; textureKey?: string};

// 평지 도시에서 작물이 그려진 칸만 기본 지면을 대체한다.
export function drawGardenTile(scene: Phaser.Scene, map: SurfaceRecord & {id: string},
  cell: SurfacePosition, kind: string, center: Center, size: Size, rotation: number, depth: number) {
  if (!gardenBed(map, cell, kind)) return;
  const soil = TERRAIN_SOURCE_PREFIX + resolveFieldTerrainFrame(FIELD_TERRAIN_KIND.furrows, map.id);
  const planted = gardenTexture(scene, soil, cell, rotation);
  return scene.add.image(center.x, center.y, planted).setDisplaySize(size.width, size.height).setDepth(depth);
}

// 연결 조건이 맞지 않으면 호출자가 원래의 직선 빌보드를 그린다.
export function drawCourtyardBend(scene: Phaser.Scene, map: SurfaceRecord, object: Decoration,
  objects: readonly Decoration[], center: Center, size: Size, rotation: number, depth: number) {
  if (object.textureKey !== courtyardWall) return;
  const direction = wallReturn(map, object.position, objects);
  if (direction) return drawWallBend(scene, direction, rotation, courtyardWall, center, size).setDepth(depth);
}
