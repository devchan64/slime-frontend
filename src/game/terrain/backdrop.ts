import Phaser from "phaser";
import background from "../../../../slime-assets/assets/backgrounds/meadow-backdrop-v1.webp";

export const BACKDROP_KEY = "meadow-backdrop";
const BACKDROP_DEPTH = -3;
// 맵 가장자리의 풍경만 남기고 원본 이미지의 종횡비를 유지한다.
const HORIZONTAL_MARGIN = 1.15;
const VERTICAL_MARGIN = 1.35;
const CENTER = 0.5;
const THEMES: Record<string, number> = {
  reedhaven: 0xa6c8cb, stonewarm: 0xc9b79b,
  grainstead: 0xe0d3a1, saltford: 0xc3d7d7,
  "windrow-road": 0xe0d3a1, "granary-flats": 0xd3d5ad, "mill-ridge": 0xc9b79b,
  "brine-bank": 0xb5caca, "salt-flat": 0xd4dfd5,
  "ash-edge": 0xa99d97, "cinder-path": 0xa99d97,
  "boar-ridge": 0xe0cba1, "dawn-overlook": 0xe0cba1,
  "old-boundary-gate": 0xc9b79b, "broken-quarry": 0xc9b79b, "crystal-cut": 0xc9b79b, "dry-creek": 0xc9b79b,
  "clover-bank": 0xffffff,
  "lantern-wood": 0x8db69e, "moss-clearing": 0x8db69e,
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

// 지면과 같은 월드 좌표를 사용해 카메라 이동·줌에서도 풍경과 타일이 함께 움직인다.
export function fitBackdrop(image: Phaser.GameObjects.Image, camera: Phaser.Cameras.Scene2D.Camera,
  center: { x: number; y: number }, width: number, height: number, mapId: string,
  playerFocusPoint?: {x:number;y:number}) {
  const tint = THEMES[mapId];
  if (tint === undefined) throw new Error(`지원하지 않는 맵 배경입니다: ${mapId}`);
  const scale = Math.max(width * HORIZONTAL_MARGIN / image.width, height * VERTICAL_MARGIN / image.height);
  image.setPosition(center.x, center.y).setScale(scale).setTint(tint);
  constrainBackdropCamera(image, camera, playerFocusPoint);
}

export function constrainBackdropCamera(image: Phaser.GameObjects.Image, camera: Phaser.Cameras.Scene2D.Camera,
  playerFocusPoint?: {x:number;y:number}) {
  // 축소 시 배경보다 뷰포트가 커지면 양쪽 여백을 균등하게 배치한다.
  const width = Math.max(image.displayWidth, camera.width / camera.zoom);
  const height = Math.max(image.displayHeight, camera.height / camera.zoom);
  // 가장자리에서는 캐릭터를 중앙에 두는 데 필요한 쪽만 이동 범위를 늘린다.
  const horizontalViewRadius = camera.width / camera.zoom * CENTER;
  const verticalViewRadius = camera.height / camera.zoom * CENTER;
  const currentFocusPoint = playerFocusPoint ?? image;
  const leftCameraBoundary = Math.min(image.x - width * CENTER, currentFocusPoint.x - horizontalViewRadius);
  const topCameraBoundary = Math.min(image.y - height * CENTER, currentFocusPoint.y - verticalViewRadius);
  const rightCameraBoundary = Math.max(image.x + width * CENTER, currentFocusPoint.x + horizontalViewRadius);
  const bottomCameraBoundary = Math.max(image.y + height * CENTER, currentFocusPoint.y + verticalViewRadius);
  camera.setBounds(leftCameraBoundary, topCameraBoundary,
    rightCameraBoundary - leftCameraBoundary, bottomCameraBoundary - topCameraBoundary);
}
