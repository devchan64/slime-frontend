import {canUseFieldFacility} from './text-facility-context.mjs';
import {ACCOUNT_CARDS_PATH, bookshopCardPaths, consumeCardPath} from '../src/client/account-inventory-paths.mjs';
import {parseSkillCardInventory,validateSkillCardCommandResponse} from '../src/client/skill-card-validation.mjs';
const SKILL_CARD_IDENTIFIER_PATTERN=/^[a-z][a-z0-9-]{0,99}$/;
function sanitizeCardDisplayText(currentDisplayText){return currentDisplayText.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ');}
export const SKILL_CARD_ACTION = {list:'list', shop:'shop', buy:'buy', use:'use'};

function captureCardRequestContext(currentTextClient) {
  const currentGameState = currentTextClient.state;
  const currentPlayerData = currentGameState?.me;
  return {
    version:currentPlayerData?.version,
    session:JSON.stringify([
      currentTextClient.tokens?.user_id, currentPlayerData?.id, currentGameState?.generation, currentGameState?.epoch,
      currentGameState?.location?.id, currentGameState?.map?.id, currentPlayerData?.position?.column,
      currentPlayerData?.position?.row, currentPlayerData?.mode, currentPlayerData?.battleId,
      !!currentGameState?.battle, !!currentGameState?.reservation,
    ]),
  };
}

function requireCurrentCardRequest(currentTextClient, originalCardRequest) {
  if (currentTextClient.skillCardQuoteRequest !== originalCardRequest) throw new Error('더 최근에 요청한 카드 목록을 확인하세요.');
  const receivedCardContext = captureCardRequestContext(currentTextClient);
  if (originalCardRequest.session !== receivedCardContext.session) {
    throw new Error('카드 조회 중 플레이어·세션·위치가 변경되었습니다. 다시 조회하세요.');
  }
  return receivedCardContext;
}

// 목록을 기다리던 중의 상태 변경은 거절한다. 명시적으로 상태를 동기화할 때만 버전 차이를 허용한다.
async function readSkillCardInventory(currentTextClient, selectedBookshopIdentifier) {
  const originalRequestTokens = currentTextClient.tokens;
  const originalCardRequest = captureCardRequestContext(currentTextClient);
  currentTextClient.skillCardQuoteRequest = originalCardRequest;
  currentTextClient.skillCardQuote = null;
  const currentRequestPath = selectedBookshopIdentifier ? bookshopCardPaths(selectedBookshopIdentifier).catalog : ACCOUNT_CARDS_PATH;
  const receivedCardInventory = parseSkillCardInventory(await currentTextClient.request(currentRequestPath));
  if (currentTextClient.tokens !== originalRequestTokens) throw new Error('카드 조회 중 로그인 정보가 변경되었습니다.');
  let currentRequestContext = requireCurrentCardRequest(currentTextClient, originalCardRequest);
  if (currentRequestContext.version !== originalCardRequest.version) throw new Error('상태가 변경되었습니다. 카드 목록을 다시 확인하세요.');
  if (selectedBookshopIdentifier && !receivedCardInventory.catalog) throw new Error('서점 카드 목록이 누락되었습니다.');
  if (receivedCardInventory.playerVersion !== currentRequestContext.version) {
    await currentTextClient.snapshot();
    currentRequestContext = requireCurrentCardRequest(currentTextClient, originalCardRequest);
    if (receivedCardInventory.playerVersion !== currentRequestContext.version) throw new Error('상태가 변경되었습니다. 카드 목록을 다시 확인하세요.');
  }
  currentTextClient.skillCardQuote = {context:currentRequestContext,facilityId:selectedBookshopIdentifier,data:receivedCardInventory};
  return receivedCardInventory;
}

export async function executeSkillCardCommand(currentTextClient, currentCommandArguments) {
 const [currentActionName,currentTargetIdentifier] = currentCommandArguments;
 const requestsStoredCards = currentActionName === SKILL_CARD_ACTION.list;
 const requiresCardTarget = [SKILL_CARD_ACTION.shop, SKILL_CARD_ACTION.buy, SKILL_CARD_ACTION.use].includes(currentActionName);
 if (!(requestsStoredCards && currentCommandArguments.length === 1)
     && !(requiresCardTarget && currentCommandArguments.length === 2 && SKILL_CARD_IDENTIFIER_PATTERN.test(currentTargetIdentifier))) {
   throw new Error('cards list / cards shop 서점ID / cards buy 카드ID / cards use 카드ID로 입력하세요.');
 }
 if (!currentTextClient.state || !currentTextClient.tokens?.user_id) throw new Error('먼저 로그인하고 플레이어 상태를 조회하세요.');
 if (requestsStoredCards || currentActionName === SKILL_CARD_ACTION.shop) {
  const currentInventoryPage = await readSkillCardInventory(currentTextClient, requestsStoredCards ? null : currentTargetIdentifier);
  if(requestsStoredCards)return currentInventoryPage.cards.length?currentInventoryPage.cards.map(currentCardEntry=>sanitizeCardDisplayText(
   `${currentCardEntry.nameTranslations.ko} [${currentCardEntry.cardId}] · 문해 요구 ${currentCardEntry.literacyRequired} / 현재 ${currentCardEntry.currentLiteracy} · 무기한 보관 · 사용 시 소모하고 스킬 레벨 0 습득`)).join('\n')+'\n사용 확정: cards use 카드ID':'보관 중인 스킬카드가 없습니다.';
  return currentInventoryPage.catalog.map(currentCardEntry=>sanitizeCardDisplayText(
   `${currentCardEntry.nameTranslations.ko} [${currentCardEntry.cardId}] · ${currentCardEntry.priceP} P · 사용 문해 ${currentCardEntry.literacyRequired} · ${currentCardEntry.learned?'이미 습득':currentCardEntry.owned?'보관 중':'구매 가능'}`)).join('\n')+'\n구매 확정: cards buy 카드ID';
 }
 const currentGameState = currentTextClient.state;
 if (!canUseFieldFacility(currentGameState)) throw new Error('전투·조우를 종료하고 필드에서 스킬카드를 이용하세요.');
 const currentSavedQuote = currentTextClient.skillCardQuote;
 const currentRequestContext = captureCardRequestContext(currentTextClient);
 if (!currentSavedQuote || currentSavedQuote.context.session !== currentRequestContext.session
     || currentSavedQuote.context.version !== currentRequestContext.version) {
   throw new Error('cards shop 또는 cards list로 가격·사용 조건을 먼저 확인하세요.');
 }
 const currentSelectedCard=(currentActionName===SKILL_CARD_ACTION.buy?currentSavedQuote.data.catalog:currentSavedQuote.data.cards)?.find(currentCardEntry=>currentCardEntry.cardId===currentTargetIdentifier);
 if(!currentSelectedCard||currentSelectedCard.learned)throw new Error('조회한 목록에서 미습득 스킬카드를 선택하세요.');
 if(currentActionName===SKILL_CARD_ACTION.buy&&(!currentSavedQuote.facilityId||currentSelectedCard.owned))throw new Error('서점 목록에서 보관 중이지 않은 카드를 선택하세요.');
 if(currentActionName===SKILL_CARD_ACTION.use&&currentSelectedCard.currentLiteracy<currentSelectedCard.literacyRequired)throw new Error('카드 사용에 필요한 문해 레벨이 부족합니다.');
 const currentCommandIdentity=currentActionName===SKILL_CARD_ACTION.buy?{kind:'purchase',cardId:currentTargetIdentifier,facilityId:currentSavedQuote.facilityId,definitionVersion:currentSelectedCard.definitionVersion,priceP:currentSelectedCard.priceP}:{kind:'use',cardId:currentTargetIdentifier};
 const currentCommandPath=currentActionName===SKILL_CARD_ACTION.buy?bookshopCardPaths(currentSavedQuote.facilityId).purchase:consumeCardPath(currentTargetIdentifier);
 const currentCommandPayload=currentActionName===SKILL_CARD_ACTION.buy?{cardId:currentTargetIdentifier,definitionVersion:currentSelectedCard.definitionVersion,priceP:currentSelectedCard.priceP}:{};
 currentTextClient.skillCardQuote=null;
 return currentTextClient.command(currentCommandPath,currentCommandPayload,()=>sanitizeCardDisplayText(
  `${currentSelectedCard.nameTranslations.ko} · ${currentActionName===SKILL_CARD_ACTION.buy?'구매 완료 · 계정 보관함 지급':'소모 완료 · 스킬 습득'}`),{
  includeRequestIdentifier:true,
  validateCommandResponse:(currentCommandResult,currentRequestBody)=>validateSkillCardCommandResponse(currentCommandResult,{
   playerId:currentGameState.me.id,generation:currentGameState.generation,expectedVersion:currentRequestBody.expectedVersion,requestId:currentRequestBody.requestId,
   command:currentCommandIdentity,grantsSkill:currentSelectedCard.grantsSkill,
  }),
 });
}
