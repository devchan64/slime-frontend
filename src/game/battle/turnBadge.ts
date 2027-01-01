import { resolveTurnPlaquePosition, type TurnPlaqueBody } from "@slime/engine/battle/turnPlaquePlacement";

/** 몸을 피하다 순번이 멀어지면 같은 높이에서 다른 순번만 피한다. */
export function placeTurnBadge(anchor:number, bottom:number, halfWidth:number,
  resolveX:(y:number, badgesOnly:boolean)=>number) {
  const candidate = resolveX(bottom, false);
  const x = Math.abs(candidate - anchor) <= halfWidth ? candidate : resolveX(bottom, true);
  return {x, y:bottom};
}

type Badge = {key:string; x:number; y:number; halfWidth:number};

/** 번호 배치를 마친 뒤 뒤쪽 아군을 가리는 번호만 옆으로 비킨다. 소유자가 모호해지면 그대로 둔다. */
export function clearRearAlly(badge:Badge, placed:readonly Badge[], bodies:readonly TurnPlaqueBody[],
  allies:ReadonlySet<string>, height:number, pixel:number, view:{left:number; right:number},
  marks:readonly {x:number; y:number}[], markHalfWidth:number, markHalfHeight:number) {
  const {key, x, y, halfWidth} = badge;
  const owner = bodies.find(body => body.key === key);
  if (!owner || !allies.has(key)) return x;
  const covered = bodies.some(body => allies.has(body.key) && body.bottom < owner.bottom &&
    body.top < y && body.bottom > y - height && Math.abs(body.x - x) < body.halfWidth + halfWidth);
  if (!covered) return x;

  const candidate = resolveTurnPlaquePosition(x, y, halfWidth, height, pixel,
    placed.filter(other => other !== badge), marks, markHalfWidth, markHalfHeight, bodies, key);
  if (candidate - halfWidth < view.left || candidate + halfWidth > view.right ||
      Math.abs(candidate - owner.x) > 3 * halfWidth) return x;
  const distance = (body:TurnPlaqueBody) => Math.hypot(candidate - body.x, y - body.top);
  return bodies.some(body => body.key !== key && distance(body) <= distance(owner)) ? x : candidate;
}
