import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['src/ui/fieldNavigation.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {directStoryExit,battleRetryHereLabel,canResumeStoryHere,enteredGaramDestination,reachedGaramDestination,storyFieldDestination,storyMovementLocked,arrivalAfterDirection,activatedStoryMarker,storyDetourDistance,fieldRoute,encounterRoute,storyDestinationRoute,storyDestinationRegion,shouldConfirmStoryArrival}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
test('복수 장면 진입 셀 중 가까운 곳과 차단되지 않은 곳을 안내한다',()=>{
 const currentMap={id:'broken-quarry',columns:25,rows:25,blocked:[]};
 const currentStart={column:19,row:17},currentDestination={mapId:currentMap.id,column:20,row:16};
 const alternatePosition={column:20,row:17};
 const currentProgress={objectiveAction:'RETURN_TO_OBJECTIVE',destination:currentDestination,requiredPositionCells:[currentDestination,alternatePosition]};
 const currentRegion=storyDestinationRegion(currentProgress);
 assert.deepEqual(storyDestinationRoute(currentStart,currentDestination,currentMap,currentRegion).at(-1),alternatePosition);
 currentMap.blocked=[currentDestination];
 assert.deepEqual(storyDestinationRoute(currentStart,currentDestination,currentMap,currentRegion).at(-1),alternatePosition);
 currentMap.blocked.push(alternatePosition);
 assert.equal(storyDestinationRoute(currentStart,currentDestination,currentMap,currentRegion),null);
 assert.equal(shouldConfirmStoryArrival(currentProgress,currentMap.id,alternatePosition,0),false);
 assert.equal(storyDestinationRegion({...currentProgress,objectiveAction:'CONTINUE'}),undefined);
 assert.equal(storyDestinationRegion({...currentProgress,requiredPositionCells:[]}),undefined);
});
test('스토리 경로는 활성 지역의 가까운 도달 가능 셀에서 끝난다',()=>{
 const currentMap={id:'field',columns:6,rows:3,blocked:[]};
 const currentStart={column:0,row:1},currentDestination={column:4,row:1};
 const currentMarker={mapId:'field',cells:[currentDestination,{column:3,row:1}]};
 assert.deepEqual(storyDestinationRoute(currentStart,currentDestination,currentMap,currentMarker).at(-1),{column:3,row:1});
 currentMap.blocked=[{column:3,row:1}];
 assert.deepEqual(storyDestinationRoute(currentStart,currentDestination,currentMap,currentMarker).at(-1),currentDestination);
 assert.deepEqual(storyDestinationRoute(currentStart,currentDestination,currentMap,{...currentMarker,mapId:'other'}).at(-1),currentDestination);
});
test('이미 마커 안에 있으면 도착을 확인하고 이동 중 자동 완료는 중복 요청하지 않는다',()=>{
 const currentPosition={column:18,row:14};
 const currentProgress={objectiveAction:'ARRIVE',markerRegion:{mapId:'broken-quarry',cells:[currentPosition]}};
 assert.equal(shouldConfirmStoryArrival(currentProgress,'broken-quarry',currentPosition,0),true);
 assert.equal(shouldConfirmStoryArrival(currentProgress,'broken-quarry',currentPosition,1),false);
 assert.equal(shouldConfirmStoryArrival(currentProgress,'other',currentPosition,0),false);
 assert.equal(shouldConfirmStoryArrival(currentProgress,'broken-quarry',{column:16,row:17},0),false);
 assert.equal(shouldConfirmStoryArrival({...currentProgress,objectiveAction:'CONTINUE'},'broken-quarry',currentPosition,0),false);
 assert.equal(shouldConfirmStoryArrival({objectiveAction:'ARRIVE'},'broken-quarry',currentPosition,1),true);
});
test('같은 거리의 인접 칸은 위·왼쪽 순서를 유지하고 몬스터 칸을 통과하지 않는다',()=>{
 const map={columns:5,rows:5,blocked:[]},start={column:0,row:0},target={column:2,row:2};
 assert.deepEqual(encounterRoute(start,target,map),[{column:1,row:0},{column:2,row:0},{column:2,row:1}]);
 map.blocked=[{column:2,row:1}];
 assert.deepEqual(encounterRoute(start,target,map),[{column:1,row:0},{column:1,row:1},{column:1,row:2}]);
 map.blocked.push({column:1,row:2},{column:3,row:2},{column:2,row:3});
 assert.equal(encounterRoute(start,target,map),null);
});
test('대형 직사각형 맵에서 네 번 탐색과 경로는 같고 지형 조회는 절반 미만이다',()=>{
 let reads=0;
 const elevations=new Proxy(Array.from({length:80},()=>Array(100).fill(0)),{
  get(target,key,receiver){if(typeof key==='string'&&/^\d+$/.test(key))reads++;return Reflect.get(target,key,receiver);}
 });
 const map={columns:100,rows:80,blocked:[],elevations};
 const start={column:0,row:0},target={column:90,row:70};
 const oldRoutes=[[0,-1],[-1,0],[1,0],[0,1]].map(([dc,dr])=>
  fieldRoute(start,{column:target.column+dc,row:target.row+dr},{...map,blocked:[target]}))
  .filter(Boolean).sort((a,b)=>a.length-b.length);
 const repeatedReads=reads;reads=0;
 assert.deepEqual(encounterRoute(start,target,map),oldRoutes[0]);
 assert.ok(reads<repeatedReads/2,`${reads} / ${repeatedReads}`);
});

test('필드 선택 경로는 시설 출입구·몹 인접 칸을 사용하고 이용 불가 상태는 생략한다',async()=>{
 const compiledRouteBundle=await build({entryPoints:['src/ui/fieldNavigation.ts'],bundle:true,write:false,platform:'node',format:'esm'});
 const {selectedFieldRoute}=await import(`data:text/javascript;base64,${Buffer.from(compiledRouteBundle.outputFiles[0].text).toString('base64')}`);
 const currentBuildingDefinition={origin:{column:2,row:2},width:2,height:2,entrance:{column:2,row:4}};
 const currentGameState={battle:null,me:{mode:'FIELD',position:{column:0,row:0}},monsters:[],map:{columns:6,rows:6,blocked:[{column:2,row:2},{column:3,row:2},{column:2,row:3},{column:3,row:3}],buildings:[currentBuildingDefinition]}};
 assert.equal(selectedFieldRoute(currentGameState,{column:3,row:3}),null);
 assert.deepEqual(selectedFieldRoute(currentGameState,currentBuildingDefinition.entrance).at(-1),currentBuildingDefinition.entrance);
 assert.deepEqual(selectedFieldRoute(currentGameState,{column:5,row:5}).at(-1),{column:5,row:5});
 const currentMonsterPosition={column:4,row:1};
 currentGameState.monsters=[{position:currentMonsterPosition,state:'AVAILABLE'}];
 const currentApproachRoute=selectedFieldRoute(currentGameState,currentMonsterPosition);
 assert.equal(Math.abs(currentApproachRoute.at(-1).column-4)+Math.abs(currentApproachRoute.at(-1).row-1),1);
 assert.ok(!currentApproachRoute.some(currentRoutePosition=>currentRoutePosition.column===4&&currentRoutePosition.row===1));
 currentGameState.monsters[0].state='RESERVED';
 assert.equal(selectedFieldRoute(currentGameState,currentMonsterPosition),null);
 assert.equal(selectedFieldRoute(currentGameState,null),null);
 currentGameState.me.mode='AWAY';
 assert.equal(selectedFieldRoute(currentGameState,{column:5,row:5}),null);
 currentGameState.me.mode='FIELD';currentGameState.battle={};
 assert.equal(selectedFieldRoute(currentGameState,{column:5,row:5}),null);
});

test('영역 이탈 승인 시에만 남은 경로를 중단한다',()=>{
 const inside={column:3,row:1}, outside={column:4,row:1};
 const before={markerRegion:{mapId:'road',cells:[inside],trigger:'exit'},lastMarkerActivation:'a'};
 const after={lastMarkerActivation:'b'};
 assert.equal(activatedStoryMarker(before,after,'road',inside,outside),true);
 assert.equal(activatedStoryMarker(before,after,'road',outside,inside),false);
 assert.equal(activatedStoryMarker(before,before,'road',inside,outside),false);
 assert.equal(activatedStoryMarker(before,{},'road',inside,outside),false);
 assert.equal(activatedStoryMarker(before,after,'other',inside,outside),false);
 delete before.markerRegion.trigger;
 assert.equal(activatedStoryMarker(before,after,'road',outside,inside),true);
});

test('연출 직후 같은 위치의 진입 마커만 자동 확인한다',()=>{
 const point={column:16,row:17},before={sceneId:'test',beatIndex:4};
 const next={...before,beatIndex:5,objectiveAction:'ARRIVE',markerRegion:{mapId:'meadow',cells:[point]},
   fieldStage:{mapId:'meadow',directions:[{op:'moveVisual'}]}};
 assert.ok(arrivalAfterDirection(before,next,'meadow',point));
 for(const change of [{sceneId:'other'},{beatIndex:4},{fieldStage:null},{objectiveAction:'CONTINUE'},
   {markerRegion:{...next.markerRegion,trigger:'exit'}}]){
   assert.equal(arrivalAfterDirection(before,{...next,...change},'meadow',point),false);
 }
 assert.equal(arrivalAfterDirection(before,next,'meadow',{column:18,row:17}),false);
});

test('다른 지역을 경유해도 마커 없는 조우 목적지를 유지하고 전투 진입 시 해제한다',()=>{
 const encounterTargetPosition={mapId:'reed-crossing',column:19,row:18};
 const currentStoryProgress={stage:'PLAY',objectiveAction:'RETURN_TO_ENCOUNTER',destination:encounterTargetPosition};
 assert.deepEqual(storyFieldDestination(currentStoryProgress),encounterTargetPosition);
 assert.equal(storyFieldDestination({...currentStoryProgress,objectiveAction:'BEGIN_ENCOUNTER'}),undefined);
 assert.equal(storyFieldDestination({...currentStoryProgress,stage:'COMPLETE'}),undefined);
 assert.deepEqual(storyFieldDestination({...currentStoryProgress,objectiveAction:'ARRIVE',markerRegion:{}}),encounterTargetPosition);
});

test('스토리 경로 이동은 회복 잠금을 적용하고 제자리 도착 확인은 허용한다',()=>{
 assert.equal(storyMovementLocked({hp:0},3),true);
 assert.equal(storyMovementLocked({hp:12,healthRecoveryPending:true},1),true);
 assert.equal(storyMovementLocked({hp:0,healthRecoveryPending:true},0),false);
 assert.equal(storyMovementLocked({hp:0,healthDepleted:false},1),false);
 assert.equal(storyMovementLocked({hp:13,healthRecoveryPending:false},1),false);
});

test('가람편 결계탑 도착은 서버 위치와 같은 진행 요청일 때 한 번만 감지하고 CONFIRM은 사용자에게 맡긴다',()=>{
 const currentFieldMap={id:'meadow',columns:25,rows:25,blocked:[]};
 const currentStartCell={column:17,row:9};
 const currentTowerCell={mapId:'meadow',column:16,row:17};
 const currentStoryStep={sceneId:'CS-GARAM-SC0003',stepId:'step-06',requestId:'req',status:'WAIT_EVENT',
   op:'arrive',action:'CONFIRM',region:{position:currentTowerCell}};
 assert.deepEqual(storyFieldDestination(currentStoryStep),currentTowerCell);
 const currentStoryRoute=storyDestinationRoute(currentStartCell,currentTowerCell,currentFieldMap,storyDestinationRegion(currentStoryStep));
 assert.equal(currentStoryRoute.length,9);
 const currentArrivalCell=currentStoryRoute.at(-1);
 assert.ok(reachedGaramDestination(currentStoryStep,'meadow',currentArrivalCell));
 assert.equal(shouldConfirmStoryArrival(currentStoryStep,'meadow',currentArrivalCell,0),false);
 const detectStoryArrival=(before,after,origin,map='meadow')=>enteredGaramDestination(before,after,'meadow',origin,map,currentArrivalCell);
 assert.ok(detectStoryArrival(currentStoryStep,currentStoryStep,currentStartCell));
 assert.ok(!detectStoryArrival(currentStoryStep,currentStoryStep,currentArrivalCell));
 assert.ok(!detectStoryArrival(currentStoryStep,currentStoryStep,currentStartCell,'other'));
 assert.ok(!detectStoryArrival(currentStoryStep,{...currentStoryStep,requestId:'new'},currentStartCell));
 assert.ok(enteredGaramDestination(currentStoryStep,currentStoryStep,'other',currentArrivalCell,'meadow',currentArrivalCell));
 for(const change of [{requestId:undefined},{status:'COMPLETED'},{region:undefined}])
   assert.equal(storyFieldDestination({...currentStoryStep,...change}),undefined);
});

test('가람편 복수 칸은 접근 가능한 칸으로 안내하고 전투 시작은 자동 승인하지 않는다',()=>{
 const currentFieldMap={id:'quarry',columns:5,rows:5,blocked:[{column:3,row:2}]};
 const currentBattleStep={status:'WAIT_BATTLE',op:'battle',action:'BATTLE',requestId:'fight',
   region:{position:{mapId:'quarry',column:3,row:2},cells:[{column:3,row:2},{column:2,row:2}]}};
 const currentEntryRegion=storyDestinationRegion(currentBattleStep);
 const currentEntryCell={column:2,row:2};
 assert.deepEqual(storyDestinationRoute({column:1,row:2},storyFieldDestination(currentBattleStep),currentFieldMap,currentEntryRegion),[currentEntryCell]);
 assert.deepEqual(storyDestinationRoute(currentEntryCell,storyFieldDestination(currentBattleStep),currentFieldMap,currentEntryRegion),[]);
 assert.ok(reachedGaramDestination(currentBattleStep,'quarry',currentEntryCell));
 assert.ok(canResumeStoryHere(currentBattleStep,'quarry',currentEntryCell));
 const defeated={storyPrologue:currentBattleStep,position:currentEntryCell};
 assert.equal(battleRetryHereLabel(defeated,'quarry'),'battle.retryHere');
 assert.equal(battleRetryHereLabel({...defeated,fieldRest:{active:true}},'quarry'),'battle.retryHereAfterRest');
 assert.equal(battleRetryHereLabel({...defeated,position:{column:1,row:2}},'quarry'),undefined);
 assert.equal(battleRetryHereLabel(defeated,'other'),undefined);
 for(const change of [{objectiveAction:'ARRIVE'},{status:'WAIT_INPUT',characterStory:'saenyeok'}]){
   assert.equal(battleRetryHereLabel({...defeated,storyPrologue:{...currentBattleStep,...change}},'quarry'),undefined);
 }
 assert.equal(canResumeStoryHere(currentBattleStep,'other',currentEntryCell),false);
 assert.equal(canResumeStoryHere(currentBattleStep,'quarry',{column:1,row:2}),false);
 assert.equal(canResumeStoryHere({...currentBattleStep,objectiveAction:'ARRIVE'},'quarry',currentEntryCell),false);
 assert.equal(shouldConfirmStoryArrival(currentBattleStep,'quarry',currentEntryCell,0),false);
});

test('휴식 중에는 이동이 필요한 스토리 경로만 차단한다',()=>{
 const player={hp:11,fieldRest:{active:true}};
 assert.equal(storyMovementLocked(player,2),true);
 assert.equal(storyMovementLocked(player,0),false);
});

test('첫 호위 남문 도착은 같은 짐 인계 요청에서만 열리고 학습 중에는 이동 목표를 남기지 않는다', () => {
 const gate = {column:14, row:29};
 const delivery = {sceneId:'CS-GARAM-SC0003', status:'WAIT_EVENT', firstEscort:true,
   requestId:'CS-GARAM-SC0003:7:delivery', region:{position:{mapId:'iseulon', ...gate}}};
 const practice = {...delivery, requestId:'CS-GARAM-SC0003:7:training', region:null, fieldPractice:true};
 assert.equal(enteredGaramDestination(delivery,delivery,'meadow',{column:16,row:0},'iseulon',gate), true);
 assert.equal(enteredGaramDestination(practice,delivery,'meadow',{column:16,row:0},'iseulon',gate), false);
 assert.equal(storyFieldDestination(practice), undefined);
});

test('현재 필드에서 목적지로 가는 출구가 하나일 때만 바로 안내한다',()=>{
  const exit={id:'west',target:'town',column:0,row:5};
  const map={id:'field',connections:[exit,{id:'north',target:'forest'}]};
  assert.equal(directStoryExit(map,'town'),exit);
  assert.equal(directStoryExit(map,'field'),undefined);
  assert.equal(directStoryExit(map),undefined);
  assert.equal(directStoryExit(map,'hill'),undefined);
  map.connections.push({...exit,id:'south',column:2});
  assert.equal(directStoryExit(map,'town'),undefined);
});

test('선택한 월드맵 경로에서 현재 지역 다음의 유일한 출구만 안내한다',()=>{
  const exit={id:'east',target:'forest'};
  const map={id:'hill',connections:[exit]};
  const route=['field','hill','forest','town'];
  assert.equal(directStoryExit(map,'town',route),exit);
  assert.equal(directStoryExit(map,'city',route),undefined);
  assert.equal(directStoryExit({...map,id:'lake'},'town',route),undefined);
  assert.equal(directStoryExit({...map,connections:[]},'town',route),undefined);
  assert.equal(directStoryExit({...map,connections:[exit,{...exit,id:'west'}]},'town',route),undefined);
});

test('긴 우회만 실제 도착 칸까지의 격자 거리와 비교한다',()=>{
 const start={column:14,row:16};
 const route=(length,offset)=>Array(length).fill({column:14+offset,row:16});
 assert.equal(storyDetourDistance(start,[]),null);
 assert.equal(storyDetourDistance(start,route(6,6)),null);
 assert.equal(storyDetourDistance(start,route(6,2)),null);
 assert.equal(storyDetourDistance(start,route(16,10)),null);
 assert.equal(storyDetourDistance(start,route(12,6)),6);
 const overlook=route(52,4);
 overlook[51]={column:18,row:18};
 assert.equal(storyDetourDistance(start,overlook),6);
});

test('이야기 맵 도착으로 이동 안내가 해제될 때만 대화를 다시 연다', () => {
  const before = {characterStory:'trace', status:'WAIT_INPUT', sceneId:'04.12', requestId:'travel',
    traceTravel:true, region:{position:{mapId:'goal',column:15,row:15}}};
  const after = {...before, requestId:'read', traceTravel:false, region:undefined};
  const gate = {column:0,row:16};
  const arrived = (step, map='goal') => enteredGaramDestination(before,step,'start',gate,map,gate);
  assert.equal(arrived(after),true);
  assert.equal(arrived(after,'via'),false);
  for (const change of [{traceTravel:true},{sceneId:'05.01'},{characterStory:'other'},
    {traceReview:true},{region:before.region},{requestId:undefined},{traceTravel:undefined}]) {
    assert.equal(arrived({...after,...change}),false);
  }
});

test('개인 유인향은 현재 채널에서만 생성 직후부터 만료 직전까지 보인다',async()=>{
 const bundle=await build({entryPoints:['src/game/terrain/personalMarkers.ts'],bundle:true,write:false,format:'esm'});
 const {activeMarkers,isIncense,LIGHT_MARKER_KIND}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 const marker={kind:'ROUTE',definitionId:'monster-incense',mapId:'channel',createdAt:1,expiresAt:181};
 const lamp={...marker,kind:LIGHT_MARKER_KIND,definitionId:undefined,expiresAt:61};
 assert.equal(isIncense(lamp),false);
 assert.deepEqual(activeMarkers([lamp],"channel",60),[lamp]);
 assert.deepEqual(activeMarkers([lamp],"channel",61),[]);
 assert.deepEqual(activeMarkers([marker],'channel',1).filter(isIncense),[marker]);
 assert.deepEqual(activeMarkers([marker],'channel',181),[]);
 assert.deepEqual(activeMarkers([marker],'other',2),[]);
 assert.equal(isIncense({kind:'ROUTE'}),false);
});
