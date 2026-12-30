import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
import {formatParcelListing} from '../scripts/text-parcel-commands.mjs';
const CURRENT_PARCEL_IDENTIFIER='11111111-1111-4111-8111-111111111111';
function createParcelState(){return {protocolVersion:2,generation:1,epoch:1,cursor:1,me:{id:'player',version:4,mode:'FIELD',position:{column:2,row:3}},map:{buildings:[{facilityId:'iseulon-guild',facilityKind:'guild',entrance:{column:2,row:3}}]}};}
function createParcelReceipt(){return {parcelId:CURRENT_PARCEL_IDENTIFIER,playerId:'player',facilityId:'iseulon-guild',claimedAt:120,attachments:[{kind:'money',amountP:7}]};}
function createParcelClient(currentResponseEntries){
 const currentRequestEntries=[];
 const currentTextClient=new TextClient('http://localhost:18080',{fetcher:async(currentRequestUrl,currentRequestOptions)=>{
  currentRequestEntries.push({url:currentRequestUrl,body:currentRequestOptions.body?JSON.parse(currentRequestOptions.body):undefined});
  assert.ok(currentResponseEntries.length,'예상하지 않은 요청');
  const currentResponseRecord=currentResponseEntries.shift();
  if(currentResponseRecord instanceof Error)throw currentResponseRecord;
  return new Response(JSON.stringify(currentResponseRecord));
 }});
 currentTextClient.accept(createParcelState());
 return {currentTextClient,currentRequestEntries};
}
test('소포 첨부와 만료를 표시하고 목록 커서를 전송한다',async()=>{
 const currentListingRecord={playerVersion:4,serverTime:100,nextCursor:null,entries:[{parcelId:CURRENT_PARCEL_IDENTIFIER,sentAt:90,expiresAt:200,attachmentNames:[null,{ko:'기본 의상',en:'Default outfit'},{ko:'단백질 젤리',en:'Protein jelly'}],attachments:[{kind:'money',amountP:7},{kind:'costume',costumeId:'default'},{kind:'item',category:'material',itemId:'protein-jelly',quantity:2}]}]};
 const {currentTextClient,currentRequestEntries}=createParcelClient([currentListingRecord]);
 const previousParcelIdentifier='00000000-1111-4111-8111-111111111111';
 assert.match(await currentTextClient.execute('rewards parcels list '+previousParcelIdentifier),/7P.*코스튬 기본 의상.*단백질 젤리 × 2.*만료/);
 assert.ok(currentRequestEntries[0].url.endsWith('?includeNames=true&after='+previousParcelIdentifier));
 assert.match(formatParcelListing(currentListingRecord,'en'),/Default outfit.*Protein jelly/);
 for(const currentAttachmentNames of [[],[null,null,null],[null,{ko:'기본 의상'}, {ko:'젤리',en:'Jelly'}]])assert.throws(()=>formatParcelListing({...currentListingRecord,entries:[{...currentListingRecord.entries[0],attachmentNames:currentAttachmentNames}]},'ko'));
 for(const currentInvalidPatch of [{serverTime:200},{nextCursor:CURRENT_PARCEL_IDENTIFIER},{entries:[...currentListingRecord.entries,...currentListingRecord.entries]}])assert.throws(()=>formatParcelListing({...currentListingRecord,...currentInvalidPatch}));
});
test('응답 유실과 잘못된 영수증은 같은 소포·버전으로 retry한다',async()=>{
 const {currentTextClient,currentRequestEntries}=createParcelClient([new TypeError('응답 유실'),{state:createParcelState(),receipt:{...createParcelReceipt(),playerId:'other'}},{state:{...createParcelState(),cursor:2},receipt:createParcelReceipt()}]);
 await assert.rejects(()=>currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER),/retry/);
 assert.ok(currentTextClient.pendingCommandRequest);
 assert.equal(currentTextClient.state.cursor,1);
 assert.match(await currentTextClient.execute('retry'),/수령 완료.*7P/);
 assert.deepEqual(currentRequestEntries.map(currentRequestEntry=>currentRequestEntry.body),Array(3).fill({expectedVersion:4}));
 assert.equal(new Set(currentRequestEntries.map(currentRequestEntry=>currentRequestEntry.url)).size,1);
 assert.equal(currentTextClient.pendingCommandRequest,null);
});
test('잘못된 계정 보관함 명령과 소포 ID는 요청 전에 거절한다',async()=>{
 const {currentTextClient,currentRequestEntries}=createParcelClient([]);
 for(const currentInvalidCommand of ['parcels claim iseulon-guild','parcels list ../guild','rewards parcels claim invalid','parcels send iseulon-guild'])await assert.rejects(()=>currentTextClient.execute(currentInvalidCommand));
 assert.equal(currentRequestEntries.length,0);
});

