import {GAME_STATE_PATH, MOVE_PATH, VERSION_CONFLICT, STALE_STATE} from '../client/travelContract';
import type {Client} from '../client/api';
import {ApiError} from '../client/response';
import {LocalizedError} from '../client/notice';
import type {Position, State} from '../client/types';
import {canContinueFieldAction, fieldActionContext} from './fieldActionContext';
import {sameCell} from './fieldNavigation';

const POSITION_CHANGED_NOTICE = 'field.travelPositionChanged';
const MOVE_CONFLICT_NOTICE = 'field.moveConflict';
const RECOVERY_TIMEOUT_NOTICE = 'field.travelTimeout';
const CONNECTION_ERRORS = new Set(['DEV_API_REFUSED','DEV_API_INTERRUPTED']);
const REQUEST_TIMEOUT = 'network.requestTimeout';
const MAX_MOVE_RETRIES = 2;

export type TravelConnection = {revision: number; online: boolean; ready: boolean};

// 한 이동 지시의 수명만 유지한다. 새 로그인이나 다른 맵으로 경로를 넘기지 않는다.
export function fieldTravel(initial: State, client: Pick<Client,'state'|'request'|'acceptTravelSnapshot'|'command'>,
    connection: TravelConnection, stopped: () => boolean) {
  const context = fieldActionContext(initial);
  let retries = 0;
  let revision = connection.revision;
  let position = initial.me.position;
  const valid = (s: State | null): s is State => !stopped() && canContinueFieldAction(context, s)
    && s.map.id === initial.map.id && !s.battle && !s.me.battleId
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
    if (!valid(current)) return null;
    if (!sameCell(current.me.position, position) && !(pending && sameCell(current.me.position, pending))) {
      throw new LocalizedError(POSITION_CHANGED_NOTICE);
    }
    return current;
  }

  async function move(target: Position) {
    if (!valid(client.state)) return null;
    if (revision !== connection.revision || !connection.online) return false;
    let uncertain = false;
    const sentVersion = client.state.me.version;
    let stale = false;
    try {
      await client.command(MOVE_PATH, {position: target}, {callerHandlesConflict:true});
    } catch (error) {
      if (stopped()) return null;
      // 서버가 거절한 버전 충돌만 재동기화한다. FP 부족 등 다른 409는 그대로 알린다.
      stale = error instanceof ApiError && error.status === 409
        && (error.code === STALE_STATE || error.code === VERSION_CONFLICT);
      if (!stale && !(error instanceof TypeError) && !(error instanceof ApiError && CONNECTION_ERRORS.has(error.code))
          && !(error instanceof LocalizedError && error.key === REQUEST_TIMEOUT)) throw error;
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
