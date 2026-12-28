import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
const CURRENT_INSTANCE_IDENTIFIER='11111111-1111-4111-8111-111111111111';
function createEquipmentState(currentPlayerVersion=4){return {protocolVersion:2,generation:1,epoch:1,cursor:currentPlayerVersion,me:{id:'player',version:currentPlayerVersion,mode:'FIELD'}};}
function createEquipmentPage(){return {playerVersion:4,serverTime:100,knownEquipmentWeightG:100,nextCursor:null,slots:{},items:[{instanceId:CURRENT_INSTANCE_IDENTIFIER,definitionId:'iron-longsword',definitionVersion:1,stateVersion:7,nameTranslations:{ko:'철 롱소드',en:'Iron Longsword'},description:'롱소드',slot:'main_hand',equippedSlot:null,reserved:false,currentDurability:20,maxDurability:80,weightG:100,statBonus:{attackFlat:1,defenseFlat:0}}]};}
function createEquipmentClient(currentResponseEntries){
 const currentRequestEntries=[];
 const currentTextClient=new TextClient('http://localhost:18080',{fetcher:async(currentRequestUrl,currentRequestOptions)=>{
  currentRequestEntries.push({url:currentRequestUrl,body:currentRequestOptions.body?JSON.parse(currentRequestOptions.body):undefined});
  assert.ok(currentResponseEntries.length);
  const currentResponseRecord=currentResponseEntries.shift();
  if(currentResponseRecord instanceof Error)throw currentResponseRecord;
  return new Response(JSON.stringify(currentResponseRecord));
 }});
 currentTextClient.accept(createEquipmentState());return {currentTextClient,currentRequestEntries};
}
test('장착 영수증 후 상태 조회만 실패하면 명령을 재전송하지 않는다',async()=>{
 const currentReceiptRecord={slot:'main_hand',instanceId:CURRENT_INSTANCE_IDENTIFIER,instanceVersion:8,changed:true,playerVersion:5};
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([createEquipmentPage(),currentReceiptRecord,new TypeError('상태 유실'),new TypeError('상태 유실'),createEquipmentState(5)]);
 assert.match(await currentTextClient.execute('equipment list'),/철 롱소드.*20\/80.*미장착/);
 await assert.rejects(currentTextClient.execute('equipment equip '+CURRENT_INSTANCE_IDENTIFIER),/retry/);
 assert.equal(currentTextClient.state.me.version,4);
 assert.match(await currentTextClient.execute('retry'),/장비 변경 완료/);
 assert.equal(currentTextClient.state.me.version,5);
 assert.equal(currentRequestEntries.filter(currentRequestEntry=>currentRequestEntry.body).length,1);
 assert.equal(currentRequestEntries[1].body.expectedInstanceVersion,7);
});
test('잘못된 영수증은 적용하지 않으며 원래 명령을 재전송한다',async()=>{
 const currentWrongReceipt={slot:'body',instanceId:CURRENT_INSTANCE_IDENTIFIER,instanceVersion:8,changed:true,playerVersion:5};
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([createEquipmentPage(),currentWrongReceipt,currentWrongReceipt,{...currentWrongReceipt,slot:'main_hand'},createEquipmentState(5)]);
 await currentTextClient.execute('equipment list');
 await assert.rejects(currentTextClient.execute('equipment equip '+CURRENT_INSTANCE_IDENTIFIER),/retry/);
 await currentTextClient.execute('retry');
 assert.deepEqual(currentRequestEntries[1],currentRequestEntries[2]);
 assert.deepEqual(currentRequestEntries[2],currentRequestEntries[3]);
});
test('슬롯 해제는 개체와 개체 버전을 null로 전송한다',async()=>{
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([createEquipmentPage(),{slot:'main_hand',instanceId:null,instanceVersion:null,changed:false,playerVersion:4},createEquipmentState()]);
 const currentSlotListing=await currentTextClient.execute('equipment list');
 assert.match(currentSlotListing,/장착 슬롯: main_hand=없음, body=없음, accessory_1=없음, accessory_2=없음, accessory_3=없음, accessory_4=없음$/);
 await assert.rejects(currentTextClient.execute('equipment unequip off_hand'),/슬롯/);
 assert.equal(currentRequestEntries.length,1);
 await currentTextClient.execute('equipment unequip main_hand');
 assert.equal(currentRequestEntries[1].body.instanceId,null);
 assert.equal(currentRequestEntries[1].body.expectedInstanceVersion,null);
});
test('이전 보조 손 장비는 조회만 허용하고 장착 요청을 보내지 않는다',async()=>{
 const previousInventoryPage=createEquipmentPage();
 Object.assign(previousInventoryPage.items[0],{slot:'off_hand',definitionId:'legacy-item',nameTranslations:{ko:'이전 장비',en:'Legacy item'}});
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([previousInventoryPage]);
 assert.match(await currentTextClient.execute('equipment list'),/이전 장비/);
 await assert.rejects(currentTextClient.execute('equipment equip '+CURRENT_INSTANCE_IDENTIFIER),/슬롯/);
 assert.equal(currentRequestEntries.length,1);
});
test('이전 버전 목록과 예약 중 장비는 장착하지 않는다',async()=>{
 const currentReservedPage=createEquipmentPage();currentReservedPage.items[0].reserved=true;
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([currentReservedPage]);
 await currentTextClient.execute('equipment list');
 await assert.rejects(currentTextClient.execute('equipment equip '+CURRENT_INSTANCE_IDENTIFIER),/예약/);
 currentTextClient.accept(createEquipmentState(5));
 await assert.rejects(currentTextClient.execute('equipment unequip main_hand'),/먼저 조회/);
 assert.equal(currentRequestEntries.length,1);
});