test('확인한 소포와 다른 금액·수량·종류·누락 영수증을 거절한다',async()=>{
 const {validateParcelReceipt}=await import('../src/client/parcel-validation.mjs');
 const currentExpectedAttachments=[{kind:'money',amountP:7},{kind:'item',category:'material',itemId:'protein-jelly',quantity:2}];
 const currentReceiptRecord={...createParcelReceipt(),attachments:currentExpectedAttachments};
 assert.equal(validateParcelReceipt({...currentReceiptRecord,attachments:[...currentExpectedAttachments].reverse()},CURRENT_PARCEL_IDENTIFIER,'player',currentExpectedAttachments).parcelId,CURRENT_PARCEL_IDENTIFIER);
 for(const currentChangedAttachments of [
  [{kind:'money',amountP:8},currentExpectedAttachments[1]],
  [currentExpectedAttachments[0],{...currentExpectedAttachments[1],quantity:3}],
  [currentExpectedAttachments[0],{...currentExpectedAttachments[1],category:'consumable'}],
  [currentExpectedAttachments[0]],
 ])assert.throws(()=>validateParcelReceipt({...currentReceiptRecord,attachments:currentChangedAttachments},CURRENT_PARCEL_IDENTIFIER,'player',currentExpectedAttachments));
});

test('조회한 첨부물은 수령 응답 검증과 재시도에 고정한다',async()=>{
 const currentListingRecord={playerVersion:4,serverTime:100,nextCursor:null,entries:[{parcelId:CURRENT_PARCEL_IDENTIFIER,sentAt:90,expiresAt:200,attachmentNames:[null],attachments:[{kind:'money',amountP:7}]}]};
 const currentWrongReceipt={state:{...createParcelState(),cursor:2},receipt:{...createParcelReceipt(),attachments:[{kind:'money',amountP:70}]}};
 const {currentTextClient,currentRequestEntries}=createParcelClient([currentListingRecord,currentWrongReceipt,currentWrongReceipt,{state:{...createParcelState(),cursor:2},receipt:createParcelReceipt()}]);
 await currentTextClient.execute('rewards parcels list');
 await assert.rejects(()=>currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER),/retry/);
 assert.equal(currentTextClient.state.cursor,1);
 assert.ok(currentTextClient.pendingCommandRequest);
 assert.match(await currentTextClient.execute('retry'),/수령 완료.*7P/);
 assert.deepEqual(currentRequestEntries.slice(1).map(currentRequestEntry=>currentRequestEntry.body),Array(3).fill({expectedVersion:4}));
});

test('조회 도중 세션이 바뀌면 이전 소포 목록을 표시하거나 캐시하지 않는다',async()=>{
 let completeListingResponse;
 const currentTextClient=new TextClient('http://localhost:18080',{fetcher:()=>new Promise(currentResolveCallback=>{completeListingResponse=currentResolveCallback;})});
 currentTextClient.accept(createParcelState());
 const currentPendingListing=currentTextClient.execute('rewards parcels list');
 currentTextClient.accept({...createParcelState(),generation:2});
 completeListingResponse(new Response(JSON.stringify({playerVersion:4,serverTime:100,nextCursor:null,entries:[]})));
 await assert.rejects(()=>currentPendingListing,/세션/);
 assert.equal(currentTextClient.parcelListingReceiptContext,null);
});


