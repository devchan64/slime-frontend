import {PLAYER_GAME_MODE} from '../client/gameContract';
import {FIELD_MODE} from '../client/travelContract';
import type {State} from '../client/types';
import {withFinalAction} from '../game/battle/actionTimeline';

// 같은 플레이어가 지켜본 전투만 마지막 장면을 재생한다. 세대가 바뀌면 결과만 표시한다.
function resolveBattleReport(previousGameState: State | null, receivedGameState: State) {
  const receivedPlayerState = receivedGameState.me;
  const latestBattleResult = receivedPlayerState.lastResult;
  if (!previousGameState || previousGameState.me.id !== receivedPlayerState.id ||
      receivedPlayerState.mode !== FIELD_MODE || receivedPlayerState.battleId || !latestBattleResult?.battleId ||
      latestBattleResult.battleId === previousGameState.me.lastResult?.battleId) return null;

  const previouslyObservedBattle = previousGameState.battle;
  const canReplayBattle = previouslyObservedBattle?.id === latestBattleResult.battleId &&
    previousGameState.generation === receivedGameState.generation;
  const finalSceneSnapshot = canReplayBattle && previouslyObservedBattle ? {
    ...previousGameState,
    battle: withFinalAction(previouslyObservedBattle, latestBattleResult.finalAction),
  } : null;
  return {latestBattleResult, finalSceneSnapshot};
}

export function resolvePlayerStateTransition(previousGameState: State | null, receivedGameState: State) {
  const receivedPlayerState = receivedGameState.me;
  const interruptedBattleId = receivedPlayerState.lastFieldInterruption?.battleId;
  return {
    hasChangedPlayer: !!previousGameState && previousGameState.me.id !== receivedPlayerState.id,
    shouldStopWalking: !!interruptedBattleId && interruptedBattleId !== previousGameState?.me.lastFieldInterruption?.battleId,
    shouldRestoreBattle: !!receivedGameState.battle && receivedPlayerState.mode === PLAYER_GAME_MODE.inBattle &&
      receivedPlayerState.battleId === receivedGameState.battle.id,
    pendingBattleReport: resolveBattleReport(previousGameState, receivedGameState),
  };
}
