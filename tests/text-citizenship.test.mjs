import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
function createCitizenshipState(){return {protocolVersion:2,generation:1,epoch:1,cursor:1,location:{id:'city-channel'},me:{id:'hero',version:1,mode:'FIELD',position:{column:2,row:3}},map:{id:'iseulon',buildings:[{facilityId:'iseulon-guild',facilityKind:'guild',name:'모험가 길드',entrance:{column:2,row:3}}]}};}
function createCitizenshipQuote(){return {cityId:'iseulon',policyVersion:3,priceP:200,serverTime:100,expiresAt:160};}
function setupCitizenshipClient(currentResponseEntries){
 const currentRequestCalls=[];
 const currentTextClient=new TextClient('http://localhost:18080',{fetcher:async(currentRequestUrl,currentRequestOptions)=>{
  currentRequestCalls.push({url:currentRequestUrl,body:currentRequestOptions.body?JSON.parse(currentRequestOptions.body):undefined});
  assert.ok(currentResponseEntries.length,'예상하지 않은 요청');const currentResponseEntry=currentResponseEntries.shift();
  if(currentResponseEntry instanceof Error)throw currentResponseEntry;
  return new Response(JSON.stringify(currentResponseEntry));
 }});
 currentTextClient.accept(createCitizenshipState());return {currentTextClient,currentRequestCalls};
}
test('길드 발견·200P 견적·발급 재시도는 같은 요청으로 처리한다',async()=>{
 const {currentTextClient,currentRequestCalls}=setupCitizenshipClient([createCitizenshipQuote(),new TypeError('network'),{state:createCitizenshipState()}]);
 assert.match(await currentTextClient.execute('citizenship guilds'),/iseulon-guild.*2,3/);
 assert.match(await currentTextClient.execute('citizenship quote iseulon-guild'),/200P.*1년/);
 await currentTextClient.execute('citizenship buy iseulon-guild');
 assert.equal(currentRequestCalls[0].url,'http://localhost:18080/v1/game/guilds/iseulon-guild/citizenship-quote');
 assert.equal(currentRequestCalls[1].url,'http://localhost:18080/v1/game/guilds/iseulon-guild/citizenship-purchases');
 assert.deepEqual(currentRequestCalls[1],currentRequestCalls[2]);
 assert.equal(currentRequestCalls[1].body.expectedVersion,1);
 assert.equal(currentRequestCalls[1].body.priceP,200);
 assert.equal(currentRequestCalls[1].body.quotedExpiresAt,160);
 await assert.rejects(currentTextClient.execute('citizenship buy iseulon-guild'),/견적/);
});
test('잘못된 인수·다른 시설·길드 밖·전투 중에는 요청하지 않는다',async()=>{
 const {currentTextClient,currentRequestCalls}=setupCitizenshipClient([]);
 for(const currentCommandText of ['citizenship','citizenship quote','citizenship buy iseulon-guild extra','citizenship quote other-guild','citizenship buy iseulon-guild'])await assert.rejects(currentTextClient.execute(currentCommandText));
 currentTextClient.state.me.position.column=0;await assert.rejects(currentTextClient.execute('citizenship quote iseulon-guild'),/입구/);
 currentTextClient.state=createCitizenshipState();currentTextClient.state.battle={};await assert.rejects(currentTextClient.execute('citizenship quote iseulon-guild'),/전투/);
 assert.equal(currentRequestCalls.length,0);
});
test('다른 도시·범위 밖 금액·잘못된 기간·누락 견적을 거절한다',async()=>{
 for(const currentQuoteChange of [currentQuoteData=>currentQuoteData.cityId='other',currentQuoteData=>currentQuoteData.priceP=301,currentQuoteData=>currentQuoteData.expiresAt=100,currentQuoteData=>delete currentQuoteData.policyVersion]){
  const currentQuoteData=createCitizenshipQuote();currentQuoteChange(currentQuoteData);
  const {currentTextClient}=setupCitizenshipClient([currentQuoteData]);
  await assert.rejects(currentTextClient.execute('citizenship quote iseulon-guild'),/응답/);
  await assert.rejects(currentTextClient.execute('citizenship buy iseulon-guild'),/견적/);
 }
});
test('만료·상태 버전·채널 변경 후에는 이전 견적으로 구매하지 않는다',async()=>{
 for(const currentClientChange of [currentTextClient=>currentTextClient.citizenshipQuote.deadline=0,currentTextClient=>currentTextClient.state.me.version++,currentTextClient=>currentTextClient.state.epoch++]){
  const {currentTextClient,currentRequestCalls}=setupCitizenshipClient([createCitizenshipQuote()]);
  await currentTextClient.execute('citizenship quote iseulon-guild');currentClientChange(currentTextClient);
  await assert.rejects(currentTextClient.execute('citizenship buy iseulon-guild'),/견적/);assert.equal(currentRequestCalls.length,1);
 }
});

