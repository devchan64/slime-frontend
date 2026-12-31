import type {Position, State} from '../client/types';
import {FIELD_MODE} from '../client/travelContract';
import {sameCell,fieldDistance} from './fieldNavigation';

type Exit = State['map']['connections'][number];

// 월드 경로 한 구간의 표시 전용 사본이다. 보호와 절약의 출구가 같아도 전달된 칸을 유지한다.
export function createWorldWalkDisplay(state:State, exit:Exit, steps:Position[]) {
  const destination = state.me.worldDestination;
  if (!destination || !steps.length || !sameCell(steps[steps.length-1],exit)) return;
  const cells = [state.me.position,...steps].map(({column,row})=>({column,row}));
  if (cells.some((cell,i)=> (i>0 && fieldDistance(cells[i-1],cell)!==1) ||
      cells.findIndex(other=>sameCell(other,cell))!==i)) return;
  return {
    content:state.map.contentGeneration, generation:state.generation, epoch:state.epoch, channel:state.channel?.id,
    player:state.me.id, map:state.map.id, destination:destination.mapId,
    revision:destination.revision, exit:exit.id, target:exit.target, cells,
  };
}

export type WorldWalkDisplay = ReturnType<typeof createWorldWalkDisplay>;

// 완료 카운트는 이동 응답과 독립적으로 갱신된다. 동기화된 현재 칸만 기준으로 삼는다.
export function remainingWorldWalk(display:WorldWalkDisplay,state:State,selected:Position|null) {
  if (!display || !selected || state.battle || state.me.mode!==FIELD_MODE ||
      state.me.battleId || state.map.contentGeneration!==display.content || state.generation!==display.generation || state.epoch!==display.epoch ||
      state.channel?.id!==display.channel || state.me.id!==display.player || state.map.id!==display.map ||
      state.me.worldDestination?.mapId!==display.destination ||
      state.me.worldDestination.revision!==display.revision) return;
  const end = display.cells[display.cells.length-1];
  if (!sameCell(selected,end) || !state.map.connections.some(exit=>
      exit.id===display.exit && exit.target===display.target && sameCell(exit,end))) return;
  const index = display.cells.findIndex(cell=>sameCell(cell,state.me.position));
  if (index<0 || index===display.cells.length-1) return;
  return display.cells.slice(index+1);
}
