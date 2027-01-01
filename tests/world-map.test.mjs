import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:compiledWorldOutputs}=await build({entryPoints:['src/client/worldMap.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {hasDeliveryCitizenship,rememberRoutePreview,restoreRoutePreview,previewNextExit,previewExitRoute,routeEntryDocument,advanceDeliveryRoute,deliveryRequirementKey,needsMapKind,findWorldMapRoute,parseWorldMapCatalog}=await import(`data:text/javascript;base64,${Buffer.from(compiledWorldOutputs[0].text).toString('base64')}`);
function createWorldMapFixture(){return {version:1,maps:[{id:'field',name:'필드',nameTranslations:{ko:'필드',en:'Field'},safeTown:false,column:0,row:0,connections:[{target:'town',direction:'north'}]},{id:'town',name:'마을',nameTranslations:{ko:'마을',en:'Town'},safeTown:true,column:0,row:-1,connections:[{target:'field',direction:'south'}]}]};}
test('전체 맵 배치와 마을 유형을 보존한다',()=>{const currentWorldFixture=createWorldMapFixture();assert.deepEqual(parseWorldMapCatalog(currentWorldFixture),currentWorldFixture.maps);});
test('누락 대상, 중복 위치, 충돌 방향, 알 수 없는 필드를 거부한다',()=>{
  for(const mutateWorldFixture of [currentWorldFixture=>currentWorldFixture.maps.pop(),currentWorldFixture=>currentWorldFixture.maps[1].row=0,currentWorldFixture=>currentWorldFixture.maps[0].connections[0].direction='west',currentWorldFixture=>currentWorldFixture.extra=true]){const currentWorldFixture=createWorldMapFixture();mutateWorldFixture(currentWorldFixture);assert.throws(()=>parseWorldMapCatalog(currentWorldFixture));}
});
test('확장 월드맵의 가변 간격과 반대 방향 연결을 읽는다',()=>{
  const currentWorldFixture=createWorldMapFixture();
  currentWorldFixture.version=2;
  currentWorldFixture.maps[1].row=-4;
  assert.equal(parseWorldMapCatalog(currentWorldFixture)[1].row,-4);
  currentWorldFixture.maps[1].column=1;
  assert.throws(()=>parseWorldMapCatalog(currentWorldFixture));
});

function createThumbnailWorldFixture(){
 const currentWorldFixture=createWorldMapFixture();currentWorldFixture.version=3;
 for(const currentWorldNode of currentWorldFixture.maps){currentWorldNode.thumbnailId='image.ui.world-map.'+currentWorldNode.id;for(const currentMapLink of currentWorldNode.connections){currentMapLink.id=currentWorldNode.id+'-gate';currentMapLink.targetWaypointId=currentMapLink.target+'-gate';}}
 return currentWorldFixture;
}
test('v2 API의 썸네일과 양방향 웨이포인트를 보존하고 잘못된 참조를 거부한다',()=>{
 const currentValidFixture=createThumbnailWorldFixture();assert.deepEqual(parseWorldMapCatalog(currentValidFixture),currentValidFixture.maps);
 for(const currentMutateFixture of [currentWorldFixture=>delete currentWorldFixture.maps[0].thumbnailId,currentWorldFixture=>currentWorldFixture.maps[0].thumbnailId='../image',currentWorldFixture=>currentWorldFixture.maps[0].connections[0].targetWaypointId='missing']){const currentWorldFixture=createThumbnailWorldFixture();currentMutateFixture(currentWorldFixture);assert.throws(()=>parseWorldMapCatalog(currentWorldFixture));}
});

test('순환 구간에서도 목적지까지 가장 적은 연결을 첫 이동부터 안내한다',()=>{
  const connections={start:['ridge','lake'],ridge:['start','forest'],forest:['ridge','town'],lake:['start','town'],town:['forest','lake'],island:[]};
  const nodes=Object.entries(connections).map(([id,targets])=>({id,connections:targets.map(target=>({target}))}));
  assert.deepEqual(findWorldMapRoute(nodes,'start','town').map(node=>node.id),['lake','town']);
  // 남은 맵 이동 횟수는 현재 맵을 제외하고 목적지를 포함한다.
  assert.deepEqual(['start','lake','town'].map(id=>findWorldMapRoute(nodes,id,'town').length),[2,1,0]);
  assert.deepEqual(findWorldMapRoute(nodes,'start','start'),[]);
  assert.deepEqual(findWorldMapRoute(nodes,'start','island'),[]);
});

test('달돌밭의 공유 썸네일은 발행된 마른 개울 참조만 허용한다', () => {
  const world = createThumbnailWorldFixture();
  const [field, town] = world.maps;
  field.id = 'moonstone-flat';
  town.connections[0].target = field.id;
  field.thumbnailId = 'image.ui.world-map.dry-creek';
  assert.equal(parseWorldMapCatalog(world)[0].thumbnailId, field.thumbnailId);
  field.thumbnailId = 'image.ui.world-map.stonewarm';
  assert.throws(() => parseWorldMapCatalog(world), /썸네일/);
});

test('별우물·흰마루·바람매듭과 진입로는 지정된 공유 썸네일 또는 전용 원본만 사용한다', () => {
  const pairs = [
    ['whiteridge', 'stonewarm'], ['windknot', 'reedhaven'],
    ['whiteridge-pass', 'wind-hills'], ['windknot-road', 'windrow-road'],
    ['jaeul-road', 'broken-quarry'], ['jaeul', 'stonewarm'],
    ['jaeul-sluice', 'crystal-cut'], ['starwell', 'stonewarm'],
  ];
  for (const [id, owner] of pairs) {
    const world = createThumbnailWorldFixture();
    const [field, town] = world.maps;
    field.id = id;
    town.connections[0].target = id;
    for (const source of [id, owner]) {
      field.thumbnailId = 'image.ui.world-map.' + source;
      assert.equal(parseWorldMapCatalog(world)[0].thumbnailId, field.thumbnailId);
    }
    field.thumbnailId = 'image.ui.world-map.grove';
    assert.throws(() => parseWorldMapCatalog(world), /썸네일/);
  }
});

test('도시와 야외의 지명이 겹치는 언어에서만 목적지 유형을 표시한다', () => {
  const {maps} = createWorldMapFixture();
  const [field, town] = maps;
  field.nameTranslations.ko = town.nameTranslations.ko;
  assert.equal(needsMapKind(maps, town, 'ko'), true);
  assert.equal(needsMapKind(maps, field, 'ko'), true);
  assert.equal(needsMapKind(maps, town, 'en'), false);
  assert.equal(needsMapKind([town], town, 'ko'), false);
});

test('의뢰장에서 지정한 전달 도시에서만 납품 시민권을 안내한다',()=>{
  const [field,town]=createWorldMapFixture().maps;
  const world = {mapId:null,revision:0};
  assert.equal(deliveryRequirementKey(town,town.id,undefined),'app.worldMapDeliveryRequirement');
  assert.equal(deliveryRequirementKey(town,town.id,world),'app.worldMapOpenDeliveryRequirement');
  assert.equal(deliveryRequirementKey(town,undefined,world),null);
  assert.equal(deliveryRequirementKey(town,'other',undefined),null);
  assert.equal(deliveryRequirementKey(field,field.id,world),null);
});

test('전달 경로는 다음 경유지에서만 이어지고 도착하거나 이탈하면 종료한다',()=>{
  const route = Object.freeze(['market','meadow','lake','town']);
  assert.equal(advanceDeliveryRoute(route,'market'),route);
  const next = advanceDeliveryRoute(route,'meadow');
  assert.deepEqual(next,['meadow','lake','town']);
  assert.deepEqual(advanceDeliveryRoute(next,'market'),[]);
  assert.deepEqual(advanceDeliveryRoute(next,'forest'),[]);
  assert.deepEqual(advanceDeliveryRoute(advanceDeliveryRoute(next,'lake'),'town'),[]);
  assert.deepEqual(advanceDeliveryRoute(route,undefined),[]);
});

test('경유 도시별로 시민권 우선, 만료 시 여행자증명서, 미확인 시 입장 조건을 유지한다', () => {
  const citizen = {cityId:'town',status:'VALID',startsAt:10,expiresAt:20};
  const permit = {cityId:'town',status:'VALID',issuedAt:12,expiresAt:30};
  const me = {citizenshipSummary:{records:[citizen]}, travelerPermitSummary:{records:[permit]}};
  const entry = serverTime => routeEntryDocument({me,serverTime},'town');
  assert.equal(entry(9),undefined);
  assert.deepEqual(entry(15),{label:'field.citizenEntry',expiresAt:20});
  assert.deepEqual(entry(20),{label:'field.permitEntry',expiresAt:30});
  assert.equal(entry(30),undefined);
  assert.equal(routeEntryDocument({me,serverTime:15},'elsewhere'),undefined);
  assert.equal(routeEntryDocument(undefined,'town'),undefined);
  permit.status = 'PENDING';
  assert.equal(entry(21),undefined);
});

test('직접 고른 여행 경로는 경유지에서 이어지고 납품 안내와 분리된다', () => {
  const stops = ['shore','marsh','forest','town'];
  const trip = previewExitRoute('hill',stops);
  assert.equal(trip.delivery,false);
  const next = advanceDeliveryRoute(trip.route,'shore');
  assert.equal(next.at(-1),'town');
  assert.deepEqual(advanceDeliveryRoute(next,'creek'),[]);
  assert.deepEqual(advanceDeliveryRoute(['forest','town'],'town'),[]);
  assert.equal(previewExitRoute('hill',stops,'town').delivery,true);
  assert.equal(previewExitRoute('hill',stops,'other').delivery,false);
  assert.deepEqual(previewExitRoute('hill',[]).route,[]);
});

test('미리 본 경로에서 맵 전환 후 다음 출구만 선택하고 이탈·도착·출구 삭제 시 숨긴다',()=>{
  const exit={target:'forest',column:31,row:16};
  const map={id:'orchard',connections:[{target:'road'},exit]};
  const {route}=previewExitRoute('road',['orchard','forest']);
  assert.equal(previewNextExit(map,route),undefined);
  const remaining=advanceDeliveryRoute(route,map.id);
  assert.equal(previewNextExit(map,remaining),exit);
  assert.equal(previewNextExit({...map,connections:[]},remaining),undefined);
  for(const id of ['forest','elsewhere']) {
    assert.equal(previewNextExit(map,advanceDeliveryRoute(remaining,id)),undefined);
  }
});

test('같은 탭의 이야기 경로는 캐릭터·시즌·다음 출구가 일치할 때만 복원한다',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  t.after(()=>{if(original)Object.defineProperty(globalThis,'sessionStorage',original);else delete globalThis.sessionStorage;});
  let stored;
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:()=>stored,setItem:(_,value)=>{stored=value;},removeItem:()=>{stored=undefined;},
  }});
  const state={me:{id:'hero',achievementSeasonId:'one'},map:{id:'city',connections:[{target:'field'}]}};
  const destinationNames={ko:'항구',en:'Port'};
  const preview={...previewExitRoute('city',['field','port'],'port'),destinationNames};
  rememberRoutePreview(state,{...preview,destinationNames:{ko:1}});
  assert.equal(restoreRoutePreview(state).destinationNames,undefined);
  rememberRoutePreview(state,preview);
  assert.deepEqual(restoreRoutePreview(state),preview);
  assert.deepEqual(restoreRoutePreview({...state,map:{id:'field',connections:[{target:'port'}]}}),
    {route:['field','port'],delivery:true,destinationNames});
  assert.equal(restoreRoutePreview({...state,map:{id:'port',connections:[]}}),undefined);
  assert.equal(stored,undefined);
  for(const changes of [{id:'other'},{achievementSeasonId:'two'},{openWorldOnly:true},{worldDestination:{mapId:'port'}}]){
    rememberRoutePreview(state,preview);
    assert.equal(restoreRoutePreview({...state,me:{...state.me,...changes}}),undefined);
    assert.equal(stored,undefined);
  }
  rememberRoutePreview(state,preview);
  assert.equal(restoreRoutePreview({...state,map:{id:'city',connections:[]}}),undefined);
  stored='{';
  assert.equal(restoreRoutePreview(state),undefined);
  delete globalThis.sessionStorage;
  rememberRoutePreview(state,preview);
  assert.equal(restoreRoutePreview(state),undefined);
});

test('납품 시민권은 해당 도시와 현재 시각에만 유효하고 여행자증명서로 대체할 수 없다',()=>{
  const citizen={cityId:'town',status:'VALID',startsAt:10,expiresAt:20};
  const permit={cityId:'town',status:'VALID',issuedAt:5,expiresAt:30};
  for(const worldDestination of [undefined,{mapId:null,revision:0}]){
    const state={serverTime:15,me:{worldDestination,citizenshipSummary:{records:[citizen]},travelerPermitSummary:{records:[permit]}}};
    assert.equal(hasDeliveryCitizenship(state,'town'),true);
    assert.equal(hasDeliveryCitizenship(state,'other'),false);
    assert.equal(hasDeliveryCitizenship(state,'town',9),false);
    assert.equal(hasDeliveryCitizenship(state,'town',10),true);
    assert.equal(hasDeliveryCitizenship(state,'town',20),false);
    assert.equal(routeEntryDocument(state,'town',20).label,'field.permitEntry');
  }
});
