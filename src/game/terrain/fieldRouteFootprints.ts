type ScreenPoint = { x: number; y: number };

/** 원본 스프라이트의 발끝은 위쪽이다. 회전·높이가 적용된 두 타일 사이에 찍는다. */
export function fieldRouteFootprints(points: readonly ScreenPoint[]) {
  const prints: (ScreenPoint & { rotation: number; flipX: boolean })[] = [];
  if (points.length < 3) return prints;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1], to = points[i];
    const dx = to.x - from.x, dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    if (!length) continue;
    for (const segmentProgressRatio of [0.25, 0.75]) {
      const flipX = prints.length % 2 === 1;
      const stride = flipX ? 2 : -2;
      prints.push({
        x: from.x + dx * segmentProgressRatio - dy / length * stride,
        y: from.y + dy * segmentProgressRatio + dx / length * stride,
        rotation: Math.atan2(dy, dx) + Math.PI / 2,
        flipX,
      });
    }
  }
  return prints;
}
