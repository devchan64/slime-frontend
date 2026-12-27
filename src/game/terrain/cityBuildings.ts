import type {CityBuilding, Position} from '../../client/types';

import {RESIDENTIAL_FACILITY_KIND} from './terrainContract';

// 좌표만 선택한 경우 기존의 첫 시설을 사용한다. 명시한 건물이 사라져도 다른 시설로 대체하지 않는다.
export function findCityBuilding(currentCityBuildings: CityBuilding[] | undefined, selectedCityPosition: Position | null,
  selectedBuildingId?: string) {
  if (!selectedCityPosition) return undefined;
  return currentCityBuildings?.find(currentCityBuilding =>
    currentCityBuilding.facilityKind !== RESIDENTIAL_FACILITY_KIND &&
    (selectedBuildingId === undefined || currentCityBuilding.id === selectedBuildingId) &&
    selectedCityPosition.column === currentCityBuilding.entrance.column && selectedCityPosition.row === currentCityBuilding.entrance.row);
}

export function cityBuildingCells(currentCityBuilding: CityBuilding): Position[] {
  return Array.from({length:currentCityBuilding.width*currentCityBuilding.height},(_,currentCellIndex)=>({
    column:currentCityBuilding.origin.column+currentCellIndex%currentCityBuilding.width,
    row:currentCityBuilding.origin.row+Math.floor(currentCellIndex/currentCityBuilding.width),
  }));
}
