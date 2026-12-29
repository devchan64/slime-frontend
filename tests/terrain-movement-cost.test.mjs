import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:compiledModuleOutputs}=await build({stdin:{contents:`export * from './src/ui/fieldNavigation';export * from './src/ui/terrainMovementCost';export {fieldTerrainAt,buildMeadowRoad} from './src/game/terrain/meadow';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {canAffordFieldStep,fieldRoute,encounterRoute,storyDestinationRoute,fieldMovementEstimate,storyRouteSummary,fieldTerrainAt,buildMeadowRoad}=await import(`data:text/javascript;base64,${Buffer.from(compiledModuleOutputs[0].text).toString('base64')}`);
function createWeightedTestMap(){
 return {columns:6,rows:3,startPoint:{column:0,row:1},connections:[],blocked:Array.from({length:6},(_,terrainColumnIndex)=>({column:terrainColumnIndex,row:2})),terrainRows:['pppppp','gmmmmg','wwwwww'],terrainCodes:{p:'road',g:'grass',m:'mud',w:'water'},movementCosts:{version:1,rows:[
 {tileId:'road',fp:{baseCost:1,extraChanceBasisPoints:0,extraCost:0}},
 {tileId:'grass',fp:{baseCost:1,extraChanceBasisPoints:500,extraCost:1}},
 {tileId:'mud',fp:{baseCost:1,extraChanceBasisPoints:4000,extraCost:2}},
 {tileId:'water',fp:null}]}};
}
test('FP 기대 비용이 적은 긴 길을 선택하고 출발 타일은 과금하지 않는다',()=>{
 const fieldMapDefinition=createWeightedTestMap();
 const selectedRouteCells=fieldRoute(fieldMapDefinition.startPoint,{column:5,row:1},fieldMapDefinition);
 assert.equal(selectedRouteCells.length,7);
 assert.deepEqual(fieldMovementEstimate(fieldMapDefinition,selectedRouteCells),{base:7,expected:7.05,max:8});
 assert.deepEqual(fieldMovementEstimate(fieldMapDefinition,[]),{base:0,expected:0,max:0});
 assert.equal(fieldRoute(fieldMapDefinition.startPoint,{column:2,row:2},fieldMapDefinition),null);
 for(let repeatedRouteIndex=0;repeatedRouteIndex<4;repeatedRouteIndex++)assert.deepEqual(fieldRoute(fieldMapDefinition.startPoint,{column:5,row:1},fieldMapDefinition),selectedRouteCells);
});
test('스토리 영역은 걸음 수가 아니라 예상 FP 비용이 적은 셀을 선택한다',()=>{
 const currentMapDefinition={...createWeightedTestMap(),id:'field'};
 const currentNearbyMud={column:3,row:1},currentDistantRoad={column:4,row:0};
 const currentMarkerRegion={mapId:'field',cells:[currentNearbyMud,currentDistantRoad]};
 const currentRoute=storyDestinationRoute(currentMapDefinition.startPoint,currentNearbyMud,currentMapDefinition,currentMarkerRegion);
 assert.deepEqual(currentRoute.at(-1),currentDistantRoad);
 assert.equal(currentRoute.length,5);
 assert.equal(fieldMovementEstimate(currentMapDefinition,currentRoute).expected,5);
});
test('비용 지형에서도 현재 위치가 마커 안이면 이동 없이 도착 확인 경로를 만든다',()=>{
 const currentMapDefinition={...createWeightedTestMap(),id:'field'};
 const currentPosition=currentMapDefinition.startPoint;
 const currentMarkerRegion={mapId:'field',cells:[currentPosition,{column:5,row:1}]};
 const currentRoute=storyDestinationRoute(currentPosition,{column:5,row:1},currentMapDefinition,currentMarkerRegion);
 assert.deepEqual(currentRoute,[]);
 assert.deepEqual(fieldMovementEstimate(currentMapDefinition,currentRoute),{base:0,expected:0,max:0});
});
test('몬스터가 있는 칸은 통과하지 않고 비용 정의 누락은 즉시 실패한다',()=>{
 const fieldMapDefinition=createWeightedTestMap(),monsterCellPosition={column:3,row:1};
 const selectedRouteCells=encounterRoute(fieldMapDefinition.startPoint,monsterCellPosition,fieldMapDefinition);
 assert.ok(selectedRouteCells.length>0);
 assert.ok(selectedRouteCells.every(targetCellPosition=>targetCellPosition.column!==3||targetCellPosition.row!==1));
 fieldMapDefinition.movementCosts.rows=fieldMapDefinition.movementCosts.rows.filter(terrainCostDefinition=>terrainCostDefinition.tileId!=='road');
 assert.throws(()=>fieldRoute(fieldMapDefinition.startPoint,{column:5,row:1},fieldMapDefinition),/FP 비용/);
});
test('서버 타일을 표시와 도로 연결의 원본으로 사용한다',()=>{
 const fieldMapDefinition={columns:3,rows:1,startPoint:{column:0,row:0},connections:[],blocked:[],terrainRows:['gpd'],terrainCodes:{g:'grass',p:'road',d:'dew'}};
 const serverRoadCells=buildMeadowRoad(fieldMapDefinition);
 assert.deepEqual([...serverRoadCells],['1,0']);
 assert.equal(fieldTerrainAt(fieldMapDefinition,0,0,serverRoadCells),'grass');
 assert.equal(fieldTerrainAt(fieldMapDefinition,1,0,serverRoadCells),'road');
 assert.equal(fieldTerrainAt(fieldMapDefinition,2,0,serverRoadCells),'dew');
 assert.throws(()=>fieldTerrainAt(fieldMapDefinition,3,0,serverRoadCells));
});

test('결계탑 밑 도로는 그리되 이동 경로는 탑을 우회한다',()=>{
 const towerCenterPosition={column:4,row:4};
 const currentFieldDefinition={columns:8,rows:8,startPoint:towerCenterPosition,connections:[],blocked:[towerCenterPosition]};
 assert.ok(buildMeadowRoad(currentFieldDefinition).has('4,4'));
 assert.equal(fieldRoute({column:4,row:5},towerCenterPosition,currentFieldDefinition),null);
 const selectedRouteCells=fieldRoute({column:4,row:5},{column:4,row:3},currentFieldDefinition);
 assert.ok(selectedRouteCells.length>2);
 assert.ok(selectedRouteCells.every(currentCellPosition=>currentCellPosition.column!==4||currentCellPosition.row!==4));
 assert.deepEqual(fieldRoute(towerCenterPosition,{column:4,row:5},currentFieldDefinition),[{column:4,row:5}]);
});

test('도시는 FP 비용 없이 최단 경로를 사용하고 필드 경로 캐시와 분리한다',()=>{
 const currentFieldMap=createWeightedTestMap();
 const currentStartPosition=currentFieldMap.startPoint,currentEndPosition={column:5,row:1};
 assert.equal(fieldRoute(currentStartPosition,currentEndPosition,currentFieldMap).length,7);
 const currentCityMap={...currentFieldMap,safeTown:true};
 const currentCityRoute=fieldRoute(currentStartPosition,currentEndPosition,currentCityMap);
 assert.equal(currentCityRoute.length,5);
 assert.deepEqual(fieldMovementEstimate(currentCityMap,currentCityRoute),{base:0,expected:0,max:0});
 assert.equal(fieldRoute(currentStartPosition,currentEndPosition,currentFieldMap).length,7);
 assert.equal(fieldRoute(currentStartPosition,{column:2,row:2},currentCityMap),null);
});

test('확장 필드의 지형 표시 이름을 보존하고 퇴역·미등록 종류를 거절한다',()=>{
 const currentTerrainCodes={
  a:'ash', b:'boulder', d:'dew', f:'flowers', g:'grass', v:'gravel', l:'leaf-litter',
  m:'moss', u:'mud', c:'paving', r:'reed-bed', p:'road', s:'stone', x:'wall', w:'water',
  k:'cactus', h:'shallow-water', q:'deep-water', e:'dry-soil-branches',
  A:'wind-swept-grass', B:'upland-grass-earth', C:'upland-rock-grass', D:'golden-grain-field',
  E:'tilled-furrows', F:'farm-embankment', G:'fallen-orchard-fruit', H:'dirt-road',
  I:'stone-road', J:'fractured-bedrock', K:'angular-quarry-scree',
 };
 const currentTerrainRow=Object.keys(currentTerrainCodes).join('');
 const currentFieldMap={columns:currentTerrainRow.length,rows:1,terrainRows:[currentTerrainRow],terrainCodes:currentTerrainCodes};
 const fieldRoadCells=new Set();
 Object.values(currentTerrainCodes).forEach((currentTerrainName,currentTerrainIndex)=>{
  assert.equal(fieldTerrainAt(currentFieldMap,currentTerrainIndex,0,fieldRoadCells),currentTerrainName);
 });
 for(const unsupportedTerrainName of ['tree-base','unknown']){
  const unsupportedFieldMap={...currentFieldMap,terrainRows:['?'],terrainCodes:{'?':unsupportedTerrainName}};
  assert.throws(()=>fieldTerrainAt(unsupportedFieldMap,0,0,fieldRoadCells),/지원하지 않는 종류/);
 }
});

test('스토리 경로는 기대값의 소수와 최대치를 표시하고 구형 응답에서는 최대치를 추측하지 않는다',()=>{
 const map=createWeightedTestMap();
 const route=[{column:1,row:1}];
 const translate=(key,values)=>({key,values});
 assert.deepEqual(storyRouteSummary(translate,map,map.startPoint,route),{
   key:'journal.storyRouteWithCosts',values:{x:1,y:1,steps:1,fp:1.8,max:3}});
 delete map.movementCosts;
 assert.deepEqual(storyRouteSummary(translate,map,map.startPoint,route),{
   key:'journal.storyRoute',values:{x:1,y:1,steps:1,fp:1}});
 assert.equal(fieldRoute(map.startPoint,{column:5,row:1},map).length,5);
});

test('무료 마을은 지형 원장에 없는 타일도 이동하고 추가 확률 0인 필드는 최대치에 추가 비용을 더하지 않는다',()=>{
 const map=createWeightedTestMap();
 map.movementCosts.rows[2].fp.extraChanceBasisPoints=0;
 assert.deepEqual(fieldMovementEstimate(map,[{column:1,row:1}]),{base:1,expected:1,max:1});
 map.safeTown=true;
 map.movementCosts.rows=[];
 assert.equal(fieldRoute(map.startPoint,{column:5,row:1},map).length,5);
});

// 공개 서버의 loaded_fields()에서 각 필드의 view만 JSON 배열로 내보내 통합 검사한다.
if(process.env.SLIME_REVIEW_MAPS) test('서버 맵 응답으로 필드·도시·교량과 이슬 초원 비용을 대조한다',async()=>{
 const {readFile}=await import('node:fs/promises');
 const maps=JSON.parse(await readFile(process.env.SLIME_REVIEW_MAPS,'utf8'));
 assert.ok(maps.some(map=>map.safeTown));
 for(const map of maps){
  assert.ok(map.movementCosts.version>0);
  const [start,end]=map.connections;
  if(end){
   const route=fieldRoute(start,end,map);
   assert.ok(route,map.id);
   const cost=fieldMovementEstimate(map,route);
   assert.ok(cost.base<=cost.expected && cost.expected<=cost.max,map.id);
   if(map.safeTown)assert.equal(cost.max,0);
  }
 }
 const meadow=maps.find(map=>map.id==='meadow');
 const path=[13,14,15,16,17].map(column=>({column,row:2})).concat([3,4,5,6,7,8,9].map(row=>({column:17,row})));
 assert.deepEqual(fieldMovementEstimate(meadow,path),{base:12,expected:12.9,max:18});
 const bridgeMap=maps.find(map=>map.bridges?.length);
 const {start,end}=bridgeMap.bridges[0];
 const crossing=fieldRoute(start,end,bridgeMap);
 assert.ok(crossing?.length);
 assert.deepEqual(fieldMovementEstimate(bridgeMap,crossing),{base:crossing.length,expected:crossing.length,max:crossing.length});
});

test('다음 칸의 기본 FP만 필요하며 비용표가 없는 이전 맵과 무료 도시를 지원한다', () => {
  const currentFieldMap = createWeightedTestMap();
  const nextMudCell = {column: 1, row: 1};
  currentFieldMap.movementCosts.rows[2].fp.baseCost = 3;
  assert.equal(canAffordFieldStep(currentFieldMap, 2, nextMudCell), false);
  assert.equal(canAffordFieldStep(currentFieldMap, 3, nextMudCell), true);
  assert.equal(canAffordFieldStep(currentFieldMap, 1, {column: 1, row: 0}), true);
  assert.equal(canAffordFieldStep({safeTown: true}, 0, nextMudCell), true);
  assert.equal(canAffordFieldStep({}, 0, nextMudCell), false);
  assert.equal(canAffordFieldStep({}, 1, nextMudCell), true);
  assert.equal(canAffordFieldStep(currentFieldMap, undefined, nextMudCell), true);
});

test('서버 차단 경계는 양방향이며 빈 배열과 이전 응답의 장식물 추정을 구분한다', () => {
  const currentFieldMap = createWeightedTestMap();
  const firstRoadCell = {column: 1, row: 0};
  const secondRoadCell = {column: 2, row: 0};
  const adjacentMudCell = {column: 1, row: 1};
  assert.deepEqual(fieldRoute(firstRoadCell, secondRoadCell, currentFieldMap), [secondRoadCell]);
  currentFieldMap.blockedEdges = [{start: firstRoadCell, end: secondRoadCell}];
  assert.ok(fieldRoute(firstRoadCell, secondRoadCell, currentFieldMap).length > 1);
  assert.ok(fieldRoute(secondRoadCell, firstRoadCell, currentFieldMap).length > 1);
  currentFieldMap.objects = [{position: {column: 0, row: 0}, groundFootprintColumns: 3, groundFootprintRows: 2}];
  currentFieldMap.blockedEdges = [];
  assert.deepEqual(fieldRoute(firstRoadCell, adjacentMudCell, currentFieldMap), [adjacentMudCell]);
  delete currentFieldMap.blockedEdges;
  assert.ok(fieldRoute(firstRoadCell, adjacentMudCell, currentFieldMap).length > 1);
  currentFieldMap.objects = [];
  assert.deepEqual(fieldRoute(firstRoadCell, adjacentMudCell, currentFieldMap), [adjacentMudCell]);
});

test('같은 지도의 고도 이동 버전을 변경하면 이전 경로를 사용하지 않는다', () => {
  const currentFieldMap = createWeightedTestMap();
  const firstRoadCell = {column: 1, row: 0};
  const secondRoadCell = {column: 2, row: 0};
  currentFieldMap.elevations = Array.from({length: 3}, () => [0, 0, 1, 1, 1, 1]);
  currentFieldMap.terrainMovementVersion = 2;
  assert.deepEqual(fieldRoute(firstRoadCell, secondRoadCell, currentFieldMap), [secondRoadCell]);
  currentFieldMap.terrainMovementVersion = 1;
  assert.equal(fieldRoute(firstRoadCell, secondRoadCell, currentFieldMap), null);
  currentFieldMap.ramps = [{start: secondRoadCell, end: firstRoadCell}];
  assert.deepEqual(fieldRoute(firstRoadCell, secondRoadCell, currentFieldMap), [secondRoadCell]);
});

test('차단된 현재 칸은 벗어날 수 있지만 다시 진입하거나 지도 밖에서 출발할 수 없다', () => {
  const currentFieldMap = createWeightedTestMap();
  const occupiedStartCell = {column: 0, row: 1};
  const adjacentRoadCell = {column: 0, row: 0};
  currentFieldMap.blocked.push(occupiedStartCell);
  for (const currentMovementCosts of [currentFieldMap.movementCosts, undefined]) {
    const selectedFieldMap = {...currentFieldMap, movementCosts: currentMovementCosts};
    assert.deepEqual(fieldRoute(occupiedStartCell, adjacentRoadCell, selectedFieldMap), [adjacentRoadCell]);
    assert.equal(fieldRoute(adjacentRoadCell, occupiedStartCell, selectedFieldMap), null);
    assert.equal(fieldRoute({column: -1, row: 0}, adjacentRoadCell, selectedFieldMap), null);
  }
});

test('스토리 고정 비용은 한 번만 표시하고 우회 경로에는 실제 이동 칸 수를 쓴다',()=>{
 const map=createWeightedTestMap();
 const translate=(key,values)=>({key,values});
 const route=fieldRoute(map.startPoint,{column:5,row:1},map);
 assert.deepEqual(storyRouteSummary(translate,map,map.startPoint,route),{
  key:'journal.storyRouteWithCosts',values:{x:5,y:1,steps:7,fp:7.05,max:8}});
 const road=[{column:0,row:0}];
 assert.deepEqual(storyRouteSummary(translate,map,map.startPoint,road),{
  key:'journal.storyRouteFixed',values:{x:0,y:0,steps:1,fp:1}});
 assert.deepEqual(storyRouteSummary(translate,{...map,safeTown:true},map.startPoint,road),{
  key:'journal.storyRouteFixed',values:{x:0,y:0,steps:1,fp:0}});
});
