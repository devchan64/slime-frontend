import {canUseFieldFacility, captureFacilityQuoteContext, matchesFacilityQuoteContext, requireCurrentFacilityQuote} from './text-facility-context.mjs';
import {guildFacilityPaths} from '../src/client/facility-trade-paths.mjs';
import {validateFacilityTradeResponse} from '../src/client/facility-trade-validation.mjs';
import {parseGuildMaterialCatalog,parseGuildMaterialQuote,validateGuildSaleReceipt} from '../src/client/guild-trade-validation.mjs';
export const GUILD_SALE_ACTION = {list:'list',quote:'quote',sell:'sell'};
const GUILD_SALE_IDENTIFIER_PATTERN=/^[a-z][a-z0-9-]{0,99}$/;
export async function executeGuildSaleCommand(currentTextClient,currentCommandArguments){
 const [currentActionName,currentFacilityIdentifier,...currentSaleArguments]=currentCommandArguments;
 if(!Object.values(GUILD_SALE_ACTION).includes(currentActionName)||typeof currentFacilityIdentifier!=='string'||!GUILD_SALE_IDENTIFIER_PATTERN.test(currentFacilityIdentifier)
  ||currentSaleArguments.length!==(currentActionName===GUILD_SALE_ACTION.quote?2:0))throw new Error('materials list 길드ID / materials quote 길드ID 재료ID 수량 / materials sell 길드ID로 입력하세요.');
 const currentGameState=currentTextClient.state;
 if(!canUseFieldFacility(currentGameState))throw new Error('전투·조우를 종료하고 길드에서 재료를 판매하세요.');
 const currentGuildPaths = guildFacilityPaths(currentFacilityIdentifier);
 const currentQuoteContext=captureFacilityQuoteContext(currentTextClient);
 if(currentActionName===GUILD_SALE_ACTION.list){
  const currentCatalogData=parseGuildMaterialCatalog(await currentTextClient.request(currentGuildPaths.materials));
  if (!matchesFacilityQuoteContext(currentTextClient, currentQuoteContext) || currentCatalogData.playerVersion !== currentGameState.me.version) {
    throw new Error('목록 조회 중 세션이나 보유 재료가 변경되었습니다. state 조회 후 다시 확인하세요.');
  }
  return currentCatalogData.items.map(currentMaterialEntry=>`${currentMaterialEntry.nameTranslations.ko} [${currentMaterialEntry.materialId}] × ${currentMaterialEntry.quantity} · 개당 ${currentMaterialEntry.unitPriceP}P`.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ')).join('\n')+'\n회당 판매 상한: '+currentCatalogData.maximumQuantity+'개';
 }
 if(currentActionName===GUILD_SALE_ACTION.quote){
  currentTextClient.guildSaleQuoteRequest = currentQuoteContext;
  currentTextClient.guildSaleQuote=null;
  const [currentMaterialIdentifier,currentQuantityText]=currentSaleArguments;
  if(!GUILD_SALE_IDENTIFIER_PATTERN.test(currentMaterialIdentifier)||!/^\d+$/.test(currentQuantityText)||!Number.isSafeInteger(Number(currentQuantityText))||Number(currentQuantityText)<1)throw new Error('재료 ID와 양의 정수 수량을 입력하세요.');
  const currentQuotePath = currentGuildPaths.materialQuote(currentMaterialIdentifier, currentQuantityText);
  const currentQuoteData=parseGuildMaterialQuote(await currentTextClient.request(currentQuotePath),currentMaterialIdentifier,Number(currentQuantityText));
  requireCurrentFacilityQuote(currentTextClient, currentQuoteContext, currentTextClient.guildSaleQuoteRequest);
  if(currentQuoteData.playerVersion!==currentGameState.me.version)throw new Error('상태가 변경되었습니다. state 조회 후 견적을 다시 확인하세요.');
  currentTextClient.guildSaleQuote={context:currentQuoteContext,facilityId:currentFacilityIdentifier,data:currentQuoteData};
  return `${currentMaterialIdentifier} × ${currentQuoteData.quantity} 판매 · 개당 ${currentQuoteData.unitPriceP}P · 수령 ${currentQuoteData.totalPriceP}P\n판매 확정: materials sell ${currentFacilityIdentifier}`;
 }
 const currentSavedQuote=currentTextClient.guildSaleQuote;
 if(!currentSavedQuote||!matchesFacilityQuoteContext(currentTextClient, currentSavedQuote.context)||currentSavedQuote.facilityId!==currentFacilityIdentifier)throw new Error('현재 상태에서 materials quote로 판매 견적을 먼저 확인하세요.');
 currentTextClient.guildSaleQuote=null;
 const currentQuoteData=currentSavedQuote.data;
 return currentTextClient.command(currentGuildPaths.materialSales, {
   materialId:currentQuoteData.materialId, quantity:currentQuoteData.quantity,
   policyVersion:currentQuoteData.policyVersion, unitPriceP:currentQuoteData.unitPriceP,
 }, undefined, {
   validateCommandResponse(currentSaleResult, originalSaleRequest) {
     validateFacilityTradeResponse(currentSaleResult, originalSaleRequest, currentGameState,
       currentSaleReceipt => validateGuildSaleReceipt(currentSaleReceipt, originalSaleRequest, currentFacilityIdentifier),
       {allowStateOnly:true});
   },
 });
}
