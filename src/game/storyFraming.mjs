// Screen-space composition only. Keep the walking actor on the approved path.
export function composeCast(actors, mover, path, height) {
  const offsets = new Map();
  const occupied = [...path];
  const gap = height * .52;
  for (const {name,x,y} of actors) {
    if (name === mover && path.length) continue;
    const neighbors = occupied.filter(p => Math.abs(y-p.y) < height*1.08);
    const candidates = [x,...neighbors.flatMap(p=>[p.x-gap,p.x+gap])];
    const left = candidates.filter(cx=>neighbors.every(p=>Math.abs(cx-p.x)>=gap-.001))
      .sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0];
    offsets.set(name,left-x);
    occupied.push({x:left,y});
  }
  return {offsets,occupied};
}

// Keep the intended follow pan, constraining it only when a cast member would be clipped.
export function frameCast(center, target, points, width, height, body) {
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const dx=Math.max(0,width/2-body*.34);
  const dy=Math.max(0,height/2-body*.61);
  // 먼 동료 때문에 주연이 화면 가장자리에 고정되지 않도록 추적 구간을 확보한다.
  const subjectHorizontalLimit=Math.min(dx,width*.14);
  let left=target.x-subjectHorizontalLimit,right=target.x+subjectHorizontalLimit,top=target.y-body/2-dy,bottom=target.y-body/2+dy;
  for(const p of points){
    const x=p.x, y=p.y-body/2;
    if(x+dx<left || x-dx>right || y+dy<top || y-dy>bottom)continue;
    left=Math.max(left,x-dx);
    right=Math.min(right,x+dx);
    top=Math.max(top,y-dy);
    bottom=Math.min(bottom,y+dy);
  }
  return {x:clamp(center.x,left,right),y:clamp(center.y,top,bottom)};
}

// Test leg and shadow clearance at every waypoint, including the start and end.
export function obstructsCast(bounds,points,h){
  return points.some(({x,y})=>x+h*.18>bounds.left && x-h*.18<bounds.right &&
    y+h*.05>bounds.top && y-h*.25<bounds.bottom);
}
