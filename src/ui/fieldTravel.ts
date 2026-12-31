import {cityWalkLayoutChanged} from './cityWalkLayout';
import {BATTLE_WIN, GAME_ERROR_CODE} from '../client/gameContract';
import {REQUEST_TIMEOUT_NOTICE} from '../client/player-session-contract.mjs';
import {FIELD_MODE, GAME_STATE_PATH, MOVE_PATH, VERSION_CONFLICT, STALE_STATE} from '../client/travelContract';
import type {Client} from '../client/api';
import {ApiError} from '../client/response';
import {LocalizedError} from '../client/notice';
import type {Position, State} from '../client/types';
import {canContinueFieldAction, fieldActionContext} from './fieldActionContext';
import {assertFieldStepAllowed} from './fieldStep';
import {garamStep} from '../client/garamStep';
import {activatedStoryMarker, canResumeStoryHere, enteredGaramDestination, sameCell, storyFieldDestination} from './fieldNavigation';

const POSITION_CHANGED_NOTICE = 'field.travelPositionChanged';
const MOVE_CONFLICT_NOTICE = 'field.moveConflict';
const RECOVERY_TIMEOUT_NOTICE = 'field.travelTimeout';
const CONNECTION_ERRORS = new Set<string>([GAME_ERROR_CODE.proxyRefused, GAME_ERROR_CODE.proxyInterrupted]);
const MAX_MOVE_RETRIES = 2;

export type TravelConnection = {revision: number; online: boolean; ready: boolean};

// 한 이동 지시의 수명만 유지한다. 새 로그인이나 다른 맵으로 경로를 넘기지 않는다.
export function fieldTravel(initial: State, client: Partial<Pick<Client,'tokens'>> & Pick<Client,'state'|'request'|'acceptTravelSnapshot'|'command'>,
    connection: TravelConnection, stopped: () => boolean, routeDestinationRevision?: number, authorizeStep?: (state:State,step:Position)=>boolean) {
  const tokens = client.tokens;
  const context = fieldActionContext(initial);
  let retries = 0;
  const startingConnectionRevision = connection.revision;
  let revision = startingConnectionRevision;
  // 응답 유실에 따른 상태 조회와 실제 재접속을 구분한다. 월드에서는 재접속 후 새 이동 지시가 필요하다.
  const worldConnectionChanged = () => initial.me.openWorldOnly && connection.revision !== startingConnectionRevision;
  let position = initial.me.position;
  const valid = (s: State | null): s is State => !stopped() && canContinueFieldAction(context, s)
    // 길 안내를 따라 걷던 중 목적지가 바뀌거나 해제되면 이전 경로의 다음 칸을 보내지 않는다.
    && (routeDestinationRevision === undefined || s.me.worldDestination?.revision === routeDestinationRevision)
    && !cityWalkLayoutChanged(initial, s) && s.map.id === initial.map.id && !s.battle && !s.me.battleId
    && s.me.lastResult?.battleId === initial.me.lastResult?.battleId;

  async function sync(pending?: Position) {
    const deadline = Date.now() + 120_000;
    while (revision !== connection.revision || !connection.online) {
      if (!valid(client.state)) return null;
      if (Date.now() >= deadline) throw new LocalizedError(RECOVERY_TIMEOUT_NOTICE);
      if (!connection.online || !connection.ready) {
        await new Promise(resolve => setTimeout(resolve, 150));
        continue;
      }
      // resumed는 직전 커서의 승인이다. 미확정 이동을 판정하기 전에 현재 위치를 조회한다.
      const observed = connection.revision;
      const before = client.state;
      let snapshot: State;
      try {
        snapshot = await client.request(GAME_STATE_PATH);
      } catch (error) {
        if (!valid(client.state)) return null;
        if (observed !== connection.revision) continue;
        throw error;
      }
      // 같은 플레이어의 새 전투·맵은 먼저 반영하고, 이전 경로만 종료한다.
      if (!valid(client.state) || snapshot.me.id !== context.playerId || snapshot.generation !== context.generation) return null;
      if (observed !== connection.revision) continue;
      client.acceptTravelSnapshot(snapshot, before);
      if (!valid(client.state)) return null;
      revision = observed;
    }
    const current = client.state;
    if (!valid(current) || worldConnectionChanged()) return null;
    if (!sameCell(current.me.position, position) && !(pending && sameCell(current.me.position, pending))) {
      throw new LocalizedError(POSITION_CHANGED_NOTICE);
    }
    return current;
  }

  async function move(target: Position) {
    if (!valid(client.state)) return null;
    if (revision !== connection.revision || !connection.online) return false;
    if (worldConnectionChanged()) return null;
    let uncertain = false;
    if (authorizeStep && !authorizeStep(client.state,target)) return null;
    const sentVersion = client.state.me.version;
    let stale = false;
    try {
      await client.command(MOVE_PATH, {position: target}, {callerHandlesConflict:true, retryLostResponse:!authorizeStep});
    } catch (error) {
      if (!authorizeStep && stopped()) return null;
      // 서버가 거절한 버전 충돌만 재동기화한다. FP 부족 등 다른 409는 그대로 알린다.
      stale = error instanceof ApiError && error.status === 409
        && (error.code === STALE_STATE || error.code === VERSION_CONFLICT);
      if (!stale && !(error instanceof TypeError) && !(error instanceof ApiError && CONNECTION_ERRORS.has(error.code))
          && !(error instanceof LocalizedError && error.key === REQUEST_TIMEOUT_NOTICE)) throw error;
      // 정지 직전 전송한 한 칸도 정산될 수 있다. 같은 세션의 위치와 FP만 확인하고 보행은 끝낸다.
      if (authorizeStep) {
        const before = client.state;
        const sameSession = () => connection.online && !worldConnectionChanged() &&
          client.tokens === tokens && canContinueFieldAction(context,client.state);
        if (before && sameSession()) {
          const snapshot:State = await client.request(GAME_STATE_PATH);
          if (sameSession() && snapshot.me.id === context.playerId &&
              snapshot.generation === context.generation && snapshot.epoch === context.epoch)
            client.acceptTravelSnapshot(snapshot,before);
        }
        throw error;
      }
      retries++;
      if (retries > MAX_MOVE_RETRIES && !stale) throw error;
      uncertain = true;
      revision = -1;
    }
    const current = await sync(target);
    if (!current) return null;
    // 서버가 출발 칸을 유지한 경우에만 다음 반복에서 비용·대상 조건을 다시 확인한다.
    if (!sameCell(current.me.position, target)) {
      if (stale && (current.me.version === sentVersion || retries > MAX_MOVE_RETRIES)) throw new LocalizedError(MOVE_CONFLICT_NOTICE);
      return uncertain ? false : null;
    }
    retries = 0;
    position = target;
    return current;
  }
  return {sync, move};
}

