import type {Position, State} from '../client/types';
import {sameCell} from './fieldNavigation';

export function isUpdatedCityMap(previous: State, current: State) {
  return previous.me.openWorldOnly && current.me.openWorldOnly && previous.map.safeTown &&
    previous.map.id === current.map.id && previous.map !== current.map;
}

// 판본 번호가 없는 도시도 있다. 기존 경로의 중간 칸이 사라지면 목적지가 남아도 보행을 중단한다.
export function cityWalkLayoutChanged(previousState: State | null, currentState: State) {
  if (!previousState || !isUpdatedCityMap(previousState, currentState)) return false;
  const previousMap = previousState.map;
  const currentMap = currentState.map;
  if (!currentMap.safeTown || previousMap.contentGeneration !== currentMap.contentGeneration ||
      previousMap.columns !== currentMap.columns || previousMap.rows !== currentMap.rows) return true;
  const previousBuildings = previousMap.buildings ?? [];
  const currentBuildings = currentMap.buildings ?? [];
  if (previousBuildings.length !== currentBuildings.length || previousBuildings.some(previousBuilding =>
    !currentBuildings.some(currentBuilding => currentBuilding.id === previousBuilding.id && currentBuilding.facilityId === previousBuilding.facilityId &&
      sameCell(currentBuilding.entrance, previousBuilding.entrance)))) return true;
  const previousBlockedCells = previousMap.blocked ?? [];
  const currentBlockedCells = currentMap.blocked ?? [];
  if (previousBlockedCells.length !== currentBlockedCells.length) return true;
  if (previousBlockedCells.every((cell,index) => sameCell(cell, currentBlockedCells[index]))) return false;
  const blockedCellKeys = new Set(currentBlockedCells.map(cell => cell.row * currentMap.columns + cell.column));
  return previousBlockedCells.some(cell => !blockedCellKeys.has(cell.row * previousMap.columns + cell.column));
}

// 경로를 멈춰도 무관한 선택은 유지한다. 입구의 시설이 달라진 좌표는 일반 칸으로 재사용하지 않는다.
export function citySelectionChanged(previousState: State, currentState: State, selectedPosition: Position | null,
    cityLayoutChanged: boolean) {
  if (!selectedPosition) return false;
  const matchesSelectedPosition = (position: Position) => sameCell(position, selectedPosition);
  const previousMap = previousState.map;
  const currentMap = currentState.map;
  if (!currentMap.safeTown || selectedPosition.column >= currentMap.columns || selectedPosition.row >= currentMap.rows) return true;
  // 출구 미리보기와 일반 선택은 보행 시작 전에도 남는다. 같은 칸에서 실제로 선택되는 첫 출구를 대조한다.
  const previousSelectedGate = previousMap.connections?.find(matchesSelectedPosition);
  const currentSelectedGate = currentMap.connections?.find(matchesSelectedPosition);
  if (previousSelectedGate?.id !== currentSelectedGate?.id ||
      previousSelectedGate?.target !== currentSelectedGate?.target) return true;
  if (!cityLayoutChanged) return false;
  if (previousMap.blocked.some(matchesSelectedPosition) !== currentMap.blocked.some(matchesSelectedPosition)) return true;
  const previousEntrances = previousMap.buildings?.filter(building => matchesSelectedPosition(building.entrance)) ?? [];
  const currentEntrances = currentMap.buildings?.filter(building => matchesSelectedPosition(building.entrance)) ?? [];
  return previousEntrances.length !== currentEntrances.length || previousEntrances.some(previousBuilding =>
    !currentEntrances.some(currentBuilding => previousBuilding.id === currentBuilding.id &&
      previousBuilding.facilityId === currentBuilding.facilityId));
}
