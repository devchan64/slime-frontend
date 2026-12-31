import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const compiledCityModule = await build({stdin:{contents:"export * from './src/game/terrain/cityBuildings'; export * from './src/ui/fieldNavigation'; export * from './src/game/terrain/cityEntrancePick'; export * from './src/game/terrain/nearestWalkableTile';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {findCityBuilding,cityBuildingCells,fieldRoute,pickCityEntrance,findNearestWalkableTile,pickVisibleCityExit,EXIT_RING_DATA_KEY,EXIT_CONNECTION_DATA_KEY} = await import(`data:text/javascript;base64,${Buffer.from(compiledCityModule.outputFiles[0].text).toString('base64')}`);
const currentTestBuilding = {id:'test-guild',facilityId:'test-guild',facilityKind:'guild',name:'길드',origin:{column:2,row:2},width:4,height:3,entrance:{column:4,row:5},facing:'south'};
test('건물 출입구에서만 시설을 선택한다',()=>{
 const currentBuildingCells=cityBuildingCells(currentTestBuilding);
 assert.equal(currentBuildingCells.length,12);
 assert.equal(new Set(currentBuildingCells.map(currentCellPosition=>`${currentCellPosition.column},${currentCellPosition.row}`)).size,12);
 for(const currentCellPosition of currentBuildingCells) assert.equal(findCityBuilding([currentTestBuilding],currentCellPosition),undefined);
 assert.equal(findCityBuilding([currentTestBuilding],currentTestBuilding.entrance),currentTestBuilding);
 assert.equal(findCityBuilding([currentTestBuilding],{column:6,row:4}),undefined);
 assert.equal(findCityBuilding(undefined,currentTestBuilding.origin),undefined);
 assert.equal(findCityBuilding([currentTestBuilding],null),undefined);
});
test('건물 내부 경로는 거부하고 출입구로 우회하며 도착 후 추가 이동하지 않는다',()=>{
 const currentCitySurface={columns:9,rows:9,blocked:cityBuildingCells(currentTestBuilding)};
 const currentPlayerPosition={column:4,row:0};
 assert.equal(fieldRoute(currentPlayerPosition,currentTestBuilding.origin,currentCitySurface),null);
 const currentEntranceRoute=fieldRoute(currentPlayerPosition,currentTestBuilding.entrance,currentCitySurface);
 assert.ok(currentEntranceRoute.length>0);
 assert.deepEqual(currentEntranceRoute.at(-1),currentTestBuilding.entrance);
 for(const currentRoutePosition of currentEntranceRoute) assert.ok(!currentCitySurface.blocked.some(currentBlockedPosition=>currentBlockedPosition.column===currentRoutePosition.column&&currentBlockedPosition.row===currentRoutePosition.row));
 assert.deepEqual(fieldRoute(currentTestBuilding.entrance,currentTestBuilding.entrance,currentCitySurface),[]);
});
test('일반 주택은 점유 타일 이동과 시설 메뉴 선택을 허용하지 않는다',()=>{
 const currentResidentialBuilding={...currentTestBuilding,kind:'residence',facilityId:null,facilityKind:'residence'};
 const currentResidentialSurface={columns:9,rows:9,blocked:cityBuildingCells(currentResidentialBuilding)};
 for(const currentOccupiedPosition of currentResidentialSurface.blocked){
  assert.equal(fieldRoute({column:4,row:0},currentOccupiedPosition,currentResidentialSurface),null);
  assert.equal(findCityBuilding([currentResidentialBuilding],currentOccupiedPosition),undefined);
 }
 assert.equal(findCityBuilding([currentResidentialBuilding],currentResidentialBuilding.entrance),undefined);
});

const sampleEntranceMarker = {x:160,y:120,visible:true};
const sampleBuildingRegion = {position:currentTestBuilding.origin,entranceMarker:sampleEntranceMarker};

test('고리 왼쪽 가장자리는 가까운 길 대신 시설 입구를 선택하고 바깥 길은 보존한다',()=>{
 const sampleCitySurface = {columns:9,rows:9,blocked:cityBuildingCells(currentTestBuilding)};
 const projectSamplePosition = currentCityPosition => {
  const entranceColumnDelta = currentCityPosition.column-currentTestBuilding.entrance.column;
  const entranceRowDelta = currentCityPosition.row-currentTestBuilding.entrance.row;
  return {x:sampleEntranceMarker.x+40*(entranceColumnDelta-entranceRowDelta),
          y:sampleEntranceMarker.y+20*(entranceColumnDelta+entranceRowDelta)};
 };
 const leftRingPoint = {x:sampleEntranceMarker.x-26,y:sampleEntranceMarker.y-3};
 const pickSampleEntrance = pointerWorldPoint =>
  pickCityEntrance(pointerWorldPoint,[sampleBuildingRegion],[currentTestBuilding],[],projectSamplePosition,0);
 assert.deepEqual(findNearestWalkableTile(leftRingPoint,sampleCitySurface,projectSamplePosition),{column:3,row:5});
 assert.deepEqual(pickSampleEntrance(leftRingPoint),currentTestBuilding.entrance);
 assert.equal(pickSampleEntrance({x:sampleEntranceMarker.x-28,y:sampleEntranceMarker.y}),undefined);
 assert.equal(pickSampleEntrance({x:sampleEntranceMarker.x,y:sampleEntranceMarker.y-19}),undefined);
});

test('주택이 겹친 입구는 시설만 선택하고 인물·출구·숨은 마커는 기존 판정에 맡긴다',()=>{
 const sampleResidentialBuilding = {...currentTestBuilding,id:'test-house',facilityKind:'residence',
  facilityId:null,origin:{column:6,row:6},entrance:{column:7,row:8}};
 const sampleResidentialRegion = {position:sampleResidentialBuilding.origin};
 const sampleCityBuildings = [sampleResidentialBuilding,currentTestBuilding];
 const overlappingBuildingRegions = [sampleResidentialRegion,sampleBuildingRegion];
 const pickSampleEntrance = (cityBuildingRegions,currentCityExits=[],visibleActorCount=0) =>
  pickCityEntrance(sampleEntranceMarker,cityBuildingRegions,sampleCityBuildings,currentCityExits,()=>sampleEntranceMarker,visibleActorCount);
 assert.deepEqual(pickSampleEntrance(overlappingBuildingRegions),currentTestBuilding.entrance);
 assert.equal(pickSampleEntrance([sampleResidentialRegion]),undefined);
 assert.equal(pickSampleEntrance(overlappingBuildingRegions,[],1),undefined);
 assert.equal(pickSampleEntrance(overlappingBuildingRegions,[{column:0,row:1}]),undefined);
 assert.equal(pickSampleEntrance([sampleBuildingRegion,sampleBuildingRegion]),undefined);
 assert.equal(pickSampleEntrance([{...sampleBuildingRegion,entranceMarker:{...sampleEntranceMarker,visible:false}}]),undefined);
});

test('주택이 겹친 출구의 고리 테두리만 선택하고 숨김·인물·시설 경합은 기존 판정에 맡긴다',()=>{
 const sampleCityExit = {column:0,row:3,id:'west',target:'forest'};
 const sampleExitRing = {visible:true,alpha:0.4};
 const sampleExitMarker = {...sampleEntranceMarker,alpha:1,data:new Map([
  [EXIT_RING_DATA_KEY,sampleExitRing],[EXIT_CONNECTION_DATA_KEY,sampleCityExit.id],
 ])};
 const overlappingHouseRegion = {position:{column:1,row:2}};
 const visibleRingEdge = {x:sampleExitMarker.x-26,y:sampleExitMarker.y-3};
 const selectExitEdge = (currentSceneChildren,currentBuildingRegions=[overlappingHouseRegion],visibleActorCount=0) =>
  pickVisibleCityExit(visibleRingEdge,currentSceneChildren,[sampleCityExit],currentBuildingRegions,visibleActorCount);
 assert.deepEqual(selectExitEdge([sampleExitMarker]),{column:0,row:3});
 assert.equal(selectExitEdge([{...sampleExitMarker,visible:false}]),undefined);
 assert.equal(selectExitEdge([{...sampleExitMarker,alpha:0}]),undefined);
 assert.equal(selectExitEdge([sampleExitMarker],[sampleBuildingRegion]),undefined);
 assert.equal(selectExitEdge([sampleExitMarker],[],1),undefined);
 assert.equal(selectExitEdge([sampleExitMarker,sampleExitMarker]),undefined);
 assert.equal(pickVisibleCityExit({...visibleRingEdge,x:sampleExitMarker.x-28},[sampleExitMarker],[sampleCityExit],[],0),undefined);
 sampleExitRing.visible=false;
 assert.equal(selectExitEdge([sampleExitMarker]),undefined);
});