test('다음 페이지 조회 후에도 앞 페이지 소포의 첨부물을 대조한다',async()=>{
 const currentNextParcelIdentifier='22222222-2222-4222-8222-222222222222';
 const currentFirstListing={playerVersion:4,serverTime:100,nextCursor:CURRENT_PARCEL_IDENTIFIER,entries:[{parcelId:CURRENT_PARCEL_IDENTIFIER,sentAt:90,expiresAt:200,attachmentNames:[null],attachments:[{kind:'money',amountP:7}]}]};
 currentFirstListing.entries.unshift(...Array.from({length:99},(currentUnusedValue,currentParcelIndex)=>({...currentFirstListing.entries[0],parcelId:String(currentParcelIndex+3).padStart(8,'0')+'-1111-4111-8111-111111111111'})));
 const currentSecondListing={...currentFirstListing,nextCursor:null,entries:[{...currentFirstListing.entries[0],parcelId:currentNextParcelIdentifier}]};
 const currentWrongReceipt={state:{...createParcelState(),cursor:2},receipt:{...createParcelReceipt(),attachments:[{kind:'money',amountP:70}]}};
 const {currentTextClient}=createParcelClient([currentFirstListing,currentSecondListing,currentWrongReceipt,currentWrongReceipt,{state:{...createParcelState(),cursor:2},receipt:createParcelReceipt()}]);
 await currentTextClient.execute('rewards parcels list');
 await currentTextClient.execute('rewards parcels list '+CURRENT_PARCEL_IDENTIFIER);
 await assert.rejects(()=>currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER),/retry/);
 assert.equal(currentTextClient.state.cursor,1);
 assert.match(await currentTextClient.execute('retry'),/수령 완료.*7P/);
});

test('목록을 처음부터 다시 조회하면 이전 페이지 검증 기준을 비운다',async()=>{
 const currentFirstListing={playerVersion:4,serverTime:100,nextCursor:CURRENT_PARCEL_IDENTIFIER,entries:[{parcelId:CURRENT_PARCEL_IDENTIFIER,sentAt:90,expiresAt:200,attachmentNames:[null],attachments:[{kind:'money',amountP:7}]}]};
 currentFirstListing.entries.unshift(...Array.from({length:99},(currentUnusedValue,currentParcelIndex)=>({...currentFirstListing.entries[0],parcelId:String(currentParcelIndex+3).padStart(8,'0')+'-1111-4111-8111-111111111111'})));
 const {currentTextClient}=createParcelClient([currentFirstListing,{...currentFirstListing,nextCursor:null,entries:[]}]);
 await currentTextClient.execute('rewards parcels list');
 await currentTextClient.execute('rewards parcels list');
 assert.deepEqual(currentTextClient.parcelListingReceiptContext.entries,[]);
});


test('계정 소포는 메뉴·전투·길드 밖에서도 동일 API로 조회한다',async()=>{
 for(const currentPlayerMode of ['MENU','FIELD','IN_BATTLE']){
  const {currentTextClient,currentRequestEntries}=createParcelClient([{playerVersion:4,serverTime:100,nextCursor:null,entries:[]}]);
  currentTextClient.state.me.mode=currentPlayerMode;currentTextClient.state.map.buildings=[];
  assert.equal(await currentTextClient.execute('rewards parcels list'),'수령 가능한 소포가 없습니다.');
  assert.equal(currentRequestEntries[0].url,'http://localhost:18080/v2/accounts/me/parcels?includeNames=true');
 }
});

