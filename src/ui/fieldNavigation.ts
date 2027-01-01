import {FIELD_MODE, isStoryReturnAction, STORY_TRAVEL_ACTION} from '../client/travelContract';
import {garamStep} from '../client/garamStep';
import {isHealthDepleted} from '../client/health-state.mjs';
import {findCityBuilding} from '../game/terrain/cityBuildings';
import { findExpectedFieldRoute } from "./terrainMovementCost";
import { canStep, inBounds } from "../game/terrain/elevation";
import type { Position, State } from "../client/types";
import {STORY_PLAYBACK_STATUS, STORY_PROGRESS_STAGE, STORY_REGION_TRIGGER} from '../client/story-playback.mjs';
import {MONSTER_COOLDOWN_STATE, MONSTER_AVAILABLE_STATE} from '../client/fieldTarget';


const DIRECTIONS = [[0, -1], [-1, 0], [1, 0], [0, 1]] as const;
const key = (p: Position) => `${p.column},${p.row}`;
export const sameCell = (a: Position, b: Position) => a.column === b.column && a.row === b.row;
export const fieldDistance = (a: Position, b: Position) => Math.abs(a.column - b.column) + Math.abs(a.row - b.row);

// 작은 굴곡은 생략하고, 복수 진입점이 있는 경우 실제 선택한 도착 칸과 비교한다.
const MIN_EXTRA_STEPS = 6;
const DETOUR_RATIO = 2;
export function storyDetourDistance(start: Position, route: readonly Position[]): number | null {
  const end = route.at(-1);
  if (!end) return null;
  const distance = fieldDistance(start, end);
  if (route.length - distance < MIN_EXTRA_STEPS || route.length < distance * DETOUR_RATIO) return null;
  return distance;
}

export function fieldRoute(start: Position, end: Position, map: State["map"]): Position[] | null {
  return routeToAny(start, [end], map);
}

// 직접 선택했던 경로가 현재 목적지로 이어질 때만 경유지를 안내한다.
// 출구가 없거나 여럿이면 월드맵에서 다시 선택한다.
export function directStoryExit(map: State['map'], destinationMapId?: string, routeIds: readonly string[] = []) {
  if (!destinationMapId || destinationMapId === map.id) return;
  const direct = map.connections.filter(exit => exit.target === destinationMapId);
  if (direct.length) return direct.length === 1 ? direct[0] : undefined;

  if (routeIds.at(-1) !== destinationMapId) return;
  const index = routeIds.indexOf(map.id);
  if (index < 0) return;
  const nextStop = routeIds[index + 1];
  const exits = map.connections.filter(exit => exit.target === nextStop);
  return exits.length === 1 ? exits[0] : undefined;
}

// 조우 복귀에는 도착 마커가 없어도 서버가 지정한 지역을 계속 안내한다.
export function storyFieldDestination(progress: State['me']['storyPrologue']) {
  const activeGaramStep = garamStep(progress);
  if (activeGaramStep) return activeGaramStep.requestId && activeGaramStep.status !== STORY_PLAYBACK_STATUS.completed
    ? activeGaramStep.region?.position : undefined;
  if (progress?.stage !== STORY_PROGRESS_STAGE.play) return undefined;
  return progress.markerRegion || isStoryReturnAction(progress.objectiveAction) ? progress.destination : undefined;
}

export function storyMovementLocked(playerHealthState: State['me'], routeStepCount: number) {
  return routeStepCount > 0 && (playerHealthState.fieldRest?.active || playerHealthState.healthRecoveryPending || isHealthDepleted(playerHealthState));
}

/** 활성 마커에서는 도달 가능한 영역 셀 중 이동 비용이 가장 낮은 곳을 찾는다. */
export function storyDestinationRoute(start: Position, end: Position, map: State['map'],
  markerRegion?: {mapId:string; cells:Position[]}): Position[] | null {
  return routeToAny(start, markerRegion?.mapId === map.id ? markerRegion.cells : [end], map);
}

