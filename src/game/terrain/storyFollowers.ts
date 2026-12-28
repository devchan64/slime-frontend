import type {Position} from '../../client/types';

const NEIGHBORS = [[-1,0],[0,-1],[1,0],[0,1]];
const cellKey = ({column,row}:Position) => column + ',' + row;

export type Formation = {leader:Position; cells:Map<string,Position>};

// 화면 전용 좌표다. 이동 전 선두의 칸을 우선하고, 막힌 경우 가까운 빈칸을 찾는다.
// 같은 상태가 반복 수신되면 편성을 유지하고, 공간이 모자라면 뒤쪽 동행자를 숨긴다.
export function followParty(leader:Position, ids:string[], occupied:Position[],
  canStep:(from:Position,to:Position)=>boolean, previous?:Formation):Formation {
  const cells = new Map<string,Position>();
  const taken = new Set(occupied.map(cellKey));
  const queue = [{cell:leader, distance:0}];
  const seen = new Set([cellKey(leader)]);
  for (const {cell:from, distance} of queue) {
    if (distance >= ids.length) break;
    for (const [dx,dy] of NEIGHBORS) {
      const to = {column:from.column+dx,row:from.row+dy};
      const key = cellKey(to);
      if (seen.has(key) || taken.has(key) || !canStep(from,to)) continue;
      seen.add(key);
      queue.push({cell:to,distance:distance+1});
    }
  }
  const available = queue.slice(1).map(entry=>entry.cell);
  const moved = previous && cellKey(previous.leader) !== cellKey(leader);
  let trail = previous?.leader;
  for (const id of ids) {
    const last = previous?.cells.get(id);
    const preferred = moved ? trail : last;
    trail = last;
    if (!available.length) break;
    const index = preferred && seen.has(cellKey(preferred))
      ? available.findIndex(cell=>cellKey(cell)===cellKey(preferred)) : -1;
    cells.set(id,available.splice(Math.max(0,index),1)[0]);
  }
  return {leader,cells};
}