test('코스튬 이름이 없는 계정 소포는 디자인 ID를 표시하고 잘못된 이름과 ID는 거절한다', () => {
  const currentCostumeParcel = {parcelId:CURRENT_PARCEL_IDENTIFIER,sentAt:90,expiresAt:200,
    attachmentNames:[null],attachments:[{kind:'costume',costumeId:'night-sky'}]};
  const formatCostumeParcel = currentEntryPatch => formatParcelListing({
    playerVersion:4,serverTime:100,nextCursor:null,entries:[{...currentCostumeParcel,...currentEntryPatch}],
  },'ko');
  assert.match(formatCostumeParcel({}), /코스튬 night-sky/);
  assert.throws(()=>formatCostumeParcel({attachmentNames:[{ko:'밤',en:''}]}));
  assert.throws(()=>formatCostumeParcel({parcelId:[CURRENT_PARCEL_IDENTIFIER]}));
  assert.doesNotMatch(formatCostumeParcel({attachmentNames:[{ko:'밤\u001b[2J\n하늘',en:'Night'}]}), /[\u001b\n]/);
});

function createMoneyParcelPage(currentMoneyAmount) {
  return {playerVersion:4,serverTime:100,nextCursor:null,entries:[{
    parcelId:CURRENT_PARCEL_IDENTIFIER,sentAt:90,expiresAt:200,attachmentNames:[null],
    attachments:[{kind:'money',amountP:currentMoneyAmount}],
  }]};
}

test('소포 재조회가 실패해도 직전 목록과 다른 지급액을 성공으로 처리하지 않는다', async () => {
  const wrongClaimResponse = {state:createParcelState(),receipt:createParcelReceipt()};
  const {currentTextClient} = createParcelClient([createMoneyParcelPage(70),new Error('조회 실패'),wrongClaimResponse,wrongClaimResponse]);
  await currentTextClient.execute('rewards parcels list');
  await assert.rejects(currentTextClient.execute('rewards parcels list'),/조회 실패/);
  await assert.rejects(currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER),/retry/);
});

test('늦은 소포 목록은 최신 조회의 첨부물 기준을 덮어쓰지 않는다', async () => {
  const {currentTextClient} = createParcelClient([]);
  const pendingListingResolvers = [];
  currentTextClient.request = () => new Promise(resolveListingRequest => pendingListingResolvers.push(resolveListingRequest));
  const firstListingRequest = currentTextClient.execute('rewards parcels list');
  const secondListingRequest = currentTextClient.execute('rewards parcels list');
  pendingListingResolvers[1](createMoneyParcelPage(70));
  await secondListingRequest;
  pendingListingResolvers[0](createMoneyParcelPage(7));
  await assert.rejects(firstListingRequest, /최근/);
  currentTextClient.request = async () => ({state:createParcelState(),receipt:createParcelReceipt()});
  await assert.rejects(currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER),/retry/);
});

test('소포 다음 페이지는 기준 ID를 제외하고 발송 시각과 같은 시각의 ID 순서를 지킨다', async () => {
  const firstParcelPage = createMoneyParcelPage(7);
  firstParcelPage.entries.unshift(...Array.from({length:99}, (unusedEntryValue,currentParcelIndex) => ({
    ...firstParcelPage.entries[0],parcelId:String(currentParcelIndex).padStart(8,'0')+'-1111-4111-8111-111111111111',
  })));
  firstParcelPage.nextCursor = CURRENT_PARCEL_IDENTIFIER;
  const earlierParcelRecord = {...firstParcelPage.entries[0],parcelId:'22222222-2222-4222-8222-222222222222',sentAt:80};
  const currentNextPage = {...createMoneyParcelPage(7),entries:[earlierParcelRecord]};
  const {currentTextClient} = createParcelClient([firstParcelPage,currentNextPage,createMoneyParcelPage(7)]);
  await currentTextClient.execute('rewards parcels list');
  await assert.rejects(currentTextClient.execute('rewards parcels list '+CURRENT_PARCEL_IDENTIFIER), /소포/);
  await assert.rejects(currentTextClient.execute('rewards parcels list '+CURRENT_PARCEL_IDENTIFIER), /소포/);
  assert.equal(currentTextClient.parcelListingReceiptContext.entries.length,100);
  assert.throws(()=>formatParcelListing({...currentNextPage,entries:[firstParcelPage.entries[0],earlierParcelRecord]}));
});

