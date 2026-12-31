import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentCompiledBundle=await build({entryPoints:['src/client/guildTrade.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {planGuildSale,guildDeliveryNeed,guildBalancePreview,guildStockValue,countGuildRawMaterials,parseGuildMaterialCatalog,parseGuildMaterialQuote,validateGuildSaleReceipt}=await import(`data:text/javascript;base64,${Buffer.from(currentCompiledBundle.outputFiles[0].text).toString('base64')}`);
const currentMaterialFixture={playerVersion:1,policyVersion:1,maximumQuantity:100,items:[{materialId:'herb',quantity:3,unitPriceP:2,nameTranslations:{ko:'약초',en:'Herb'}}]};
const currentQuoteFixture={playerVersion:1,policyVersion:1,maximumQuantity:100,materialId:'herb',quantity:2,unitPriceP:2,totalPriceP:4};
test('보유 수량·가격과 요청 대상이 일치하는 견적만 허용한다',()=>{
 assert.equal(parseGuildMaterialCatalog(currentMaterialFixture).items.length,1);
 assert.equal(parseGuildMaterialQuote(currentQuoteFixture,'herb',2).totalPriceP,4);
 assert.throws(()=>parseGuildMaterialCatalog({...currentMaterialFixture,items:[...currentMaterialFixture.items,...currentMaterialFixture.items]}));
 for(const currentInvalidPatch of [{totalPriceP:3},{unitPriceP:-1},{quantity:1},{materialId:'salt'},{maximumQuantity:1},{policyVersion:true}])
  assert.throws(()=>parseGuildMaterialQuote({...currentQuoteFixture,...currentInvalidPatch},'herb',2));
});
test('복구 영수증이 원래 요청·시설·수령액과 일치해야 한다',()=>{
 const currentOriginalRequest={requestId:'22222222-2222-4222-8222-222222222222',materialId:'herb',quantity:2,unitPriceP:2,policyVersion:1};
 const currentReceiptFixture={...currentOriginalRequest,saleId:'11111111-1111-4111-8111-111111111111',facilityId:'iseulon-guild',completedAt:10,totalPriceP:4};
 validateGuildSaleReceipt(currentReceiptFixture,currentOriginalRequest,'iseulon-guild');
 for(const currentInvalidPatch of [{requestId:'other'},{saleId:'-'.repeat(36)},{completedAt:-1},{materialId:'salt'},{totalPriceP:5},{quantity:3},{facilityId:'other'}])
  assert.throws(()=>validateGuildSaleReceipt({...currentReceiptFixture,...currentInvalidPatch},currentOriginalRequest,'iseulon-guild'));
});

test('시민권 가격의 도시·금액·만료 시각을 검증한다',async()=>{
 const {parseCitizenshipPriceQuote}=await import(`data:text/javascript;base64,${Buffer.from(currentCompiledBundle.outputFiles[0].text).toString('base64')}`);
 const currentPriceFixture={cityId:'iseulon',policyVersion:1,priceP:100,serverTime:10,expiresAt:70};
 assert.equal(parseCitizenshipPriceQuote(currentPriceFixture,'iseulon').priceP,100);
 for(const priceP of [25,50,75])
  assert.equal(parseCitizenshipPriceQuote({...currentPriceFixture,policyVersion:4,priceP},'iseulon').priceP,priceP);
 for(const [policyVersion,priceP] of [[4,24],[4,76],[4,200],[3,50],[5,50]])
  assert.throws(()=>parseCitizenshipPriceQuote({...currentPriceFixture,policyVersion,priceP},'iseulon'));
 for(const currentInvalidPatch of [{cityId:'other'},{priceP:0},{priceP:99},{priceP:301},{surchargeP:20},{expiresAt:Number.MAX_VALUE},{priceP:'100'},{expiresAt:10},{serverTime:Infinity},{policyVersion:true}])
  assert.throws(()=>parseCitizenshipPriceQuote({...currentPriceFixture,...currentInvalidPatch},'iseulon'));
});

test('견적을 조회한 플레이어 버전과 실제 확인 시각을 기준으로 발급 가능 여부를 판정한다',async()=>{
  const {canUseCitizenshipQuote} = await import('../src/client/guild-trade-validation.mjs');
  const selectedPriceQuote = {playerVersion:5,deadline:101};
  assert.equal(canUseCitizenshipQuote(selectedPriceQuote,5,100),true);
  assert.equal(canUseCitizenshipQuote(selectedPriceQuote,6,100),false);
  assert.equal(canUseCitizenshipQuote(selectedPriceQuote,5,101),false);
});

test('배치별 판매 가능량과 지정 배치 영수증을 검증한다',()=>{
 const catalog=structuredClone(currentMaterialFixture);
 const rawBatch={batchId:'gift',source:'parcel',version:2};
 const item=catalog.items[0];
 item.totalQuantity=5;
 item.rawBatches=[{...rawBatch,quantity:5,reservedQuantity:2,protected:false,availableQuantity:3}];
 assert.equal(parseGuildMaterialCatalog(catalog).items[0].quantity,3);
 item.quantity=5;
 assert.throws(()=>parseGuildMaterialCatalog(catalog));
 const request={requestId:'22222222-2222-4222-8222-222222222222',materialId:'herb',quantity:2,unitPriceP:2,policyVersion:1,rawBatch};
 const receipt={...request,saleId:'11111111-1111-4111-8111-111111111111',facilityId:'iseulon-guild',completedAt:10,totalPriceP:4};
 validateGuildSaleReceipt(receipt,request,'iseulon-guild');
 for(const wrong of [undefined,{...rawBatch,source:'battle'},{...rawBatch,version:3},{...rawBatch,batchId:'other'}])
   assert.throws(()=>validateGuildSaleReceipt({...receipt,rawBatch:wrong},request,'iseulon-guild'));
});

test('전량 보호·예약 원물은 판매 목록과 분리하고 수량을 중복 집계하지 않는다',()=>{
  const rawBatches=[{batchId:'gift',source:'parcel',version:1,quantity:3,protected:true,reservedQuantity:1,availableQuantity:0}];
  const blocked={materialId:'herb',nameTranslations:{ko:'약초',en:'Herb'},quantity:0,totalQuantity:3,rawBatches};
  const catalog={...currentMaterialFixture,items:[],unavailableMaterials:[blocked]};
  const [item]=parseGuildMaterialCatalog(catalog).unavailableMaterials;
  assert.deepEqual(countGuildRawMaterials(item.rawBatches),{available:0,protected:2,reserved:1});
  assert.throws(()=>parseGuildMaterialCatalog({...catalog,items:currentMaterialFixture.items}));
  for(const patch of [{quantity:1},{totalQuantity:2},{rawBatches:[]},{unitPriceP:1}])
    assert.throws(()=>parseGuildMaterialCatalog({...catalog,unavailableMaterials:[{...blocked,...patch}]}));
});

test('길드 총가치는 거래별 한도와 보호분을 더하지 않고 가용 수량만 합산한다',()=>{
  assert.equal(guildStockValue([{quantity:2,totalQuantity:9,unitPriceP:5},{quantity:14,unitPriceP:1},
    {quantity:1,unitPriceP:2},{quantity:2,unitPriceP:1}]),28);
  assert.equal(guildStockValue([]),0);
  assert.equal(guildStockValue([{quantity:Number.MAX_SAFE_INTEGER,unitPriceP:2}]),null);
  assert.equal(guildStockValue([{quantity:Number.MAX_SAFE_INTEGER,unitPriceP:1},{quantity:1,unitPriceP:1}]),null);
});

test('길드 견적은 같은 버전의 현금에만 재료 가치나 발급 비용을 반영한다',()=>{
  const player = {coins:30,version:3};
  assert.deepEqual(guildBalancePreview(player,3,31),{before:30,after:61});
  assert.deepEqual(guildBalancePreview({...player,coins:200},3,-200),{before:200,after:0});
  assert.equal(guildBalancePreview(player,4,31),null);
  assert.equal(guildBalancePreview(undefined,3,31),null);
  assert.equal(guildBalancePreview(player,3,Number.MAX_SAFE_INTEGER),null);
});

test('의뢰별 납품분은 판매 가능한 재고를 기준으로 합산하고 불일치와 초과는 판정을 보류한다',()=>{
  const sale={expectedVersion:7,materialId:'herb'};
  const entry=(required,owned=4,itemId='herb',status='ACCEPTED')=>({status,items:[{itemId,required,owned}]});
  const need=(entries,playerVersion=7)=>guildDeliveryNeed({playerVersion,entries},sale,4);
  assert.equal(need([]),0);
  assert.equal(need([entry(1),entry(3),entry(5,0,'ore'),entry(4,0,'herb','COMPLETED')]),4);
  assert.equal(need([entry(2),entry(3)]),5);
  assert.equal(need([entry(2),entry(1,7)]),null);
  assert.equal(need([entry(2)],6),null);
  assert.equal(need([entry(Number.MAX_SAFE_INTEGER),entry(1)]),null);
});

test('목표액을 넘는 최소 판매량과 배치 한도, 이미 달성한 잔액',()=>{
  assert.deepEqual(planGuildSale(50,5,2,40),{quantity:23,after:51,remaining:0});
  assert.deepEqual(planGuildSale(50,5,2,3),{quantity:3,after:11,remaining:39});
  assert.deepEqual(planGuildSale(50,51,2,3),{quantity:0,after:51,remaining:0});
  assert.equal(planGuildSale(50,5,0,10),null);
  assert.equal(planGuildSale(1.5,0,1,1),null);
});
