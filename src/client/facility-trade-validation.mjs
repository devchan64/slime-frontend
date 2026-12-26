// GUI는 영수증을 요구한다. 터미널의 이전 상태 전용 응답은 거래 필드가 하나라도 있으면 허용하지 않는다.
export function validateFacilityTradeResponse(currentTradeResponse, originalTradeRequest, originalPlayerState, validateTradeReceipt, {allowStateOnly = false} = {}) {
  const receivedPlayerState = currentTradeResponse?.state;
  const receivedPlayerVersion = receivedPlayerState?.me?.version;
  if (!originalPlayerState || receivedPlayerState?.me?.id !== originalPlayerState.me.id
      || receivedPlayerState.generation !== originalPlayerState.generation
      || !Number.isSafeInteger(receivedPlayerVersion) || receivedPlayerVersion < originalTradeRequest.expectedVersion) {
    throw new Error('거래 응답의 플레이어·세대·버전이 요청과 다릅니다.');
  }

  if (allowStateOnly && Object.keys(currentTradeResponse).length === 1) return;
  validateTradeResultEnvelope(currentTradeResponse, originalTradeRequest);
  validateTradeReceipt(currentTradeResponse.receipt);
}

// 시설 거래와 카드 명령은 최초 처리 시 한 번 버전을 올리고 재전송에는 저장된 결과를 돌려준다.
export function validateTradeResultEnvelope(currentTradeResponse, originalTradeRequest) {
  const receivedPlayerState = currentTradeResponse?.state;
  const receivedPlayerVersion = receivedPlayerState?.me?.version;
  if (!currentTradeResponse?.receipt || receivedPlayerVersion !== originalTradeRequest.expectedVersion + 1
      || (Object.hasOwn(currentTradeResponse, 'ok') && currentTradeResponse.ok !== true)
      || (Object.hasOwn(currentTradeResponse, 'requestId') && currentTradeResponse.requestId !== originalTradeRequest.requestId)
      || (Object.hasOwn(currentTradeResponse, 'version') && currentTradeResponse.version !== receivedPlayerVersion)
      || (Object.hasOwn(currentTradeResponse, 'cursor') && currentTradeResponse.cursor !== receivedPlayerState.cursor)) {
    throw new Error('거래 영수증과 상태가 일치하지 않습니다.');
  }
}
