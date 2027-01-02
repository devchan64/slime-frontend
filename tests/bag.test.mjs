import {readFile} from 'node:fs/promises';
import {parsePack} from '../src/i18n/catalog.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild = await build({entryPoints:['src/client/bag.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {parseBagInventory, assertBagPageContinuity} = await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function createBagResponse() {
  return {serverTime:100,playerVersion:2,knownEquipmentWeightG:1400,nextCursor:null,slots:{},items:[],bag:{capacityG:20000,knownWeightG:1600,unknownWeightQuantity:3,items:[
    {id:'protein-jelly',kind:'material',quantity:2,nameTranslations:{ko:'젤리',en:'Jelly'},description:'재료',weightG:100},
    {id:'iron-ore',kind:'material',quantity:3,nameTranslations:{ko:'철광석',en:'Iron ore'},description:'재료',weightG:null},
  ]}};
}
test('붕대 소모품의 수량과 미정 무게도 가방 합계에 포함한다',()=>{
  const currentBagResponse=createBagResponse();
  currentBagResponse.bag.items.push({id:'clean-bandage',kind:'consumable',quantity:2,nameTranslations:{ko:'깨끗한 붕대',en:'Clean Bandage'},description:'응급처치 재료',weightG:null});
  currentBagResponse.bag.unknownWeightQuantity+=2;
  assert.equal(parseBagInventory(currentBagResponse).bag.unknownWeightQuantity,5);
});
test('직접 회복 소모품만 양수 회복량과 소비 수량을 제공한다',()=>{
  const currentBagResponse=createBagResponse();
  currentBagResponse.bag.items[0].kind='consumable';
  currentBagResponse.bag.items[0].useAction={type:'RESTORE_HP',restorationHp:3,consumedOnSuccess:1};
  assert.equal(parseBagInventory(currentBagResponse).bag.items[0].useAction.restorationHp,3);
  for(const currentActionValue of [null,{type:'ATTACK',restorationHp:3,consumedOnSuccess:1},{type:'RESTORE_HP',restorationHp:0,consumedOnSuccess:1},{type:'RESTORE_HP',restorationHp:3,consumedOnSuccess:true}]) {
    currentBagResponse.bag.items[0].useAction=currentActionValue;
    assert.throws(()=>parseBagInventory(currentBagResponse),/소모품/);
  }
});
test('표식 사용에는 종류와 양수 유지 시간이 필요하다',()=>{
  const currentBagResponse=createBagResponse();
  currentBagResponse.bag.items[0].kind='consumable';
  currentBagResponse.bag.items[0].useAction={type:'PLACE_MARKER',markerKind:'ROUTE',validSeconds:120,consumedOnSuccess:1};
  assert.equal(parseBagInventory(currentBagResponse).bag.items[0].useAction.validSeconds,120);
  for(const currentMarkerChange of [{markerKind:'RISK'},{validSeconds:0},{validSeconds:true}]) {
    const currentInvalidResponse=structuredClone(currentBagResponse);
    Object.assign(currentInvalidResponse.bag.items[0].useAction,currentMarkerChange);
    assert.throws(()=>parseBagInventory(currentInvalidResponse),/소모품/);
  }
});
test('페이지에 없는 장비도 서버 전체 합계로 계산하고 미정 무게를 보존한다',()=>{
  const currentBagResponse = createBagResponse();
  assert.equal(parseBagInventory(currentBagResponse).bag.knownWeightG,1600);
  assert.equal(parseBagInventory(currentBagResponse).bag.unknownWeightQuantity,3);
});
test('불완전하거나 불일치하는 합계를 거절한다',()=>{
  for(const currentBagPatch of [{knownWeightG:200},{unknownWeightQuantity:0},{capacityG:true},{items:[]},{knownWeightG:-1}]) {
    const currentBagResponse = createBagResponse();
    Object.assign(currentBagResponse.bag,currentBagPatch);
    assert.throws(()=>parseBagInventory(currentBagResponse),/가방/);
  }
  assert.throws(()=>parseBagInventory({...createBagResponse(),bag:undefined}),/가방/);
});
test('중복 재료와 잘못된 수량·무게를 거절한다',()=>{
  for(const currentMaterialPatch of [{quantity:0},{quantity:true},{weightG:-1},{kind:'equipment'}]) {
    const currentBagResponse=createBagResponse();Object.assign(currentBagResponse.bag.items[0],currentMaterialPatch);
    assert.throws(()=>parseBagInventory(currentBagResponse),/가방/);
  }
  const currentBagResponse=createBagResponse();currentBagResponse.bag.items.push(currentBagResponse.bag.items[0]);
  assert.throws(()=>parseBagInventory(currentBagResponse),/가방/);
});
test('폐기된 아이템 분류를 거부한다',()=>{
  const currentBagResponse=createBagResponse();
  currentBagResponse.bag.items.push({id:'monster-lore-book',kind:'skillbook',quantity:1,nameTranslations:{ko:'몬스터학',en:'Monster Lore'},description:'책',weightG:450});
  currentBagResponse.bag.knownWeightG+=450;
  assert.throws(()=>parseBagInventory(currentBagResponse));
});

