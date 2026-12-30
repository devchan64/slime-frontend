import {isHealthDepleted} from './health-state.mjs';
import type {Position, Unit} from './types';

// 같은 범위를 노리는 적만 묶는다. 공격 확정 전이므로 피격 횟수로 해석하지 않는다.
export function battleSwingNotice(units: Unit[], position?: Position) {
  const groups = new Map<string, string[]>();
  let count = 0;
  for (const unit of units) {
    if (!unit.dangerCells?.length || isHealthDepleted(unit)) continue;
    const cells = unit.dangerCells.map(cell => `(${cell.column}, ${cell.row})`).sort().join(' · ');
    const names = groups.get(cells) ?? [];
    names.push(unit.name);
    groups.set(cells, names);
    if (position && unit.dangerCells.some(cell =>
      cell.column === position.column && cell.row === position.row)) count++;
  }
  return {groups, count};
}