test('계정 소포의 수령처·상태 버전과 지급 시각이 유효한 경우에만 상태를 적용한다', async () => {
  const currentAccountReceipt = {...createParcelReceipt(), storage:'ACCOUNT',facilityId:'account-storage'};
  for (const invalidClaimPatch of [
    {receipt:{...currentAccountReceipt,storage:'other'}},
    {receipt:{...currentAccountReceipt,facilityId:'other'}},
    {receipt:{...currentAccountReceipt,claimedAt:Number.MAX_VALUE}},
    {state:{...createParcelState(),me:{...createParcelState().me,version:3}}},
    {ok:false},
  ]) {
    const invalidParcelResult = {receipt:currentAccountReceipt,state:{...createParcelState(),cursor:2},...invalidClaimPatch};
    const recoveredPlayerState = createParcelState();
    recoveredPlayerState.me.version = 8;
    const {currentTextClient,currentRequestEntries} = createParcelClient([invalidParcelResult,invalidParcelResult,
      {receipt:currentAccountReceipt,state:recoveredPlayerState}]);
    await assert.rejects(currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER), /retry/);
    assert.equal(currentTextClient.state.cursor,1);
    assert.match(await currentTextClient.execute('retry'), /7P/);
    assert.equal(currentTextClient.state.me.version,8);
    assert.deepEqual(currentRequestEntries[2].body, {expectedVersion:4});
  }
});

test('다른 캐릭터가 이미 받은 계정 소포는 한 번만 확인하고 다음 명령을 허용한다', async()=>{
 const previousPlayerReceipt={...createParcelReceipt(),playerId:'previous',storage:'ACCOUNT',facilityId:'account-storage'};
 const {currentTextClient,currentRequestEntries}=createParcelClient([
  {state:createParcelState(),receipt:previousPlayerReceipt},
  {state:createParcelState(),receipt:createParcelReceipt()},
 ]);
 const originalPlayerState=currentTextClient.state;
 await assert.rejects(currentTextClient.execute('rewards parcels claim '+CURRENT_PARCEL_IDENTIFIER),/다른 캐릭터/);
 assert.equal(currentRequestEntries.length,1);
 assert.equal(currentTextClient.state,originalPlayerState);
 assert.equal(currentTextClient.pendingCommandRequest,null);
 await currentTextClient.command('/next');
 assert.equal(currentRequestEntries.length,2);
});

test('시즌 소포는 수령 가능 순번 전체를 확인하고 요청과 순번이 다른 영수증을 거절한다', async()=>{
 const {parcelNumbers,validateParcelListing,validateParcelClaimResult}=await import('../src/client/parcel-validation.mjs');
 const receipt=createParcelReceipt();
 const entry={parcelId:receipt.parcelId,sentAt:1,expiresAt:150,attachments:[...receipt.attachments,...receipt.attachments],
   attachmentStates:['ended','ready']};
 const listing={serverTime:100,playerVersion:4,nextCursor:null,entries:[entry]};
 assert.deepEqual(parcelNumbers(validateParcelListing(listing).entries[0]),[2]);
 assert.match(formatParcelListing(listing),/시즌 지급 종료.*수령 가능/);
 for(const states of [['ready'],['ready','unknown']]){
   assert.throws(()=>validateParcelListing({...listing,entries:[{...entry,attachmentStates:states}]}));
 }
 const requestId='22222222-2222-4222-8222-222222222222';
 const context={playerId:'player',generation:1,parcelId:entry.parcelId,expectedVersion:4,
   requestId,attachmentNumbers:[2],attachments:receipt.attachments};
 const verify=changes=>validateParcelClaimResult({state:createParcelState(),
   receipt:{...receipt,requestId,attachmentNumbers:[2],...changes}},context);
 verify({});
 assert.throws(()=>verify({attachmentNumbers:[1]}));
 assert.throws(()=>verify({requestId:entry.parcelId}));
});
