import type Phaser from 'phaser';
import {drawTerrainShadowLayers, type BillboardGradient} from '@slime/engine/field';
import type {RenderOptions, SurfacePosition, SurfaceRecord} from '@slime/engine/surface';
import {courtyardWall, wallReturn} from './cityDetails';
import {drawWallBend, wallShadowLayers} from './courtyardWall';

const DESTROY_EVENT = 'destroy';
type Center = {x: number; y: number};
type Size = {width: number; height: number};
type Decoration = Partial<BillboardGradient> & {position: SurfacePosition; textureKey?: string};

// 연결 조건이 맞지 않으면 호출자가 원래의 직선 빌보드를 그린다.
export function drawCourtyardBend(scene: Phaser.Scene, map: SurfaceRecord, object: Decoration,
  objects: readonly Decoration[], center: Center, size: Size, rotation: number, depth: number,
  options: Partial<RenderOptions> & {shadowSurface?:SurfaceRecord;billboardShadows?:boolean} = {}) {
  if (object.textureKey !== courtyardWall) return;
  const direction = wallReturn(map, object.position, objects);
  if (!direction) return;
  const sprite = drawWallBend(scene, direction, rotation, courtyardWall, center, size).setDepth(depth);
  const layers = wallShadowLayers(direction, rotation, center, size, object);
  const shadow = drawTerrainShadowLayers(scene, object.position, center, layers, depth, {
    ...options, rotation, tileWidth:size.width, tileHeight:size.height, shadowSurface:options.shadowSurface ?? map,
  });
  if (shadow) sprite.once(DESTROY_EVENT, () => shadow.destroy());
  return sprite;
}
