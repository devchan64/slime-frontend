import test from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
function createSkillCardClient(currentResponseFactory){
 const currentRequestRecords=[];
 const currentTextClient=new TextClient('http://localhost:18080',{fetcher:async(currentRequestUrl,currentRequestOptions)=>{
  const currentRequestRecord={path:new URL(currentRequestUrl).pathname,method:currentRequestOptions.method,body:currentRequestOptions.body?JSON.parse(currentRequestOptions.body):null};
  currentRequestRecords.push(currentRequestRecord);
  const currentResponseValue=await currentResponseFactory(currentRequestRecord,currentRequestRecords);
  return currentResponseValue instanceof Response?currentResponseValue:new Response(JSON.stringify(currentResponseValue));
 }});
 currentTextClient.tokens={user_id:'hero',access_token:'test'};
 currentTextClient.state={protocolVersion:2,generation:1,epoch:1,cursor:1,me:{id:'hero',version:2,mode:'FIELD',position:{column:1,row:1}},location:{id:'city'},map:{id:'iseulon'},battle:null,reservation:null};
 return {currentTextClient,currentRequestRecords};
}
test('지식 카드는 조회한 조건으로 구매·소비하며 유실된 사용 응답을 같은 ID로 복구한다',async()=>{
 const currentCardDefinition={cardId:'monster-dissection-card',definitionVersion:1,priceP:100,literacyRequired:1,grantsSkill:'monster_dissection',nameTranslations:{ko:'몬스터 해부 지식 카드',en:'Monster Dissection Skill Card'},learned:false};
 let currentStoredCard=null;
 let currentUseAttempts=0;
 let savedState;
 const {currentTextClient,currentRequestRecords}=createSkillCardClient(currentRequestRecord=>{
  if(currentRequestRecord.path==='/v1/game/state')return savedState;
  if(currentRequestRecord.method==='GET')return {playerVersion:currentTextClient.state.me.version,cards:currentStoredCard?[currentStoredCard]:[],
   ...(currentRequestRecord.path.includes('bookshops')?{catalog:[{...currentCardDefinition,owned:!!currentStoredCard}]}:{})};
  const currentIsPurchase=currentRequestRecord.path.endsWith('/skill-card-purchases');
  const currentReturnedState=structuredClone(currentTextClient.state);currentReturnedState.me.version++;currentReturnedState.cursor++;
  if(currentIsPurchase)currentStoredCard={...currentCardDefinition,storage:'ACCOUNT',expiresAt:null,currentLiteracy:1,acquiredAt:100,source:'purchase'};
  else{currentUseAttempts++;if(currentUseAttempts===1)throw new TypeError('응답 유실');currentStoredCard=null;currentReturnedState.me.skills={monster_dissection:0};}
  savedState=structuredClone(currentReturnedState);
  return {state:currentReturnedState,receipt:{requestId:currentRequestRecord.body.requestId,completedAt:100,
   command:currentIsPurchase?{kind:'purchase',cardId:currentCardDefinition.cardId,facilityId:'iseulon-bookshop',definitionVersion:1,priceP:100}:{kind:'use',cardId:currentCardDefinition.cardId},
   result:currentIsPurchase?{cardId:currentCardDefinition.cardId,priceP:100,storage:'ACCOUNT',expiresAt:null}:{cardId:currentCardDefinition.cardId,skillId:'monster_dissection',level:0}}};
 });
 await assert.rejects(currentTextClient.execute('cards buy monster-dissection-card'),/먼저 확인/);
 await currentTextClient.execute('cards shop iseulon-bookshop');
 assert.match(await currentTextClient.execute('cards buy monster-dissection-card'),/계정 보관함 지급/);
 await assert.rejects(currentTextClient.execute('cards use monster-dissection-card'),/먼저 확인/);
 assert.match(await currentTextClient.execute('cards list'),/사용 시 소모/);
 assert.match(await currentTextClient.execute('cards use monster-dissection-card'),/소모 완료/);
 assert.equal(currentRequestRecords.at(-1).path,'/v1/game/state');
 assert.deepEqual(currentRequestRecords.at(-2),currentRequestRecords.at(-3));
 assert.ok(currentRequestRecords.at(-2).body.requestId);
 assert.equal(currentTextClient.state.me.skills.monster_dissection,0);
 assert.equal(currentTextClient.pendingCommandRequest,null);
});

