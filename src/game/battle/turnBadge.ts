/** 몸을 피하다 순번이 멀어지면 같은 높이에서 다른 순번만 피한다. */
export function placeTurnBadge(anchor:number, bottom:number, halfWidth:number,
  resolveX:(y:number, badgesOnly:boolean)=>number) {
  const candidate = resolveX(bottom, false);
  const x = Math.abs(candidate - anchor) <= halfWidth ? candidate : resolveX(bottom, true);
  return {x, y:bottom};
}
