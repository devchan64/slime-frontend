import {parse} from 'yaml';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {build} from 'esbuild';

// 브라우저 없이 App이 사용하는 연결 콜백, 로딩 조건, 복구 조작과 명령 처리만 실행한다.
const app=ts.createSourceFile('App.tsx',await readFile('src/ui/App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const nodes=[];
function collect(node){
  nodes.push(node);
  ts.forEachChild(node,collect);
}
collect(app);
function only(matches){
  const found=nodes.filter(matches);
  assert.equal(found.length,1);
  return found[0];
}
const declaration=name=>only(n=>ts.isVariableDeclaration(n)&&n.name.getText()===name).getText();
const appFunction=name=>only(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name).getText();
const callback=name=>only(n=>ts.isBinaryExpression(n)&&n.left.getText()==='client.'+name).getText();
const layout=name=>only(n=>ts.isCallExpression(n)&&n.expression.getText()==='useLayoutEffect'&&
  n.arguments[1]?.getText().startsWith('['+name)).arguments[0].getText();
const recovery=only(n=>ts.isConditionalExpression(n)&&n.condition.getText()==='townRecoveryRequired').whenTrue;
const run=only(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='run');
const hook=ts.createSourceFile('useMinimumLoading.ts',await readFile('src/ui/useMinimumLoading.ts','utf8'),ts.ScriptTarget.Latest,true);
const minimumLoading=hook.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='useMinimumLoading');
const contents=`
import {isIsolatedWorldPosition,needsTownSnapshot} from "./src/client/townRecovery";
export {needsTownSnapshot};
import {resolvePlayerScreen,resolvePlayerStateTransition,PLAYER_PAGE_HASH} from './src/ui/playerStateTransition';
import {ENTER_WORLD_PATH,worldRecoveryKey} from './src/client/travelContract';
import {PREPARING_BATTLE_STATUS,GAME_API_PATH} from './src/client/gameContract';
import {MINIMUM_LOADING_MS} from './src/ui/useMinimumLoading';
import {isUpdatedCityMap, cityWalkLayoutChanged, citySelectionChanged} from "./src/ui/cityWalkLayout";
import {fieldTravel} from './src/ui/fieldTravel';
export {MINIMUM_LOADING_MS};
export function harness(){
 const position={column:1,row:1};
 const initial={generation:1,epoch:1,location:{id:'room',roomReady:true},me:{mode:'FIELD',id:'hero',openWorldOnly:true,position},
   map:{id:'town',safeTown:true,blocked:[],columns:3,rows:3,blockedEdges:[]}};
 const isolated={...initial,map:{...initial.map,blocked:[position,{column:1,row:0},{column:0,row:1},{column:2,row:1},{column:1,row:2}]}};
 const restored={...isolated,me:{...initial.me,position:{column:0,row:0}}};
 const ref=current=>({current});
 const stateRef=ref(initial), serverOffset=ref(0), travelConnection=ref({ready:true,online:true,revision:0});
 const stopWalking=ref(false),walkingTarget=ref({exit:true}),pendingFieldFocus=ref(position),focusExitOnClose=ref(true);
 const recoveringTown=ref(false);
 const cityPairWalking=ref(false),cityPairActive=ref(false),cityPairBlocked=ref(false);
 const encounterSelectionRevision=ref(0), cityPressBlocks=[];
 let currentEncounterNotice={remainsVisible:()=>true};
 function setCurrentEncounterNotice(next) {
   currentEncounterNotice=typeof next==='function' ? next(currentEncounterNotice) : next;
 }
 let state=initial,selected=position,connected=true,busy=false,transferPending=false,status='',recovered=null;
 const setState=v=>state=v,setSelectionState=v=>selected=v,setConnected=v=>connected=v,setStatus=v=>status=v,
   setBusy=v=>busy=v,setTransferPending=v=>transferPending=v,setRecoveredEntry=v=>recovered=v;
 const noop=()=>{},setDrawer=noop,clearFieldCandidates=noop,setRequiresSessionLogin=noop,
   setWorldGeneration=noop,setStoryEntryGeneration=noop,navigatePlayerPage=noop;
 const selectedFieldPositionRef=ref(position);
 ${appFunction('updateSelection')}
 const client={state:initial};
 // 연결이 먼저 끊기거나 복구 화면이 먼저 열려도 이전 경로와 표시가 함께 사라져야 한다.
 const display={}, endedDisplays=[];
 let invalidations=0;
 const guidedWalk=ref({display,observe:()=>true,invalidate(){invalidations++}});
 const renderer=ref({scene:{selectCell:noop,invalidateCityPairPress:blocked=>cityPressBlocks.push(blocked),endWorldWalkDisplay(value){endedDisplays.push(value)}}});
 ${appFunction('invalidateEncounterSelection')}
 ${appFunction('resetCityPairSelection')}
 ${appFunction('discardWalk')}
 ${appFunction('setSelected')}
 ${appFunction('stopWalkingDisplay')}
 function routeStatus(){
   return {invalidations,active:!!guidedWalk.current,ended:endedDisplays.filter(value=>value===display).length};
 }
 ${callback('onState')};
 ${callback('onStatus')};
 const travel=fieldTravel(initial,client,travelConnection.current,()=>stopWalking.current);
 const transferCommandPaths=new Set([ENTER_WORLD_PATH]),t=key=>key;
 class InvalidAuthorizationRequestError extends Error {}
 ${run.getText()}
 const ${declaration('command')};
 let holding=false, refs=[], index=0, timer;
 const useRef=v=>refs[index++]??=ref(v),useState=()=>[holding,v=>holding=v],useLayoutEffect=f=>f(),useEffect=noop;
 const requestAnimationFrame=f=>f(), setTimeout=(fn,ms)=>{timer={fn,ms}};
 ${minimumLoading.getText().replace(/^export /,'')}
 function render(playerRoute=PLAYER_PAGE_HASH.world){
   const {inWorld,townRecoveryRequired}=resolvePlayerScreen({state,worldGeneration:1,playerRoute});
   const renderFailed=false,chatPending=false,battleReport=null,renderedLocation='room';
   const ${declaration('loadingRequested')};
   index=0;
   const {loading}=useMinimumLoading(loadingRequested);
   (${layout('townRecoveryRequired')})();
   (${layout('inWorld, connected, loading, loadingRequested')})();
   // JSX 이벤트의 상태는 렌더 시점에 고정되고 client.state는 새 응답으로 교체된다.
   const card=townRecoveryRequired ? ((state,connected,busy)=>${recovery.getText()})(state,connected,busy) : null;
   const button=card?.children[0].children.find(child=>child.tag==='button');
   return {button:button?.props,loading,inWorld,status,selected,recovered,ready:travelConnection.current.ready};
 }
 function receive(next){client.state=next;client.onState(next)}
 function pendingSelection(){
   return {notice:currentEncounterNotice,revision:encounterSelectionRevision.current,blocks:[...cityPressBlocks]};
 }
 return {readPendingFocus:()=>pendingFieldFocus.current,clearGuidedWalk:()=>guidedWalk.current=undefined,client,isolated,restored,render,receive,travel,routeStatus,pendingSelection,expire:()=>{timer.fn();return timer.ms}};
}
`;
const {outputFiles}=await build({stdin:{contents,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,
  platform:'node',format:'esm',jsxFactory:'element',banner:{js:'function element(tag,props,...children){return {tag,props,children}}'}});
const {harness,MINIMUM_LOADING_MS,needsTownSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const first of ['approval','timer'])test('도시 복구는 연결 승인과 최소 대기를 모두 마친 뒤 활성화한다 · '+first,()=>{
  const h=harness();
  h.client.onStatus(false,'offline');
  assert.deepEqual(h.pendingSelection(),{notice:undefined,revision:1,blocks:[true]});
  assert.deepEqual(h.routeStatus(),{invalidations:1,active:false,ended:1});
  assert.equal(h.render().loading,true);
  h.receive(h.isolated);
  assert.equal(h.render().button.disabled,true);
  const approve=()=>h.client.onStatus(true,'online');
  const expire=()=>assert.equal(h.expire(),MINIMUM_LOADING_MS);
  (first==='approval'?approve:expire)();
  assert.equal(h.render().button.disabled,true);
  (first==='approval'?expire:approve)();
  assert.deepEqual(h.pendingSelection(),{notice:undefined,revision:1,blocks:[true,false]});
  const view=h.render();
  assert.equal(view.button.disabled,false);
  assert.equal(view.ready,false);
  assert.equal(view.selected,null);
});

for (const outdoor of [false,true]) test('복구 요청 실패 후 재시도와 이중 클릭, 성공 후 이전 경로 중단 · 야외 '+outdoor,async()=>{
  const h=harness();
  if (outdoor) {
    h.restored.me.position={column:3,row:3};
    for (const state of [h.isolated,h.restored]) {
      state.me.playMode='WORLD_STORY';
      state.map={...state.map,safeTown:false,connections:[],columns:4,rows:4};
    }
  }
  h.receive(h.isolated);
  const requests=[];
  let reject,resolve;
  h.client.command=path=>{
    requests.push(path);
    return new Promise((yes,no)=>{resolve=yes;reject=no;});
  };
  const button=h.render().button;
  assert.deepEqual(h.routeStatus(),{invalidations:1,active:false,ended:1});
  const pending=button.onClick();
  await button.onClick();
  assert.equal(requests.length,1);
  assert.equal(h.render().button.disabled,true);
  reject(new Error('입장 실패'));
  await pending;
  assert.match(h.render().status.message,/입장 실패/);
  h.expire();
  const retry=h.render().button;
  assert.equal(retry.disabled,false);
  const succeeded=retry.onClick();
  assert.equal(h.render().button.disabled,true);
  await retry.onClick();
  h.receive(h.restored);
  resolve({state:h.restored,worldPositionRecovered:true});
  await succeeded;
  assert.equal(h.render().ready,false);
  h.expire();
  const view=h.render();
  assert.equal(view.button,undefined);
  assert.ok(view.recovered);
  assert.ok(view.inWorld&&view.ready);
  assert.equal(view.selected,null);
  await retry.onClick();
  assert.equal(await h.travel.sync(),null);
  assert.deepEqual(h.routeStatus(),{invalidations:1,active:false,ended:1});
  assert.deepEqual(requests,['/v1/world/enter','/v1/world/enter']);
});

for (const centerBlocked of [false,true]) test('야외 사방 고립은 명시적 재입장만 요청한다 · '+centerBlocked,async()=>{
 const h=harness(), requests=[];
 const {me,map}=h.isolated;
 const state={...h.isolated,me:{...me,playMode:'WORLD_STORY'},map:{...map,safeTown:false,
   connections:[],blocked:map.blocked.slice(centerBlocked?0:1)}};
 h.client.command=async path=>{requests.push(path);h.receive(h.restored);return {state:h.restored,worldPositionRecovered:true};};
 h.receive(state);
 const button=h.render().button;
 assert.deepEqual(requests,[]);
 assert.equal(button?.disabled,false);
 await button.onClick();
 assert.deepEqual(requests,['/v1/world/enter']);
 assert.equal(h.render().button,undefined);
});

test('야외 출구, 이탈 가능 칸, 임시 점유와 전투·예약은 복구 대상에서 제외한다',()=>{
 const {isolated}=harness();
 const me={...isolated.me,playMode:'WORLD_STORY'};
 const map={...isolated.map,safeTown:false,connections:[]};
 for(const change of [
   ...[{safeTown:undefined},{connections:undefined},{blocked:undefined},{columns:undefined}].map(change=>({map:{...map,...change}})),
   {map:{...map,blocked:map.blocked.slice(1),connections:[{...me.position,id:'gate',target:'east'}]}},
   {map:{...map,blocked:map.blocked.slice(0,-1)}},
   {map:{...map,blocked:[]},monsters:map.blocked.map(position=>({position})),npcs:map.blocked},
   {reservation:{id:'pending'}},{battle:{id:'combat'}},{spectating:{}},
   {me:{...me,battleId:'combat'}},{me:{...me,regionReviewActive:true}},{me:{...me,playMode:'SEASON'}},
 ]){
   const h=harness();
   h.receive({...isolated,me,map,...change});
   assert.equal(h.render().button,undefined);
 }
});

test('예약 종료 뒤 야외 고립이 확인되면 늦게 끝난 보행의 다음 칸은 보내지 않는다',async()=>{
  const h=harness(), sent=[];
  let complete;
  h.client.command=path=>new Promise(resolve=>{sent.push(path);complete=resolve;});
  const pending=h.travel.move({column:1,row:0});
  const isolated={...h.isolated,me:{...h.isolated.me,playMode:'WORLD_STORY'},
    map:{...h.isolated.map,safeTown:false,connections:[],blocked:h.isolated.map.blocked.slice(1)}};
  h.receive({...isolated,reservation:{id:'current'}});
  assert.equal(h.render().button,undefined);
  h.receive(isolated);
  assert.ok(h.render().button);
  complete();
  assert.equal(await pending,null);
  assert.equal(await h.travel.move({column:2,row:1}),null);
  assert.deepEqual(h.routeStatus(),{invalidations:1,active:false,ended:1});
  assert.deepEqual(sent,['/v1/game/moves']);
});

for (const [locale, location] of [['ko','같은 맵'],['en','same map']]) {
  test('복구 전 안내와 실제 위치 변경 안내의 범위가 일치한다 · '+locale,async()=>{
    const messages=parse(await readFile(`src/i18n/locales/${locale}/field.yaml`,'utf8'));
    assert.ok(messages.townRecoveryHelp.includes(location));
    assert.ok(messages.worldPositionRecovered.includes(location));
  });
}

function garamTownFixture(h) {
  const town=structuredClone(h.isolated);
  Object.assign(town.me,{openWorldOnly:false,playMode:'SEASON',achievementSeasonId:'initial',
    lastMapId:town.map.id,storyPrologue:{op:'arrive',status:'WAIT_EVENT'}});
  return town;
}

test('가람 도시 고립에서만 직접 복귀하고 다른 화면과 진행 중 조작은 유지한다',()=>{
  const h=harness(), town=garamTownFixture(h);
  assert.ok(needsTownSnapshot(town));
  h.receive(town);
  assert.ok(h.render().button);
  assert.equal(h.render('#/settings/game').button,undefined);
  for(const change of [{mode:'RESERVED'},{mode:'IN_BATTLE'},{partyId:'party'},{playMode:'WORLD_STORY'},
    {achievementSeasonId:'trace'},{achievementSeasonId:'saenyeok'},{achievementSeasonId:'feinn'},
    {regionReviewActive:true},{storyPrologue:{op:'say',status:'WAIT_EVENT'}},{storyProloguePending:true},
    {fieldRest:{active:true}},{lastMapId:'other'},{position:{column:0,row:0}}]){
    h.receive({...town,me:{...town.me,...change}});
    assert.equal(h.render().button,undefined);
  }
  for(const changed of [{battle:{}},{reservation:{}},{spectating:true},{map:{...town.map,safeTown:false}},
    {map:{...town.map,blocked:town.map.blocked.slice(0,-1)}}]){
    h.receive({...town,...changed});
    assert.equal(h.render().button,undefined);
  }
});

test('가람 복귀를 거절하거나 위치를 그대로 돌려주면 다시 누를 수 있다',async()=>{
  const h=harness(), town=garamTownFixture(h);
  h.receive(town);
  h.client.command=async()=>{throw new Error('복귀 거절')};
  await h.render().button.onClick();
  assert.equal(h.render().status.message,'복귀 거절');
  h.client.command=async()=>({state:town});
  await h.render().button.onClick();
  assert.equal(h.render().status.key,'field.townRecoveryRetry');
  assert.equal(h.render().button.disabled,false);
  const safeTownState={...town,me:{...town.me,position:{column:0,row:0}}};
  h.client.command=async()=>{
    h.receive(safeTownState);
    return {state:safeTownState,worldPositionRecovered:true};
  };
  await h.render().button.onClick();
  assert.ok(h.render().recovered);
  assert.equal(h.render().button,undefined);
});

test('가람 필드에서 다음 행동이 가능한 단계와 현장 대화를 구분한다',()=>{
  const h=harness(), town=garamTownFixture(h);
  const here={position:{mapId:town.map.id,...town.me.position}};
  const away={position:{...here.position,mapId:'elsewhere'}};
  const step={requestId:'quest',op:'interact',status:'WAIT_EVENT'};
  for(const [change,expected] of [
    [{region:away},true],[{region:here},false],[{op:'say',region:here},false],
    [{op:'choice'},false],[{op:'inspect',region:away},true],[{fieldPractice:true},true],
    [{status:'COMPLETED'},true],[{op:'battle',status:'WAIT_BATTLE'},true],
    [{region:away,fieldStage:{pendingDirection:true}},false],[{region:away,eventMaze:{stage:{}}},false],
    [{region:away,requestId:undefined},false],[{region:away,op:'say'},true],
  ]){
    h.receive({...town,me:{...town.me,storyPrologue:{...step,...change}}});
    assert.equal(!!h.render().button,expected,JSON.stringify(change));
    assert.equal(h.render('#/settings/game').button,undefined);
  }
});

test('도시 재연결 후 옮겨진 시설의 옛 좌표가 일반 이동 선택으로 남지 않는다',async()=>{
  const currentFieldHarness=harness();
  const startingFieldState=currentFieldHarness.client.state;
  const existingCityBuilding={id:'bookshop',entrance:startingFieldState.me.position};
  startingFieldState.map.buildings=[existingCityBuilding];
  currentFieldHarness.clearGuidedWalk();
  currentFieldHarness.client.onStatus(false,'offline');
  const renewedCityState=structuredClone(startingFieldState);
  renewedCityState.map.buildings[0].entrance={column:2,row:1};
  currentFieldHarness.receive(renewedCityState);
  currentFieldHarness.client.onStatus(true,'online');
  assert.equal(currentFieldHarness.render().selected,null);
});

test('같은 도시와 세대에서 장식 갱신은 허용하고 차단 칸 갱신은 다음 명령 전에 멈춘다',async()=>{
  const currentFieldHarness=harness();
  const startingFieldState=currentFieldHarness.client.state;
  const updatedCityState=structuredClone(startingFieldState);
  updatedCityState.map.objects=[{id:'flower'}];
  currentFieldHarness.receive(updatedCityState);
  assert.equal(currentFieldHarness.routeStatus().active,true);
  const nextFieldPosition={column:2,row:1};
  const blockedCityState=structuredClone(updatedCityState);
  blockedCityState.map.blocked.push(nextFieldPosition);
  currentFieldHarness.receive(blockedCityState);
  assert.equal(currentFieldHarness.routeStatus().active,false);
  currentFieldHarness.client.command=()=>assert.fail('새 차단 칸으로 이동 요청을 보냈습니다.');
  assert.equal(await currentFieldHarness.travel.move(nextFieldPosition),null);
});

for (const currentSelectionKind of ['ordinary','unrelated','moved','renamed']) {
  test('도시 재접속 시 선택한 칸과 장면 준비 후 표시할 입구를 함께 확인한다 · '+currentSelectionKind,()=>{
    const currentFieldHarness=harness();
    currentFieldHarness.clearGuidedWalk();
    const currentFieldState=currentFieldHarness.client.state;
    const selectedFieldPosition=currentFieldState.me.position;
    const changedFacilityPosition={column:2,row:2};
    currentFieldState.map.buildings=[{id:'market',entrance:changedFacilityPosition}];
    if(currentSelectionKind!=='ordinary')
      currentFieldState.map.buildings.push({id:'guild',entrance:selectedFieldPosition});
    currentFieldHarness.client.onStatus(false,'offline');
    const receivedFieldState=structuredClone(currentFieldState);
    if(currentSelectionKind==='renamed') receivedFieldState.map.buildings[1].name='Guild';
    else receivedFieldState.map.buildings[currentSelectionKind==='moved'?1:0].entrance={column:2,row:1};
    currentFieldHarness.receive(receivedFieldState);
    currentFieldHarness.client.onStatus(true,'online');
    const expectedFieldPosition=currentSelectionKind==='moved'?null:selectedFieldPosition;
    assert.deepEqual(currentFieldHarness.render().selected,expectedFieldPosition);
    assert.deepEqual(currentFieldHarness.readPendingFocus(),expectedFieldPosition);
  });
}

for (const cityChangeKind of ['moved','replaced','shrink','renamed','unrelated']) {
  test('도시 재접속 시 변경된 출구와 사라진 선택 칸만 초점에서 제외한다 · '+cityChangeKind,()=>{
    const currentFieldHarness=harness();
    currentFieldHarness.clearGuidedWalk();
    const currentFieldState=currentFieldHarness.client.state;
    const selectedGatePosition=currentFieldState.me.position;
    selectedGatePosition.column=2;
    currentFieldState.me.position={column:1,row:1};
    currentFieldState.map.connections=cityChangeKind==='shrink'?[]:[
      {...selectedGatePosition,id:'east',target:'forest'}, {column:0,row:1,id:'west',target:'lake'}];
    currentFieldHarness.client.onStatus(false,'offline');
    const receivedFieldState=structuredClone(currentFieldState);
    const receivedCityGates=receivedFieldState.map.connections;
    if(cityChangeKind==='moved') receivedCityGates[0].row=2;
    if(cityChangeKind==='replaced') receivedCityGates[0].target='grassland';
    if(cityChangeKind==='shrink') receivedFieldState.map.columns=2;
    if(cityChangeKind==='renamed') receivedCityGates[0].name='Forest';
    if(cityChangeKind==='unrelated') receivedCityGates[1].row=2;
    currentFieldHarness.receive(receivedFieldState);
    currentFieldHarness.client.onStatus(true,'online');
    const expectedFieldPosition=['renamed','unrelated'].includes(cityChangeKind)?selectedGatePosition:null;
    assert.deepEqual(currentFieldHarness.render().selected,expectedFieldPosition);
    assert.deepEqual(currentFieldHarness.readPendingFocus(),expectedFieldPosition);
  });
}

test('도시 축소 후 목적지는 남아도 옛 우회로의 사라진 칸으로 명령을 보내지 않는다',async()=>{
  const h=harness();
  h.clearGuidedWalk();
  const previous=h.client.state;
  // (1,0)에서 (1,2)까지는 기존 지도의 2열을 돌아가야 한다.
  previous.me.position.row=2;
  previous.me.position={column:1,row:0};
  previous.map.blocked=[{column:0,row:1},{column:1,row:1}];
  const updated=structuredClone(previous);
  updated.map.columns=2;
  h.receive(updated);
  assert.deepEqual(h.render().selected,{column:1,row:2});
  h.client.command=()=>assert.fail('지도 밖으로 이동 요청을 보냈습니다.');
  assert.equal(await h.travel.move({column:2,row:0}),null);
});
