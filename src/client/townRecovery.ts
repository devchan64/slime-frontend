import type {State} from './types';
import {garamStep, outsideStoryRegion} from './garamStep';
import {STORY_PLAYBACK_STATUS, STORY_STEP_OPERATION} from './story-playback.mjs';
import {WORLD_STORY_MODE} from './worldSeriesContract';
import {FIELD_MODE, isGaramTown} from './travelContract';
import {canStep} from '../game/terrain/elevation';

const NEIGHBORS = [[1,0],[-1,0],[0,1],[0,-1]] as const;

// 현재 자리에서 처리할 대화와 연출은 유지하고, 필드로 돌아가야 하는 단계에서만 복귀를 제안한다.
function canResumeGaramField({me, map}: State) {
  if (!me.storyPrologue) return true;
  const step = garamStep(me.storyPrologue);
  if (!step || step.fieldStage?.pendingDirection || me.storyPrologue.eventMaze?.stage) return false;
  if (step.status === STORY_PLAYBACK_STATUS.completed || step.op === STORY_STEP_OPERATION.arrive) return true;
  return !!step.requestId && (step.status === STORY_PLAYBACK_STATUS.waitBattle ||
    step.fieldPractice === true || outsideStoryRegion(step, map.id, me.position));
}

function canCheckPosition(state: State) {
  return (state.me?.openWorldOnly === true || isGaramTown(state)) && state.me.mode === FIELD_MODE
    && !state.me.regionReviewActive && !state.me.requiresStartSpawn && !state.battle && !state.me.battleId
    && !state.reservation && !state.spectating;
}

// 지도 발행은 플레이어 이벤트 순번을 바꾸지 않는다. 도시 복귀 때는 현재 배치를 통째로 받는다.
export function needsTownSnapshot(state: State) {
  return canCheckPosition(state) && state.map?.safeTown === true;
}

// 점유 중인 출발 칸에서 이탈할 수 있으면 기존 조작을 유지한다. 복귀 위치는 입장 API가 정한다.
export function isIsolatedWorldPosition(state: State) {
  if (!canCheckPosition(state) || !Array.isArray(state.map?.blocked) || !state.me.position) return false;
  const {map, me} = state;
  const {position} = me;
  if (isGaramTown(state)) {
    if (me.partyId || me.storyProloguePending || (me.fieldRest?.active && !me.fieldRest.automatic)
        || !canResumeGaramField(state)
        || !Number.isInteger(position.column) || !Number.isInteger(position.row)
        || position.column < 0 || position.row < 0 || position.column >= map.columns || position.row >= map.rows) return false;
  }
  const blocked = (column: number, row: number) =>
    map.blocked.some(cell => cell.column === column && cell.row === row);
  if (map.safeTown === true) {
    if (!blocked(position.column, position.row)) return false;
  } else {
    // 야외는 현재 칸이 열려 있어도 고립될 수 있다. 현재 칸에서 바로 전환할 수 있는 출구는 남긴다.
    if (map.safeTown !== false || state.me.playMode !== WORLD_STORY_MODE || !Array.isArray(map.connections)) return false;
    if (!Number.isInteger(map.columns) || !Number.isInteger(map.rows) ||
        !Number.isInteger(position.column) || !Number.isInteger(position.row) ||
        position.column < 0 || position.column >= map.columns || position.row < 0 || position.row >= map.rows) return false;
    if (map.connections.some(gate => gate.column === position.column && gate.row === position.row)) return false;
  }
  return !NEIGHBORS.some(([dx,dy]) => {
    const column = position.column + dx, row = position.row + dy;
    return !blocked(column, row) && canStep(position, {column,row}, map);
  });
}