test('수집품과 등급 재료를 구분하고 잘못된 등급을 거절한다',()=>{
  const currentBagResponse=createBagResponse();
  currentBagResponse.bag.items[0].kind='collection';
  currentBagResponse.bag.items[1].kind='refined_material';
  currentBagResponse.bag.items[1].grade='high';
  assert.equal(parseBagInventory(currentBagResponse).bag.items[1].grade,'high');
  for(const invalidMaterialGrade of [undefined,'legendary',1]) {
    currentBagResponse.bag.items[1].grade=invalidMaterialGrade;
    assert.throws(()=>parseBagInventory(currentBagResponse),/등급/);
  }
  currentBagResponse.bag.items[1].grade='high';
  currentBagResponse.bag.items[0].grade='low';
  assert.throws(()=>parseBagInventory(currentBagResponse),/등급/);
});

function createPermitBagResponse() {
  const currentBagResponse = createBagResponse();
  currentBagResponse.travelerPermitSummary = {records:[{instanceId:'permit-one',itemId:'city-traveler-permit',
    playerId:'owner',cityId:'iseulon',cityName:'이슬온',issuerId:'moss-clearing-guard-center',issuedAt:100,expiresAt:604900,
    status:'VALID',quantity:1,weightG:null,nameTranslations:{ko:'여행자증명서',en:'Traveler Certificate'}}]};
  currentBagResponse.bag.unknownWeightQuantity++;
  return currentBagResponse;
}
test('여행자증명서는 개별 목록과 미정 무게 합계에 포함하며 만료 정각을 검증한다',()=>{
  const currentBagResponse = createPermitBagResponse();
  assert.equal(parseBagInventory(currentBagResponse,'owner').bag.unknownWeightQuantity,4);
  currentBagResponse.serverTime = 604900;
  assert.throws(()=>parseBagInventory(currentBagResponse,'owner'),/여행자증명서/);
  currentBagResponse.travelerPermitSummary.records[0].status = 'EXPIRED';
  assert.equal(parseBagInventory(currentBagResponse,'owner').travelerPermitSummary.records[0].status,'EXPIRED');
});
test('여행자증명서의 소유자·중복·기간·필드·무게 위조를 거절한다',()=>{
  for(const currentPermitPatch of [{playerId:'other'},{expiresAt:1000},{quantity:2},{weightG:0},{unknown:1},{issuedAt:true},{issuerId:''}]) {
    const currentBagResponse = createPermitBagResponse();
    Object.assign(currentBagResponse.travelerPermitSummary.records[0],currentPermitPatch);
    assert.throws(()=>parseBagInventory(currentBagResponse,'owner'),/여행자증명서/);
  }
  const currentBagResponse = createPermitBagResponse();
  currentBagResponse.travelerPermitSummary.records.push(currentBagResponse.travelerPermitSummary.records[0]);
  currentBagResponse.bag.unknownWeightQuantity++;
  assert.throws(()=>parseBagInventory(currentBagResponse,'owner'),/여행자증명서/);
});
test('생산 배치의 레벨과 고유 ID를 검증하며 구형 품목과 분리한다',()=>{
 const currentBagResponse=createBagResponse();
 const currentBatchItem={id:'production-batch:one',batchId:'one',definitionId:'gel-ration',kind:'consumable',itemLevel:2,performanceVersion:1,quantity:2,name:'젤 곡물식',nameTranslations:{ko:'젤 곡물식',en:'Gel Ration'},description:'식량',weightG:null};
 currentBagResponse.bag.items.push(currentBatchItem);currentBagResponse.bag.unknownWeightQuantity+=2;
 assert.equal(parseBagInventory(currentBagResponse).bag.items.at(-1).itemLevel,2);
 for(const currentInvalidPatch of [{itemLevel:3},{itemLevel:true},{performanceVersion:0},{batchId:'different'},{definitionId:undefined},{kind:'collection'}]){
  const currentInvalidResponse=structuredClone(currentBagResponse);Object.assign(currentInvalidResponse.bag.items.at(-1),currentInvalidPatch);
  assert.throws(()=>parseBagInventory(currentInvalidResponse),/생산 배치/);
 }
});
test('텍스트 가방도 생산 레벨을 표시하고 잘못된 배치를 거절한다',async()=>{
 const {formatPlayerBag}=await import('../scripts/text-client-core.mjs');
 const currentBatchItem={id:'production-batch:one',batchId:'one',definitionId:'gel-ration',kind:'consumable',itemLevel:2,performanceVersion:1,quantity:2,name:'젤 곡물식'};
 assert.match(formatPlayerBag({items:[currentBatchItem]}),/젤 곡물식 · Lv.2/);
 assert.throws(()=>formatPlayerBag({items:[{...currentBatchItem,itemLevel:3}]}),/생산 배치/);
});
test('생산 회복 배치도 고정 회복량과 배치 ID 사용 명령을 표시한다',async()=>{
 const {formatPlayerBag}=await import('../scripts/text-client-core.mjs');
 const currentBagResponse=createBagResponse();
 const currentBatchItem={id:'production-batch:chosen',batchId:'chosen',definitionId:'gel-ration',kind:'consumable',itemLevel:2,performanceVersion:1,quantity:2,name:'젤 곡물식',nameTranslations:{ko:'젤 곡물식',en:'Gel Ration'},description:'식량',weightG:null,useAction:{type:'RESTORE_HP',restorationHp:4,consumedOnSuccess:1}};
 currentBagResponse.bag.items.push(currentBatchItem);currentBagResponse.bag.unknownWeightQuantity+=2;
 assert.equal(parseBagInventory(currentBagResponse).bag.items.at(-1).useAction.restorationHp,4);
 assert.match(formatPlayerBag({items:[currentBatchItem]}),/HP 회복 4.*use-item production-batch:chosen/);
});


