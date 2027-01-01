import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles} = await build({stdin:{contents:
  "export {fieldRoute} from './src/ui/fieldNavigation'; export {worldRecoveryKey} from './src/client/travelContract'; export * from './src/ui/fieldTravel'; export {isFieldStepFpError,resolvedStepShortage} from './src/ui/fieldStep'; export * from './src/client/response';",
  resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {fieldRoute,worldRecoveryKey,isFieldStepFpError,resolvedStepShortage,fieldTravel,followFieldRoute,destinationAfterEncounter,ApiError} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const tile = column => ({column,row:1});
function setup() {
  const connection = {revision:0,online:true,ready:true};
  const events = [];
  const client = {
    state:{generation:3,epoch:1,location:{id:'room'},map:{id:'map'},me:{id:'hero',mode:'FIELD',version:5,position:tile(0),fp:2}},
    acceptTravelSnapshot(snapshot){this.state=snapshot;},
    async request(path){events.push(path);return this.snapshot ?? this.state;},
    async command(path,{position}){
      events.push(position.column);
      this.state={...this.state,me:{...this.state.me,position,fp:this.state.me.fp-1}};
    },
  };
  const travel = fieldTravel(client.state,client,connection,()=>client.stopped);
  return {client,connection,events,travel};
}
test('이동 도중 연결이 끊기면 월드 복구 후 위치를 확인하고 다음 칸부터 진행한다',async()=>{
  const {client,connection,events,travel}=setup();
  await travel.move(tile(1));
  Object.assign(connection,{revision:1,online:false,ready:false});
  const pending=travel.sync();
  connection.online=true;
  await new Promise(resolve=>setTimeout(resolve,165));
  assert.deepEqual(events,[1]);
  connection.ready=true;
  assert.equal((await pending).me.fp,1);
  await travel.move(tile(2));
  assert.deepEqual(events,[1,'/v1/game/state',2]);
  assert.equal(client.state.me.fp,0);
});
for (const committed of [true,false]) test('이동 응답 유실 시 서버 반영 여부에 따라 재시도 '+committed,async()=>{
  const {client,events,travel}=setup();
  const command=client.command;
  client.command=async()=>{
    events.push(1);
    if(committed) client.snapshot={...client.state,me:{...client.state.me,position:tile(1),fp:1}};
    throw new ApiError('DEV_API_INTERRUPTED','offline',503);
  };
  const moved=await travel.move(tile(1));
  assert.equal(moved===false,!committed);
  client.command=command;
  if(!moved) await travel.move(tile(1));
  assert.equal(client.state.me.fp,1);
  assert.deepEqual(events,committed?[1,'/v1/game/state']:[1,'/v1/game/state',1]);
});
test('중지, 세대 변경, 전투에서는 재개하지 않는다',async()=>{
  for(const change of [s=>s.generation++,s=>s.epoch++,s=>s.me.id='other',s=>s.me.mode='IN_BATTLE',
    s=>s.me.lastFieldInterruption={battleId:'new'},s=>s.map.id='other']){
    const {client,connection,travel}=setup();
    connection.revision++;
    client.snapshot=structuredClone(client.state);
    change(client.snapshot);
    assert.equal(await travel.sync(),null);
  }
  const {client,connection,travel}=setup();
  connection.online=false;
  const pending=travel.sync();
  client.stopped=true;
  assert.equal(await pending,null);
});
test('FP 부족은 재시도하지 않는다',async()=>{
  const {client,events,travel}=setup();
  client.command=async()=>{throw new ApiError('FP','insufficient',409);};
  await assert.rejects(travel.move(tile(1)),{code:'FP'});
  assert.deepEqual(events,[]);
});

test('이동 직후 조우하면 정상 응답과 버전 충돌 복구 모두에서 다음 칸으로 진행하지 않는다', async () => {
  for (const conflict of [false, true]) {
    const {client, events, travel} = setup();
    const battle = {id:'encounter', version:0};
    const arrived = {
      ...client.state, battle,
      me:{...client.state.me, position:tile(1), fp:1, version:6, battleId:battle.id},
    };
    client.command = async (_, {position}) => {
      events.push(position.column);
      if (conflict) {
        client.snapshot = arrived;
        throw new ApiError('STALE_STATE', 'stale', 409);
      }
      client.state = arrived;
    };

    assert.equal(await travel.move(tile(1)), null);
    assert.equal(await travel.move(tile(2)), null);
    assert.equal(client.state, arrived);
    assert.deepEqual(events, conflict ? [1, '/v1/game/state'] : [1]);
  }
});

test('이동 버전 충돌은 서버 위치에서 아직 이동하지 않은 한 칸만 재시도한다',async()=>{
  for (const column of [0,1,4]) {
    const {client,travel,events}=setup();
    const command=client.command;
    client.snapshot={...client.state,me:{...client.state.me,version:6,position:tile(column)}};
    client.command=async()=>{throw new ApiError('STALE_STATE','stale',409);};
    if(column===4){
      await assert.rejects(travel.move(tile(1)),{key:'field.travelPositionChanged'});
      assert.deepEqual(client.state.me.position,tile(4));
      assert.deepEqual(events,['/v1/game/state']);
      continue;
    }
    const result=await travel.move(tile(1));
    assert.deepEqual(client.state.me.position,tile(column));
    assert.deepEqual(events,['/v1/game/state']);
    if (column===0) {
      assert.equal(result,false);
      client.command=command;
      assert.deepEqual((await travel.move(tile(1))).me.position,tile(1));
    } else {
      assert.equal(result,client.state);
    }
  }
});

test('버전이 그대로거나 충돌이 반복되면 마지막 서버 상태에서 중단한다',async()=>{
  for (const changed of [true,false]) {
    const {client,travel}=setup();
    client.command=async()=>{throw new ApiError('STALE_STATE','stale',409);};
    for (let i=1;i<=3;i++) {
      client.snapshot={...client.state,me:{...client.state.me,version:changed?5+i:5}};
      if(changed&&i<3) {
        assert.equal(await travel.move(tile(1)),false);
      } else {
        await assert.rejects(travel.move(tile(1)),{key:'field.moveConflict'});
        assert.equal(client.state,client.snapshot);
        break;
      }
    }
  }
});

test('재접속 대기 만료는 수동 정지와 구별해 사유를 알린다',async t=>{
  const {connection,travel}=setup();
  connection.online=false;
  let now=0;
  t.mock.method(Date,'now',()=>{now+=120000;return now;});
  await assert.rejects(travel.sync(),{key:'field.travelTimeout'});
});

test('스토리 이동 중 FP 부족은 현재 잔량으로 안내하고 다른 중단 원인은 보존한다', async () => {
  const {client,travel}=setup();
  client.state.me.fp=0;
  await assert.rejects(travelCheck(),isFieldStepFpError);
  client.state.me.fp=1;
  client.state.me.fieldRest={active:true};
  await assert.rejects(travelCheck(),error=>error.key==='field.stopRestToMove' && !isFieldStepFpError(error));
  client.state.me.fieldRest.active=false;
  await travelCheck();

  function travelCheck() {
    return followFieldRoute([tile(1)],travel,{reportCompletedSteps(){},pauseBetweenSteps(){}});
  }
});

test('같은 칸 재시도 전에 FP를 재검사하고 미확정 이동은 진행률에 넣지 않는다', async () => {
  const {client, travel, events} = setup();
  travel.move = async nextStepPosition => {
    events.push(nextStepPosition.column);
    client.state.me.fp = 0;
    return false;
  };
  await assert.rejects(followFieldRoute([tile(1)], travel, {
    reportCompletedSteps: assert.fail, pauseBetweenSteps: assert.fail,
  }), {key:'app.movementFpError'});
  assert.deepEqual(events, [1]);
});

test('마지막 칸의 표식은 선택을 유지하고 후속 도착 명령을 막는다', async () => {
  const {client, travel, events} = setup();
  client.state.me.storyPrologue = {markerRegion:{mapId:'map', cells:[tile(1)]}};
  const sendFieldCommand = client.command.bind(client);
  client.command = async (...fieldCommandArguments) => {
    await sendFieldCommand(...fieldCommandArguments);
    client.state.me.storyPrologue = {lastMarkerActivation:1};
  };
  const routeCompletionResult = await followFieldRoute([tile(1)], travel, {
    reportCompletedSteps: completedStepCount => events.push({completedStepCount}),
    pauseBetweenSteps: assert.fail,
  });
  assert.deepEqual(events, [1, {completedStepCount:1}]);
  assert.deepEqual(routeCompletionResult, {reachedRouteEnd:false, storyEntryGeneration:3, clearFieldSelection:false});
});


test('이동 중 조우 승리 후에는 현재 맵의 동일한 출구만 다시 선택한다', () => {
  const exit = {...tile(9),id:'gate',target:'forest'};
  const walk = {playerId:'hero',generation:3,mapId:'map',exit,battleId:'fight',position:tile(0)};
  const {client:{state}} = setup();
  state.map.connections = [{...exit}];
  state.me.lastResult = {battleId:'fight',result:'WIN'};
  const restored = () => destinationAfterEncounter(walk,state,'fight');
  assert.equal(restored(),state.map.connections[0]);
  assert.equal(destinationAfterEncounter(null,state,'fight'),null);
  assert.equal(destinationAfterEncounter(walk,state,'other'),null);
  for (const change of [{playerId:'other'},{generation:4},{mapId:'other'}]) {
    assert.equal(destinationAfterEncounter({...walk,...change},state,'fight'),null);
  }
  state.me.lastResult.result='LOSE';
  assert.equal(restored(),null);
  state.me.lastResult.result='WIN';
  state.me.position=tile(2);
  assert.equal(restored(),null);
  state.me.position=tile(0);
  state.map.connections[0].target='other';
  assert.equal(restored(),null);
});

test('조우 승리 후에는 같은 이야기 요청의 대표 목적지만 복원한다', () => {
  const {client:{state}} = setup();
  const destination = {...tile(2),mapId:'map'};
  const story = {requestId:'task',sceneId:'scene',destination};
  const walk = {playerId:'hero',generation:3,mapId:'map',story,battleId:'fight',position:tile(0)};
  state.me.lastResult = {battleId:'fight',result:'WIN'};
  const step = {requestId:'task',sceneId:'scene',status:'WAIT_EVENT',region:{position:destination,cells:[tile(1),tile(2)]}};
  state.me.storyPrologue = step;
  const restored = () => destinationAfterEncounter(walk,state,'fight');
  assert.equal(restored(),destination);
  for (const position of step.region.cells) {
    state.me.position=position;
    assert.equal(destinationAfterEncounter({...walk,position},state,'fight'),null);
  }
  state.me.position=tile(0);
  for (const change of [{requestId:'new'},{sceneId:'next'},{region:{position:{...destination,column:4}}},
    {region:{position:{...destination,mapId:'other'}}},{region:undefined}]) {
    state.me.storyPrologue = {...step,...change};
    assert.equal(restored(),null);
  }
  state.me.storyPrologue = step;
  state.me.lastResult.storySceneId = 'scene';
  assert.equal(restored(),null);
});

test('오픈월드 위치 복구 안내를 같은 캐릭터와 필드에만 표시한다',()=>{
  const {client:{state}} = setup();
  assert.equal(worldRecoveryKey(state),null);
  state.me.openWorldOnly = true;
  const key = worldRecoveryKey(state);
  assert.ok(key);
  assert.equal(worldRecoveryKey({...state, me:{...state.me,version:6}}),key);
  for (const patch of [{generation:4},{epoch:2},{me:{...state.me,id:'other'}},{map:{id:'town'}}])
    assert.notEqual(worldRecoveryKey({...state,...patch}),key);
});

test('길 안내 중 재접속하면 변경·해제된 목적지로 이전 보행을 이어 가지 않는다',async()=>{
  for (const mapId of ['new',null,'town']) {
    const {client,connection,events}=setup();
    client.state.me.worldDestination={mapId:'town',revision:0};
    const travel=fieldTravel(client.state,client,connection,()=>false,0);
    await travel.move(tile(1));
    connection.revision++;
    client.snapshot={...client.state,me:{...client.state.me,worldDestination:{mapId,revision:2}}};
    assert.equal(await travel.sync(),null);
    assert.equal(await travel.move(tile(2)),null);
    assert.deepEqual(events,[1,'/v1/game/state']);
    assert.equal(client.state.me.fp,1);
    assert.deepEqual(client.state.me.worldDestination,{mapId,revision:2});
  }
});

test('조우 결과가 늦게 도착하면 새 목적지에 이전 안내 출구를 다시 선택하지 않는다',()=>{
  const {client:{state}}=setup();
  const exit={...tile(2),id:'gate',target:'town'};
  state.map.connections=[exit];
  state.me.lastResult={battleId:'fight',result:'WIN'};
  state.me.worldDestination={mapId:'town',revision:1};
  const walk={playerId:'hero',generation:3,mapId:'map',battleId:'fight',position:tile(0),exit,routeDestinationRevision:1};
  assert.equal(destinationAfterEncounter(walk,state,'fight'),exit);
  state.me.worldDestination={mapId:'other',revision:2};
  assert.equal(destinationAfterEncounter(walk,state,'fight'),null);
  assert.equal(destinationAfterEncounter({...walk,routeDestinationRevision:undefined},state,'fight'),exit);
});

test('같은 월드 목적지로 재접속해도 확정 위치와 FP만 복구하고 다음 칸은 새 지시를 기다린다',async()=>{
  const {client,connection,events}=setup();
  client.state.me.openWorldOnly=true;
  client.state.me.worldDestination={mapId:'town',revision:1};
  const travel=fieldTravel(client.state,client,connection,()=>false,1);
  const command=client.command;
  client.command=async(path,body)=>{
    await command.call(client,path,body);
    client.snapshot=client.state;
    connection.revision++;
    throw new TypeError('응답 유실 후 재접속');
  };
  assert.equal(await travel.move(tile(1)),null);
  assert.equal(await travel.sync(),null);
  assert.equal(await travel.move(tile(2)),null);
  assert.deepEqual(events,[1,'/v1/game/state']);
  assert.equal(client.state.me.fp,1);
  assert.deepEqual(client.state.me.position,tile(1));
  assert.equal(client.state.me.worldDestination.mapId,'town');
  client.command=command;
  const next=fieldTravel(client.state,client,connection,()=>false,1);
  assert.equal((await next.move(tile(2))).me.fp,0);
});

test('오픈월드에서 FP 소진 후 회복하면 확정 위치 다음 칸부터 요청한다',async()=>{
  const {client,connection,events}=setup();
  Object.assign(client.state.map,{columns:4,rows:2,blocked:[],connections:[]});
  const destination={mapId:'starwell',revision:1};
  Object.assign(client.state.me,{openWorldOnly:true,worldDestination:{...destination},fp:1});
  const progress=[];
  function depart(){
    const {me,map}=client.state;
    const travel=fieldTravel(client.state,client,connection,()=>false,me.worldDestination.revision);
    return followFieldRoute(fieldRoute(me.position,tile(2),map),travel,{
      reportCompletedSteps:count=>progress.push(count),pauseBetweenSteps(){},
    });
  }
  await assert.rejects(depart(),isFieldStepFpError);
  assert.deepEqual(client.state.me.position,tile(1));
  assert.deepEqual(client.state.me.worldDestination,destination);
  assert.equal(client.state.me.fp,0);
  assert.deepEqual(progress,[1]);
  await assert.rejects(depart(),isFieldStepFpError);
  assert.deepEqual(events,[1]);
  client.state.me.fp=1;
  assert.equal((await depart()).reachedRouteEnd,true);
  assert.deepEqual(events,[1,2]);
  assert.equal(client.state.me.fp,0);
});

test('FP 충전으로 중단한 첫 칸을 지불할 수 있을 때만 해당 경고가 해제된다', async () => {
  const {client, travel}=setup();
  client.state.me.fp=0;
  const error=await followFieldRoute([tile(1)],travel,{reportCompletedSteps(){},pauseBetweenSteps(){}}).catch(reason=>reason);
  assert.ok(isFieldStepFpError(error));
  assert.equal(resolvedStepShortage(error,client.state),false);
  client.state.me.fp=1000;
  assert.ok(resolvedStepShortage(error,client.state));
  assert.equal(resolvedStepShortage(new Error('other'),client.state),false);
  assert.deepEqual(client.state.me.position,tile(0));
  client.state.map.id='other';
  assert.equal(resolvedStepShortage(error,client.state),false);
});
