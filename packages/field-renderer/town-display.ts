import type Phaser from 'phaser';
import { HUMAN_BODY_HEIGHT } from '@slime/engine/core';

// 라벨 하단을 발판 기준으로 배치한다. 글꼴이 바뀌어도 머리 위 여백은 유지한다.
export const waypointLabelBottom = {
  exit: -(HUMAN_BODY_HEIGHT + 14),
  building: -(HUMAN_BODY_HEIGHT + 8),
};

const DETAIL_GAIN = 0.85;
const MAX_CORRECTION = 28;
const OPAQUE = 255;

/** 축소 시 흐려지는 창틀과 지붕의 대비를 높인다. 투명 경계와 그림자는 그대로 둔다. */
export function sharpenBuildingPixels({ data, width, height }: ImageData) {
  const source = data.slice();
  const stride = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pixel = y * stride + x * 4;
      const alpha = pixel + 3;
      if (source[alpha] !== OPAQUE || source[alpha - 4] !== OPAQUE || source[alpha + 4] !== OPAQUE ||
          source[alpha - stride] !== OPAQUE || source[alpha + stride] !== OPAQUE) continue;
      for (let channel = pixel; channel < alpha; channel++) {
        const average = (source[channel - 4] + source[channel + 4] +
          source[channel - stride] + source[channel + stride]) / 4;
        const detail = (source[channel] - average) * DETAIL_GAIN;
        data[channel] = source[channel] + Math.max(-MAX_CORRECTION, Math.min(MAX_CORRECTION, detail));
      }
    }
  }
}

/** 원본 텍스처가 해제되면 함께 폐기한다. 외부 이미지의 픽셀 접근이 제한되면 원본으로 그린다. */
export function buildingDisplayTexture(textures: Phaser.Textures.TextureManager, key: string): string {
  const displayKey = 'town-detail:' + key;
  if (textures.exists(displayKey)) return displayKey;
  if (!textures.exists(key)) return key;
  const texture = textures.get(key);
  const image = texture.getSourceImage();
  if (!(image instanceof HTMLImageElement)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context || !canvas.width || !canvas.height) return key;
  context.drawImage(image, 0, 0);
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    sharpenBuildingPixels(pixels);
    context.putImageData(pixels, 0, 0);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'SecurityError') return key;
    throw error;
  }
  if (!textures.addCanvas(displayKey, canvas)) return key;
  textures.once('removetexture-' + key, () => {
    if (textures.exists(displayKey)) textures.remove(displayKey);
  });
  return displayKey;
}

/** 발 위치가 표지판을 지나갈 때만 라벨을 들어 올린다. 기준점은 항상 발판 좌표다. */
export function exitLabelLift(dx: number, dy: number, width: number, height: number) {
  const actorHalfWidth = HUMAN_BODY_HEIGHT / 3;
  const bottom = waypointLabelBottom.exit;
  if (Math.abs(dx) > width / 2 + actorHalfWidth || dy < bottom - height) return 0;
  return Math.max(0, -dy);
}

type Point = { x: number; y: number };
type View = { left: number; top: number; right: number; bottom: number };

/** 발판이 보일 때만 화면 안으로 보정한다. 머리 위 여백이 부족하면 더 넓은 쪽에 배치한다. */
function defaultExitLabel(gate: Point, player: Point | undefined, label: {width: number; height: number}, view: View, screenZoom = 1) {
  const lift = player ? exitLabelLift(player.x - gate.x, player.y - gate.y, label.width, label.height) : 0;
  const preferredY = waypointLabelBottom.exit - label.height / 2 - lift;
  if (gate.x < view.left || gate.x > view.right || gate.y < view.top || gate.y > view.bottom) {
    return { x: 0, y: preferredY, scale: 1 };
  }

  // 카메라 확대 시에도 여백과 최소 글자 크기는 CSS 픽셀을 기준으로 한다.
  const margin = 6 / screenZoom;
  const left = view.left + margin;
  const right = view.right - margin;
  const top = view.top + margin;
  const scale = Math.min(1, 1 / screenZoom, (right - left) / label.width);
  const halfWidth = label.width * scale / 2;
  const halfHeight = label.height * scale / 2;
  const x = Math.max(left + halfWidth, Math.min(gate.x, right - halfWidth));
  const y = Math.max(top + halfHeight, gate.y + preferredY);
  const clearance = HUMAN_BODY_HEIGHT / 3 + margin;
  const coversPlayer = player && Math.abs(player.x - x) < halfWidth + clearance &&
    y + halfHeight > player.y - HUMAN_BODY_HEIGHT - margin && y - halfHeight < player.y + margin;
  if (!coversPlayer) return { x: x - gate.x, y: y - gate.y, scale };

  const direction = right - player.x >= player.x - left ? 1 : -1;
  const space = direction > 0 ? right - player.x : player.x - left;
  // 몸 전체가 화면을 채우면 명패를 가장자리로 밀고 글자 크기는 기본의 90%까지 유지한다.
  const readableScale = Math.min(scale, 0.9 / screenZoom, space / label.width);
  if (screenZoom <= 1 && space - clearance < readableScale * label.width && player.y + margin + 2 * halfHeight <= view.bottom - margin) {
    return { x: x - gate.x, y: player.y + margin + halfHeight - gate.y, scale };
  }
  const sideScale = Math.max(readableScale, Math.min(scale, (space - clearance) / label.width));
  const sideHalfWidth = label.width * sideScale / 2;
  const preferredX = player.x + direction * (clearance + sideHalfWidth);
  const sideX = Math.max(left + sideHalfWidth, Math.min(right - sideHalfWidth, preferredX));
  return { x: sideX - gate.x, y: y - gate.y, scale: sideScale };
}

export type ExitObstacle = {x:number; halfWidth:number; top:number; bottom:number};

/** 이동 보간과 이름표 배치가 끝난 뒤 같은 좌표계에서 표지판만 옮긴다. */
export function placeExitLabel(gate:Point, player:Point|undefined, label:{width:number;height:number},
  view:View, screenZoom=1, obstacles:readonly ExitObstacle[]=[]) {
  const base = defaultExitLabel(gate,player,label,view,screenZoom);
  if (!obstacles.length) return base;
  const gap = 6 / screenZoom;
  const w = label.width * base.scale / 2;
  const h = label.height * base.scale / 2;
  const x = gate.x + base.x;
  const y = gate.y + base.y;
  const clear = (cx:number,cy:number) => obstacles.every(box =>
    Math.abs(box.x-cx) >= w+box.halfWidth+gap || cy+h+gap <= box.top || cy-h-gap >= box.bottom);
  if (clear(x,y)) return base;

  // 출구 바로 위를 우선한다. 위쪽 공간이 부족하면 좌우와 아래쪽의 가까운 빈 곳을 찾는다.
  const rows = [y,...obstacles.flatMap(box=>[box.top-gap-h,box.bottom+gap+h])];
  const columns = [x,...obstacles.flatMap(box=>[box.x-box.halfWidth-gap-w,box.x+box.halfWidth+gap+w])];
  let best = base;
  let distance = Infinity;
  for (const cy of rows) {
    if (cy-h < view.top+gap || cy+h > view.bottom-gap) continue;
    for (const cx of columns) {
      if (cx-w < view.left+gap || cx+w > view.right-gap) continue;
      const cost = Math.abs(cx-x)*1.5 + Math.abs(cy-y);
      if (cost >= distance || !clear(cx,cy)) continue;
      distance = cost;
      best = {x:cx-gate.x,y:cy-gate.y,scale:base.scale};
    }
  }
  return best;
}
