/** 옆으로 크게 밀리면 한 줄 위에서 다시 충돌을 검사해 머리와의 수평 거리를 줄인다. */
export function placeTurnBadge(anchor:number, bottom:number, halfWidth:number, rowHeight:number,
  resolveX:(y:number)=>number) {
  const x = resolveX(bottom);
  if (Math.abs(x - anchor) <= halfWidth) return {x, y:bottom};
  const above = bottom - rowHeight;
  const upperX = resolveX(above);
  return Math.abs(upperX - anchor) < Math.abs(x - anchor)
    ? {x:upperX, y:above} : {x, y:bottom};
}
