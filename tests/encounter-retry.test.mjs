import {createRequire} from "node:module";
globalThis.require=createRequire(import.meta.url);
globalThis.document={documentElement:{}};
globalThis.localStorage={getItem:()=>null};
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {TextClient} from '../scripts/text-client-core.mjs';

const compiledClientBundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {Client} from './src/client/api';

  export {GAME_API_PATH} from './src/client/gameContract';
`},bundle:true,format:'esm',platform:'node',write:false});
const {Client,GAME_API_PATH}=await import('data:text/javascript;base64,'+
  Buffer.from('import.meta.glob=()=>({});import.meta.env={};'+compiledClientBundle.outputFiles[0].text).toString('base64'));
function createEncounterState(currentStateCursor, currentBattleStatus) {
  return {protocolVersion:2,generation:1,epoch:1,cursor:currentStateCursor,version:currentStateCursor,serverTime:100+currentStateCursor,
    location:{id:currentBattleStatus?'battle':'field'},me:{id:'hero',version:currentStateCursor,fp:currentBattleStatus==='ACTIVE'?399:400},
    battle:currentBattleStatus?{id:'b',turnId:1,status:currentBattleStatus,version:currentStateCursor}:null};
}
function createRetryFixture(usesTextClient, sendsReadyCommand) {
  const encounterTestClient=usesTextClient?new TextClient('http://localhost:1'):new Client();
  encounterTestClient.stopped=false;
  encounterTestClient.onState=()=>{};
  encounterTestClient.state=createEncounterState(1,sendsReadyCommand?'PREPARING':null);
  const originalServerReceipt={state:createEncounterState(2,sendsReadyCommand?'ACTIVE':'PREPARING')};
  const submittedCommandBody=sendsReadyCommand?{action:{type:'READY',battleId:'b',turnId:1}}:{monsterId:'m'};
  const requestedApiPath=sendsReadyCommand?GAME_API_PATH.battleCommands:GAME_API_PATH.reserveEncounter;
  const submittedRequestIds=[];
  let stateReadCount=0;
  encounterTestClient.request=async(requestedApiUrl,submittedRequestData)=>{
    if(requestedApiUrl===requestedApiPath){
      submittedRequestIds.push(submittedRequestData.requestId);
      if(submittedRequestIds.length===1)throw new TypeError('lost');
      return originalServerReceipt;
    }
    assert.equal(requestedApiUrl,'/v1/game/state');
    stateReadCount++;
    return createEncounterState(3,null);
  };
  return {encounterTestClient,originalServerReceipt,submittedRequestIds,stateReadCount:()=>stateReadCount,sendEncounterCommand:()=>encounterTestClient.command(requestedApiPath,submittedCommandBody)};
}
for(const usesTextClient of [false,true])for(const sendsReadyCommand of [false,true]){
  test((usesTextClient?'텍스트':'웹')+(sendsReadyCommand?' READY 뒤 전투 종료':' 예약 뒤 만료')+'는 첫 영수증을 유지하고 필드로 복귀한다', async()=>{
    const {encounterTestClient,originalServerReceipt,submittedRequestIds,stateReadCount,sendEncounterCommand}=createRetryFixture(usesTextClient,sendsReadyCommand);
    const originalCommandReceipt=structuredClone(originalServerReceipt);
    await sendEncounterCommand();
    assert.deepEqual(originalServerReceipt,originalCommandReceipt);
    assert.equal(encounterTestClient.state.battle,null);
    assert.equal(encounterTestClient.state.cursor,3);
    assert.equal(stateReadCount(),1);
    assert.equal(submittedRequestIds.length,2);
    assert.equal(submittedRequestIds[0],submittedRequestIds[1]);
  });
}
test('텍스트는 영수증 확인 뒤 상태 읽기가 실패해도 retry에서 쓰기를 반복하지 않는다',async()=>{
  const {encounterTestClient,sendEncounterCommand,submittedRequestIds}=createRetryFixture(true,true);
  const originalApiRequest=encounterTestClient.request;
  encounterTestClient.request=(requestedApiUrl,submittedRequestData)=>{if(!submittedRequestData)throw new Error('read failure');return originalApiRequest(requestedApiUrl,submittedRequestData);};
  await assert.rejects(sendEncounterCommand(),/retry/);
  encounterTestClient.request=originalApiRequest;
  await encounterTestClient.execute('retry');
  assert.equal(submittedRequestIds.length,2);
  assert.equal(encounterTestClient.pendingCommandRequest,null);
  assert.equal(encounterTestClient.state.battle,null);
});
test('웹은 조회 중 도착한 새 상태나 바뀐 연결을 덮지 않는다',async()=>{
  for(const connectionWasReplaced of [true,false]){
    const {encounterTestClient,sendEncounterCommand}=createRetryFixture(false,false);
    const originalApiRequest=encounterTestClient.request;
    encounterTestClient.request=async(requestedApiUrl,submittedRequestData)=>{
      if(!submittedRequestData){
        if(connectionWasReplaced)encounterTestClient.connectionAttempt++;
        encounterTestClient.accept(createEncounterState(4,null));
      }
      return originalApiRequest(requestedApiUrl,submittedRequestData);
    };
    await assert.rejects(sendEncounterCommand());
    assert.equal(encounterTestClient.state.cursor,4);
  }
});
test('웹은 첫 응답 유실 당시 연결이 교체되면 다시 쓰지 않는다',async()=>{
  const {encounterTestClient,sendEncounterCommand,submittedRequestIds}=createRetryFixture(false,true);
  const originalApiRequest=encounterTestClient.request;
  encounterTestClient.request=(requestedApiUrl,submittedRequestData)=>{encounterTestClient.connectionAttempt++;return originalApiRequest(requestedApiUrl,submittedRequestData);};
  await assert.rejects(sendEncounterCommand());
  assert.equal(submittedRequestIds.length,1);
});
