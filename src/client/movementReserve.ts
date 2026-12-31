import {movementReserveColors, movementReservePalette, type MovementReserve} from '@slime/engine/battle/movementReserve';
import type {Battle, Position} from './types';

export type {MovementReserve};

export const reserveBands = {
  both: {color: movementReservePalette.both, label: 'battle.reserveBoth'},
  attack: {color: movementReservePalette.attack, label: 'battle.reserveAttack'},
  conditional: {color: movementReservePalette.conditional, label: 'battle.reserveConditional'},
  low: {color: movementReservePalette.low, label: 'battle.reserveLow'},
} as const;

export function reserveColors(battle: Battle | undefined, key: (position: Position) => string) {
  return movementReserveColors(battle?.tactics.moves ?? [], key);
}
