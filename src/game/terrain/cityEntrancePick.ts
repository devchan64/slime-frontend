import type {CityBuilding, Position} from '../../client/types';
import {RESIDENTIAL_FACILITY_KIND} from './terrainContract';

export const EXIT_RING_DATA_KEY = 'exitRing';
export const EXIT_CONNECTION_DATA_KEY = 'exitConnectionId';

type EntranceWorldPoint = {x:number; y:number};
type CityEntranceRegion = {position:Position; entranceMarker?:EntranceWorldPoint & {visible:boolean}};

// 90px 안내 시트 8프레임의 바닥 고리 외곽. 위로 떠오르는 별빛은 제외한다.
// 입력 시점의 월드 좌표를 사용하므로 카메라 확대율을 다시 곱하지 않는다.
const FIRST_RING_ROW = -10;
const ENTRANCE_RING_SPANS: readonly (readonly [number,number])[] = [
  [-14,19],[-18,22],[-21,23],[-22,24],[-24,24],
  [-25,25],[-26,26],[-26,26],[-27,26],[-27,26],
  [-27,25],[-27,25],[-26,24],[-25,23],[-23,22],
  [-20,19],[-18,17],[-15,14],[-12,6],[-7,2],
];

function touchesWaypointRing(pointerWorldPoint:EntranceWorldPoint, ringWorldCenter:EntranceWorldPoint) {
  const ringRowSpan = ENTRANCE_RING_SPANS[Math.floor(pointerWorldPoint.y - ringWorldCenter.y) - FIRST_RING_ROW];
  const ringColumnOffset = Math.floor(pointerWorldPoint.x - ringWorldCenter.x);
  return !!ringRowSpan && ringColumnOffset >= ringRowSpan[0] && ringColumnOffset <= ringRowSpan[1];
}

// 보이는 입구 하나만 선택한다. 인물 관찰, 출구 및 복수 고리 경합은 기존 선택 처리에 맡긴다.
export function pickCityEntrance(
  pointerWorldPoint:EntranceWorldPoint,
  cityBuildingRegions:readonly CityEntranceRegion[],
  currentCityBuildings:readonly CityBuilding[],
  currentCityExits:readonly Position[],
  projectCityPosition:(currentCityPosition:Position)=>EntranceWorldPoint,
  visibleActorCount:number,
):Position | undefined {
  if (visibleActorCount > 0) return undefined;
  let selectedCityEntrance:Position | undefined;
  for (const currentBuildingRegion of cityBuildingRegions) {
    const currentEntranceMarker = currentBuildingRegion.entranceMarker;
    if (!currentEntranceMarker?.visible || !touchesWaypointRing(pointerWorldPoint, currentEntranceMarker)) continue;
    const currentBuildingOrigin = currentBuildingRegion.position;
    const matchingCityBuilding = currentCityBuildings.find(currentCityBuilding =>
      currentCityBuilding.origin.column === currentBuildingOrigin.column &&
      currentCityBuilding.origin.row === currentBuildingOrigin.row);
    if (!matchingCityBuilding || matchingCityBuilding.facilityKind === RESIDENTIAL_FACILITY_KIND) continue;
    if (selectedCityEntrance) return undefined;
    selectedCityEntrance = matchingCityBuilding.entrance;
  }
  if (selectedCityEntrance && currentCityExits.some(currentCityExit =>
    touchesWaypointRing(pointerWorldPoint, projectCityPosition(currentCityExit)))) return undefined;
  return selectedCityEntrance;
}

type CityExitConnection = Position & {id:string};
type CitySceneChild = {data?: {get(dataKeyName:string):unknown} | null};
type CityExitContainer = EntranceWorldPoint & {visible:boolean; alpha:number};

// 출구 명패는 화면 가장자리에서 이동할 수 있다. 실제 표시 중인 바닥 고리만 검사한다.
// 캐릭터 관찰이나 마커 경합은 원래 선택 절차로 넘기며 여기서는 이동·전환을 요청하지 않는다.
export function pickVisibleCityExit(
  pointerWorldPoint:EntranceWorldPoint,
  currentSceneChildren:readonly CitySceneChild[],
  currentCityExits:readonly CityExitConnection[],
  cityBuildingRegions:readonly CityEntranceRegion[],
  visibleActorCount:number,
):Position | undefined {
  if (visibleActorCount > 0) return undefined;
  let selectedCityExit:Position | undefined;
  for (const currentSceneChild of currentSceneChildren) {
    const exitConnectionId = currentSceneChild.data?.get(EXIT_CONNECTION_DATA_KEY);
    if (!exitConnectionId) continue;
    const currentExitMarker = currentSceneChild as CitySceneChild & CityExitContainer;
    const currentExitRing = currentSceneChild.data?.get(EXIT_RING_DATA_KEY) as CityExitContainer | undefined;
    if (!currentExitMarker.visible || !currentExitMarker.alpha || !currentExitRing?.visible || !currentExitRing.alpha) continue;
    if (!touchesWaypointRing(pointerWorldPoint,currentExitMarker)) continue;
    const matchingCityExit = currentCityExits.find(currentCityExit => currentCityExit.id === exitConnectionId);
    if (!matchingCityExit) continue;
    if (selectedCityExit) return undefined;
    selectedCityExit = {column:matchingCityExit.column,row:matchingCityExit.row};
  }
  if (selectedCityExit && cityBuildingRegions.some(({entranceMarker:currentEntranceMarker}) =>
    currentEntranceMarker?.visible && touchesWaypointRing(pointerWorldPoint,currentEntranceMarker))) return undefined;
  return selectedCityExit;
}