test('장비 이력은 소유자·페이지 범위와 다음 버전을 검증한다',async()=>{
 const currentHistorySnapshot={ownerPlayerId:'player',stateVersion:3,currentDurability:70,maxDurability:72,equippedSlot:null,reserved:false};
 const currentHistoryPage={instanceId:CURRENT_INSTANCE_IDENTIFIER,nextBefore:3,items:[{recordId:'record',kind:'REPAIRED',sourceId:'repair-contract',before:{...currentHistorySnapshot,stateVersion:2,currentDurability:20,maxDurability:80},after:currentHistorySnapshot,createdAt:100}]};
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([currentHistoryPage]);
 assert.match(await currentTextClient.execute('equipment history '+CURRENT_INSTANCE_IDENTIFIER+' 4'),/수리 완료.*20\/80 → 70\/72\n다음 이전버전: 3/);
 assert.ok(currentRequestEntries[0].url.endsWith('/history?before=4'));
 for(const currentInvalidPage of [{...currentHistoryPage,nextBefore:2},{...currentHistoryPage,items:[{...currentHistoryPage.items[0],after:{...currentHistorySnapshot,ownerPlayerId:'other'}}]}]){
  const {currentTextClient:currentInvalidClient}=createEquipmentClient([currentInvalidPage]);
  await assert.rejects(currentInvalidClient.execute('equipment history '+CURRENT_INSTANCE_IDENTIFIER));
 }
 const {currentTextClient:currentWrongPageClient}=createEquipmentClient([currentHistoryPage]);
 await assert.rejects(currentWrongPageClient.execute('equipment history '+CURRENT_INSTANCE_IDENTIFIER+' 3'),/범위/);
});
test('장비 이력의 잘못된 개체와 페이지 인수는 요청하지 않는다',async()=>{
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([]);
 for(const currentCommandText of ['equipment history','equipment history ../other','equipment history '+CURRENT_INSTANCE_IDENTIFIER+' 0','equipment history '+CURRENT_INSTANCE_IDENTIFIER+' 1.5','equipment history '+CURRENT_INSTANCE_IDENTIFIER+' 9007199254740992'])await assert.rejects(currentTextClient.execute(currentCommandText));
 assert.equal(currentRequestEntries.length,0);
});

test('텍스트 장비 조회에 서버 중량 AP와 과중량 안내를 표시한다',async()=>{
 const currentInventoryPage=createEquipmentPage();
 const currentApSummary={policyVersion:1,totalWeightG:40000,baseMaxAp:4,penaltyAp:4,effectiveMaxAp:0};
 Object.assign(currentInventoryPage,{actionPoints:currentApSummary,equipActionPoints:{[CURRENT_INSTANCE_IDENTIFIER]:currentApSummary},unequipActionPoints:{}});
 const {currentTextClient}=createEquipmentClient([currentInventoryPage]);
 const currentOutputText=await currentTextClient.execute('equipment list');
 assert.match(currentOutputText,/장착 40000 g.*최종 최대 AP 0/);
 assert.match(currentOutputText,/전투 전에 장비를 가볍게/);
 assert.match(currentOutputText,/장착 미리보기.*최대 AP 0/);
});

test('서버의 장비 상태 응답은 요청과 플레이어가 일치할 때만 확정하고 상태 조회를 이어 간다',async()=>{
  for(const currentResponseCase of ['valid','request','player','generation','version','rejected']){
    const {currentTextClient}=createEquipmentClient([]);
    const recordedEquipmentRequests=[];
    currentTextClient.request=async(currentRequestPath,currentRequestBody)=>{
      recordedEquipmentRequests.push(currentRequestPath);
      if(currentRequestPath==='/v1/game/equipment')return createEquipmentPage();
      if(currentRequestPath==='/v1/game/state')return createEquipmentState(5);
      const receivedPlayerState=createEquipmentState(5);
      if(currentResponseCase==='player')receivedPlayerState.me.id='other';
      if(currentResponseCase==='generation')receivedPlayerState.generation++;
      return {ok:currentResponseCase!=='rejected',requestId:currentResponseCase==='request'?'other':currentRequestBody.requestId,
        version:currentResponseCase==='version'?6:5,cursor:5,state:receivedPlayerState};
    };
    await currentTextClient.execute('equipment list');
    const currentChangeRequest=currentTextClient.execute('equipment equip '+CURRENT_INSTANCE_IDENTIFIER);
    if(currentResponseCase==='valid'){
      await currentChangeRequest;
      assert.deepEqual(recordedEquipmentRequests,['/v1/game/equipment','/v1/game/equipment/loadout','/v1/game/state']);
      assert.equal(currentTextClient.state.me.version,5);
    }else{
      await assert.rejects(currentChangeRequest,/retry/);
      assert.equal(currentTextClient.state.me.version,4);
      assert.equal(recordedEquipmentRequests.includes('/v1/game/state'),false);
    }
  }
});

test('도구를 사용자가 고른 네 번째 액세서리 칸에 장착한다',async()=>{
 const page=createEquipmentPage();
 page.items[0].slot='tool';
 const receipt={slot:'accessory_4',instanceId:CURRENT_INSTANCE_IDENTIFIER,instanceVersion:8,changed:true,playerVersion:5};
 const {currentTextClient,currentRequestEntries}=createEquipmentClient([page,receipt,createEquipmentState(5)]);
 await currentTextClient.execute('equipment list');
 await currentTextClient.execute('equipment equip '+CURRENT_INSTANCE_IDENTIFIER+' accessory_4');
 assert.equal(currentRequestEntries[1].body.slot,'accessory_4');
});
