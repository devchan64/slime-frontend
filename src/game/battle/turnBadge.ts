/** 옆으로 크게 밀리면 한 줄 위에서 다시 충돌을 검사해 머리와의 수평 거리를 줄인다. */
export function placeTurnBadge(anchor:number, bottom:number, halfWidth:number, rowHeight:number,
  resolveX:(y:number)=>number, footBottom?:number) {
  const x = resolveX(bottom);
  if (Math.abs(x - anchor) <= halfWidth) return {x, y:bottom};
  const above = bottom - rowHeight;
  const upperX = resolveX(above);
  const head = Math.abs(upperX - anchor) < Math.abs(x - anchor)
    ? {x:upperX, y:above} : {x, y:bottom};
  // 두 줄 모두 다른 인물 쪽으로 한 표지 너비 이상 밀리면 발밑 정중앙만 대안으로 쓴다.
  if (footBottom !== undefined && Math.abs(head.x - anchor) >= 2 * halfWidth &&
      resolveX(footBottom) === anchor) return {x:anchor, y:footBottom};
  return head;
}
