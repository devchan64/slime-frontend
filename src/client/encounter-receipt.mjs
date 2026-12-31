// 전투 준비 영수증은 발행 당시 상태다. 같은 세션에서 영수증과 화면 양쪽을 따라잡은 조회만 사용한다.
export function coversEncounterReceipt(currentPlayerState, receiptPlayerState, latestPlayerState) {
  return [receiptPlayerState, latestPlayerState].every(candidatePlayerState => candidatePlayerState?.me?.id === currentPlayerState.me.id &&
    candidatePlayerState.generation === currentPlayerState.generation && candidatePlayerState.epoch === currentPlayerState.epoch &&
    Number.isSafeInteger(candidatePlayerState.cursor) && Number.isSafeInteger(candidatePlayerState.me.version)) &&
    latestPlayerState.cursor >= Math.max(currentPlayerState.cursor, receiptPlayerState.cursor) &&
    latestPlayerState.me.version >= Math.max(currentPlayerState.me.version, receiptPlayerState.me.version) &&
    (latestPlayerState.cursor > currentPlayerState.cursor || latestPlayerState.serverTime >= currentPlayerState.serverTime);
}
