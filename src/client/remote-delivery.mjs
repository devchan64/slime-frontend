import {QUEST_STATUS} from './quest-status.mjs';

const WORLD_MAP_PATH = '/v2/maps/world';
const WORLD_MAP_VERSIONS = [1, 2, 3];
const sessions = new WeakMap();

// 지도 판본·지역·세션이 바뀌면 이전 조회는 새 안내에 합류할 수 없다.
function currentSession(client) {
  const state = client.state;
  if (!state?.me.openWorldOnly || !state.map?.id) {
    sessions.delete(client);
    return;
  }
  const identity = JSON.stringify([client.tokens?.user_id, state.me.id, state.generation,
    state.epoch, state.map.id, state.map.contentGeneration]);
  let session = sessions.get(client);
  if (session?.identity !== identity || session.tokens !== client.tokens) {
    session = {identity, tokens:client.tokens, names:new Map()};
    sessions.set(client,session);
  }
  return session;
}

function validNames(labels) {
  return [labels?.ko,labels?.en].every(value =>
    typeof value === 'string' && value.trim() && !/[\u0000-\u001f\u007f-\u009f]/.test(value));
}

// 대화에서 확인한 도시명만 보관한다. 의뢰, 수령인, 좌표, 가격은 저장하지 않는다.
export function rememberDeliveryCities(client, page) {
  const session = currentSession(client);
  if (!session || page.playerVersion !== client.state.me.version) return;
  for (const {destination} of page.entries) {
    if (destination?.cityId && validNames(destination.cityNameTranslations)) {
      session.names.set(destination.cityId, destination.cityNameTranslations);
    }
  }
}

function townNames(catalog) {
  const names = new Map();
  if (!WORLD_MAP_VERSIONS.includes(catalog?.version) || !Array.isArray(catalog.maps)) return names;
  const seen = new Set();
  for (const node of catalog.maps) {
    if (!node?.id) continue;
    if (seen.has(node.id)) {
      names.delete(node.id);
      continue;
    }
    seen.add(node.id);
    if (node.safeTown === true && validNames(node.nameTranslations)) names.set(node.id,node.nameTranslations);
  }
  return names;
}

// 월드맵과 의뢰장이 같은 시점에 요청하면 읽기 요청 한 건만 공유한다.
export async function readWorldCatalog(client) {
  const session = currentSession(client);
  if (!session) return client.request(WORLD_MAP_PATH);
  if (session.pending) return session.pending;
  const previous = new Map(session.names);
  const pending = client.request(WORLD_MAP_PATH).then(catalog => {
    if (currentSession(client) === session) {
      const names = townNames(catalog);
      for (const [id,labels] of session.names) {
        if (session.names.get(id) !== previous.get(id)) names.set(id,labels);
      }
      session.names = names;
    }
    return catalog;
  }).finally(() => { session.pending = undefined; });
  session.pending = pending;
  return pending;
}

export function deliveryCityNames(client) {
  return currentSession(client)?.names;
}

// 의뢰장 응답은 기다리지 않는다. 텍스트는 다음 출력부터, GUI는 현재 화면에서 다시 읽는다.
export function requestMissingCities(client, page, refresh) {
  const session = currentSession(client);
  if (!session || !page.entries.some(entry => entry.status === QUEST_STATUS.accepted &&
      entry.receiver.cityId !== client.state.map.id && !session.names.has(entry.receiver.cityId))) return;
  void readWorldCatalog(client).then(() => {
    if (currentSession(client) === session) refresh?.();
  }, () => {});
}
