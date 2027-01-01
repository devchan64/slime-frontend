import type {State} from './types';
export type WorldMapNode={id:string;name:string;nameTranslations:Record<'ko'|'en',string>;safeTown:boolean;thumbnailId?:string;column:number;row:number;connections:{target:string;direction:'north'|'south'|'east'|'west';id?:string;targetWaypointId?:string}[]};
const WORLD_MAP_DIRECTION_OFFSETS={north:[0,-1],south:[0,1],west:[-1,0],east:[1,0]} as const;
const WORLD_THUMBNAIL_PREFIX = 'image.ui.world-map.';
// 신규 지역은 발행된 월드맵에서 지정한 기존 지형 썸네일만 공유한다.
const SHARED_THUMBNAILS = new Map<string, string>([
  ['waterknot', 'reedhaven'], ['potpass', 'stonewarm'],
  ['moonstone-flat', 'dry-creek'], ['rope-bank', 'clover-bank'],
  ['reed-knee', 'reed-crossing'], ['white-ledge', 'wind-hills'],
  ['upper-valley', 'grove'], ['stone-slope', 'broken-quarry'],
  ['first-hearth', 'cinder-path'], ['basket-road', 'mill-ridge'],
  ['whiteridge-pass', 'wind-hills'], ['whiteridge', 'stonewarm'],
  ['windknot-road', 'windrow-road'], ['windknot', 'reedhaven'],
  ['jaeul-road', 'broken-quarry'], ['jaeul', 'stonewarm'],
  ['jaeul-sluice', 'crystal-cut'], ['starwell', 'stonewarm'],
]);

function matchesWorldThumbnail(id: string, thumbnailId: unknown): boolean {
  const shared = SHARED_THUMBNAILS.get(id);
  return typeof id === 'string' && (thumbnailId === WORLD_THUMBNAIL_PREFIX + id ||
    (shared !== undefined && thumbnailId === WORLD_THUMBNAIL_PREFIX + shared));
}

/** 같은 번역명을 쓰는 도시와 야외 지역은 목적지를 저장하기 전에도 구별한다. */
export function needsMapKind(nodes: WorldMapNode[], target: WorldMapNode, locale: keyof WorldMapNode['nameTranslations']) {
  return nodes.some(node => node.safeTown !== target.safeTown &&
    node.nameTranslations[locale] === target.nameTranslations[locale]);
}