test('중간재 생산 배치는 레벨·개별 식별자를 표시하며 사용 명령을 허용하지 않는다',async()=>{
 const {formatPlayerBag}=await import('../scripts/text-client-core.mjs');
 const currentMaterialBatch={id:'production-batch:material-one',batchId:'material-one',definitionId:'leather-cord',kind:'material',itemLevel:1,performanceVersion:1,quantity:4,name:'표준 가죽끈',nameTranslations:{ko:'표준 가죽끈',en:'Leather Cord'},description:'제작 재료',weightG:null};
 const currentBagResponse=createBagResponse();
 currentBagResponse.bag.items.push(currentMaterialBatch);
 currentBagResponse.bag.unknownWeightQuantity+=4;
 assert.equal(parseBagInventory(currentBagResponse).bag.items.at(-1).batchId,'material-one');
 const currentTextResult=formatPlayerBag({items:[currentMaterialBatch]});
 assert.match(currentTextResult,/Lv\.1/);
 assert.match(currentTextResult,/production-batch:material-one/);
 assert.doesNotMatch(currentTextResult,/use-item|first-aid/);
 for(const currentInvalidFields of [{useAction:{type:'RESTORE_HP',restorationHp:3,consumedOnSuccess:1}},{itemLevel:3},{batchId:'other'},{performanceVersion:0},{kind:'refined_material'}]){
  const currentInvalidResponse=structuredClone(currentBagResponse);
  Object.assign(currentInvalidResponse.bag.items.at(-1),currentInvalidFields);
  assert.throws(()=>parseBagInventory(currentInvalidResponse));
  assert.throws(()=>formatPlayerBag({items:[{...currentMaterialBatch,...currentInvalidFields}]}));
 }
});

