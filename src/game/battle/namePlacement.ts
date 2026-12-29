import {placeActorNameplate} from '@slime/engine/actor/actorPlacement';

export type Obstacle = {x:number; halfWidth:number; top:number; bottom:number};
type View = {left:number; right:number; top:number; bottom:number};
type Label = {x:number; y:number; width:number; height:number};

/** 발밑과 같은 줄의 가장 가까운 빈칸을 우선한다. 화면 밖 유닛의 이름을 가장자리에 붙이지 않는다. */
export function placeBattleName(label:Label, obstacles:readonly Obstacle[], view:View, gap:number, badge?:Pick<Obstacle, "x" | "top">) {
  const {x,y,width,height}=label;
  const halfWidth=width/2;
  const left=view.left+halfWidth, right=view.right-halfWidth;
  if (x<view.left || x>view.right || y<view.top || y>view.bottom || left>right) return null;
  const center=Math.max(left,Math.min(right,x));
  // 앞 유닛이 발밑을 가리면 같은 캐릭터의 순번 위에 이름을 붙인다.
  if (badge && obstacles.some(box => box.bottom > y && box.top < y+height+2*gap &&
      Math.abs(box.x-x) < box.halfWidth+gap)) {
    const bottom = badge.top-gap;
    const top = bottom-height;
    if (badge.x >= left && badge.x <= right && top >= view.top && bottom <= view.bottom &&
        obstacles.every(box => box.bottom+gap <= top || box.top >= bottom+gap ||
          Math.abs(box.x-badge.x) >= box.halfWidth+halfWidth+gap)) {
      return {x:badge.x,halfWidth,top,bottom};
    }
  }
  // 이름이 발밑을 완전히 벗어나면 옆 유닛의 이름처럼 보인다. 한 줄 아래가 가까우면 그쪽을 쓴다.
  let side: Obstacle | undefined;
  for (const top of [y+gap,y+height+2*gap,y-height-gap]) {
    const bottom=top+height;
    if (top<view.top || bottom>view.bottom) continue;
    const row=obstacles.filter(box=>box.bottom+gap>top && box.top-gap<bottom).map(box=>{
      const distance=box.halfWidth+halfWidth+gap;
      return {start:box.x-distance,end:box.x+distance};
    });
    const candidates=[center];
    for (const interval of row) candidates.push(interval.start,interval.end);
    const position=candidates.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x)).find(candidate=>
      candidate>=left && candidate<=right && Math.abs(candidate-x)<=width+height &&
      row.every(interval=>candidate<=interval.start || candidate>=interval.end));
    if (position === undefined) continue;
    const box = {x:position,halfWidth,top,bottom};
    if (side) {
      const offset = Math.hypot(position-x, top-y-gap);
      return top > y && offset < Math.abs(side.x-x) ? box : side;
    }
    if (top === y+gap && center === x && Math.abs(position-x) > halfWidth) {
      side = box;
      continue;
    }
    return box;
  }
  if (side) return side;
  // 좁은 화면에서 몸이나 순번 위에 덮는 대신 다음 프레임에 다시 배치한다.
  return null;
}

// 필드 하단 카메라 버튼 높이와 바깥 여백을 CSS 픽셀로 확보한다.
export const CAMERA_CONTROL_INSET = 44 + 8;
export function placeFieldName(label:Label, view:View, pixel:number) {
  return placeActorNameplate(label, view, 3 * pixel, CAMERA_CONTROL_INSET * pixel);
}
