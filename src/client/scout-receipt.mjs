export const SCOUT_COMMAND_PATH='/v1/game/skills/scout';
export const MONSTER_AVAILABLE_STATE='AVAILABLE';

// 필드 이동과 자연 회복은 플레이어 이벤트 순번을 바꾸지 않을 수 있다.
export function staleScoutSnapshot(currentPlayerState,scoutReceiptState){
  if(!currentPlayerState || currentPlayerState.generation!==scoutReceiptState.generation || currentPlayerState.epoch!==scoutReceiptState.epoch ||
      currentPlayerState.me.id!==scoutReceiptState.me.id || currentPlayerState.cursor!==scoutReceiptState.cursor)return false;
  return currentPlayerState.version>scoutReceiptState.version || currentPlayerState.me.version>scoutReceiptState.me.version ||
    currentPlayerState.serverTime>scoutReceiptState.serverTime;
}

// 같은 순번에서 필드와 결제 버전의 순서가 반대라면 한쪽을 임의로 채택하지 않는다.
export function needsScoutRefresh(currentPlayerState,scoutReceiptState){
  return staleScoutSnapshot(currentPlayerState,scoutReceiptState) && currentPlayerState.me.version<scoutReceiptState.me.version;
}

export function coversScoutReceipt(currentPlayerState,latestPlayerState,scoutReceiptState){
  return latestPlayerState.me.id===currentPlayerState.me.id && latestPlayerState.generation===currentPlayerState.generation &&
    latestPlayerState.epoch===currentPlayerState.epoch && latestPlayerState.cursor>=currentPlayerState.cursor &&
    latestPlayerState.me.version>=Math.max(scoutReceiptState.me.version,currentPlayerState.me.version) &&
    !(latestPlayerState.version<currentPlayerState.version) && !staleScoutSnapshot(currentPlayerState,latestPlayerState);
}