test('시민권 최신 목록·상태 출력은 유효·만료 경계와 UTC 기간을 표시한다',async()=>{
 const {formatCitizenshipSummary}=await import('../scripts/text-citizenship-commands.mjs');
 const {formatState}=await import('../scripts/text-client-core.mjs');
 const currentCitizenRecord={cityId:'iseulon',cityName:'이슬온',source:'purchase',startsAt:100,expiresAt:200,status:'VALID'};
 assert.match(formatCitizenshipSummary({records:[currentCitizenRecord]},199),/유효.*유료 발급.*1970-01-01T/);
 assert.throws(()=>formatCitizenshipSummary({records:[currentCitizenRecord]},200),/일치/);
 const currentSummaryData={records:[{...currentCitizenRecord,status:'EXPIRED'}]};
 const currentGameState={...createCitizenshipState(),serverTime:200};currentGameState.me.citizenshipSummary=currentSummaryData;
 const {currentTextClient,currentRequestCalls}=setupCitizenshipClient([currentGameState]);
 assert.match(await currentTextClient.execute('citizenship list'),/이슬온.*만료/);
 assert.match(formatState(currentTextClient.state),/이슬온.*만료/);
 assert.equal(currentRequestCalls[0].url,'http://localhost:18080/v1/game/state');
 assert.equal(currentRequestCalls[0].body,undefined);
 assert.match(formatCitizenshipSummary(undefined,200),/정보가 없습니다/);
 assert.match(formatCitizenshipSummary({records:[]},200),/보유 시민권이 없습니다/);
 assert.throws(()=>formatCitizenshipSummary(currentSummaryData,NaN),/서버 시각/);
 assert.throws(()=>formatCitizenshipSummary({records:[{...currentCitizenRecord,extra:true}]},150));
});

for(const [policyVersion,currentPriceAmount] of [[3,100],[3,300],[4,25],[4,50],[4,75]])test('시민권 물가 경계 금액 '+currentPriceAmount+'P를 표시하고 전송한다',async()=>{
 const {currentTextClient,currentRequestCalls}=setupCitizenshipClient([{...createCitizenshipQuote(),policyVersion,priceP:currentPriceAmount},{state:createCitizenshipState()}]);
 assert.ok((await currentTextClient.execute('citizenship quote iseulon-guild')).includes(currentPriceAmount+'P'));
 await currentTextClient.execute('citizenship buy iseulon-guild');
 assert.equal(currentRequestCalls[1].body.priceP,currentPriceAmount);
});

test('시민권 견적 대기 중 조우가 시작되거나 토큰이 교체되면 구매할 수 없다', async () => {
  for (const changeClientSession of [
    currentSessionClient => {currentSessionClient.state.reservation = {id:'pending'};},
    currentSessionClient => {currentSessionClient.tokens = {user_id:'other'};},
  ]) {
    const {currentTextClient} = setupCitizenshipClient([]);
    currentTextClient.request = async () => {
      changeClientSession(currentTextClient);
      return createCitizenshipQuote();
    };
    await assert.rejects(currentTextClient.execute('citizenship quote iseulon-guild'), /세션/);
    assert.equal(currentTextClient.citizenshipQuote, null);
  }
});

test('다른 캐릭터에게 발급한 시민권을 현재 구매 결과로 확정하지 않는다', async () => {
  const {currentTextClient} = setupCitizenshipClient([createCitizenshipQuote()]);
  await currentTextClient.execute('citizenship quote iseulon-guild');
  currentTextClient.request = async (currentPurchasePath, originalPurchaseRequest) => {
    const updatedPlayerState = createCitizenshipState();
    updatedPlayerState.me.version = 2;
    return {ok:true, version:2, state:updatedPlayerState, requestId:originalPurchaseRequest.requestId,
      receipt:{...originalPurchaseRequest, facilityId:'iseulon-guild', cityId:'iseulon',issuedAt:110,
        citizenship:{cityId:'iseulon',playerId:'other',source:'purchase',startsAt:110,expiresAt:999}}};
  };
  await assert.rejects(currentTextClient.execute('citizenship buy iseulon-guild'), /retry/);
  assert.equal(currentTextClient.state.me.version,1);
});