/** 장면 진입 위치가 여러 칸이면 서버가 허용한 영역 전체를 경로 후보로 사용한다. */
export function storyDestinationRegion(progress: State['me']['storyPrologue']): {mapId:string; cells:Position[]} | undefined {
  const currentGaramRegion = garamStep(progress)?.region;
  if (currentGaramRegion && storyFieldDestination(progress)) {
    const {position, cells} = currentGaramRegion;
    return {mapId: position.mapId, cells: cells ?? [position]};
  }
  if (progress?.markerRegion) return progress.markerRegion;
  if (progress?.objectiveAction === STORY_TRAVEL_ACTION.returnToObjective && progress.destination && progress.requiredPositionCells?.length) {
    return {mapId:progress.destination.mapId, cells:progress.requiredPositionCells};
  }
  return undefined;
}

export function reachedGaramDestination(progress: State['me']['storyPrologue'], mapId: string, position: Position) {
  const currentGaramRegion = garamStep(progress) && storyDestinationRegion(progress);
  return !!currentGaramRegion && currentGaramRegion.mapId === mapId
    && currentGaramRegion.cells.some(cell => sameCell(cell, position));
}

/** 이미 도착했고 서버 도착 명령도 필요 없을 때만 경로 확인을 생략한다. */
export function canResumeStoryHere(progress: State['me']['storyPrologue'], mapId: string, position: Position) {
  return reachedGaramDestination(progress, mapId, position)
    && !shouldConfirmStoryArrival(progress, mapId, position, 0);
}

// 도착 승인이 남았거나 다른 칸에 있으면 기존 경로 안내를 유지한다.
export function battleRetryHereLabel(player: State['me'], mapId: string) {
  const progress = player.storyPrologue;
  if (garamStep(progress)?.status !== STORY_PLAYBACK_STATUS.waitBattle ||
      !canResumeStoryHere(progress, mapId, player.position)) return;
  return player.fieldRest?.active ? 'battle.retryHereAfterRest' : 'battle.retryHere';
}

export function enteredGaramDestination(before: State['me']['storyPrologue'], after: State['me']['storyPrologue'],
  originMapId: string, origin: Position, destinationMapId: string, destination: Position) {
  const previous = garamStep(before);
  const current = garamStep(after);
  // 맵만 지정한 이동에서는 도착 응답에서 안내 영역이 사라진다. 경유지와 좌표 이동은 제외한다.
  if (previous?.traceTravel) {
    return originMapId !== destinationMapId && previous.region?.position.mapId === destinationMapId
      && current?.traceTravel === false && !current.region && !!current.requestId
      && current.sceneId === previous.sceneId && current.characterStory === previous.characterStory
      && current.traceReview === previous.traceReview;
  }
  return previous?.requestId === current?.requestId
    && !reachedGaramDestination(before, originMapId, origin)
    && reachedGaramDestination(after, destinationMapId, destination);
}

/** 서버가 승인한 마커 전환에서만 남은 자동 이동을 끊는다. */
export function activatedStoryMarker(before: State['me']['storyPrologue'], after: State['me']['storyPrologue'],
  mapId: string, origin: Position, destination: Position): boolean {
  const region = before?.markerRegion;
  if (!region || region.mapId !== mapId || !after?.lastMarkerActivation ||
      after.lastMarkerActivation === before.lastMarkerActivation) return false;
  const contains = (position: Position) => region.cells.some(cell => sameCell(cell, position));
  return region.trigger === STORY_REGION_TRIGGER.exit ? contains(origin) && !contains(destination) : contains(destination);
}

/** 이동 명령이 없는 0칸 마커는 서버에 현재 위치를 직접 확인한다. */
export function shouldConfirmStoryArrival(progress: State['me']['storyPrologue'], mapId: string, position: Position, routeLength: number): boolean {
  if (progress?.objectiveAction !== STORY_TRAVEL_ACTION.arrive) return false;
  if (!progress.markerRegion) return true;
  return routeLength === 0 && progress.markerRegion.mapId === mapId
    && progress.markerRegion.cells.some(cell => sameCell(cell, position));
}