export function parseWorldMapCatalog(receivedWorldCatalog:unknown):WorldMapNode[] {
  const requireWorldObject=(currentWorldValue:unknown,expectedWorldKeys:string[]):Record<string,any>=>{
    if(!currentWorldValue||typeof currentWorldValue!=='object'||Array.isArray(currentWorldValue)||Object.keys(currentWorldValue).sort().join()!==expectedWorldKeys.sort().join())throw new Error('월드맵 응답 필드가 올바르지 않습니다.');
    return currentWorldValue as Record<string,any>;
  };
  const parsedWorldCatalog=requireWorldObject(receivedWorldCatalog,['version','maps']);
  if(![1,2,3].includes(parsedWorldCatalog.version)||!Array.isArray(parsedWorldCatalog.maps)||!parsedWorldCatalog.maps.length)throw new Error('월드맵 버전 또는 맵 목록이 올바르지 않습니다.');
  const currentMapIdentifiers=new Set<string>(),occupiedMapPositions=new Set<string>();
  for(const currentWorldNode of parsedWorldCatalog.maps){
    requireWorldObject(currentWorldNode,['id','name','nameTranslations','safeTown','column','row','connections',...(parsedWorldCatalog.version===3?['thumbnailId']:[])]);
    if(parsedWorldCatalog.version===3&&!matchesWorldThumbnail(currentWorldNode.id, currentWorldNode.thumbnailId))throw new Error('월드맵 썸네일 참조가 올바르지 않습니다.');
    requireWorldObject(currentWorldNode.nameTranslations,['ko','en']);
    if([currentWorldNode.id,currentWorldNode.name,...Object.values(currentWorldNode.nameTranslations)].some(currentTextValue=>typeof currentTextValue!=='string'||!currentTextValue.trim())||typeof currentWorldNode.safeTown!=='boolean'||!Number.isSafeInteger(currentWorldNode.column)||!Number.isSafeInteger(currentWorldNode.row)||!Array.isArray(currentWorldNode.connections))throw new Error('월드맵 데이터 형식이 올바르지 않습니다.');
    const currentMapPosition=`${currentWorldNode.column},${currentWorldNode.row}`;
    if(currentMapIdentifiers.has(currentWorldNode.id)||occupiedMapPositions.has(currentMapPosition))throw new Error('월드맵 ID 또는 위치가 중복됩니다.');
    currentMapIdentifiers.add(currentWorldNode.id);occupiedMapPositions.add(currentMapPosition);
    const connectedMapIdentifiers=new Set<string>(),currentWaypointIdentifiers=new Set<string>();
    for(const currentMapLink of currentWorldNode.connections){
      requireWorldObject(currentMapLink,['target','direction',...(parsedWorldCatalog.version===3?['id','targetWaypointId']:[])]);
      if(typeof currentMapLink.target!=='string'||!Object.hasOwn(WORLD_MAP_DIRECTION_OFFSETS,currentMapLink.direction)||connectedMapIdentifiers.has(currentMapLink.target))throw new Error('월드맵 연결 정의가 올바르지 않습니다.');
      if(parsedWorldCatalog.version===3&&[currentMapLink.id,currentMapLink.targetWaypointId].some(currentWaypointValue=>typeof currentWaypointValue!=='string'||!currentWaypointValue.trim()))throw new Error('월드맵 웨이포인트 참조가 올바르지 않습니다.');
      if(parsedWorldCatalog.version===3){if(currentWaypointIdentifiers.has(currentMapLink.id))throw new Error('월드맵 웨이포인트 ID가 중복됩니다.');currentWaypointIdentifiers.add(currentMapLink.id);}
      connectedMapIdentifiers.add(currentMapLink.target);
    }
  }
  const parsedWorldNodes=parsedWorldCatalog.maps as WorldMapNode[];
  for(const currentWorldNode of parsedWorldNodes)for(const currentMapLink of currentWorldNode.connections){
    const targetWorldNode=parsedWorldNodes.find(currentTargetNode=>currentTargetNode.id===currentMapLink.target);
    const currentDirectionOffset=WORLD_MAP_DIRECTION_OFFSETS[currentMapLink.direction];
    if(!targetWorldNode||Math.sign(targetWorldNode.column-currentWorldNode.column)!==currentDirectionOffset[0]||Math.sign(targetWorldNode.row-currentWorldNode.row)!==currentDirectionOffset[1]||!targetWorldNode.connections.some(reverseMapLink=>reverseMapLink.target===currentWorldNode.id&&(parsedWorldCatalog.version!==3||(reverseMapLink.id===currentMapLink.targetWaypointId&&reverseMapLink.targetWaypointId===currentMapLink.id))))throw new Error('월드맵 연결 대상 또는 방향이 올바르지 않습니다.');
  }
  return parsedWorldNodes;
}

export function findWorldMapRoute(nodes:WorldMapNode[],origin:string,destination:string):WorldMapNode[] {
  const byId=new Map(nodes.map(node=>[node.id,node]));
  const start=byId.get(origin);
  if(!start||origin===destination)return [];
  const pending=[start];
  const previous=new Map<string,WorldMapNode>([[origin,start]]);
  for(const node of pending){
    for(const {target} of node.connections){
      const next=byId.get(target);
      if(!next||previous.has(target))continue;
      previous.set(target,node);
      if(target===destination){
        const route=[next];
        for(let step=node;step.id!==origin;step=previous.get(step.id)!)route.push(step);
        return route.reverse();
      }
      pending.push(next);
    }
  }
  return [];
}

// 서버는 오픈월드 캐릭터에만 목적지 상태를 보낸다. 목적지를 지정하지 않아도 객체는 유지된다.
export function deliveryRequirementKey(selected: WorldMapNode, deliveryCityId: string | undefined,
  destination: import('./types').State['me']['worldDestination']) {
  if (!selected.safeTown || selected.id !== deliveryCityId) return null;
  return destination ? 'app.worldMapOpenDeliveryRequirement' : 'app.worldMapDeliveryRequirement';
}

// 첫 항목은 현재 맵이다. 명시적으로 고른 출구를 따라가는 동안만 월드맵 미리보기를 유지한다.
export function advanceDeliveryRoute(route: readonly string[], mapId?: string): readonly string[] {
  if (!route.length || route[0] === mapId) return route;
  return route.length > 2 && route[1] === mapId ? route.slice(1) : [];
}

const VALID_DOCUMENT = 'VALID';
const ENTRY_LABEL = {citizen:'field.citizenEntry', permit:'field.permitEntry'} as const;

