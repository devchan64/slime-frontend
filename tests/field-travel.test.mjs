import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles} = await build({stdin:{contents:
  "export * from './src/ui/fieldTravel'; export * from './src/client/response';",
  resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {fieldTravel,ApiError} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const tile = column => ({column,row:1});
function setup() {
  const connection = {revision:0,online:true,ready:true};
  const events = [];
  const client = {
    state:{generation:3,epoch:1,location:{id:'room'},map:{id:'map'},me:{id:'hero',mode:'FIELD',position:tile(0),fp:2}},
    accept(snapshot){this.state=snapshot;},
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
test('중지, 세대 변경, 전투, 예상 밖 위치에서는 재개하지 않는다',async()=>{
  for(const change of [s=>s.generation++,s=>s.epoch++,s=>s.me.id='other',s=>s.me.mode='IN_BATTLE',
    s=>s.me.position=tile(3),s=>s.me.lastFieldInterruption={battleId:'new'},s=>s.map.id='other']){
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
