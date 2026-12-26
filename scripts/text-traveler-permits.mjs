import {travelerPermitPaths} from '../src/client/facility-trade-paths.mjs';
import {validateFacilityTradeResponse} from '../src/client/facility-trade-validation.mjs';
import {canUseFieldFacility, captureFacilityQuoteContext, matchesFacilityQuoteContext, requireCurrentFacilityQuote} from './text-facility-context.mjs';
import {validateTravelerBarterQuote as validateSharedBarterQuote} from '../src/client/traveler-barter-validation.mjs';
// 경비센터 현장 접근과 유료 증서 견적의 터미널 계약.
import {parseTravelerPermitQuote as validateTravelerQuoteResponse, validateTravelerPermitSummary, validateTravelerPurchaseReceipt} from '../src/client/traveler-permit-validation.mjs';
export {validateTravelerQuoteResponse};
const TRAVELER_PERMIT_ACTION = {quote:'quote', barter:'barter', buy:'buy'};
const GUARD_IDENTIFIER_TEXT_PATTERN = /^[a-z][a-z0-9-]*$/;

export function readTravelerGuardCenters(currentGameState) {
  const currentGuardEntries=currentGameState?.map?.guardCenters;
  if(currentGuardEntries===undefined)throw new Error('경비센터 정보가 없습니다. state로 최신 상태를 확인하세요.');
  if(!Array.isArray(currentGuardEntries))throw new Error('경비센터 목록 형식이 올바르지 않습니다.');
  const seenGuardIdentifiers=new Set();
  for(const currentGuardEntry of currentGuardEntries){
    if(!currentGuardEntry || typeof currentGuardEntry.id!=='string' || GUARD_IDENTIFIER_TEXT_PATTERN.exec(currentGuardEntry.id)?.[0]!==currentGuardEntry.id
      || seenGuardIdentifiers.has(currentGuardEntry.id) || typeof currentGuardEntry.name!=='string' || !currentGuardEntry.name
      || typeof currentGuardEntry.cityId!=='string' || !currentGuardEntry.cityId || currentGuardEntry.mapId!==currentGameState.map.id
      || !Number.isSafeInteger(currentGuardEntry.position?.column) || currentGuardEntry.position.column<0
      || !Number.isSafeInteger(currentGuardEntry.position?.row) || currentGuardEntry.position.row<0)throw new Error('경비센터 목록 형식이 올바르지 않습니다.');
    seenGuardIdentifiers.add(currentGuardEntry.id);
  }
  return currentGuardEntries;
}

export function requireTravelerGuardPresence(currentGameState,currentGuardIdentifier) {
  const currentGuardEntry=readTravelerGuardCenters(currentGameState).find(currentGuardEntry=>currentGuardEntry.id===currentGuardIdentifier);
  if(!currentGuardEntry || !canUseFieldFacility(currentGameState)
    || currentGameState.me.position?.column!==currentGuardEntry.position.column || currentGameState.me.position?.row!==currentGuardEntry.position.row)
    throw new Error('전투·조우를 종료하고 해당 경비센터 좌표에 도착하세요.');
  return currentGuardEntry;
}

const TRAVELER_STATUS_DISPLAY_NAMES = {PENDING:'발급 전',VALID:'유효',EXPIRED:'만료'};

export function formatTravelerPermitSummary(currentPermitSummary,currentServerTimestamp,currentPlayerIdentifier) {
  if(currentPermitSummary===undefined)return '현재 서버 응답에 여행자증명서 정보가 없습니다.';
  validateTravelerPermitSummary(currentPermitSummary, currentServerTimestamp, currentPlayerIdentifier);
  const renderedPermitLines=[];
  const sanitizePermitText=currentTextValue=>currentTextValue.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ');
  for(const currentPermitRecord of currentPermitSummary.records){
    const currentIssuedDate = new Date(currentPermitRecord.issuedAt * 1000);
    const currentExpiryDate = new Date(currentPermitRecord.expiresAt * 1000);
    const currentIssuerLabel = currentPermitRecord.issuerName
      ? currentPermitRecord.issuerName + ' [' + currentPermitRecord.issuerId + ']' : currentPermitRecord.issuerId;
    renderedPermitLines.push('여행자증명서 · '+sanitizePermitText(currentPermitRecord.cityName)+' ['+TRAVELER_STATUS_DISPLAY_NAMES[currentPermitRecord.status]+']'
      +' | 증서 '+sanitizePermitText(currentPermitRecord.instanceId)+' | 발급처 '+sanitizePermitText(currentIssuerLabel)
      +' | 발급 '+currentIssuedDate.toISOString()+' | 만료 '+currentExpiryDate.toISOString());
  }
  return renderedPermitLines.join('\n') || '보유한 여행자증명서가 없습니다.';
}

export function parseTravelerBarterSelection(currentCommandArguments) {
  if(currentCommandArguments.length<4||!/^(0|[1-9][0-9]*)$/.test(currentCommandArguments[2]))throw new Error('permit barter 경비센터ID 폰P 재료ID=수량 ... 형식으로 입력하세요.');
  const currentCashAmount=Number(currentCommandArguments[2]);
  if(!Number.isSafeInteger(currentCashAmount))throw new Error('폰 수치가 올바르지 않습니다.');
  const currentMaterialSelection={};
  for(const currentMaterialToken of currentCommandArguments.slice(3)){
    const currentTokenMatch=/^([a-z][a-z0-9]*(?:-[a-z0-9]+)*)=([1-9][0-9]*)$/.exec(currentMaterialToken);
    if(!currentTokenMatch||Object.hasOwn(currentMaterialSelection,currentTokenMatch[1])||!Number.isSafeInteger(Number(currentTokenMatch[2])))throw new Error('재료 ID와 양의 정수 수량을 중복 없이 입력하세요.');
    currentMaterialSelection[currentTokenMatch[1]]=Number(currentTokenMatch[2]);
  }
  return {cashP:currentCashAmount,materials:currentMaterialSelection};
}

