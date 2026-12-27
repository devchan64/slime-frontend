import {DEVELOPER_ADJUSTMENT_PATH, matchesDeveloperReceipt} from '../src/client/developer-adjustment.mjs';
const DEVELOPER_COMMAND_ACTION = Object.freeze({
  reset: 'reset',
  status: 'status',
  items: 'items',
  permit: 'permit',
  batch: 'batch',
  history: 'history',
  inventory: 'inventory',
  item: 'item',
});
const DEVELOPER_SELF_SCOPE = 'SELF';
const PERMIT_ISSUERS_OPTION = 'issuers';
const BATCH_RECIPES_OPTION = 'recipes';
const ITEM_RECEIPT_ASSET = 'ITEM';
const EQUIPMENT_ITEM_CATEGORY = 'equipment';
const DEVELOPER_ITEM_OPERATION = Object.freeze({
  remove: 'remove',
  add: 'add',
});
const PRODUCTION_BATCH_CATEGORY = 'production_batch';


/** 개발자 명령은 인증된 본인만 대상으로 하며 기존 재시도 원장을 공유한다. */
export async function executeDeveloperCommand(currentTextClient,currentCommandArguments){
 if(!currentTextClient.tokens||!currentTextClient.state?.me?.name)throw new Error('로그인하고 플레이어를 만든 뒤 이용하세요.');
 const [currentActionName,currentAssetArgument,currentQuantityArgument]=currentCommandArguments;
 const currentSessionTokens=currentTextClient.tokens;
 const currentPlayerIdentifier=currentTextClient.state.me.id;
 const currentSessionGeneration=currentTextClient.state.generation;
 const requireCurrentDeveloperSession=()=>{
  if(currentTextClient.tokens!==currentSessionTokens||currentTextClient.state?.me.id!==currentPlayerIdentifier||currentTextClient.state.generation!==currentSessionGeneration)
   throw new Error('개발자 조회 중 로그인 세션이 변경되었습니다.');
 };
 if(currentActionName===DEVELOPER_COMMAND_ACTION.reset&&currentCommandArguments.join(' ')===`reset RESET ${currentSessionTokens.user_id}`){
  return currentTextClient.command('/v1/developer/player-reset',{confirmation:`RESET ${currentSessionTokens.user_id}`},()=>{
   currentTextClient.tokens=null;currentTextClient.state=null;
   return '플레이어 데이터가 초기화되었습니다. 다시 로그인하면 플레이어 생성 전 상태로 시작합니다.';
  },{endsGameSession:true,validateCommandResponse(currentReceiptRecord,currentRequestBody){
   if(currentReceiptRecord?.ok!==true||currentReceiptRecord.requestId!==currentRequestBody.requestId||currentReceiptRecord.requiresLogin!==true)
    throw new Error('초기화 영수증이 요청과 일치하지 않습니다.');
  }});
 }
 if(currentActionName===DEVELOPER_COMMAND_ACTION.status&&currentCommandArguments.length===1){
  const currentCapabilities=await currentTextClient.request('/v1/developer/capabilities');requireCurrentDeveloperSession();
  if(currentCapabilities.accountId!==currentSessionTokens.user_id||currentCapabilities.targetScope!==DEVELOPER_SELF_SCOPE||!Array.isArray(currentCapabilities.assets)
    ||currentCapabilities.assets.some(currentAssetName=>!['CP','SP','P'].includes(currentAssetName)))throw new Error('개발자 권한 응답이 올바르지 않습니다.');
  return '개발자 도구 · 본인 플레이어 전용 · '+currentCapabilities.assets.join(', ');
 }
 if(currentActionName===DEVELOPER_COMMAND_ACTION.items&&currentCommandArguments.length===1){
  const currentCatalogResponse=await currentTextClient.request('/v1/developer/catalog');requireCurrentDeveloperSession();
  const currentAllowedCategories=['material','collection','refined_material','consumable',EQUIPMENT_ITEM_CATEGORY,'skill_card','costume','traveler_permit'];
  const currentCatalogKeys=new Set();
  if(currentCatalogResponse.accountId!==currentSessionTokens.user_id||currentCatalogResponse.targetScope!==DEVELOPER_SELF_SCOPE||!Array.isArray(currentCatalogResponse.entries)
   ||currentCatalogResponse.entries.some(currentCatalogEntry=>{
    const currentCatalogKey=currentCatalogEntry.category+':'+currentCatalogEntry.itemId;
    const currentEntryInvalid=!currentAllowedCategories.includes(currentCatalogEntry.category)||typeof currentCatalogEntry.itemId!=='string'||!currentCatalogEntry.itemId
     ||typeof currentCatalogEntry.nameTranslations?.ko!=='string'||!currentCatalogEntry.nameTranslations.ko
     ||!Array.isArray(currentCatalogEntry.supportedOperations)||currentCatalogEntry.supportedOperations.some(currentOperationName=>!['ADD','REMOVE'].includes(currentOperationName))
     ||currentCatalogKeys.has(currentCatalogKey);
    currentCatalogKeys.add(currentCatalogKey);return currentEntryInvalid;
   }))throw new Error('개발자 품목 응답이 올바르지 않습니다.');
  return currentCatalogResponse.entries.map(currentCatalogEntry=>currentCatalogEntry.category+' '+currentCatalogEntry.itemId+' · '+currentCatalogEntry.nameTranslations.ko
   +' · '+(currentCatalogEntry.supportedOperations.length?currentCatalogEntry.supportedOperations.join(', '):'조정 미지원')).join('\n');
 }
 if(currentActionName===DEVELOPER_COMMAND_ACTION.permit&&currentCommandArguments[1]===PERMIT_ISSUERS_OPTION&&currentCommandArguments.length===2){
  const currentCatalogResponse=await currentTextClient.request('/v1/developer/catalog');requireCurrentDeveloperSession();
  if(currentCatalogResponse.accountId!==currentSessionTokens.user_id||!Array.isArray(currentCatalogResponse.permitIssuers)||currentCatalogResponse.permitIssuers.some(currentIssuerEntry=>typeof currentIssuerEntry.cityId!=='string'||typeof currentIssuerEntry.issuerId!=='string'))throw new Error('여행자증명서 발급처 응답이 올바르지 않습니다.');
  return currentCatalogResponse.permitIssuers.map(currentIssuerEntry=>currentIssuerEntry.cityId+' · '+currentIssuerEntry.issuerId).join('\n');
 }
 if(currentActionName===DEVELOPER_COMMAND_ACTION.batch&&currentCommandArguments[1]===BATCH_RECIPES_OPTION&&currentCommandArguments.length===2){
  const currentCatalogResponse=await currentTextClient.request('/v1/developer/catalog');requireCurrentDeveloperSession();
  if(currentCatalogResponse.accountId!==currentSessionTokens.user_id||!Array.isArray(currentCatalogResponse.productionRecipes)||currentCatalogResponse.productionRecipes.some(currentRecipeEntry=>typeof currentRecipeEntry.itemId!=='string'||!Array.isArray(currentRecipeEntry.itemLevels)||currentRecipeEntry.itemLevels.some(currentItemLevel=>![1,2].includes(currentItemLevel))))throw new Error('생산 배치 목록 응답이 올바르지 않습니다.');
  return currentCatalogResponse.productionRecipes.map(currentRecipeEntry=>currentRecipeEntry.itemId+' · 레벨 '+currentRecipeEntry.itemLevels.join(', ')).join('\n');
 }
 if(currentActionName===DEVELOPER_COMMAND_ACTION.history&&(currentCommandArguments.length===1||currentCommandArguments.length===2)){
  if(currentAssetArgument&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(currentAssetArgument))throw new Error('변경 이력의 다음 커서 UUID를 입력하세요.');
  const currentHistoryPage=await currentTextClient.request(DEVELOPER_ADJUSTMENT_PATH+(currentAssetArgument?'?after='+encodeURIComponent(currentAssetArgument):''));requireCurrentDeveloperSession();
  if(currentHistoryPage.playerId!==currentPlayerIdentifier||!Array.isArray(currentHistoryPage.entries)
    ||currentHistoryPage.entries.some(currentReceiptRecord=>currentReceiptRecord.playerId!==currentPlayerIdentifier||currentReceiptRecord.actorId!==currentSessionTokens.user_id
     ||!['CP','SP','P',ITEM_RECEIPT_ASSET].includes(currentReceiptRecord.asset)||(currentReceiptRecord.asset===ITEM_RECEIPT_ASSET&&(typeof currentReceiptRecord.itemId!=='string'||typeof currentReceiptRecord.category!=='string'))||!['ADD','REMOVE'].includes(currentReceiptRecord.operation)
     ||![currentReceiptRecord.before,currentReceiptRecord.after,currentReceiptRecord.quantity].every(Number.isSafeInteger)
     ||typeof currentReceiptRecord.requestId!=='string'||!Number.isFinite(currentReceiptRecord.createdAt))
    ||(currentHistoryPage.nextCursor!==null&&typeof currentHistoryPage.nextCursor!=='string'))throw new Error('개발자 변경 이력 응답이 올바르지 않습니다.');
  return currentHistoryPage.entries.map(currentReceiptRecord=>new Date(currentReceiptRecord.createdAt*1000).toISOString()+' · '+(currentReceiptRecord.asset===ITEM_RECEIPT_ASSET?currentReceiptRecord.category+' '+currentReceiptRecord.itemId:currentReceiptRecord.asset)+' '+currentReceiptRecord.before+' → '+currentReceiptRecord.after+' · '+currentReceiptRecord.requestId).join('\n')
   +'\n'+(currentHistoryPage.nextCursor?'다음: dev history '+currentHistoryPage.nextCursor:'이력 끝');
 }
 if(currentActionName===DEVELOPER_COMMAND_ACTION.inventory&&currentCommandArguments.length===1){
  const currentInventory=await currentTextClient.request('/v1/developer/inventory');requireCurrentDeveloperSession();
  if(currentInventory.playerId!==currentPlayerIdentifier||!Number.isSafeInteger(currentInventory.version)
    ||!['CP','SP','P'].every(currentAssetName=>Number.isSafeInteger(currentInventory.balances?.[currentAssetName])&&currentInventory.balances[currentAssetName]>=0))
   throw new Error('개발자 잔고 응답이 올바르지 않습니다.');
  if(!Array.isArray(currentInventory.items)||currentInventory.items.some(currentItemEntry=>typeof currentItemEntry.category!=='string'||typeof currentItemEntry.itemId!=='string'||!Number.isSafeInteger(currentItemEntry.quantity)||currentItemEntry.quantity<1))throw new Error('개발자 재고 응답이 올바르지 않습니다.');
  return ['CP','SP','P'].map(currentAssetName=>currentAssetName+' '+currentInventory.balances[currentAssetName]).join(' · ')+'\n'+currentInventory.items.map(currentItemEntry=>currentItemEntry.category+' '+currentItemEntry.itemId+' '+currentItemEntry.quantity+(currentItemEntry.batchId?' · '+currentItemEntry.batchId+' · Lv.'+currentItemEntry.itemLevel:'')+(currentItemEntry.instanceId?' · '+currentItemEntry.instanceId+(currentItemEntry.category===EQUIPMENT_ITEM_CATEGORY?' · v'+currentItemEntry.instanceVersion+' · '+(currentItemEntry.removable?'회수 가능':'사용 중'):''):'')).join('\n');
 }
 const currentBatchRequested=currentActionName===DEVELOPER_COMMAND_ACTION.batch;
 const currentPermitRequested=currentActionName===DEVELOPER_COMMAND_ACTION.permit;
 const currentItemRequested=currentActionName===DEVELOPER_COMMAND_ACTION.item||currentPermitRequested||currentBatchRequested;
 const currentOperationArgument=currentItemRequested?currentCommandArguments[1]:currentActionName;
 const currentItemCategory=currentBatchRequested?PRODUCTION_BATCH_CATEGORY:currentPermitRequested?'traveler_permit':currentItemRequested?currentCommandArguments[2]:undefined;
 let currentItemIdentifier=currentBatchRequested?currentCommandArguments[2]:currentPermitRequested?'city-traveler-permit':currentItemRequested?currentCommandArguments[3]:undefined;
 const currentEquipmentRemoval=currentItemCategory===EQUIPMENT_ITEM_CATEGORY&&currentOperationArgument===DEVELOPER_ITEM_OPERATION.remove;
 const currentQuantityText=currentBatchRequested?currentCommandArguments[currentOperationArgument===DEVELOPER_ITEM_OPERATION.add?4:3]:currentPermitRequested||currentEquipmentRemoval?'1':currentItemRequested?currentCommandArguments[4]:currentQuantityArgument;
 let currentEquipmentFields=currentBatchRequested?(currentOperationArgument===DEVELOPER_ITEM_OPERATION.add?{itemLevel:Number(currentCommandArguments[3])}:{batchId:currentCommandArguments[2]}):currentPermitRequested?(currentOperationArgument===DEVELOPER_ITEM_OPERATION.add?{cityId:currentCommandArguments[2],issuerId:currentCommandArguments[3]}:{instanceId:currentCommandArguments[2]}):{};
 if(currentBatchRequested&&currentOperationArgument===DEVELOPER_ITEM_OPERATION.remove&&currentCommandArguments.length===4){
  const currentInventoryResponse=await currentTextClient.request('/v1/developer/inventory');requireCurrentDeveloperSession();
  if(currentInventoryResponse.playerId!==currentPlayerIdentifier||currentInventoryResponse.version!==currentTextClient.state.me.version||!Array.isArray(currentInventoryResponse.items))throw new Error('상태가 변경되었습니다. state 명령으로 갱신하세요.');
  const currentOwnedBatch=currentInventoryResponse.items.find(currentItemEntry=>currentItemEntry.category===PRODUCTION_BATCH_CATEGORY&&currentItemEntry.batchId===currentCommandArguments[2]);
  if(!currentOwnedBatch)throw new Error('본인 소유 배치 ID를 지정하세요.');
  currentItemIdentifier=currentOwnedBatch.itemId;
 }
 if(currentEquipmentRemoval&&currentCommandArguments.length===4){
  const currentInventoryResponse=await currentTextClient.request('/v1/developer/inventory');requireCurrentDeveloperSession();
  if(currentInventoryResponse.playerId!==currentPlayerIdentifier||currentInventoryResponse.version!==currentTextClient.state.me.version||!Array.isArray(currentInventoryResponse.items))throw new Error('상태가 변경되었습니다. state 명령으로 갱신하세요.');
  const currentOwnedEquipment=currentInventoryResponse.items.find(currentItemEntry=>currentItemEntry.category===EQUIPMENT_ITEM_CATEGORY&&currentItemEntry.instanceId===currentItemIdentifier);
  if(!currentOwnedEquipment||!currentOwnedEquipment.removable||!Number.isSafeInteger(currentOwnedEquipment.instanceVersion)||currentOwnedEquipment.instanceVersion<1)throw new Error('회수 가능한 본인 장비 개체 ID를 지정하세요.');
  currentEquipmentFields={instanceId:currentOwnedEquipment.instanceId,expectedInstanceVersion:currentOwnedEquipment.instanceVersion};currentItemIdentifier=currentOwnedEquipment.itemId;
 }
 if(![DEVELOPER_ITEM_OPERATION.add,DEVELOPER_ITEM_OPERATION.remove].includes(currentOperationArgument)||currentCommandArguments.length!==(currentBatchRequested?(currentOperationArgument===DEVELOPER_ITEM_OPERATION.add?5:4):currentPermitRequested?(currentOperationArgument===DEVELOPER_ITEM_OPERATION.add?4:3):currentEquipmentRemoval?4:currentItemRequested?5:3)
   ||(currentItemRequested?!['material','collection','refined_material','consumable','skill_card',EQUIPMENT_ITEM_CATEGORY,'traveler_permit',PRODUCTION_BATCH_CATEGORY].includes(currentItemCategory)||!currentItemIdentifier:!['cp','sp','p'].includes(currentAssetArgument))
   ||(['skill_card',EQUIPMENT_ITEM_CATEGORY,'traveler_permit'].includes(currentItemCategory)&&currentQuantityText!=='1')
   ||(currentBatchRequested&&currentOperationArgument===DEVELOPER_ITEM_OPERATION.add&&!['1','2'].includes(currentCommandArguments[3]))
   ||!/^[1-9][0-9]*$/.test(currentQuantityText)||!Number.isSafeInteger(Number(currentQuantityText))||Number(currentQuantityText)>1000000000)
  throw new Error('dev add|remove cp|sp|p 수량 또는 dev item add|remove 분류 품목ID 수량(1~1000000000) 형식으로 입력하세요.');
 const currentAssetName=currentItemRequested?ITEM_RECEIPT_ASSET:currentAssetArgument.toUpperCase();
 const currentAssetLabel=currentItemRequested?currentItemCategory+' '+currentItemIdentifier:currentAssetName;
 return currentTextClient.command(DEVELOPER_ADJUSTMENT_PATH,{
  operation:currentOperationArgument===DEVELOPER_ITEM_OPERATION.add?'ADD':'REMOVE',asset:currentAssetName,quantity:Number(currentQuantityText),
  ...(currentItemRequested?{category:currentItemCategory,itemId:currentItemIdentifier}:{}),...currentEquipmentFields,
 },currentReceiptRecord=>`${currentAssetLabel} ${currentReceiptRecord.before} → ${currentReceiptRecord.after}${currentReceiptRecord.instanceId?' · '+currentReceiptRecord.instanceId:''}${currentReceiptRecord.batchId?' · '+currentReceiptRecord.batchId:''} · 요청 ${currentReceiptRecord.requestId}`,{
  fetchStateAfterReceipt:true,readReceiptPlayerVersion:currentReceiptRecord=>currentReceiptRecord.version,
  validateCommandResponse:(currentReceiptRecord,currentRequestBody)=>{
   if (!matchesDeveloperReceipt(currentReceiptRecord, currentRequestBody, {
     owner: currentSessionTokens.user_id, playerId: currentPlayerIdentifier, allowMissingBatchId: true,
   }))
    throw new Error('개발자 조정 영수증이 요청과 일치하지 않습니다.');
  },
 });
}
