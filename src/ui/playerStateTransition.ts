import {isIsolatedWorldPosition} from '../client/townRecovery';
import {canUseCostumes} from '../client/costumeAccess';
import {BATTLE_ACTION_TYPE, PLAYER_GAME_MODE, PREPARING_BATTLE_STATUS} from '../client/gameContract';
import {FIELD_MODE} from '../client/travelContract';
import type {State} from '../client/types';
import {withFinalAction} from '../game/battle/actionTimeline';

export const PLAYER_PAGE_HASH = {
  world: '#/world',
  players: '#/players',
  settings: '#/players/settings',
  menu: '#/menu',
  automaticPattern: '#/menu/automatic-pattern',
  costumes: '#/menu/costumes',
  terms: '#/terms',
  gameSettings: '#/settings/game',
} as const;

type PlayerScreenInput = {
  loginPending?: boolean;
  state: State | null;
  playerRoute: string;
  worldGeneration: number | null;
  hasBattleReport: boolean;
  battleReportIsReady: boolean;
  requiresSessionLogin: boolean;
};

// 전투 중에는 메뉴 주소를 무시한다. 결과 연출 동안만 캔버스를 유지하고 재로그인 안내에서는 해제한다.
export function resolvePlayerScreen(currentScreenInput: PlayerScreenInput) {
  const {state, playerRoute, worldGeneration, hasBattleReport, battleReportIsReady, requiresSessionLogin} = currentScreenInput;
  const canOpenSettings = !hasBattleReport && !!state && !state.battle && !state.me.battleId &&
    state.me.mode !== PLAYER_GAME_MODE.inBattle;
  const costumesAvailable = canUseCostumes(state?.me);
  const automaticPatternPage = canOpenSettings && playerRoute === PLAYER_PAGE_HASH.automaticPattern;
  const costumeInventoryPage = canOpenSettings && costumesAvailable && playerRoute === PLAYER_PAGE_HASH.costumes;
  const menuPage = canOpenSettings && (playerRoute === PLAYER_PAGE_HASH.menu ||
    (!costumesAvailable && playerRoute === PLAYER_PAGE_HASH.costumes));
  const userTermsPage = canOpenSettings && playerRoute === PLAYER_PAGE_HASH.terms;
  const gameSettingsPage = canOpenSettings && playerRoute === PLAYER_PAGE_HASH.gameSettings;
  const settingsPage = canOpenSettings && playerRoute === PLAYER_PAGE_HASH.settings;
  const hasMenuScreen = menuPage || automaticPatternPage || costumeInventoryPage || userTermsPage || gameSettingsPage || settingsPage;
  // 전투 복구 상태가 먼저 도착해도 로그인 안내가 닫힌 뒤 캔버스를 초기화한다.
  const inWorld = !currentScreenInput.loginPending && !requiresSessionLogin && !battleReportIsReady && !hasMenuScreen && !!state &&
    worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby && state.me.mode !== PLAYER_GAME_MODE.away;
  const townRecoveryRequired = inWorld && !hasBattleReport && isIsolatedWorldPosition(state);
  return {inWorld: inWorld && !townRecoveryRequired, townRecoveryRequired, menuPage, automaticPatternPage, costumesAvailable, costumeInventoryPage, userTermsPage, gameSettingsPage, settingsPage};
}

type BattlePreparationInput = {
  state: State | null;
  inWorld: boolean;
  connected: boolean;
  minimumElapsed: boolean;
  renderedLocation: string;
  chatPending: boolean;
  renderFailed: boolean;
};

export function resolveBattlePreparation(currentBattleView: BattlePreparationInput) {
  const {state, inWorld, connected, minimumElapsed, renderedLocation, chatPending, renderFailed} = currentBattleView;
  if (!inWorld || !state?.battle || state.battle.status !== PREPARING_BATTLE_STATUS) return null;
  if (!connected || chatPending || !minimumElapsed || renderFailed || renderedLocation !== state.location.id ||
      !state.location.roomReady || state.me.requiresStartSpawn || state.battle.ready?.includes(state.me.id)) return null;
  return {type: BATTLE_ACTION_TYPE.ready, battleId: state.battle.id, turnId: state.battle.turnId};
}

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

/** 호송처럼 스토리 명령 자체가 장소를 바꾸면 새 필드 준비 후 다음 대화를 확인한다. */
export function storyTransferGeneration(previous: State, current: State): number | null {
  if (current.battle || current.me.mode !== FIELD_MODE || current.me.id !== previous.me.id) return null;
  if (current.location.id === previous.location.id || !current.me.storyPrologue) return null;
  return current.generation;
}
