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
        <p>{translatePlayerMessage("app.continueAdventure")}</p>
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