test('영어 가방은 생산 배치와 장비의 품목 설명을 표시하고 한국어 원문은 유지한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/client/inventoryDescription.ts'],bundle:true,write:false,format:'esm'});
  const {inventoryDescription}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const batch={kind:'consumable',id:'production-batch:a',definitionId:'gel-ration',description:'식량'};
  assert.match(inventoryDescription(batch,'en'),/ration/);
  assert.equal(inventoryDescription(batch,'ko'),'식량');
  assert.match(inventoryDescription({definitionId:'iron-longsword'},'en'),/sword/);
  assert.match(inventoryDescription({kind:'refined_material',id:'sample'},'en'),/Refined/);
});

test('화면과 텍스트 가방은 같은 품목 종류와 정제 등급 조합만 허용한다', async () => {
  const {formatPlayerBag} = await import('../scripts/text-client-core.mjs');
  for (const [itemKindValue, refiningGradeValue, expectedAcceptance] of [
    ['refined_material', 'low', true], ['refined_material', 'medium', true], ['refined_material', 'high', true],
    ['refined_material', undefined, false], ['refined_material', 'unknown', false],
    ['material', null, false], ['unknown', undefined, false], ['collection', undefined, true],
  ]) {
    const currentBagResponse = createBagResponse();
    const currentBagItem = currentBagResponse.bag.items[0];
    Object.assign(currentBagItem, {name:'재료', kind:itemKindValue, grade:refiningGradeValue});
    const renderTextBag = () => formatPlayerBag({items:[currentBagItem]});
    if (expectedAcceptance) {
      assert.equal(parseBagInventory(currentBagResponse), currentBagResponse);
      assert.match(renderTextBag(), /재료/);
    } else {
      assert.throws(() => parseBagInventory(currentBagResponse));
      assert.throws(renderTextBag, /가방/);
    }
  }
});

test('화면은 소모품의 추가 필드를 허용하고 텍스트 명령은 정해진 필드만 받는다', async () => {
  const {formatPlayerBag} = await import('../scripts/text-client-core.mjs');
  for (const currentUseAction of [
    {type:'RESTORE_HP', restorationHp:2, consumedOnSuccess:1},
    {type:'PLACE_MARKER', markerKind:'LIGHT', validSeconds:10, consumedOnSuccess:1},
  ]) {
    const currentBagResponse = createBagResponse();
    const currentBagItem = currentBagResponse.bag.items[0];
    Object.assign(currentBagItem, {name:'소모품', kind:'consumable', useAction:currentUseAction});
    const renderTextBag = () => formatPlayerBag({items:[currentBagItem]});
    assert.match(renderTextBag(), /use-item/);
    currentBagItem.useAction = {...currentUseAction, futureField:true};
    assert.equal(parseBagInventory(currentBagResponse), currentBagResponse);
    assert.throws(renderTextBag, /가방/);
    currentBagItem.useAction = {...currentUseAction, consumedOnSuccess:0};
    assert.throws(() => parseBagInventory(currentBagResponse), /소모품/);
    assert.throws(renderTextBag, /가방/);
  }
});

test('가방은 현재 경로의 순환 커서를 거부하고 뒤로 이동한 뒤에는 다시 전진할 수 있다', () => {
  const previousInventoryPage = createBagResponse();
  const receivedInventoryPage = createBagResponse();
  const activeCursorHistory = ['', 'first', 'second'];
  receivedInventoryPage.nextCursor = 'first';
  assert.throws(() => assertBagPageContinuity(previousInventoryPage, receivedInventoryPage, activeCursorHistory),
    {key:'app.bagChanged'});
  assert.throws(() => assertBagPageContinuity(null, receivedInventoryPage, activeCursorHistory, false),
    {key:'app.bagChanged'});
  assertBagPageContinuity(null, receivedInventoryPage, [''], false);
  assertBagPageContinuity(previousInventoryPage, receivedInventoryPage, ['']);
  receivedInventoryPage.nextCursor = null;
  assertBagPageContinuity(previousInventoryPage, receivedInventoryPage, activeCursorHistory);
  receivedInventoryPage.playerVersion++;
  assert.throws(() => assertBagPageContinuity(previousInventoryPage, receivedInventoryPage, activeCursorHistory),
    {key:'app.bagChanged'});
});

