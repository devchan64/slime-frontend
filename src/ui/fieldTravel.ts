import type {Client} from '../client/api';
import {ApiError} from '../client/response';
import {LocalizedError} from '../client/notice';
import type {Position, State} from '../client/types';
import {canContinueFieldAction, fieldActionContext} from './fieldActionContext';
import {sameCell} from './fieldNavigation';

export type TravelConnection = {revision: number; online: boolean; ready: boolean};

// 한 이동 지시의 수명만 유지한다. 새 로그인이나 다른 맵으로 경로를 넘기지 않는다.
export function fieldTravel(initial: State, client: Pick<Client,'state'|'request'|'accept'|'command'>,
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
      if (!valid(client.state) || Date.now() >= deadline) return null;
      if (!connection.online || !connection.ready) {
        await new Promise(resolve => setTimeout(resolve, 150));
        continue;
      }
      // resumed는 직전 커서의 승인이다. 미확정 이동을 판정하기 전에 현재 위치를 조회한다.
      const observed = connection.revision;
      let snapshot: State;
      try {
        snapshot = await client.request('/v1/game/state');
      } catch (error) {
        if (!valid(client.state)) return null;
        if (observed !== connection.revision) continue;
        throw error;
      }
      if (!valid(client.state) || !valid(snapshot)) return null;
      if (observed !== connection.revision) continue;
      client.accept(snapshot);
      revision = observed;
    }
    const current = client.state;
    if (!valid(current)) return null;
    if (!sameCell(current.me.position, position) && !(pending && sameCell(current.me.position, pending))) return null;
    return current;
  }

  async function move(target: Position) {
    if (!valid(client.state)) return null;
    if (revision !== connection.revision || !connection.online) return false;
    let uncertain = false;
    try {
      await client.command('/v1/game/moves', {position: target});
    } catch (error) {
      if (stopped()) return null;
      if (!(error instanceof TypeError) && !(error instanceof ApiError && ['DEV_API_REFUSED','DEV_API_INTERRUPTED'].includes(error.code))
          && !(error instanceof LocalizedError && error.key === 'network.requestTimeout')) throw error;
      if (++retries > 2) throw error;
      uncertain = true;
      revision = -1;
    }
    const current = await sync(target);
    if (!current) return null;
    // 서버가 출발 칸을 유지한 경우에만 다음 반복에서 비용·대상 조건을 다시 확인한다.
    if (!sameCell(current.me.position, target)) return uncertain ? false : null;
    retries = 0;
    position = target;
    return current;
  }
  return {sync, move};
}
