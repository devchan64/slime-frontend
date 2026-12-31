import {readWorkshopWaterOffer,WATER_PURCHASE_SUFFIX} from '../src/client/workshop-water.mjs';
import { WORKSHOP_CONTRACT_KIND, WORKSHOP_CONTRACT_VALUES, INVENTORY_MATERIAL_SOURCE, requiresWorkshopQuantity } from '../src/client/workshop-kinds.mjs';
import { PLAYER_FIELD_MODE } from './text-player-modes.mjs';
import {parseWorkshopCatalog,parseWorkshopQuote,parseWorkshopContracts} from '../src/client/workshop-validation.mjs';
import {workshopFacilityPath} from '../src/client/workshop-paths.mjs';
import {equipmentInventoryPath} from '../src/client/equipment-paths.mjs';
import {isRepairCandidate,parseEquipmentInventory} from '../src/client/equipment-validation.mjs';
const WORKSHOP_FACILITY_KIND = 'workshop';
const WORKSHOP_IDENTIFIER_PATTERN=/^[a-z][a-z0-9-]{0,99}$/;
const WORKSHOP_CONTRACT_PATTERN=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const WORKSHOP_STATUS_LABELS={IN_PROGRESS:'작업 중',READY:'수령 가능',CLAIMED:'수령 완료'};
const WORKSHOP_COMMAND_HELP='workshop craft|repair|consumable|material catalog 시설ID [다음커서] / quote 시설ID 품목ID [소모품·중간재 수량] [재료ID=수량 ...] [batch:배치ID=수량 ...] / create 시설ID / contracts 시설ID [다음커서] / claim 시설ID 계약ID';
const WORKSHOP_COMMAND_ACTION = Object.freeze({
  buyWater: 'buy-water', catalog: 'catalog', quote: 'quote', create: 'create', contracts: 'contracts', claim: 'claim',
});

function acceptsWorkshopArguments(currentActionName, currentContractKind, commandArgumentCount) {
  const isRepairContract = currentContractKind === WORKSHOP_CONTRACT_KIND.repair;
  switch (currentActionName) {
    case WORKSHOP_COMMAND_ACTION.buyWater:
      return currentContractKind===WORKSHOP_CONTRACT_KIND.consumable && commandArgumentCount===0;
    case WORKSHOP_COMMAND_ACTION.catalog:
      return commandArgumentCount <= (isRepairContract ? 1 : 0);
    case WORKSHOP_COMMAND_ACTION.create:
      return commandArgumentCount === 0;
    case WORKSHOP_COMMAND_ACTION.contracts:
      return commandArgumentCount <= 1;
    case WORKSHOP_COMMAND_ACTION.claim:
      return commandArgumentCount === 1;
    case WORKSHOP_COMMAND_ACTION.quote: {
      if (isRepairContract) return commandArgumentCount === 1;
      // 품목과 선택적 수량 뒤에 재료 선택을 최대 50건까지 받는다.
      const requiredArgumentCount = requiresWorkshopQuantity(currentContractKind) ? 2 : 1;
      return commandArgumentCount >= requiredArgumentCount && commandArgumentCount <= requiredArgumentCount + 50;
    }
    default:
      return false;
  }
}