test('보호·예약 수량은 소지 무게에 포함하고 실제 가용량만 검증한다',()=>{
  const response = createBagResponse();
  const item = response.bag.items[1];
  const batch = {batchId:'a',version:2,quantity:2,source:'battle',protected:false,reservedQuantity:1,availableQuantity:1};
  item.rawBatches = [batch,{...batch,batchId:'b',source:'legacy',quantity:1,protected:true,reservedQuantity:0,availableQuantity:0}];
  item.availableQuantity = 1;
  assert.equal(parseBagInventory(response).bag.items[1].quantity,3);
  for (const patch of [{batchId:'b'},{version:0},{source:'unknown'},{preservation:'invalid'},{direct:true,source:'parcel'},{direct:1},{quantity:0},{protected:true},
      {deliveryQuantity:1},{direct:true,deliveryQuantity:2},{reservedQuantity:-1},{reservedQuantity:3},{availableQuantity:2}]) {
    const invalid = structuredClone(response);
    Object.assign(invalid.bag.items[1].rawBatches[0],patch);
    assert.throws(()=>parseBagInventory(invalid),/원물/);
  }
  item.availableQuantity = 3;
  assert.throws(()=>parseBagInventory(response),/원물/);
});

test('원물 보호 변경은 지정 배치의 버전과 미예약 정수 수량만 전송한다',async()=>{
  const built = await build({entryPoints:['src/client/rawBatches.ts'],bundle:true,write:false,format:'esm',platform:'node'});
  const {protectionChange} = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
  const batch = {batchId:'lot',version:4,quantity:6,protected:true,reservedQuantity:2,availableQuantity:0};
  for (const quantity of [0,-1,5,1.1,NaN]) assert.equal(protectionChange('hide',batch,quantity),null);
  assert.deepEqual(protectionChange('hide',batch,4),{materialId:'hide',batchId:'lot',batchVersion:4,quantity:4,protected:false});
  assert.equal(protectionChange('hide',{...batch,protected:false},1).protected,true);
});

test('월드 공방 제작품은 배치 ID와 무관하게 전용 그림과 효과를 표시한다', async () => {
  const {outputFiles} = await build({stdin:{contents:
    "export * from './src/client/inventoryDescription'; export * from './src/client/worldWorkshopItems';",
    resolveDir:process.cwd()},bundle:true,write:false,format:'esm'});
  const {inventoryDescription,worldWorkshopItemIds} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const expectedWorkshopDescriptions = {
    'dissection-knife':/quality/, 'slime-pudding':/3 HP/, 'reed-boots':/1 FP/,
    'camp-tarp':/per minute/, 'monster-incense':/two tiles/, 'starlight-scope':/scouting range/,
  };
  for (const [definitionId, expectedEffectText] of Object.entries(expectedWorkshopDescriptions)) {
    const currentProductionItem = {id:'production-batch:123', definitionId, description:'효과 설명'};
    assert.equal(inventoryDescription(currentProductionItem,'ko'), '효과 설명');
    assert.match(inventoryDescription(currentProductionItem,'en'), expectedEffectText);
    assert.ok(worldWorkshopItemIds.has(definitionId));
  }
});

test('대체 사냥 재료의 길드 지정 원물 납품 0개와 의뢰에 쓰는 가용량을 구분한다',async()=>{
  const response=createBagResponse();
  const jelly=response.bag.items[0];
  jelly.availableQuantity=2;
  jelly.rawBatches=[{batchId:'jelly',version:1,quantity:2,source:'substituteHunt',direct:false,
    protected:false,reservedQuantity:0,availableQuantity:2,deliveryQuantity:0}];
  const [batch]=parseBagInventory(response).bag.items[0].rawBatches;
  assert.equal(batch.availableQuantity,2);
  assert.equal(batch.deliveryQuantity,0);
  for(const locale of ['ko','en']){
    const messages=parsePack(await readFile(`src/i18n/locales/${locale}/guild.yaml`,'utf8'),'guild.yaml');
    assert.match(messages.eligibleQuantity,locale==='ko'?/길드 지정 원물 납품.*\{count\}/:/designated guild deliveries.*\{count\}/);
    assert.match(messages.questDeliveryHelp,locale==='ko'?/NPC.*의뢰장/:/quest journal.*NPC/);
  }
});
