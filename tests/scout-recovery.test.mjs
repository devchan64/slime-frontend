import {createRequire} from "node:module";
globalThis.require=createRequire(import.meta.url);
globalThis.document={documentElement:{}};
globalThis.localStorage={getItem:()=>null};
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {TextClient} from '../scripts/text-client-core.mjs';

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {Client} from './src/client/api';
  export {ApiError} from './src/client/response';
  export {GAME_API_PATH} from './src/client/gameContract';
`},bundle:true,format:'esm',platform:'node',write:false});
const {Client,ApiError,GAME_API_PATH}=await import('data:text/javascript;base64,'+
  Buffer.from('import.meta.glob=()=>({});import.meta.env={};'+bundle.outputFiles[0].text).toString('base64'));

const target={monsterId:'slime'};
function snapshot(cursor=2,version=1,serverTime=110){
  return {protocolVersion:2,generation:1,epoch:1,cursor,version,serverTime,
    location:{id:'map:meadow'},map:{id:'meadow',name:'초원'},
    me:{id:'player',name:'여행자',mode:'FIELD',position:{column:1,row:2},version:cursor,fp:401-cursor},
    monsters:[{id:target.monsterId,state:'AVAILABLE',position:{column:version,row:2}}]};
}
function receipt(){
  return {state:snapshot(),scouting:{...target,mapId:'meadow',succeeded:true,observedAt:110,
    expiresAt:170,fpCost:1,countBand:{minimumCount:1,maximumCount:1}}};
}
function setup(text){
  const client=text?new TextClient('http://localhost:1'):new Client();
  client.stopped=false;
  client.onState=()=>{};
  client.state=snapshot(1,1,100);
  const calls=[];
  client.request=async(path,body)=>{
    calls.push({path,body});
    return respond(body);
  };
  let respond;
  const scout=()=>text?client.execute('scout slime'):client.command(GAME_API_PATH.scout,target);
  return {client,calls,scout,reply:handler=>{respond=handler;}};
}

for(const text of [false,true]){
  const label=text?'텍스트':'GUI';
  for(const change of ['field','time','hp','gone','epoch','expired']){
    test(label+' 지연된 정찰 영수증과 최신 상태 '+change,async()=>{
      const {client,calls,reply,scout}=setup(text);
      const current=snapshot();
      if(change==='field')current.version++;
      if(change==='time')current.serverTime++;
      if(change==='hp'){current.me.version++;current.me.hp=12;current.cursor++;}
      if(change==='gone'){current.version++;current.monsters=[];}
      if(change==='epoch')current.epoch++;
      if(change==='expired')current.serverTime=171;
      reply(()=>{client.accept(current);return receipt();});
      const result=await scout();
      assert.equal(client.state,current);
      assert.equal(calls.length,1);
      if(text)assert.equal(result.includes('정찰 당시'),!['gone','epoch','expired'].includes(change));
    });
  }
  for(const change of ['time','field']){
    test(label+' 인공 경계에서 같은 순번의 낮은 결제 버전은 재조회 '+change,async()=>{
      const {client,calls,reply,scout}=setup(text);
      const crossed=snapshot(2,change==='field'?2:1,change==='time'?111:110);
      crossed.me.version=1;crossed.me.fp=400;
      const combined=snapshot(2,2,112);
      reply(body=>{
        if(!body)return combined;
        client.accept(crossed);
        return receipt();
      });
      await scout();
      assert.equal(client.state,combined);
      assert.equal(calls.filter(c=>c.body).length,1);
      assert.equal(calls.length,2);
    });
  }
  test(label+' 계정 전환 후 기존 영수증을 적용하지 않는다',async()=>{
    const {client,reply,scout}=setup(text);
    const next=snapshot();next.generation++;next.me.id='other';
    reply(()=>{client.state=next;return receipt();});
    await assert.rejects(scout());
    assert.equal(client.state,next);
  });
}

test('텍스트 확인된 정찰 영수증 이후 retry는 상태만 조회한다',async()=>{
  const {client,calls,reply,scout}=setup(true);
  reply(body=>{
    if(!body)throw new TypeError('offline');
    const crossed=snapshot(2,2);crossed.me.version=1;crossed.me.fp=400;
    client.accept(crossed);
    return receipt();
  });
  await assert.rejects(scout(),/retry/);
  reply(()=>snapshot(2,2,111));
  await client.execute('retry');
  assert.equal(calls.filter(c=>c.body).length,1);
  assert.equal(client.state.me.fp,399);
});

test('GUI 전송 오류는 조회만 하고 사용자가 명시적으로 재정찰한다',async()=>{
  const {client,calls,reply,scout}=setup(false);
  reply(body=>{if(body)throw new TypeError('lost');return snapshot();});
  await assert.rejects(scout(),/field.scoutUncertain/);
  assert.equal(client.state.me.fp,399);
  assert.equal(calls.length,2);
  reply(()=>({...receipt(),state:snapshot(3)}));
  await scout();
  assert.notEqual(calls[0].body.requestId,calls[2].body.requestId);
  assert.equal(client.state.me.fp,398);
});

for (const code of ['STALE_STATE','SCOUTING_OUT_OF_RANGE']) test('GUI 같은 플레이어 버전에서 정찰 거절 후 상태만 갱신 '+code,async()=>{
  const {client,calls,reply,scout}=setup(false);
  reply(body=>{
    if(!body)return snapshot(2,2);
    client.accept(snapshot(1,2));
    throw new ApiError(code,'409',409);
  });
  await assert.rejects(scout());
  assert.equal(calls.length,2);
  assert.equal(client.state.me.fp,399);
});

for(const useTextClient of [false,true]){
  test((useTextClient?'텍스트':'GUI')+' 같은 캐릭터 재로그인 뒤 이전 정찰은 새 상태를 덮지 않는다',async()=>{
    const {client:currentGameClient,reply:provideScoutResponse,scout:sendScoutCommand,calls:recordedScoutCalls}=setup(useTextClient);
    const reconnectedPlayerState=snapshot(3);
    reconnectedPlayerState.generation++;
    provideScoutResponse(()=>{
      currentGameClient.accept(reconnectedPlayerState);
      return receipt();
    });
    await assert.rejects(sendScoutCommand());
    assert.equal(currentGameClient.state,reconnectedPlayerState);
    assert.equal(recordedScoutCalls.length,1);
  });
}

test('일반 명령의 연결 오류는 기존 요청 ID와 버전으로 한 번 재전송한다',async()=>{
  const {client:currentGameClient,reply:provideCommandResponse,calls:recordedCommandCalls}=setup(false);
  provideCommandResponse(()=>{
    if(recordedCommandCalls.length===1)throw new TypeError('offline');
    return {state:snapshot()};
  });
  await currentGameClient.command(GAME_API_PATH.researchReport);
  assert.equal(recordedCommandCalls.length,2);
  assert.ok(recordedCommandCalls[0].body.requestId);
  assert.deepEqual(recordedCommandCalls[0].body,recordedCommandCalls[1].body);
});
