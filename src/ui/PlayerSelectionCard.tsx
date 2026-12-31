import {garamStep} from '../client/garamStep';
import {STORY_PLAYBACK_STATUS} from '../client/story-playback.mjs';
import {canOpenCharacterStory, SAENYEOK_SEASON} from '../client/worldSeriesContract';
import {protagonistName} from '../client/protagonist';
import type { State } from "../client/types";
import { useTranslation } from "../i18n";
import { PlayerIdlePortrait } from "./PlayerIdlePortrait";
import { PlayerDeparture } from "./PlayerDeparture";

type PlayerSelectionCardProps = {
  currentPlayerState: State["me"];
  actionsAreDisabled: boolean;
  openPlayerSettings: () => unknown;
  openAccountRewards: () => unknown;
  enterCurrentWorld: () => unknown;
};

function canRereadSaenyeokEnding(player: State["me"]) {
  // 장면 검수 저장본은 본편 자격 확인에서 제외되므로 완결 안내도 표시하지 않는다.
  if (player.achievementSeasonId !== SAENYEOK_SEASON || !canOpenCharacterStory(player) ||
      player.regionReviewActive || player.developerStoryReplayActive ||
      player.worldSeries?.seasonId !== SAENYEOK_SEASON || !player.worldSeries.qualified) return false;

  const step = garamStep(player.storyPrologue);
  return step?.characterStory === SAENYEOK_SEASON && step.status === STORY_PLAYBACK_STATUS.completed &&
    step.traceJourney?.endingReached === true && !step.traceReview && !step.traceTravel &&
    !!step.traceLines?.length;
}

export function PlayerSelectionCard({
  currentPlayerState, actionsAreDisabled, openPlayerSettings, openAccountRewards, enterCurrentWorld,
}: PlayerSelectionCardProps) {
  const { t: translatePlayerMessage, locale } = useTranslation();
  return <article class="player-selection-card" aria-label={translatePlayerMessage("app.myPlayer")}>
    <div class="player-selection-identity">
      <PlayerIdlePortrait currentPlayerState={currentPlayerState} />
      <div class="player-selection-summary">
        <span class="player-selection-status">{translatePlayerMessage("app.currentPlayer")}</span>
        <h2>{protagonistName(currentPlayerState, locale, translatePlayerMessage('common.heroName'))}</h2>
        <p>{translatePlayerMessage('common.accountNickname')} · {currentPlayerState.name}</p>
        <p>{canRereadSaenyeokEnding(currentPlayerState)
          ? translatePlayerMessage("app.saenyeokEndingRead", {
              menu: translatePlayerMessage("app.adventureMenu"),
              story: translatePlayerMessage("journal.storyTitle"),
            })
          : translatePlayerMessage("app.continueAdventure")}</p>
      </div>
    </div>
    <nav class="player-selection-actions" aria-label={translatePlayerMessage("app.playerNavigation")}>
      <button class="secondary" disabled={actionsAreDisabled} onClick={openPlayerSettings}>
        {translatePlayerMessage("app.playerSettings")}
      </button>
      <button class="secondary" aria-haspopup="dialog" onClick={openAccountRewards}>
        {translatePlayerMessage("rewards.title")}
      </button>
    </nav>
    <PlayerDeparture me={currentPlayerState} disabled={actionsAreDisabled}
      onSettings={openPlayerSettings} onEnter={enterCurrentWorld} />
  </article>;
}
