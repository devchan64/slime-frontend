import {fieldRouteFootprints as projectFootprints} from '@slime/engine/actor/fieldRouteFootprints';

const FOOTPRINT_SIDE_OFFSET = 2;
const FOOTPRINT_ANGLE_OFFSET = Math.PI / 2;

// 한 칸 이동에는 발자국을 표시하지 않는다.
export function fieldRouteFootprints(points: readonly {x:number;y:number}[]) {
  if (points.length < 3) return [];
  return projectFootprints(points,FOOTPRINT_SIDE_OFFSET,FOOTPRINT_ANGLE_OFFSET);
}