export function validateTravelerBarterQuote(currentQuoteResponse,currentGuardEntry,currentSelectedPayment) {
  return validateSharedBarterQuote(currentQuoteResponse,currentGuardEntry,currentSelectedPayment,validateTravelerQuoteResponse);
}

export function formatTravelerBarterPayment(currentPaymentRecord) {
  return '폰 '+currentPaymentRecord.cashP+'P\n'+Object.entries(currentPaymentRecord.materials).map(([currentMaterialIdentifier,currentMaterialQuantity])=>
    currentMaterialIdentifier+' × '+currentMaterialQuantity).join('\n')
    +'\n선택한 폰과 재료를 모두 납부합니다. 거스름돈 없음';
}

async function requestPermitQuote(currentTextClient, currentGuardEntry, currentCommandArguments) {
  const currentQuoteContext = captureFacilityQuoteContext(currentTextClient);
  currentTextClient.travelerQuoteRequest = currentQuoteContext;
  currentTextClient.travelerPermitQuote = null;
  const currentPermitPaths = travelerPermitPaths(currentGuardEntry.id);
  const selectedBarterPayment = currentCommandArguments[0] === TRAVELER_PERMIT_ACTION.barter
    ? parseTravelerBarterSelection(currentCommandArguments) : null;
  const currentRequestStarted = performance.now();
  const receivedPermitQuote = selectedBarterPayment
    ? validateTravelerBarterQuote(await currentTextClient.request(currentPermitPaths.barter, selectedBarterPayment), currentGuardEntry, selectedBarterPayment)
    : validateTravelerQuoteResponse(await currentTextClient.request(currentPermitPaths.quote), currentGuardEntry);
  requireCurrentFacilityQuote(currentTextClient, currentQuoteContext, currentTextClient.travelerQuoteRequest);
  currentTextClient.travelerPermitQuote = {quote:receivedPermitQuote, context:currentQuoteContext, receivedAt:currentRequestStarted};
  const selectedPaymentText = receivedPermitQuote.payment ? formatTravelerBarterPayment(receivedPermitQuote.payment) + '\n' : '';
  const validQuoteSeconds = receivedPermitQuote.expiresAt - receivedPermitQuote.serverTime;
  return selectedPaymentText + `여행자증명서 ${receivedPermitQuote.priceP}P · 현실 7일 · 견적 유효 ${validQuoteSeconds}초 · 발급 확정: permit buy ${currentGuardEntry.id}`;
}

export function executeTravelerPermitCommand(currentTextClient, currentCommandArguments) {
  const [currentActionName, selectedGuardIdentifier] = currentCommandArguments;
  if (!Object.values(TRAVELER_PERMIT_ACTION).includes(currentActionName)
      || (currentActionName !== TRAVELER_PERMIT_ACTION.barter && currentCommandArguments.length !== 2)) {
    throw new Error('permit quote 경비센터ID / permit barter 경비센터ID 폰P 재료ID=수량 / permit buy 경비센터ID로 입력하세요.');
  }
  const originalPlayerState = currentTextClient.state;
  const selectedGuardCenter = requireTravelerGuardPresence(originalPlayerState, selectedGuardIdentifier);
  if (currentActionName !== TRAVELER_PERMIT_ACTION.buy) {
    return requestPermitQuote(currentTextClient, selectedGuardCenter, currentCommandArguments);
  }
  const currentStoredQuote = currentTextClient.travelerPermitQuote;
  if (!currentStoredQuote || !matchesFacilityQuoteContext(currentTextClient, currentStoredQuote.context)
      || currentStoredQuote.quote.guardCenterId !== selectedGuardCenter.id
      || performance.now() - currentStoredQuote.receivedAt >= (currentStoredQuote.quote.expiresAt - currentStoredQuote.quote.serverTime) * 1000) {
    throw new Error('유효한 견적이 없습니다. permit quote 경비센터ID로 먼저 확인하세요.');
  }
  const selectedPermitQuote = currentStoredQuote.quote;
  currentTextClient.travelerPermitQuote = null;
  return currentTextClient.command(travelerPermitPaths(selectedGuardCenter.id).purchases, {
    policyVersion:selectedPermitQuote.policyVersion, priceP:selectedPermitQuote.priceP,
    quotedExpiresAt:selectedPermitQuote.expiresAt, ...(selectedPermitQuote.payment ? {payment:selectedPermitQuote.payment} : {}),
  }, undefined, {
    validateCommandResponse(currentPurchaseResult, originalPurchaseRequest) {
      validateFacilityTradeResponse(currentPurchaseResult, originalPurchaseRequest, originalPlayerState,
        currentPermitReceipt => validateTravelerPurchaseReceipt(currentPermitReceipt, originalPurchaseRequest,
          selectedGuardCenter, originalPlayerState.me.id),
        {allowStateOnly:true});
    },
  });
}
