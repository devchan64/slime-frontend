import {FieldMotion as EngineFieldMotion} from '@slime/engine/actor/fieldMotion';
import {FIELD_TILE_MOVEMENT_DURATION_MS, TILE_MOVEMENT_DURATION_MS} from './movementTransition';
export type {FieldActor} from '@slime/engine/actor/fieldMotion';

export class FieldMotion extends EngineFieldMotion {
  constructor() {
    super(FIELD_TILE_MOVEMENT_DURATION_MS, TILE_MOVEMENT_DURATION_MS);
  }
}