test('카드 견적은 계정·세대·위치가 바뀌면 사용할 수 없고 폐기된 책 명령은 요청하지 않는다',async()=>{
 const currentCardDefinition={cardId:'monster-dissection-card',definitionVersion:1,priceP:100,literacyRequired:1,grantsSkill:'monster_dissection',nameTranslations:{ko:'몬스터 해부 카드',en:'Monster Dissection Card'},learned:false,owned:false};
 for(const currentMutateContext of [currentTextClient=>currentTextClient.state.me.version++,currentTextClient=>currentTextClient.state.me.position.column++,
  currentTextClient=>currentTextClient.state.generation++,currentTextClient=>{currentTextClient.tokens.user_id='other';}]){
  const {currentTextClient,currentRequestRecords}=createSkillCardClient(()=>({playerVersion:2,cards:[],catalog:[currentCardDefinition]}));
  assert.equal(currentRequestRecords.length,0);
  await currentTextClient.execute('cards shop iseulon-bookshop');currentMutateContext(currentTextClient);
  await assert.rejects(currentTextClient.execute('cards buy monster-dissection-card'),/먼저 확인/);
  assert.equal(currentRequestRecords.length,1);
 }
});

test('잘못된 카드 구매 응답은 상태 적용 없이 같은 요청을 재시도 대상으로 보존한다',async()=>{
 const currentCardDefinition={cardId:'monster-dissection-card',definitionVersion:1,priceP:100,literacyRequired:1,grantsSkill:'monster_dissection',nameTranslations:{ko:'몬스터 해부 카드',en:'Monster Dissection Card'},learned:false,owned:false};
 const {currentTextClient,currentRequestRecords}=createSkillCardClient(currentRequestRecord=>currentRequestRecord.method==='GET'?{playerVersion:2,cards:[],catalog:[currentCardDefinition]}:
  {state:{...currentTextClient.state,me:{...currentTextClient.state.me,id:'other'}},receipt:{requestId:currentRequestRecord.body.requestId}});
 const currentBeforeState=structuredClone(currentTextClient.state);
 await currentTextClient.execute('cards shop iseulon-bookshop');
 await assert.rejects(currentTextClient.execute('cards buy monster-dissection-card'),/retry/);
 assert.deepEqual(currentTextClient.state,currentBeforeState);
 assert.ok(currentTextClient.pendingCommandRequest);
 assert.deepEqual(currentRequestRecords[1],currentRequestRecords[2]);
});

test('서점 응답이 늦게 도착해도 최신 카드 목록과 결제 장소를 바꾸지 않는다', async () => {
  const pendingShopResponses = [];
  const {currentTextClient} = createSkillCardClient(() => new Promise(resolveShopRequest => pendingShopResponses.push(resolveShopRequest)));
  const firstShopRequest = currentTextClient.execute('cards shop first-shop');
  const secondShopRequest = currentTextClient.execute('cards shop second-shop');
  pendingShopResponses[1]({playerVersion:2, cards:[], catalog:[]});
  await secondShopRequest;
  pendingShopResponses[0]({playerVersion:2, cards:[], catalog:[]});
  await assert.rejects(firstShopRequest, /최근/);
  assert.equal(currentTextClient.skillCardQuote.facilityId,'second-shop');
});

test('카드 상태 재조회는 좌표 필드 순서에 영향받지 않고 조우·토큰 교체를 구분한다', async () => {
  for (const selectedSessionChange of ['positionOrder','reservation','tokens']) {
    const {currentTextClient} = createSkillCardClient(currentRequestRecord => {
      if (currentRequestRecord.path !== '/v1/game/state') return {playerVersion:3,cards:[]};
      const updatedPlayerState = structuredClone(currentTextClient.state);
      updatedPlayerState.me.version = 3;
      if (selectedSessionChange === 'positionOrder') updatedPlayerState.me.position = {row:1,column:1};
      if (selectedSessionChange === 'reservation') updatedPlayerState.reservation = {id:'battle'};
      if (selectedSessionChange === 'tokens') currentTextClient.tokens = {...currentTextClient.tokens};
      return updatedPlayerState;
    });
    const pendingCardList = currentTextClient.execute('cards list');
    if (selectedSessionChange === 'positionOrder') assert.match(await pendingCardList,/없습니다/);
    else await assert.rejects(pendingCardList, /세션|로그인/);
  }
});