function validCityCitizenship(state: State | null | undefined, cityId: string, serverTime = state?.serverTime) {
  if (serverTime == null) return;
  return state?.me.citizenshipSummary?.records.find(record =>
    record.cityId === cityId && record.status === VALID_DOCUMENT &&
    record.startsAt <= serverTime && serverTime < record.expiresAt);
}

// 이야기 경로의 입장 증서만 확인한다. 납품 자격은 별도로 판정한다.
export function routeEntryDocument(state: State | null | undefined, cityId: string, serverTime = state?.serverTime) {
  if (!state || serverTime == null) return;
  const {me} = state;
  const citizenship = validCityCitizenship(state, cityId, serverTime);
  if (citizenship) return {label: ENTRY_LABEL.citizen, expiresAt: citizenship.expiresAt};
  const permit = me.travelerPermitSummary?.records.find(record =>
    record.cityId === cityId && record.status === VALID_DOCUMENT &&
    record.issuedAt <= serverTime && serverTime < record.expiresAt);
  if (permit) return {label: ENTRY_LABEL.permit, expiresAt: permit.expiresAt};
}

// 여행자증명서는 입장만 허용한다. 납품 재료와 NPC 조건은 이 표시에서 판단하지 않는다.
export function hasDeliveryCitizenship(state: State | null | undefined, cityId: string, now?: number) {
  return !!validCityCitizenship(state, cityId, now);
}

// 미리 본 경로가 현재 맵에서 이어질 때만 실제 출구를 선택 후보로 제공한다.
export function previewNextExit(map: State['map'], route: readonly string[]) {
  if (route.length < 2 || route[0] !== map.id) return;
  return map.connections.find(exit => exit.target === route[1]);
}

// 출구 표시를 요청한 경로만 기억한다. 일반 여행에는 납품용 시민권 안내를 붙이지 않는다.
export function previewExitRoute(currentMap: string, stops: readonly string[], deliveryTarget?: string) {
  return {
    route: stops.length > 0 ? [currentMap, ...stops] : [],
    delivery: !!deliveryTarget && deliveryTarget === stops.at(-1),
  };
}

const ROUTE_PREVIEW_KEY = 'slime.storyRoutePreview';
export type RoutePreview = {route: readonly string[]; delivery: boolean; destinationNames?: WorldMapNode['nameTranslations']};

// 같은 탭에서 직접 표시한 경유지만 남긴다. 좌표와 보행 명령은 저장하지 않는다.
export function rememberRoutePreview(state: State, preview: RoutePreview) {
  try {
    sessionStorage.removeItem(ROUTE_PREVIEW_KEY);
    if (state.me.openWorldOnly || state.me.worldDestination || !previewNextExit(state.map, preview.route)) return;
    sessionStorage.setItem(ROUTE_PREVIEW_KEY, JSON.stringify({
      player: state.me.id, season: state.me.achievementSeasonId, route: preview.route, delivery: preview.delivery, destinationNames: preview.destinationNames,
    }));
  } catch {
    // 저장이 차단되어도 현재 화면의 출구 선택은 유지한다.
  }
}

// 도착·이탈·연결 변경 시 이전 안내를 폐기한다. 복원된 안내는 출구 선택 버튼만 제공한다.
export function restoreRoutePreview(state: State): RoutePreview | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ROUTE_PREVIEW_KEY) ?? 'null');
    sessionStorage.removeItem(ROUTE_PREVIEW_KEY);
    if (!saved || state.me.openWorldOnly || state.me.worldDestination || !state.me.id ||
        saved.player !== state.me.id || saved.season !== state.me.achievementSeasonId ||
        typeof saved.delivery !== 'boolean' || !Array.isArray(saved.route) ||
        !saved.route.every((id: unknown) => typeof id === 'string' && id.trim()) ||
        new Set(saved.route).size !== saved.route.length) return;
    const route = advanceDeliveryRoute(saved.route, state.map.id);
    if (!previewNextExit(state.map, route)) return;
    const preview: RoutePreview = {route, delivery: saved.delivery};
    const names = saved.destinationNames;
    if (typeof names?.ko === 'string' && typeof names.en === 'string' && names.ko.trim() && names.en.trim())
      preview.destinationNames = {ko: names.ko, en: names.en};
    rememberRoutePreview(state, preview);
    return preview;
  } catch {
    return;
  }
}
