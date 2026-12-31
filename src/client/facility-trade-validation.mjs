// GUI는 영수증을 요구한다. 터미널의 이전 상태 전용 응답은 거래 필드가 하나라도 있으면 허용하지 않는다.
export function validateFacilityTradeResponse(currentTradeResponse, originalTradeRequest, originalPlayerState, validateTradeReceipt, {allowStateOnly = false, citizenshipReplay = false} = {}) {
  const receivedPlayerState = currentTradeResponse?.state;
  const receivedPlayerVersion = receivedPlayerState?.me?.version;
  if (!originalPlayerState || receivedPlayerState?.me?.id !== originalPlayerState.me.id
      || receivedPlayerState.generation !== originalPlayerState.generation
      || !Number.isSafeInteger(receivedPlayerVersion) || receivedPlayerVersion < originalTradeRequest.expectedVersion) {
    throw new Error('거래 응답의 플레이어·세대·버전이 요청과 다릅니다.');
  }

  if (allowStateOnly && Object.keys(currentTradeResponse).length === 1) return;
  validateTradeResultEnvelope(currentTradeResponse, originalTradeRequest, citizenshipReplay);
  validateTradeReceipt(currentTradeResponse.receipt);
}

// 시민권 재확인만 발급 버전과 최신 상태 버전을 분리한다. 기존 응답은 정확히 한 버전 증가해야 한다.
export function validateTradeResultEnvelope(currentTradeResponse, originalTradeRequest, citizenshipReplay = false) {
  const receivedPlayerState = currentTradeResponse?.state;
  const receivedPlayerVersion = receivedPlayerState?.me?.version;
  const issuedVersion = originalTradeRequest.expectedVersion + 1;
  const replay = citizenshipReplay && Object.hasOwn(currentTradeResponse ?? {}, 'citizenshipIssuedVersion');
  const versionMatches = replay
    ? currentTradeResponse.citizenshipIssuedVersion === issuedVersion
      && Number.isSafeInteger(receivedPlayerVersion) && receivedPlayerVersion >= issuedVersion
      && currentTradeResponse.version === receivedPlayerVersion && currentTradeResponse.requestId === originalTradeRequest.requestId
      && Number.isSafeInteger(currentTradeResponse.cursor)
    : receivedPlayerVersion === issuedVersion;
  if (!currentTradeResponse?.receipt || !versionMatches
      || (Object.hasOwn(currentTradeResponse, 'ok') && currentTradeResponse.ok !== true)
      || (Object.hasOwn(currentTradeResponse, 'requestId') && currentTradeResponse.requestId !== originalTradeRequest.requestId)
      || (Object.hasOwn(currentTradeResponse, 'version') && currentTradeResponse.version !== receivedPlayerVersion)
      || (Object.hasOwn(currentTradeResponse, 'cursor') && currentTradeResponse.cursor !== receivedPlayerState.cursor)) {
    throw new Error('거래 영수증과 상태가 일치하지 않습니다.');
  }
}