type FieldRouteProgress = {
  reportCompletedSteps(completedStepCount: number): void;
  pauseBetweenSteps(completedStepCount: number): Promise<void>;
};

// 이동 결과가 false면 같은 칸을 최신 상태로 다시 검사한다. null이면 이전 세션의 경로를 중단한다.
export async function followFieldRoute(
  requestedRouteSteps: readonly Position[],
  currentFieldTravel: ReturnType<typeof fieldTravel>,
  fieldRouteProgress: FieldRouteProgress,
) {
  let completedStepCount = 0;
  while (completedStepCount < requestedRouteSteps.length) {
    const beforeStepState = await currentFieldTravel.sync();
    if (!beforeStepState) break;
    const nextStepPosition = requestedRouteSteps[completedStepCount];
    assertFieldStepAllowed(beforeStepState, nextStepPosition);
    const afterStepState = await currentFieldTravel.move(nextStepPosition);
    if (afterStepState === null) break;
    if (afterStepState === false) continue;

    completedStepCount++;
    fieldRouteProgress.reportCompletedSteps(completedStepCount);
    const enteredStoryDestination = afterStepState.me.mode === FIELD_MODE && enteredGaramDestination(
      beforeStepState.me.storyPrologue, afterStepState.me.storyPrologue,
      beforeStepState.map.id, beforeStepState.me.position, afterStepState.map.id, afterStepState.me.position,
    );
    if (enteredStoryDestination || activatedStoryMarker(
      beforeStepState.me.storyPrologue, afterStepState.me.storyPrologue,
      beforeStepState.map.id, beforeStepState.me.position, afterStepState.me.position,
    )) {
      // 마지막 칸에서도 스토리 진입이 후속 도착 명령보다 우선한다.
      return { reachedRouteEnd: false, storyEntryGeneration: afterStepState.generation, clearFieldSelection: enteredStoryDestination };
    }
    if (completedStepCount < requestedRouteSteps.length) await fieldRouteProgress.pauseBetweenSteps(completedStepCount);
  }
  return { reachedRouteEnd: completedStepCount === requestedRouteSteps.length, storyEntryGeneration: null, clearFieldSelection: false };
}


export type FieldWalkTarget = {
  playerId: string;
  generation: number;
  mapId: string;
  routeDestinationRevision?: number;
} & ({exit: State['map']['connections'][number]} |
  {story: {requestId:string; sceneId:string; destination:Position}});

// 조우가 끝나도 이전 이동 명령은 재개하지 않는다. 현재 맵에서 비용을 다시 계산할 목적지만 돌려준다.
export function destinationAfterEncounter(walk: (FieldWalkTarget & {battleId:string;position:Position}) | null, state: State, battleId?: string) {
  const result = state.me.lastResult;
  if (!walk || !battleId || walk.battleId !== battleId || result?.battleId !== battleId ||
      result.result !== BATTLE_WIN || result.storySceneId || state.me.mode !== FIELD_MODE ||
      state.me.id !== walk.playerId || state.generation !== walk.generation ||
      state.map.id !== walk.mapId ||
      (walk.routeDestinationRevision !== undefined && state.me.worldDestination?.revision !== walk.routeDestinationRevision) ||
      !sameCell(state.me.position, walk.position)) return null;
  if ('story' in walk) {
    const progress = state.me.storyPrologue;
    if (canResumeStoryHere(progress, state.map.id, state.me.position)) return null;
    const step = garamStep(progress);
    const destination = storyFieldDestination(progress);
    if (step?.requestId !== walk.story.requestId || step.sceneId !== walk.story.sceneId ||
        !destination || destination.mapId !== walk.mapId || !sameCell(destination, walk.story.destination)) return null;
    return destination;
  }
  return state.map.connections.find(exit => exit.id === walk.exit.id &&
    exit.target === walk.exit.target && sameCell(exit, walk.exit)) ?? null;
}
