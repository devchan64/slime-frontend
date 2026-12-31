import type { Position, State } from '../client/types';
import { heightAt } from '../game/terrain/elevation';
import { useTranslation } from '../i18n';
import { FieldLocationHelp, walkedLabel, type Walking } from './FieldPanel';
import {FIELD_MODE} from '../client/travelContract';
import { sameCell } from './fieldNavigation';
import { TerrainLegend } from './TerrainLegend';
import {PLAYER_GAME_MODE} from '../client/gameContract';
import {MONSTER_COOLDOWN_STATE} from '../client/fieldTarget';

import {hasFacilityServices} from './cityFacilityServices';

export function FieldSelectionHelp({ onOpenEntrance, walking, currentFieldState, selectedFieldPosition, guidedRoute }: {
  onOpenEntrance?: (position:Position)=>void;
  guidedRoute?: Position[] | null;
  walking?: Walking | null;
  currentFieldState: State; selectedFieldPosition: Position | null;
}) {
  const { t: translateHelpMessage } = useTranslation();
  // 현재 응답의 출구와 좌표를 대조한다. 목적지 해제 및 재접속 후에도 이전 칸을 기억하지 않는다.
  const {me,map}=currentFieldState;
  const currentTownEntrance = onOpenEntrance && !selectedFieldPosition && !walking && map.safeTown &&
    me.openWorldOnly && me.mode===FIELD_MODE && !currentFieldState.battle && !currentFieldState.reservation
    ? map.buildings?.find(site=>sameCell(site.entrance,me.position) && hasFacilityServices(site)) : undefined;
  const outsideGate = me.openWorldOnly && me.mode===FIELD_MODE && !currentFieldState.battle &&
    map.connections.some(gate=>gate.roadProtection?.here===false && sameCell(gate,me.position));
  const selectedMonsterPresent = selectedFieldPosition !== null && currentFieldState.monsters.some(
    currentMonsterEntry => currentMonsterEntry.state !== MONSTER_COOLDOWN_STATE && sameCell(currentMonsterEntry.position, selectedFieldPosition),
  );
  return <div class="field-help-context" aria-live="polite">
      {outsideGate && <p class="is-warning">{translateHelpMessage('app.routeStartOutside')}</p>}
      {currentTownEntrance && onOpenEntrance
        ? <button class="secondary compact" onClick={()=>onOpenEntrance(currentTownEntrance.entrance)}>
          {translateHelpMessage('app.openCurrentFacility',{name:currentTownEntrance.name})}
        </button>
        : !selectedFieldPosition ? <p>{translateHelpMessage('app.fieldPickHint')}</p>
        : selectedMonsterPresent ? <>
          <p class="field-help-coordinates">{translateHelpMessage('field.compactCoordinates', {
            column: selectedFieldPosition.column, row: selectedFieldPosition.row,
            height: heightAt(selectedFieldPosition, currentFieldState.map),
          })}</p>
        </> : <FieldLocationHelp walking={walking} guidedRoute={guidedRoute} state={currentFieldState} selected={selectedFieldPosition} />}
    </div>;
}

export function FieldMapHelp({ currentFieldState, walking }: { currentFieldState: State; walking: Walking | null }) {
  const { t: translateHelpMessage } = useTranslation();
  function positionStatus() {
    if (currentFieldState.me.mode === PLAYER_GAME_MODE.reserved) return translateHelpMessage('app.reserved');
    if (walking?.stopping) return translateHelpMessage('field.stopRequested');
    if (walking) return walkedLabel(walking);
    if (currentFieldState.me.fieldRest?.active) return translateHelpMessage('field.resting');
    return translateHelpMessage('app.exploring');
  }
  const isTownMap = currentFieldState.map.safeTown;
  const currentHelpTitle = translateHelpMessage(isTownMap ? 'app.townHelp' : 'app.fieldHelp');
  return <section class="card field-help-card" aria-label={currentHelpTitle}>
    <details><summary>{currentHelpTitle}</summary>
    <ul class="field-help-controls" aria-label={translateHelpMessage('app.cameraControls')}>
      <li>{translateHelpMessage(isTownMap ? 'app.townFindFacility' : 'app.fieldHelpSelection')}</li>
      <li>{translateHelpMessage(isTownMap ? 'app.townExitHelp' : 'app.fieldHelpSelect')}</li>
      <li>{translateHelpMessage(isTownMap ? 'app.townCameraHelp' : 'app.fieldHelpCamera')}</li>
      <li>{translateHelpMessage('app.fieldHelpReset')}</li>
      <li>{translateHelpMessage(isTownMap ? 'app.townFacilityAccess' : 'app.fieldHelpEncounter')}</li>
      <li>{translateHelpMessage('field.restHint')}</li>
      {!isTownMap && <li>{translateHelpMessage('field.terrainFpHelp')}</li>}
    </ul>
    {!isTownMap && <TerrainLegend />}
    </details>
    <p class="field-help-position">{translateHelpMessage('app.position', {
      column: currentFieldState.me.position.column, row: currentFieldState.me.position.row,
      status: positionStatus(),
    })}</p>
  </section>;
}