function routeToAny(start: Position, ends: Position[], map: State['map']): Position[] | null {
  if(map.movementCosts)return findExpectedFieldRoute(start,ends,map);
  const blocked = new Set(map.blocked.map(key));
  if (!inBounds(start, map)) return null;
  const targets = ends.filter(p => inBounds(p, map) && !blocked.has(key(p)));
  if (!targets.length) return null;
  const priority = new Map(targets.map((p, index) => [key(p), index]));
  const queue = [start];
  const parents = new Map<string, Position | null>([[key(start), null]]);
  for (let i = 0; i < queue.length;) {
    const levelEnd = queue.length;
    // 같은 거리에서는 기존 목적 후보 순서(위·왼쪽·오른쪽·아래)를 유지한다.
    let destination: Position | null = null, best = Infinity;
    for (let candidate = i; candidate < levelEnd; candidate++) {
      const rank = priority.get(key(queue[candidate]));
      if (rank !== undefined && rank < best) {
        destination = queue[candidate];
        best = rank;
      }
    }
    if (destination) {
      const path: Position[] = [];
      let p = destination;
      while (!sameCell(p, start)) {
        path.push(p);
        p = parents.get(key(p))!;
      }
      return path.reverse();
    }
    for (; i < levelEnd; i++) {
      const current = queue[i];
      for (const [dc, dr] of DIRECTIONS) {
        const p = { column: current.column + dc, row: current.row + dr };
        if (inBounds(p, map) && !blocked.has(key(p)) && !parents.has(key(p)) && canStep(current, p, map)) {
          parents.set(key(p), current);
          queue.push(p);
        }
      }
    }
  }
  return null;
}

// 몬스터가 있는 칸을 통과하지 않고 조우 가능한 인접 칸까지 접근한다.
export function encounterRoute(start: Position, target: Position, map: State["map"]): Position[] | null {
  if (fieldDistance(start, target) <= 1) return [];
  const approachMap = {...map, blocked: [...map.blocked, target]};
  return routeToAny(start, DIRECTIONS.map(([dc, dr]) => ({column: target.column + dc, row: target.row + dr})), approachMap);
}

/** 실행 버튼과 같은 목적지 규칙으로 필드 경로만 미리 계산한다. */
export function selectedFieldRoute(currentGameState: State, selectedFieldPosition: Position | null): Position[] | null {
  if (currentGameState.battle || currentGameState.me.mode !== FIELD_MODE || !selectedFieldPosition) return null;
  const currentStoryProgress = currentGameState.me.storyPrologue;
  const currentGaramDestination = garamStep(currentStoryProgress) && storyFieldDestination(currentStoryProgress);
  if (currentGaramDestination && currentGaramDestination.mapId === currentGameState.map.id && sameCell(selectedFieldPosition, currentGaramDestination))
    return storyDestinationRoute(currentGameState.me.position, currentGaramDestination, currentGameState.map,
      storyDestinationRegion(currentStoryProgress));
  const selectedCityBuilding = findCityBuilding(currentGameState.map.buildings,selectedFieldPosition);
  if (selectedCityBuilding) return fieldRoute(currentGameState.me.position,selectedCityBuilding.entrance,currentGameState.map);
  const selectedFieldMonster = currentGameState.monsters.find(currentMonsterState => currentMonsterState.state !== MONSTER_COOLDOWN_STATE
    && sameCell(currentMonsterState.position,selectedFieldPosition));
  if (selectedFieldMonster) return selectedFieldMonster.state === MONSTER_AVAILABLE_STATE
    ? encounterRoute(currentGameState.me.position,selectedFieldMonster.position,currentGameState.map) : null;
  return fieldRoute(currentGameState.me.position,selectedFieldPosition,currentGameState.map);
}

export function arrivalAfterDirection(before:State['me']['storyPrologue'], after:State['me']['storyPrologue'],
  mapId:string, position:Position) {
  return !!before && !!after && before.sceneId===after.sceneId && before.beatIndex!==undefined
    && after.beatIndex===before.beatIndex+1 && after.fieldStage?.mapId===mapId
    && !!after.fieldStage.directions?.length && after.markerRegion?.trigger!==STORY_REGION_TRIGGER.exit
    && !!after.markerRegion && shouldConfirmStoryArrival(after,mapId,position,0);
}
