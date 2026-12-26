import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
function createGuildSaleState(){return {protocolVersion:2,generation:1,epoch:1,cursor:1,location:{id:'city-channel'},map:{id:'iseulon'},me:{id:'hero',version:1,mode:'FIELD',position:{column:2,row:3}}};}
function createGuildSaleQuote(){return {playerVersion:1,policyVersion:2,maximumQuantity:100,materialId:'iron-ingot-low',quantity:2,unitPriceP:3,totalPriceP:6};}
function setupGuildSaleClient(currentResponseEntries){
 const currentRequestCalls=[];
 const currentTextClient=new TextClient('http://localhost:18080',{fetcher:async(currentRequestUrl,currentRequestOptions)=>{
  currentRequestCalls.push({url:currentRequestUrl,body:currentRequestOptions.body?JSON.parse(currentRequestOptions.body):undefined});
  assert.ok(currentResponseEntries.length,'예상하지 않은 요청');const currentResponseEntry=currentResponseEntries.shift();
  if(currentResponseEntry instanceof Error)throw currentResponseEntry;
  return new Response(JSON.stringify(currentResponseEntry));
 }});currentTextClient.accept(createGuildSaleState());return {currentTextClient,currentRequestCalls};
}
test('원물·가공재 목록과 견적 확인 후 동일 요청으로 판매를 재시도한다',async()=>{
 const currentCatalogData={playerVersion:1,policyVersion:2,maximumQuantity:100,items:[{materialId:'iron-ingot-low',quantity:2,unitPriceP:3,nameTranslations:{ko:'철괴',en:'Iron'}},{materialId:'hide',quantity:4,unitPriceP:1,nameTranslations:{ko:'가죽',en:'Hide'}}]};
 const {currentTextClient,currentRequestCalls}=setupGuildSaleClient([currentCatalogData,createGuildSaleQuote(),new TypeError('network'),{state:createGuildSaleState()}]);
 const currentCatalogText=await currentTextClient.execute('materials list iseulon-guild');assert.match(currentCatalogText,/iron-ingot-low/);assert.match(currentCatalogText,/hide/);
 assert.match(await currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2'),/수령 6P/);
 await currentTextClient.execute('materials sell iseulon-guild');
 assert.deepEqual(currentRequestCalls[2],currentRequestCalls[3]);assert.equal(currentRequestCalls[2].body.unitPriceP,3);assert.equal(currentRequestCalls[2].body.expectedVersion,1);
 await assert.rejects(currentTextClient.execute('materials sell iseulon-guild'),/견적/);
});
test('미확인 판매·잘못된 수량·전투·다른 시설의 판매를 차단한다',async()=>{
 const {currentTextClient,currentRequestCalls}=setupGuildSaleClient([createGuildSaleQuote()]);
 for(const currentCommandText of ['materials','materials list ../guild','materials quote iseulon-guild hide -1','materials quote iseulon-guild hide 1.5','materials sell iseulon-guild'])await assert.rejects(currentTextClient.execute(currentCommandText));
 await currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2');
 await assert.rejects(currentTextClient.execute('materials sell other-guild'),/견적/);
 currentTextClient.state.battle={};await assert.rejects(currentTextClient.execute('materials sell iseulon-guild'),/전투/);
 assert.equal(currentRequestCalls.length,1);
});
test('잘못된 견적 합계·다른 재료·오래된 버전은 저장하지 않는다',async()=>{
 for(const currentQuoteChange of [currentQuoteData=>currentQuoteData.totalPriceP=7,currentQuoteData=>currentQuoteData.materialId='hide',currentQuoteData=>currentQuoteData.playerVersion=2]){
  const currentQuoteData=createGuildSaleQuote();currentQuoteChange(currentQuoteData);const {currentTextClient}=setupGuildSaleClient([currentQuoteData]);
  await assert.rejects(currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2'));
  await assert.rejects(currentTextClient.execute('materials sell iseulon-guild'));
 }
});
test('견적 이후 채널·위치·재고 버전 변경은 재견적을 요구한다',async()=>{
 for(const currentStateChange of [currentGameState=>currentGameState.epoch++,currentGameState=>currentGameState.me.position.column++,currentGameState=>currentGameState.me.version++]){
  const {currentTextClient,currentRequestCalls}=setupGuildSaleClient([createGuildSaleQuote()]);
  await currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2');currentStateChange(currentTextClient.state);
  await assert.rejects(currentTextClient.execute('materials sell iseulon-guild'),/견적/);assert.equal(currentRequestCalls.length,1);
 }
});

test('나중에 요청한 견적만 판매에 쓰며 토큰이 바뀌면 이전 목록도 버린다', async () => {
  const {currentTextClient} = setupGuildSaleClient([]);
  const pendingQuoteResolvers = [];
  currentTextClient.request = () => new Promise(resolveQuoteRequest => pendingQuoteResolvers.push(resolveQuoteRequest));
  const firstQuoteRequest = currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2');
  const nextQuoteRequest = currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 3');
  pendingQuoteResolvers[1]({...createGuildSaleQuote(), quantity:3, totalPriceP:9});
  await nextQuoteRequest;
  pendingQuoteResolvers[0](createGuildSaleQuote());
  await assert.rejects(firstQuoteRequest, /최근/);
  assert.equal(currentTextClient.guildSaleQuote.data.quantity, 3);
  const pendingCatalogRequest = currentTextClient.execute('materials list iseulon-guild');
  currentTextClient.tokens = {user_id:'new'};
  pendingQuoteResolvers[2]({playerVersion:1,policyVersion:2,maximumQuantity:100,items:[]});
  await assert.rejects(pendingCatalogRequest, /세션/);
  await assert.rejects(currentTextClient.execute('materials sell iseulon-guild'), /견적/);
});

test('길드 판매는 요청과 일치하는 영수증과 상태만 적용한다', async () => {
  for (const changedResultField of ['totalPriceP','cursor','requestId','version','receipt',null]) {
    const {currentTextClient} = setupGuildSaleClient([createGuildSaleQuote()]);
    await currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2');
    currentTextClient.request = async (currentSalePath, originalSaleRequest) => {
      const updatedPlayerState = createGuildSaleState();
      updatedPlayerState.me.version = 2;
      const currentSaleReceipt = {...originalSaleRequest, saleId:'11111111-1111-4111-8111-111111111111',
        facilityId:'iseulon-guild', completedAt:30, totalPriceP:changedResultField === 'totalPriceP' ? 7 : 6};
      const currentSaleResult = {ok:true, requestId:originalSaleRequest.requestId, version:2,
        cursor:updatedPlayerState.cursor, state:updatedPlayerState, receipt:currentSaleReceipt};
      if (changedResultField && changedResultField !== 'totalPriceP') currentSaleResult[changedResultField] = null;
      return currentSaleResult;
    };
    const currentSalePromise = currentTextClient.execute('materials sell iseulon-guild');
    if (changedResultField) await assert.rejects(currentSalePromise, /retry/);
    else await currentSalePromise;
    assert.equal(currentTextClient.state.me.version, changedResultField ? 1 : 2);
  }
});

test('인증 정보 갱신 또는 로그아웃이 끝나면 저장한 견적과 이전 토큰 참조를 해제한다', async () => {
  for (const selectedSessionChange of ['replace','logout']) {
    const {currentTextClient} = setupGuildSaleClient([createGuildSaleQuote(), {}]);
    currentTextClient.setTokens({user_id:'hero',access_token:'previous',refresh_token:'first'});
    await currentTextClient.execute('materials quote iseulon-guild iron-ingot-low 2');
    if (selectedSessionChange === 'logout') await currentTextClient.logout();
    else currentTextClient.setTokens({user_id:'hero',access_token:'next',refresh_token:'second'});
    assert.equal(currentTextClient.guildSaleQuote, null);
    assert.equal(currentTextClient.guildSaleQuoteRequest, null);
  }
});
