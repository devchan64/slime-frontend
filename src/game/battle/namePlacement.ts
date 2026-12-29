export type Obstacle = {x:number; halfWidth:number; top:number; bottom:number};
type View = {left:number; right:number; top:number; bottom:number};
type Label = {x:number; y:number; width:number; height:number};

/** 발밑과 같은 줄의 가장 가까운 빈칸을 우선한다. 화면 밖 유닛의 이름을 가장자리에 붙이지 않는다. */
export function placeBattleName(label:Label, obstacles:readonly Obstacle[], view:View, gap:number) {
  const {x,y,width,height}=label;
  const halfWidth=width/2;
  const left=view.left+halfWidth, right=view.right-halfWidth;
  if (x<view.left || x>view.right || y<view.top || y>view.bottom || left>right) return null;
  const center=Math.max(left,Math.min(right,x));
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
    if (position!==undefined) return {x:position,halfWidth,top,bottom};
  }
  // 좁은 화면에서 몸이나 순번 위에 덮는 대신 다음 프레임에 다시 배치한다.
  return null;
}

// 필드 하단 카메라 버튼 높이와 바깥 여백을 CSS 픽셀로 확보한다.
const CAMERA_CONTROL_INSET = 44 + 8;
export function placeMonsterName(label:Label, obstacles:readonly Obstacle[], view:View, pixel:number) {
  const gap = 3 * pixel;
  const bottom = view.bottom - CAMERA_CONTROL_INSET * pixel;
  if (label.y < view.top || label.y > view.bottom || bottom-view.top < label.height+2*gap) return null;
  const y = Math.max(view.top, Math.min(label.y-label.height-2*gap, bottom-label.height-2*gap));
  return placeBattleName({...label,y},obstacles,{...view,bottom},gap);
}
