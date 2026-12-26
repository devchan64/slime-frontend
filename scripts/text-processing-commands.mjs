import {refiningFacilityPaths} from '../src/client/workshop-paths.mjs';
import {validateRefiningClaim,validateRefiningCreation,parseRefiningCatalog,parseRefiningQuote,parseRefiningContracts} from '../src/client/refining-validation.mjs';

const PROCESSING_COMMAND_ACTION = {
  facilities:'facilities', catalog:'catalog', contracts:'contracts', quote:'quote', create:'create', claim:'claim',
};
const PROCESSING_ARGUMENT_COUNTS = new Map([
  [PROCESSING_COMMAND_ACTION.catalog, [0]],
  [PROCESSING_COMMAND_ACTION.create, [0]],
  [PROCESSING_COMMAND_ACTION.quote, [3]],
  [PROCESSING_COMMAND_ACTION.contracts, [0, 1]],
  [PROCESSING_COMMAND_ACTION.claim, [1]],
]);
const PROCESSING_FIELD_MODE = 'FIELD';
const PROCESSING_FACILITY_KIND = 'workshop';
const PROCESSING_IDENTIFIER_PATTERN=/^[a-z][a-z0-9-]{0,99}$/;
const PROCESSING_CONTRACT_PATTERN=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const PROCESSING_STATUS_LABELS={IN_PROGRESS:'가공 중',READY:'수령 가능',CLAIMED:'수령 완료'};
const PROCESSING_HELP_MESSAGE='processing catalog 시설ID / quote 시설ID 재료ID 등급 수량 / create 시설ID / contracts 시설ID [다음커서] / claim 시설ID 계약ID';
function sanitizeProcessingText(currentDisplayText){return currentDisplayText.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ');}
function captureProcessingContext(currentGameState){return JSON.stringify([currentGameState.me.id,currentGameState.generation,currentGameState.epoch,currentGameState.location?.id,currentGameState.map?.id,currentGameState.me.position?.column,currentGameState.me.position?.row,currentGameState.me.version]);}
function formatProcessingRecipe(currentRecipeEntry){
  const currentMethodLabel=currentRecipeEntry.processingMethod==='smelting'?'정련':currentRecipeEntry.processingMethod==='refining'?'정제':'가공';
  const currentKindLabel=currentRecipeEntry.outputMaterial.materialKind==='essence'?' · 속성 정수':currentRecipeEntry.outputMaterial.materialKind==='material'?' · 일반 가공재':'';
  return sanitizeProcessingText(`${currentRecipeEntry.collectionId ?? ''} / ${currentRecipeEntry.grade} → ${currentRecipeEntry.outputMaterial.name} × ${currentRecipeEntry.outputQuantity} | ${currentMethodLabel}${currentKindLabel} | 원재료 ${currentRecipeEntry.inputQuantity}개 · ${currentRecipeEntry.costP}P · ${currentRecipeEntry.durationSeconds}초`);
}
export async function executeProcessingCommand(currentTextClient,currentCommandArguments){
  const [currentActionName,currentFacilityIdentifier,...currentActionArguments]=currentCommandArguments;
  if(currentActionName===PROCESSING_COMMAND_ACTION.facilities&&currentCommandArguments.length===1){
    const currentBuildingEntries=currentTextClient.state?.map?.buildings;
    if(!Array.isArray(currentBuildingEntries))throw new Error('건물 목록이 없습니다. state로 최신 상태를 확인하세요.');
    return currentBuildingEntries.filter(currentBuildingEntry=>currentBuildingEntry.facilityKind===PROCESSING_FACILITY_KIND).map(currentBuildingEntry=>{
      if(typeof currentBuildingEntry.facilityId!=='string'||!PROCESSING_IDENTIFIER_PATTERN.test(currentBuildingEntry.facilityId)||typeof currentBuildingEntry.name!=='string'
        ||![currentBuildingEntry.entrance?.column,currentBuildingEntry.entrance?.row].every(currentCoordinateValue=>Number.isSafeInteger(currentCoordinateValue)&&currentCoordinateValue>=0))throw new Error('작업장 정보가 올바르지 않습니다.');
      return sanitizeProcessingText(currentBuildingEntry.name)+' ['+currentBuildingEntry.facilityId+'] 입구 ('+currentBuildingEntry.entrance.column+','+currentBuildingEntry.entrance.row+')';
    }).join('\n')||'현재 맵에 작업장이 없습니다.';
  }
  if (!PROCESSING_ARGUMENT_COUNTS.get(currentActionName)?.includes(currentActionArguments.length)
    || typeof currentFacilityIdentifier !== 'string' || !PROCESSING_IDENTIFIER_PATTERN.test(currentFacilityIdentifier)) {
    throw new Error(PROCESSING_HELP_MESSAGE);
  }
  const currentGameState=currentTextClient.state;
  if(currentGameState?.me.mode!==PROCESSING_FIELD_MODE||currentGameState.me.battleId||currentGameState.battle||currentGameState.reservation)throw new Error('전투·조우가 없는 필드에서 작업장을 이용하세요.');
  const currentRefiningPaths = refiningFacilityPaths(currentFacilityIdentifier);
  const currentQuoteContext = captureProcessingContext(currentGameState);
  const originalRequestTokens = currentTextClient.tokens;

  async function readProcessingPage(currentRequestPath) {
    const receivedProcessingPage = await currentTextClient.request(currentRequestPath);
    const latestGameState = currentTextClient.state;
    if (currentTextClient.tokens !== originalRequestTokens || latestGameState?.me.mode !== PROCESSING_FIELD_MODE
      || latestGameState.me.battleId || latestGameState.battle || latestGameState.reservation
      || captureProcessingContext(latestGameState) !== currentQuoteContext) {
      throw new Error('조회 중 작업장 위치나 세션이 변경되었습니다. 현재 상태에서 다시 조회하세요.');
    }
    return receivedProcessingPage;
  }
  if(currentActionName===PROCESSING_COMMAND_ACTION.catalog){
    const currentCatalogData=parseRefiningCatalog(await readProcessingPage(currentRefiningPaths.catalog));
    if(currentCatalogData.facilityId!==currentFacilityIdentifier)throw new Error('요청한 작업장과 목록이 일치하지 않습니다.');
    return currentCatalogData.available?currentCatalogData.entries.map(formatProcessingRecipe).join('\n')||'가공 목록이 없습니다.':'도시 규모가 지정되지 않아 가공할 수 없습니다.';
  }
  if(currentActionName===PROCESSING_COMMAND_ACTION.contracts){
    if(currentActionArguments.length&&!PROCESSING_CONTRACT_PATTERN.test(currentActionArguments[0]))throw new Error('목록에 표시된 다음커서 UUID를 입력하세요.');
    const currentContractPage=parseRefiningContracts(await readProcessingPage(currentRefiningPaths.contractPage(currentActionArguments[0])));
    if(currentContractPage.entries.some(currentContractEntry=>currentContractEntry.facilityId!==currentFacilityIdentifier))throw new Error('요청한 작업장과 계약이 일치하지 않습니다.');
    return currentContractPage.entries.map(currentContractEntry=>sanitizeProcessingText(currentContractEntry.contractId)+' | '+PROCESSING_STATUS_LABELS[currentContractEntry.status]+' | '+formatProcessingRecipe(currentContractEntry.quote)).join('\n')+(currentContractPage.nextCursor?'\n다음커서: '+sanitizeProcessingText(currentContractPage.nextCursor):'')||'가공 계약이 없습니다.';
  }
  if(currentActionName===PROCESSING_COMMAND_ACTION.quote){
    const currentQuoteRequest = Symbol();
    currentTextClient.processingQuoteRequest = currentQuoteRequest;
    currentTextClient.processingQuote = null;
    const [currentCollectionIdentifier,currentGradeValue,currentQuantityText]=currentActionArguments;
    if(!PROCESSING_IDENTIFIER_PATTERN.test(currentCollectionIdentifier)||!['low','medium','high'].includes(currentGradeValue)
      || !/^[0-9]+$/.test(currentQuantityText)||!Number.isSafeInteger(Number(currentQuantityText))||Number(currentQuantityText)<1||Number(currentQuantityText)>1000)throw new Error('재료 ID·등급(low/medium/high)·수량(1~1000)을 확인하세요.');
    const currentQueryParameters=new URLSearchParams({collectionId:currentCollectionIdentifier,grade:currentGradeValue,quantity:currentQuantityText});
    const currentQuoteData=parseRefiningQuote(await readProcessingPage(currentRefiningPaths.quote(currentQueryParameters)));
    if (currentTextClient.processingQuoteRequest !== currentQuoteRequest) {
      throw new Error('더 최근에 요청한 가공 견적을 확인하세요.');
    }
    if(currentQuoteData.playerVersion!==currentGameState.me.version
      ||currentQuoteData.quote.collectionId!==currentCollectionIdentifier||currentQuoteData.quote.grade!==currentGradeValue||currentQuoteData.quote.outputQuantity!==Number(currentQuantityText))throw new Error('상태 또는 견적 조건이 변경되었습니다. state 조회 후 다시 견적을 받으세요.');
    currentTextClient.processingQuote={tokens:originalRequestTokens,facilityId:currentFacilityIdentifier,context:currentQuoteContext,data:currentQuoteData};
    return formatProcessingRecipe(currentQuoteData.quote)+`\n보유 원재료 ${currentQuoteData.quote.ownedQuantity}개 · 잔고 ${currentQuoteData.ownedCoins}P\n계약 확정: processing create ${currentFacilityIdentifier}`;
  }
  if(currentActionName===PROCESSING_COMMAND_ACTION.create){
    const currentStoredQuote=currentTextClient.processingQuote;
    if(!currentStoredQuote||currentStoredQuote.tokens!==originalRequestTokens||currentStoredQuote.facilityId!==currentFacilityIdentifier||currentStoredQuote.context!==currentQuoteContext)throw new Error('현재 상태에서 processing quote로 견적을 먼저 확인하세요.');
    const currentQuoteData=currentStoredQuote.data;
    if(currentQuoteData.ownedCoins<currentQuoteData.quote.costP||currentQuoteData.quote.ownedQuantity<currentQuoteData.quote.inputQuantity)throw new Error('견적에 필요한 돈 또는 원재료가 부족합니다.');
    currentTextClient.processingQuote=null;
    return currentTextClient.command(currentRefiningPaths.contracts,{collectionId:currentQuoteData.quote.collectionId,grade:currentQuoteData.quote.grade,quantity:currentQuoteData.quote.outputQuantity,quoteToken:currentQuoteData.quoteToken}, undefined, {
      validateCommandResponse: (currentCommandResponse, currentRequestBody) =>
        validateRefiningCreation(currentCommandResponse, currentGameState, currentFacilityIdentifier, currentQuoteData, currentRequestBody.requestId),
    });
  }
  if(!PROCESSING_CONTRACT_PATTERN.test(currentActionArguments[0]))throw new Error('목록에 표시된 계약 UUID를 입력하세요.');
  // 수령 API는 계약 ID 자체로 멱등 처리하며 requestId 필드를 받지 않는다.
  const currentClaimPath=currentRefiningPaths.claim(currentActionArguments[0]);
  return currentTextClient.command(currentClaimPath, {}, undefined, {
    includeRequestIdentifier: false,
    validateCommandResponse: currentCommandResponse =>
      validateRefiningClaim(currentCommandResponse, currentGameState, currentActionArguments[0].toLowerCase()),
  });
}
