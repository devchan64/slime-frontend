import {placeActorNameplate} from '@slime/engine/actor/actorPlacement';

export type Obstacle = {x:number; halfWidth:number; top:number; bottom:number};
type View = {left:number; right:number; top:number; bottom:number};
type Label = {x:number; y:number; width:number; height:number};

function nearestFreeX(label:Obstacle, obstacles:readonly Obstacle[], view:View, gap:number, maxShift:number) {
    const {x, halfWidth, top, bottom} = label;
    const left=view.left+halfWidth, right=view.right-halfWidth;
    const row=obstacles.filter(box=>box.bottom+gap>top && box.top-gap<bottom).map(box=>{
      const distance=box.halfWidth+halfWidth+gap;
      return {start:box.x-distance,end:box.x+distance};
    });
    const candidates=[x];
    for (const interval of row) candidates.push(interval.start,interval.end);
    return candidates.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x)).find(candidate=>
      candidate>=left && candidate<=right && Math.abs(candidate-x)<=maxShift &&
      row.every(interval=>candidate<=interval.start || candidate>=interval.end));
}

/** 순번 위에 이름을 고정한다. 화면 위로 벗어날 때는 순번이나 몸 위로 밀지 않는다. */
export function placeBattleName(label:Label, view:View, gap:number, badges:readonly Obstacle[] = []) {
  if (label.y - gap - label.height < view.top) return null;
  const box = placeActorNameplate(label, view, gap, 0);
  if (!box) return null;
  // 순번을 피할 자리가 멀면 원래 중심을 유지한다. 이름끼리는 겹침을 허용한다.
  const x = nearestFreeX(box, badges, view, gap, label.width);
  return {...box, x:x ?? box.x};
}

/** 관전 연출은 별도 캔버스의 하단 자막 영역 안에서만 이름을 정렬한다. */
export function placeSpectatorName(label:Label, obstacles:readonly Obstacle[], view:View, gap:number) {
  const {x,y,width,height}=label;
  const halfWidth=width/2;
  const left=view.left+halfWidth, right=view.right-halfWidth;
  if (x<view.left || x>view.right || y<view.top || y>view.bottom || left>right) return null;
  const center=Math.max(left,Math.min(right,x));
  // 이름이 발밑을 완전히 벗어나면 옆 유닛의 이름처럼 보인다. 한 줄 아래가 가까우면 그쪽을 쓴다.
  let side: Obstacle | undefined;
  for (const top of [y+gap,y+height+2*gap]) {
    const bottom=top+height;
    if (top<view.top || bottom>view.bottom) continue;
    const position = nearestFreeX({x:center,halfWidth,top,bottom}, obstacles, view, gap, width+height);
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
  // 좁은 자막 영역을 벗어나지 않도록 다음 프레임에 다시 배치한다.
  return null;
}

// 필드 하단 카메라 버튼 높이와 바깥 여백을 CSS 픽셀로 확보한다.
export const CAMERA_CONTROL_INSET = 44 + 8;
export function placeFieldName(label:Label, view:View, pixel:number) {
  return placeActorNameplate(label, view, 3 * pixel, CAMERA_CONTROL_INSET * pixel);
}

/** 명패가 플레이어 머리와 겹치는 동안만 위로 올린다. 이동 경계에서는 보정량을 연속적으로 줄인다. */
export function monsterNameAnchorY(label:Label, player?:Obstacle) {
  if (!player || label.y <= player.top || player.halfWidth <= 0) return label.y;
  const sideGap = Math.abs(label.x - player.x) - label.width / 2 - player.halfWidth;
  const belowHead = label.y - label.height - player.top - 2 * player.halfWidth;
  const gap = Math.max(0, sideGap, belowHead);
  const overlap = Math.max(0, 1 - gap / player.halfWidth);
  return label.y - (label.y - player.top) * overlap;
}
