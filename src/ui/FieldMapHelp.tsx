import type { Position, State } from '../client/types';
import { heightAt } from '../game/terrain/elevation';
import { useTranslation } from '../i18n';
import { FieldLocationHelp } from './FieldPanel';
import { sameCell } from './fieldNavigation';
import { TerrainLegend } from './TerrainLegend';

export function FieldSelectionHelp({ currentFieldState, selectedFieldPosition }: {
  currentFieldState: State; selectedFieldPosition: Position | null;
}) {
  const { t: translateHelpMessage } = useTranslation();
  const selectedMonsterPresent = selectedFieldPosition !== null && currentFieldState.monsters.some(
    currentMonsterEntry => currentMonsterEntry.state !== 'COOLDOWN' && sameCell(currentMonsterEntry.position, selectedFieldPosition),
  );
  return <div class="field-help-context" aria-live="polite">
      {!selectedFieldPosition ? <p>{translateHelpMessage('app.fieldPickHint')}</p>
        : selectedMonsterPresent ? <>
          <p class="field-help-coordinates">{translateHelpMessage('field.compactCoordinates', {
            column: selectedFieldPosition.column, row: selectedFieldPosition.row,
            height: heightAt(selectedFieldPosition, currentFieldState.map),
          })}</p>
          <p>{translateHelpMessage('app.fieldHelpEncounter')}</p>
        </> : <FieldLocationHelp state={currentFieldState} selected={selectedFieldPosition} />}
    </div>;
}

export function FieldMapHelp({ currentFieldState }: { currentFieldState: State }) {
  const { t: translateHelpMessage } = useTranslation();
  return <section class="card field-help-card" aria-label={translateHelpMessage('app.fieldHelp')}>
    <details><summary>{translateHelpMessage('app.fieldHelp')}</summary>
    <ul class="field-help-controls" aria-label={translateHelpMessage('app.cameraControls')}>
      <li>{translateHelpMessage('app.fieldHelpSelection')}</li>
      <li>{translateHelpMessage('app.fieldHelpSelect')}</li>
      <li>{translateHelpMessage('app.fieldHelpCamera')}</li>
      <li>{translateHelpMessage('app.fieldHelpReset')}</li>
      <li>{translateHelpMessage('field.restHint')}</li>
      <li>{translateHelpMessage('field.terrainFpHelp')}</li>
    </ul>
    <TerrainLegend />
    </details>
    <p class="field-help-position">{translateHelpMessage('app.position', {
      column: currentFieldState.me.position.column, row: currentFieldState.me.position.row,
      status: translateHelpMessage(currentFieldState.me.mode === 'RESERVED' ? 'app.reserved' : 'app.exploring'),
    })}</p>
  </section>;
}
