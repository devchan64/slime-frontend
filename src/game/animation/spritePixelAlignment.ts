import type Phaser from 'phaser';

// 외곽선을 개별 반올림하면 카메라가 움직일 때 테두리 굵기가 달라진다.
export const spriteAlignmentOwners = new WeakMap<Phaser.GameObjects.GameObject, Phaser.GameObjects.Image>();

export function alignSpriteVertices(
  vertices: [unknown, number, number, number, number, number, number, number, number, ...unknown[]],
  ownerOffsetX: number, ownerOffsetY: number,
) {
  // 좌우 반전된 프레임도 화면 왼쪽 위를 기준으로 평행 이동해 크기와 UV를 보존한다.
  const projectedLeftEdge = Math.min(vertices[1], vertices[5]) + ownerOffsetX;
  const projectedTopEdge = Math.min(vertices[2], vertices[6]) + ownerOffsetY;
  const horizontalPixelShift = Math.round(projectedLeftEdge) - projectedLeftEdge;
  const verticalPixelShift = Math.round(projectedTopEdge) - projectedTopEdge;
  vertices[1] += horizontalPixelShift;
  vertices[2] += verticalPixelShift;
  vertices[3] += horizontalPixelShift;
  vertices[4] += verticalPixelShift;
  vertices[5] += horizontalPixelShift;
  vertices[6] += verticalPixelShift;
  vertices[7] += horizontalPixelShift;
  vertices[8] += verticalPixelShift;
}
