import {isHealthDepleted} from '../client/health-state.mjs';
import { LocalizedError } from '../client/notice';
import type {Position, State} from '../client/types';
import {canAffordFieldStep} from './terrainMovementCost';
import {encounterRoute, fieldDistance} from './fieldNavigation';
import {fieldActionContext, canContinueFieldAction} from './fieldActionContext';

export async function approachMonster(monsterId: string, controls: {
  state: () => State | null; stopped: () => boolean;
  sync?: () => Promise<State | null>;
  move: (position: Position) => Promise<unknown>; reserve: (monsterId: string) => Promise<unknown>;
  progress: (completed: number, total: number) => void; pause: (currentCompletedSteps: number, currentHasNextStep: boolean) => Promise<void>;
}) {
  const initial = controls.state();
  if (!initial || initial.me.mode !== 'FIELD') throw new LocalizedError('field.approachFieldRequired');
  const context = fieldActionContext(initial);
  const maxSteps = initial.map.columns * initial.map.rows;
  for (let completed = 0; completed <= maxSteps;) {
    const latest = controls.sync ? await controls.sync() : controls.state();
    if (controls.stopped()) return;
    if (!canContinueFieldAction(context, latest)) return;
    if (isHealthDepleted(latest.me)) throw new LocalizedError('field.healthDepleted');
    if (latest.me.fp !== undefined && latest.me.fp < 0) throw new LocalizedError('field.approachFpDebt');
    const monster = latest.monsters.find(m => m.id === monsterId);
    if (monster?.state === 'RESERVED' || monster?.state === 'ENGAGED') {
      throw new LocalizedError('field.approachTargetBusy');
    }
    if (!monster || monster.state !== 'AVAILABLE') throw new LocalizedError('field.approachTargetLost');
    if (fieldDistance(latest.me.position, monster.position) <= 1) {
      await controls.reserve(monsterId);
      return;
    }
    if (latest.me.healthRecoveryPending) throw new LocalizedError('field.recoveryPending');
    const route = encounterRoute(latest.me.position, monster.position, latest.map);
    if (!route?.length) throw new LocalizedError('field.noApproach');
    if (!canAffordFieldStep(latest.map, latest.me.fp, route[0])) throw new LocalizedError('field.insufficientFp');
    if (completed === maxSteps) throw new LocalizedError('field.approachTooLong');
    controls.progress(completed, completed + route.length);
    const moved = await controls.move(route[0]);
    if (moved === null) return;
    if (moved === false) continue;
    await controls.pause(++completed, route.length > 1);
  }
}
