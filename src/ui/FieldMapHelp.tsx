import type { Position, State } from '../client/types';
import { heightAt } from '../game/terrain/elevation';
import { useTranslation } from '../i18n';
import { FieldLocationHelp, type Walking } from './FieldPanel';
import { sameCell } from './fieldNavigation';
import { TerrainLegend } from './TerrainLegend';
import {PLAYER_GAME_MODE} from '../client/gameContract';
import {MONSTER_COOLDOWN_STATE} from '../client/fieldTarget';

export function FieldSelectionHelp({ walking, currentFieldState, selectedFieldPosition }: {
  walking?: Walking | null;
  currentFieldState: State; selectedFieldPosition: Position | null;
}) {
  const { t: translateHelpMessage } = useTranslation();
  const selectedMonsterPresent = selectedFieldPosition !== null && currentFieldState.monsters.some(
    currentMonsterEntry => currentMonsterEntry.state !== MONSTER_COOLDOWN_STATE && sameCell(currentMonsterEntry.position, selectedFieldPosition),
  );
  return <div class="field-help-context" aria-live="polite">
      {!selectedFieldPosition ? <p>{translateHelpMessage('app.fieldPickHint')}</p>
        : selectedMonsterPresent ? <>
          <p class="field-help-coordinates">{translateHelpMessage('field.compactCoordinates', {
            column: selectedFieldPosition.column, row: selectedFieldPosition.row,
            height: heightAt(selectedFieldPosition, currentFieldState.map),
          })}</p>
        </> : <FieldLocationHelp walking={walking} state={currentFieldState} selected={selectedFieldPosition} />}
    </div>;
}

export function FieldMapHelp({ currentFieldState, walking }: { currentFieldState: State; walking: Walking | null }) {
  const { t: translateHelpMessage } = useTranslation();
  function positionStatus() {
    if (currentFieldState.me.mode === PLAYER_GAME_MODE.reserved) return translateHelpMessage('app.reserved');
    if (walking?.stopping) return translateHelpMessage('field.stopRequested');
    if (walking) return translateHelpMessage('field.walked', { completed: walking.completed, total: walking.total });
    if (currentFieldState.me.fieldRest?.active) return translateHelpMessage('field.resting');
    return translateHelpMessage('app.exploring');
  }
  return <section class="card field-help-card" aria-label={translateHelpMessage('app.fieldHelp')}>
    <details><summary>{translateHelpMessage('app.fieldHelp')}</summary>
    <ul class="field-help-controls" aria-label={translateHelpMessage('app.cameraControls')}>
      <li>{translateHelpMessage('app.fieldHelpSelection')}</li>
      <li>{translateHelpMessage('app.fieldHelpSelect')}</li>
      <li>{translateHelpMessage('app.fieldHelpCamera')}</li>
      <li>{translateHelpMessage('app.fieldHelpReset')}</li>
      <li>{translateHelpMessage('app.fieldHelpEncounter')}</li>
      <li>{translateHelpMessage('field.restHint')}</li>
      <li>{translateHelpMessage('field.terrainFpHelp')}</li>
    </ul>
    <TerrainLegend />
    </details>
    <p class="field-help-position">{translateHelpMessage('app.position', {
      column: currentFieldState.me.position.column, row: currentFieldState.me.position.row,
      status: positionStatus(),
    })}</p>
  </section>;
}