function sanitizeWorkshopText(currentDisplayValue){return currentDisplayValue.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ');}
function captureWorkshopContext(currentTextClient){
 const currentGameState=currentTextClient.state;
 return JSON.stringify([currentTextClient.tokens?.user_id,currentGameState.me.id,currentGameState.generation,currentGameState.epoch,currentGameState.location?.id,currentGameState.map?.id,currentGameState.me.position,currentGameState.me.version]);
}
function formatWorkshopQuote(currentQuoteRecord,currentContractKind){
 return currentContractKind===WORKSHOP_CONTRACT_KIND.repair
  ?'내구도 '+currentQuoteRecord.before.currentDurability+'/'+currentQuoteRecord.before.maxDurability+' → '+currentQuoteRecord.after.currentDurability+'/'+currentQuoteRecord.after.maxDurability
  :sanitizeWorkshopText(currentQuoteRecord.definitionSnapshot.name)+(currentQuoteRecord.productionResult?' · Lv.'+currentQuoteRecord.productionResult.itemLevel:'')+' × '+(requiresWorkshopQuantity(currentContractKind)?currentQuoteRecord.quantity:1);
}
export async function executeWorkshopCommand(currentTextClient,currentCommandArguments){
 const [currentContractKind,currentActionName,currentFacilityIdentifier,...currentActionArguments]=currentCommandArguments;
 if (!WORKSHOP_CONTRACT_VALUES.includes(currentContractKind)
     || !WORKSHOP_IDENTIFIER_PATTERN.test(currentFacilityIdentifier ?? '')
     || !acceptsWorkshopArguments(currentActionName, currentContractKind, currentActionArguments.length)) {
   throw new Error(WORKSHOP_COMMAND_HELP);
 }
 const currentGameState=currentTextClient.state;
 const currentWorkshopEntry=currentGameState?.map?.buildings?.find(currentBuildingEntry=>currentBuildingEntry.facilityKind===WORKSHOP_FACILITY_KIND&&currentBuildingEntry.facilityId===currentFacilityIdentifier);
 if(!currentWorkshopEntry||currentGameState.me.mode!==PLAYER_FIELD_MODE||currentGameState.battle||currentGameState.reservation
  ||currentGameState.me.position?.column!==currentWorkshopEntry.entrance?.column||currentGameState.me.position?.row!==currentWorkshopEntry.entrance?.row)throw new Error('전투·조우를 종료하고 해당 공방 입구로 이동하세요.');
 const currentRequestPrefix=workshopFacilityPath(currentFacilityIdentifier);
 const currentQuoteContext=captureWorkshopContext(currentTextClient);
 if(currentActionName===WORKSHOP_COMMAND_ACTION.buyWater){
  const displayedWaterOffer=currentTextClient.workshopWaterOffer;
  if(!displayedWaterOffer||displayedWaterOffer.context!==currentQuoteContext||displayedWaterOffer.facility!==currentFacilityIdentifier)
    throw new Error('현재 공방의 소모품 목록에서 정제수 가격을 먼저 확인하세요.');
  const {unitPriceP,policyVersion,ownedCoins}=displayedWaterOffer.offer;
  if(ownedCoins<unitPriceP)throw new Error('정제수 구입 비용이 부족합니다.');
  currentTextClient.workshopWaterOffer=null;
  currentTextClient.workshopPriceQuote=null;
  return currentTextClient.command(currentRequestPrefix+WATER_PURCHASE_SUFFIX,{quantity:1,unitPriceP,policyVersion},
    result=>'정제수 1개 구매 · '+result.receipt.costP+'P · 잔액 '+result.receipt.remainingCoins+'P');
 }
 const currentCommandPrefix='workshop '+currentContractKind;
 if(currentActionName === WORKSHOP_COMMAND_ACTION.catalog){
  if(currentContractKind!==WORKSHOP_CONTRACT_KIND.repair){
   currentTextClient.workshopWaterOffer=null;
   const currentCatalogResponse=await currentTextClient.request(currentRequestPrefix+'/catalog?kind='+currentContractKind);
   const currentCatalogText=parseWorkshopCatalog(currentCatalogResponse).map(currentItemEntry=>{
   const currentMaterialSlots=currentItemEntry.materialSlots??(currentItemEntry.materialSelection?[currentItemEntry.materialSelection]:[]);
   return sanitizeWorkshopText(currentItemEntry.name)+' ['+sanitizeWorkshopText(currentItemEntry.id)+']'+currentMaterialSlots.map(currentSlot=>' · 개당 필요 '+currentSlot.requiredQuantity+(currentSlot.source===INVENTORY_MATERIAL_SOURCE?' · 보유 재료만 사용(부족분 구매 불가)':'')+' · '+currentSlot.choices.map(currentChoice=>sanitizeWorkshopText(currentChoice.nameTranslations.ko)+' ['+sanitizeWorkshopText(currentChoice.materialId)+'] 보유 '+currentChoice.ownedQuantity).join(' / ')).join('')+(currentItemEntry.batchSlots??[]).map(currentBatchSlot=>' · '+sanitizeWorkshopText(currentBatchSlot.nameTranslations.ko)+' 필요 '+currentBatchSlot.requiredQuantity+' · '+(currentBatchSlot.choices.map(currentBatchChoice=>'batch:'+sanitizeWorkshopText(currentBatchChoice.batchId)+' · Lv.'+currentBatchChoice.itemLevel+' · 보유 '+currentBatchChoice.ownedQuantity).join(' / ')||'보유 배치 없음')).join('');
  }).join('\n')||'제작 가능한 품목이 없습니다.';
   const currentWaterOffer=readWorkshopWaterOffer(currentCatalogResponse);
   if(currentContractKind!==WORKSHOP_CONTRACT_KIND.consumable||!currentWaterOffer||
      currentWaterOffer.playerVersion!==currentGameState.me.version||captureWorkshopContext(currentTextClient)!==currentQuoteContext)return currentCatalogText;
   currentTextClient.workshopWaterOffer={context:currentQuoteContext,facility:currentFacilityIdentifier,offer:currentWaterOffer};
   return '정제수 1개(100mL) '+currentWaterOffer.unitPriceP+'P · 가용 '+currentWaterOffer.availableQuantity+'개 · '+currentCommandPrefix+' '+WORKSHOP_COMMAND_ACTION.buyWater+' '+currentFacilityIdentifier+'\n'+currentCatalogText;
  }
  if(currentActionArguments.length&&!WORKSHOP_CONTRACT_PATTERN.test(currentActionArguments[0]))throw new Error(WORKSHOP_COMMAND_HELP);
  const currentInventoryPage=parseEquipmentInventory(await currentTextClient.request(equipmentInventoryPath(currentActionArguments[0])));
  return (currentInventoryPage.items.filter(isRepairCandidate)
   .map(currentItemEntry=>sanitizeWorkshopText(currentItemEntry.nameTranslations.ko)+' ['+currentItemEntry.instanceId+'] 내구도 '+currentItemEntry.currentDurability+'/'+currentItemEntry.maxDurability).join('\n')||'이 페이지에 수리 가능한 장비가 없습니다.')+(currentInventoryPage.nextCursor?'\n다음커서: '+currentInventoryPage.nextCursor:'');
 }
 if(currentActionName === WORKSHOP_COMMAND_ACTION.contracts){
  if(currentActionArguments.length&&!WORKSHOP_CONTRACT_PATTERN.test(currentActionArguments[0]))throw new Error(WORKSHOP_COMMAND_HELP);
  const currentContractPage=parseWorkshopContracts(await currentTextClient.request(currentRequestPrefix+'/contracts?kind='+currentContractKind+(currentActionArguments.length?'&after='+currentActionArguments[0]:'')),currentContractKind);
  return (currentContractPage.entries.map(currentContractEntry=>currentContractEntry.contractId+' · '+WORKSHOP_STATUS_LABELS[currentContractEntry.status]+' · '+formatWorkshopQuote(currentContractEntry.quote,currentContractKind)).join('\n')||'공방 계약이 없습니다.')+(currentContractPage.nextCursor?'\n다음커서: '+currentContractPage.nextCursor:'');
 }
 if(currentActionName === WORKSHOP_COMMAND_ACTION.quote){
  currentTextClient.workshopPriceQuote=null;
  const [currentItemIdentifier,currentQuantityText]=currentActionArguments;
  if(!(currentContractKind===WORKSHOP_CONTRACT_KIND.repair?WORKSHOP_CONTRACT_PATTERN:WORKSHOP_IDENTIFIER_PATTERN).test(currentItemIdentifier)
   ||(requiresWorkshopQuantity(currentContractKind)&&(!/^\d+$/.test(currentQuantityText)||!Number.isSafeInteger(Number(currentQuantityText))||Number(currentQuantityText)<1||Number(currentQuantityText)>1000)))throw new Error(WORKSHOP_COMMAND_HELP);
  let currentMaterialInputs;
  let currentBatchInputs;
  const currentMaterialOffset=requiresWorkshopQuantity(currentContractKind)?2:1;
  if(currentContractKind!==WORKSHOP_CONTRACT_KIND.repair&&currentActionArguments.length>currentMaterialOffset){
   const currentSeenMaterials=new Set();
   const currentInputArguments=currentActionArguments.slice(currentMaterialOffset);
   const currentBatchArguments=currentInputArguments.filter(currentInputText=>currentInputText.startsWith('batch:'));
   if(currentBatchArguments.length){
    if(![WORKSHOP_CONTRACT_KIND.craft,WORKSHOP_CONTRACT_KIND.consumable].includes(currentContractKind))throw new Error('중간재 배치는 등록된 장비·소모품 제작에만 사용할 수 있습니다.');
    const currentSeenBatches=new Set();
    currentBatchInputs=currentBatchArguments.map(currentInputText=>{
     const currentInputMatch=/^batch:([a-zA-Z0-9-]{1,200})=([1-9][0-9]*)$/.exec(currentInputText);
     if(!currentInputMatch||!Number.isSafeInteger(Number(currentInputMatch[2]))||Number(currentInputMatch[2])>10000||currentSeenBatches.has(currentInputMatch[1]))throw new Error('batch:배치ID=양의정수 형식으로 중복 없이 선택하세요.');
     currentSeenBatches.add(currentInputMatch[1]);return {batchId:currentInputMatch[1],quantity:Number(currentInputMatch[2])};
    });
   }
   currentMaterialInputs=currentInputArguments.filter(currentInputText=>!currentInputText.startsWith('batch:')).map(currentInputText=>{
    const currentInputMatch=/^([a-z][a-z0-9-]{0,99})=([1-9][0-9]*)$/.exec(currentInputText);
    if(!currentInputMatch||!Number.isSafeInteger(Number(currentInputMatch[2]))||Number(currentInputMatch[2])>10000||currentSeenMaterials.has(currentInputMatch[1]))throw new Error('재료ID=양의정수 형식으로 중복 없이 선택하세요.');
    currentSeenMaterials.add(currentInputMatch[1]);return {materialId:currentInputMatch[1],quantity:Number(currentInputMatch[2])};
   });
  }
  if(currentBatchInputs&&!currentMaterialInputs?.length)throw new Error('재료ID=수량과 중간재 batch:배치ID=수량을 함께 지정하세요.');
  const currentQuoteSelection={targetId:currentItemIdentifier,...(currentBatchInputs?{batchInputs:currentBatchInputs}:{}),...(currentMaterialInputs?{materialInputs:currentMaterialInputs}:{}),...(requiresWorkshopQuantity(currentContractKind)?{quantity:Number(currentQuantityText)}:{})};
  const currentQueryParameters=new URLSearchParams({kind:currentContractKind,targetId:currentItemIdentifier,...(requiresWorkshopQuantity(currentContractKind)?{quantity:currentQuantityText}:{})});
  const currentQuoteData=parseWorkshopQuote(await currentTextClient.request(currentMaterialInputs?currentRequestPrefix+'/production-quote':currentRequestPrefix+'/quote?'+currentQueryParameters,currentMaterialInputs?{...currentQuoteSelection,...(requiresWorkshopQuantity(currentContractKind)?{kind:currentContractKind}:{})}:undefined),currentContractKind,currentQuoteSelection);
  if(captureWorkshopContext(currentTextClient)!==currentQuoteContext||currentQuoteData.playerVersion!==currentGameState.me.version)throw new Error('상태 또는 견적 조건이 바뀌었습니다. 다시 조회하세요.');
  currentTextClient.workshopPriceQuote={kind:currentContractKind,context:currentQuoteContext,facilityId:currentFacilityIdentifier,targetId:currentItemIdentifier,materialInputs:currentMaterialInputs,batchInputs:currentBatchInputs,data:currentQuoteData};
  return formatWorkshopQuote(currentQuoteData.quote,currentContractKind)+' · '+currentQuoteData.quote.costP+'P · '+currentQuoteData.quote.durationSeconds+'초\n'+currentQuoteData.materials.map(currentMaterialEntry=>sanitizeWorkshopText(currentMaterialEntry.nameTranslations.ko)+' 필요 '+currentMaterialEntry.quantity+' · 소비 '+(currentMaterialEntry.consumedQuantity??currentMaterialEntry.quantity)+' · 대체 구매 '+(currentMaterialEntry.missingQuantity??0)).join('\n')+'\n계약 후 취소 불가\n계약 확정: '+currentCommandPrefix+' create '+currentFacilityIdentifier;
 }
 if(currentActionName === WORKSHOP_COMMAND_ACTION.create){
  const currentStoredQuote=currentTextClient.workshopPriceQuote;
  if(!currentStoredQuote||currentStoredQuote.kind!==currentContractKind||currentStoredQuote.context!==currentQuoteContext||currentStoredQuote.facilityId!==currentFacilityIdentifier)throw new Error('현재 상태에서 '+currentCommandPrefix+' quote로 견적을 먼저 확인하세요.');
  if(currentStoredQuote.data.ownedCoins!==undefined&&currentStoredQuote.data.ownedCoins<currentStoredQuote.data.quote.costP)throw new Error('작업 대금이 부족합니다.');
  currentTextClient.workshopPriceQuote=null;
  return currentTextClient.command(currentRequestPrefix+'/contracts',{kind:currentContractKind,targetId:currentStoredQuote.targetId,
   ...(currentStoredQuote.batchInputs?{batchInputs:currentStoredQuote.batchInputs}:{}),
   ...(currentStoredQuote.materialInputs?{materialInputs:currentStoredQuote.materialInputs}:{}),
   ...(requiresWorkshopQuantity(currentContractKind)?{quantity:currentStoredQuote.data.quote.quantity}:{}),
   ...(currentContractKind===WORKSHOP_CONTRACT_KIND.repair?{expectedInstanceVersion:currentStoredQuote.data.quote.instanceVersion}:{}),quoteToken:currentStoredQuote.data.quoteToken});
 }
 if(!WORKSHOP_CONTRACT_PATTERN.test(currentActionArguments[0]))throw new Error(WORKSHOP_COMMAND_HELP);
 return currentTextClient.command(currentRequestPrefix+'/contracts/'+currentActionArguments[0]+'/claim',{kind:currentContractKind},undefined,{includeRequestIdentifier:false});
}
