import type {State} from './types';

// 같은 위치에서 플레이어나 채팅방만 바뀌어도 앞선 티켓과 승인 응답은 무효다.
export function chatSessionKey(currentGameState: State) {
  return JSON.stringify([
    currentGameState.me.id, currentGameState.generation, currentGameState.epoch,
    currentGameState.location.id, currentGameState.location.chatRoomId,
  ]);
}
