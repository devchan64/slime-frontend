import {isHealthDepleted} from '../client/health-state.mjs';
import { LocalizedError } from '../client/notice';
import type {Position, State} from '../client/types';
import {canAffordFieldStep} from './terrainMovementCost';
import {encounterRoute, fieldDistance} from './fieldNavigation';
import {fieldActionContext, canContinueFieldAction} from './fieldActionContext';
import {FIELD_MODE} from '../client/travelContract';
import {MONSTER_AVAILABLE_STATE, MONSTER_RESERVED_STATE, MONSTER_ENGAGED_STATE} from '../client/fieldTarget';

export function worldEncounterRestriction(state: State) {
  if (!state.me.openWorldOnly) return;
  if (state.me.healthRecoveryPending) return 'field.recoveryPending' as const;
  if (state.me.fieldRest?.active) return 'field.stopRestToEncounter' as const;
}

export async function approachMonster(monsterId: string, controls: {
  state: () => State | null; stopped: () => boolean;
  sync?: () => Promise<State | null>;
  move: (position: Position) => Promise<unknown>; reserve: (monsterId: string) => Promise<unknown>;
  progress: (completed: number, total: number, remainingRoute: Position[]) => void; pause: (currentCompletedSteps: number, currentHasNextStep: boolean) => Promise<void>;
}) {
  const initial = controls.state();
  if (!initial || initial.me.mode !== FIELD_MODE) throw new LocalizedError('field.approachFieldRequired');
  const context = fieldActionContext(initial);
  const maxSteps = initial.map.columns * initial.map.rows;
  for (let completed = 0; completed <= maxSteps;) {
    const latest = controls.sync ? await controls.sync() : controls.state();
    if (controls.stopped()) return;
    if (!canContinueFieldAction(context, latest)) return;
    const restriction = worldEncounterRestriction(latest);
    if (restriction) throw new LocalizedError(restriction);
    if (isHealthDepleted(latest.me)) throw new LocalizedError('field.healthDepleted');
    if (latest.me.fp !== undefined && latest.me.fp < 0) throw new LocalizedError('field.approachFpDebt');
    const monster = latest.monsters.find(m => m.id === monsterId);
    if (monster?.state === MONSTER_RESERVED_STATE || monster?.state === MONSTER_ENGAGED_STATE) {
      throw new LocalizedError('field.approachTargetBusy');
    }
    if (!monster || monster.state !== MONSTER_AVAILABLE_STATE) throw new LocalizedError('field.approachTargetLost');
    if (fieldDistance(latest.me.position, monster.position) <= 1) {
      await controls.reserve(monsterId);
      return;
    }
    if (latest.me.healthRecoveryPending) throw new LocalizedError('field.recoveryPending');
    const route = encounterRoute(latest.me.position, monster.position, latest.map);
    if (!route?.length) throw new LocalizedError('field.noApproach');
    if (!canAffordFieldStep(latest.map, latest.me.fp, route[0])) throw new LocalizedError('field.insufficientFp');
    if (completed === maxSteps) throw new LocalizedError('field.approachTooLong');
    controls.progress(completed, completed + route.length, route);
    const moved = await controls.move(route[0]);
    if (moved === null) return;
    if (moved === false) continue;
    // 이동 응답에서 이미 차감된 칸은 애니메이션 중 남은 FP에 다시 포함하지 않는다.
    completed++;
    if (!controls.stopped()) {
      const remaining = route.slice(1);
      controls.progress(completed, completed + remaining.length, remaining);
    }
    await controls.pause(completed, route.length > 1);
  }
}
