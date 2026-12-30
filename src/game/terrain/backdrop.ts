import type Phaser from "phaser";
import {FEINN_COURT} from "../../client/worldSeriesContract";
import background from "../../../../slime-assets/assets/backgrounds/meadow-backdrop-v1.webp";

export const MAP_BACKGROUND_COLOR = "#0d1d28";
export const MAP_BACKDROP_ALPHA = 0.5;
export const BACKDROP_KEY = "meadow-backdrop";
const BACKDROP_DEPTH = -3;
const THEMES: Record<string, number> = {
  [FEINN_COURT]: 0xf1d6a7,
  starwell: 0xbac4de, "starwell-terrace": 0xbac4de, "dry-ridge": 0x979dc0,
  reedhaven: 0xa6c8cb, stonewarm: 0xc9b79b,
  grainstead: 0xe0d3a1, saltford: 0xc3d7d7,
  "windrow-road": 0xe0d3a1, "granary-flats": 0xd3d5ad, "mill-ridge": 0xc9b79b,
  "brine-bank": 0xb5caca, "salt-flat": 0xd4dfd5,
  whiteridge: 0xd4dfd5, "whiteridge-pass": 0xd4dfd5,
  windknot: 0xb5caca, "windknot-road": 0xb5caca,
  jaeul: 0xc9b79b, "jaeul-road": 0xc9b79b,
  "jaeul-sluice": 0x839ca7,
  "ash-edge": 0xa99d97, "cinder-path": 0xa99d97,
  "boar-ridge": 0xe0cba1, "dawn-overlook": 0xe0cba1,
  "old-boundary-gate": 0xc9b79b, "broken-quarry": 0xc9b79b, "crystal-cut": 0xc9b79b, "dry-creek": 0xc9b79b,
  "clover-bank": 0xffffff,
  "lantern-wood": 0x8db69e, "moss-clearing": 0x8db69e,
  waterknot: 0xa6c8cb, potpass: 0xc9b79b,
  "moonstone-flat": 0xc9b79b, "rope-bank": 0xb5caca, "reed-knee": 0xa6c8cb,
  "white-ledge": 0xd4dfd5, "upper-valley": 0x8db69e, "stone-slope": 0xc9b79b,
  "first-hearth": 0xa99d97, "basket-road": 0xe0cba1,
  "old-orchard": 0x8db69e, "root-trail": 0x8db69e,
  "pebble-shore": 0xa6c8cb, "reed-crossing": 0xa6c8cb, "silver-marsh": 0xa6c8cb,
  iseulon: 0xe8dcc1, meadow: 0xffffff, grove: 0x8db69e, "mist-lake": 0xa6c8cb, "wind-hills": 0xe0cba1,
};

export function preloadBackdrop(scene: Phaser.Scene) {
  scene.load.image(BACKDROP_KEY, background);
}

export function createBackdrop(scene: Phaser.Scene) {
  if (!scene.textures.exists(BACKDROP_KEY)) throw new Error("환경 배경 이미지가 없습니다.");
  return scene.add.image(0, 0, BACKDROP_KEY).setDepth(BACKDROP_DEPTH);
}

import {fitBackdrop as fitEngineBackdrop} from '@slime/engine/camera/backdrop';
export {constrainBackdropCamera} from '@slime/engine/camera/backdrop';

// 지면과 같은 월드 좌표를 사용해 카메라 이동·줌에서도 풍경과 타일이 함께 움직인다.
export function fitBackdrop(image: Phaser.GameObjects.Image, camera: Phaser.Cameras.Scene2D.Camera,
  center: { x: number; y: number }, width: number, height: number, mapId: string,
  playerFocusPoint?: {x:number;y:number}) {
  const tint = THEMES[mapId];
  if (tint === undefined) throw new Error(`지원하지 않는 맵 배경입니다: ${mapId}`);
  fitEngineBackdrop(image, camera, center, width, height, tint, playerFocusPoint);
}

type MapSize = { columns: number; rows: number };
type Point = { x: number; y: number };

// 게임과 검수에서 같은 월드 중심과 투영 폭으로 배경을 고정한다.
export function fitMapBackdrop(image: Phaser.GameObjects.Image, camera: Phaser.Cameras.Scene2D.Camera,
  map: MapSize, tile: { width: number; height: number },
  project: (cell: { column: number; row: number }) => Point, theme: string, focus?: Point) {
  const center = project({ column: (map.columns - 1) / 2, row: (map.rows - 1) / 2 });
  const span = (map.columns + map.rows) / 2;
  fitBackdrop(image, camera, center, span * tile.width, span * tile.height, theme, focus);
  image.setAlpha(MAP_BACKDROP_ALPHA);
}