test('미래 epoch가 섞인 구매 응답은 적용하지 않고 최초 요청으로 복구한다',async()=>{
 const selectedShopCard={cardId:'lore-card',definitionVersion:1,priceP:100,literacyRequired:1,grantsSkill:'lore',
  nameTranslations:{ko:'학습',en:'Learning'},learned:false,owned:false};
 const {currentTextClient,currentRequestRecords}=createSkillCardClient(({body,method,path},requestHistory)=>{
  if(path==='/v1/game/state')return {...currentTextClient.state,cursor:2,me:{...currentTextClient.state.me,version:3}};
  if(method==='GET')return {playerVersion:2,cards:[],catalog:[selectedShopCard]};
  const returnedPlayerState=structuredClone(currentTextClient.state);
  returnedPlayerState.epoch=requestHistory.length<4?99:1;
  returnedPlayerState.cursor=2;
  returnedPlayerState.me.version=3;
  return {state:returnedPlayerState,receipt:{requestId:body.requestId,completedAt:10,
   command:{kind:'purchase',facilityId:'iseulon-bookshop',cardId:'lore-card',definitionVersion:1,priceP:100},
   result:{cardId:'lore-card',priceP:100,storage:'ACCOUNT',expiresAt:null}}};
 });
 await currentTextClient.execute('cards shop iseulon-bookshop');
 await assert.rejects(currentTextClient.execute('cards buy lore-card'),/retry/);
 assert.equal(currentTextClient.state.epoch,1);
 assert.equal(currentTextClient.state.me.version,2);
 await currentTextClient.execute('retry');
 assert.equal(currentTextClient.state.me.version,3);
 assert.deepEqual(currentRequestRecords[3],currentRequestRecords[1]);
 assert.equal(currentTextClient.pendingCommandRequest,null);
});

for(const purchase of [true,false])test(`카드 ${purchase?'구매':'사용'} 영수증이 확정되면 retry는 최신 상태만 요청한다`,async()=>{
 const card={cardId:'lore-card',definitionVersion:1,priceP:80,literacyRequired:1,grantsSkill:'lore',
  nameTranslations:{ko:'학습',en:'Learning'},learned:false};
 const writes=[];
 let reads=0;
 const coins=purchase?80:160;
 const state=(version,balance)=>({...client.state,cursor:version,me:{...client.state.me,version,coins:balance,
  skills:purchase?{}:{lore:version-3}}});
 const {currentTextClient:client}=createSkillCardClient(({method,path,body})=>{
  if(path==='/v1/game/state'){
   reads++;
   if(reads===1)throw new TypeError('상태 유실');
   if(reads===2)return {...state(4,0),generation:2};
   if(reads===3)client.accept(state(5,coins+5));
   if(reads<=4)return state(4,coins);
   return state(6,coins+6);
  }
  if(method==='GET')return purchase?{playerVersion:2,cards:[],catalog:[{...card,owned:false}]}:
    {playerVersion:2,cards:[{...card,currentLiteracy:1,storage:'ACCOUNT',source:'purchase',expiresAt:null,acquiredAt:1}]};
  writes.push(body);
  if(writes.length===1)throw new TypeError('응답 유실');
  const cardId=card.cardId;
  const command=purchase?{kind:'purchase',facilityId:'starwell-bookshop',cardId,definitionVersion:1,priceP:80}:{kind:'use',cardId};
  const result=purchase?{cardId,priceP:80,storage:'ACCOUNT',expiresAt:null}:{cardId,skillId:'lore',level:0};
  return {state:state(3,coins),receipt:{requestId:body.requestId,completedAt:10,command,result}};
 });
 client.state.me.coins=160;
 await client.execute(purchase?'cards shop starwell-bookshop':'cards list');
 await assert.rejects(client.execute(purchase?'cards buy lore-card':'cards use lore-card'),/retry/);
 assert.equal(client.state.me.coins,160);
 assert.deepEqual(writes[1],writes[0]);
 assert.ok(writes[0].requestId);
 if(purchase)assert.equal(writes[0].priceP,80);
 await assert.rejects(client.execute('retry'),/retry/);
 assert.equal(client.state.generation,1);
 assert.equal(client.state.me.coins,coins+5);
 await client.execute('retry');
 assert.equal(client.state.me.coins,coins+6);
 assert.equal(client.state.me.version,6);
 assert.equal(writes.length,2);
 assert.equal(client.pendingCommandRequest,null);
});
