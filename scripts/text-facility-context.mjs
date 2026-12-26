export const GUILD_FACILITY_KIND = 'guild';
const FACILITY_FIELD_MODE = 'FIELD';

export function canUseFieldFacility(currentGameState) {
  return currentGameState?.me.mode === FACILITY_FIELD_MODE && !currentGameState.me.battleId
    && !currentGameState.battle && !currentGameState.reservation;
}

// 인증 교체가 확정된 뒤에만 해제한다. 전송한 명령의 재시도 본문은 별도로 관리한다.
export function clearFacilityQuotes(currentTextClient) {
  currentTextClient.partyCandidatePage = null;
  currentTextClient.partyCandidateRequest = null;
  currentTextClient.skillCardQuote = null;
  currentTextClient.skillCardQuoteRequest = null;
  currentTextClient.guildSaleQuote = null;
  currentTextClient.guildSaleQuoteRequest = null;
  currentTextClient.citizenshipQuote = null;
  currentTextClient.citizenshipQuoteRequest = null;
  currentTextClient.travelerPermitQuote = null;
  currentTextClient.travelerQuoteRequest = null;
  currentTextClient.processingQuote = null;
  currentTextClient.processingQuoteRequest = null;
}

// 토큰 교체와 같은 세션 안의 이동·재고 변경을 구분한다. 토큰 자체는 직렬화하지 않는다.
export function captureFacilityQuoteContext(currentTextClient) {
  const currentGameState = currentTextClient.state;
  const currentPlayerData = currentGameState.me;
  return {
    tokens: currentTextClient.tokens,
    identity: JSON.stringify([
      currentTextClient.tokens?.user_id, currentPlayerData.id, currentPlayerData.version,
      currentGameState.generation, currentGameState.epoch, currentGameState.location?.id, currentGameState.map?.id,
      currentPlayerData.position?.column, currentPlayerData.position?.row,
    ]),
  };
}

export function matchesFacilityQuoteContext(currentTextClient, originalQuoteContext) {
  return canUseFieldFacility(currentTextClient.state)
    && currentTextClient.tokens === originalQuoteContext.tokens
    && captureFacilityQuoteContext(currentTextClient).identity === originalQuoteContext.identity;
}

// 같은 거래창에서 새 견적을 요청했다면 이전 응답으로 선택을 되돌리지 않는다.
export function requireCurrentFacilityQuote(currentTextClient, originalQuoteContext, latestQuoteContext) {
  if (originalQuoteContext !== latestQuoteContext) throw new Error('더 최근에 요청한 견적을 확인하세요.');
  if (!matchesFacilityQuoteContext(currentTextClient, originalQuoteContext)) {
    throw new Error('조회 중 세션이나 위치·상태가 변경되었습니다. 다시 견적을 받으세요.');
  }
}
