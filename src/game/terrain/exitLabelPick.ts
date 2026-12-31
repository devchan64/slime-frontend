import {RESIDENTIAL_FACILITY_KIND} from './terrainContract';
import type Phaser from 'phaser';
import {EXIT_CONNECTION_DATA_KEY, pickCityEntrance} from './cityEntrancePick';

export const FACILITY_LABEL_OWNER = 'facilityLabelOwner';

type Point = {x:number; y:number};
type Camera = Phaser.Cameras.Scene2D.Camera;
type Plate = Phaser.GameObjects.Graphics;
type Label = {plate:Plate; container:Phaser.GameObjects.Container; outline:readonly Point[]};
type Exit = {target:string; id:string; column:number; row:number};

const registeredWaypointLabels = new WeakMap<Phaser.GameObjects.GameObject, Label>();

export function registerExitLabel(plate:Plate, container:Label['container'], outline:readonly Point[]) {
  registeredWaypointLabels.set(plate, {plate, container, outline});
}

export function cameraViewSignature(camera:Camera, rotation:number) {
  return [rotation, camera.scrollX, camera.scrollY, camera.zoomX, camera.zoomY,
    camera.x, camera.y, camera.width, camera.height];
}

function visibleLabelTransform({plate, container}:Label) {
  const marker = container.parentContainer;
  if (!marker || plate.parentContainer !== container ||
      [marker, container, plate].some(item => !item.visible || !item.active || item.alpha <= 0)) return;
  const matrix = plate.getWorldTransformMatrix();
  return [matrix.a, matrix.b, matrix.c, matrix.d, matrix.tx, matrix.ty];
}

// 볼록한 명패의 채움 영역만 사용한다. 테두리와 모서리 바깥은 기존 판정에 맡긴다.
function insideLabelOutline(point:Point, outline:readonly Point[]) {
  if (outline.length < 3) return false;
  let polygonWindingDirection = 0;
  for (const [index, a] of outline.entries()) {
    const b = outline[(index + 1) % outline.length];
    if (a.x === b.x && a.y === b.y) continue;
    const edgeWindingDirection = Math.sign((b.x-a.x)*(point.y-a.y) - (b.y-a.y)*(point.x-a.x));
    if (!edgeWindingDirection || (polygonWindingDirection && edgeWindingDirection !== polygonWindingDirection)) return false;
    polygonWindingDirection = edgeWindingDirection;
  }
  return polygonWindingDirection !== 0;
}

type FrameState = Pick<import('../../client/types').State, 'map'|'generation'|'epoch'>;
type DrawnLabel = {label:Label; transform:number[]; polygon:Point[]; exit?:Exit};

function resolveLabelDestination(state:FrameState, label:Label) {
  const id = label.container.parentContainer.data?.get(EXIT_CONNECTION_DATA_KEY);
  const facilityOwnerIdentifier = state.map.safeTown ? label.container.parentContainer.data?.get(FACILITY_LABEL_OWNER) : undefined;
  if (facilityOwnerIdentifier !== undefined) {
    if (id !== undefined) return;
    const matchingCityFacilities = state.map.buildings?.filter(building => building.id === facilityOwnerIdentifier &&
      building.facilityKind !== RESIDENTIAL_FACILITY_KIND);
    if (matchingCityFacilities?.length !== 1) return;
    const {entrance,facilityKind} = matchingCityFacilities[0];
    if (state.map.connections.some(exit => exit.column === entrance.column && exit.row === entrance.row)) return;
    return {id:facilityOwnerIdentifier,column:entrance.column,row:entrance.row,target:facilityKind};
  }
  const matchingExitConnections = state.map.connections.filter(exit => exit.id === id);
  if (matchingExitConnections.length !== 1) return;
  const {column,row,target} = matchingExitConnections[0];
  return {id,column,row,target};
}

// 화면에 남아 있는 외곽을 보관한다. 새 카메라로 역투영하면 이전 명패가 지형으로 통과한다.
export class RenderedExitLabels {
  private origin = {x:0,y:0};
  private horizontal = {x:0,y:0};
  private vertical = {x:0,y:0};
  private drawn:DrawnLabel[] = [];
  private cameraView:number[] = [];
  private mapId?:string;
  private generation?:number;
  private epoch?:number;

  capture(camera:Camera, state:FrameState | null, rotation:number) {
    this.drawn = [];
    if (!state) return;
    this.mapId = state.map.id;
    this.generation = state.generation;
    this.epoch = state.epoch;
    this.cameraView = cameraViewSignature(camera,rotation);
    this.origin = camera.getWorldPoint(0,0);
    const right = camera.getWorldPoint(camera.width,0);
    const bottom = camera.getWorldPoint(0,camera.height);
    this.horizontal = {x:(right.x-this.origin.x)/camera.width,y:(right.y-this.origin.y)/camera.width};
    this.vertical = {x:(bottom.x-this.origin.x)/camera.height,y:(bottom.y-this.origin.y)/camera.height};
    for (const object of camera.renderList) {
      const label = registeredWaypointLabels.get(object);
      if (!label) continue;
      const transform = visibleLabelTransform(label);
      if (!transform) continue;
      const [a,b,c,d,tx,ty] = transform;
      const polygon = label.outline.map(({x,y}) => ({x:a*x+c*y+tx, y:b*x+d*y+ty}));
      this.drawn.push({label,transform,polygon,exit:resolveLabelDestination(state,label)});
    }
  }

  // undefined는 기존 입력, null은 표시된 명패의 목적지를 확정할 수 없는 경우다.
  pick(camera:Camera, state:FrameState, rotation:number, screen:Point,
       cityPickContext?:{regions:Parameters<typeof pickCityEntrance>[1];project:Parameters<typeof pickCityEntrance>[4]}) {
    const at = {
      x:this.origin.x + this.horizontal.x*screen.x + this.vertical.x*screen.y,
      y:this.origin.y + this.horizontal.y*screen.x + this.vertical.y*screen.y,
    };
    const matchingLabelRegions = this.drawn.filter(item => insideLabelOutline(at,item.polygon));
    if (!matchingLabelRegions.length) return undefined;
    if (matchingLabelRegions.length !== 1 || !camera.visible || !camera.alpha || state.map.id !== this.mapId ||
        state.generation !== this.generation || state.epoch !== this.epoch ||
        cameraViewSignature(camera,rotation).some((value,index) => value !== this.cameraView[index])) return null;
    const {label,transform,exit} = matchingLabelRegions[0];
    if (!exit || registeredWaypointLabels.get(label.plate) !== label) return null;
    const currentLabelTransform = visibleLabelTransform(label);
    if (!currentLabelTransform || currentLabelTransform.some((value,index) => value !== transform[index])) return null;
    const currentLabelDestination = resolveLabelDestination(state,label);
    if (!currentLabelDestination || exit.id !== currentLabelDestination.id || exit.column !== currentLabelDestination.column ||
        exit.row !== currentLabelDestination.row || exit.target !== currentLabelDestination.target) return null;
    // 단일 출구 판 아래 실제 그려진 시설 고리만 두 번째 선택으로 제시한다.
    let coveredBuildingId:string | undefined;
    if (cityPickContext && state.map.safeTown && label.container.parentContainer.data?.get(EXIT_CONNECTION_DATA_KEY) === exit.id) {
      const currentCityBuildings = state.map.buildings ?? [];
      const selectedCityEntrance = pickCityEntrance(at,cityPickContext.regions,currentCityBuildings,state.map.connections,cityPickContext.project,0);
      if (selectedCityEntrance) {
        const matchingCityBuildings = currentCityBuildings.filter(currentBuildingRecord=>currentBuildingRecord.entrance.column===selectedCityEntrance.column && currentBuildingRecord.entrance.row===selectedCityEntrance.row);
        const selectedCityBuilding = matchingCityBuildings.length===1 ? matchingCityBuildings[0] : undefined;
        const currentEntranceMarker = selectedCityBuilding && cityPickContext.regions.find(currentBuildingRegion=>currentBuildingRegion.position.column===selectedCityBuilding.origin.column &&
          currentBuildingRegion.position.row===selectedCityBuilding.origin.row)?.entranceMarker as Phaser.GameObjects.Container | undefined;
        const entranceRenderIndex = currentEntranceMarker ? camera.renderList.indexOf(currentEntranceMarker) : -1;
        if (selectedCityBuilding && currentEntranceMarker?.alpha && entranceRenderIndex>=0 && entranceRenderIndex<camera.renderList.indexOf(label.plate)) {
          coveredBuildingId = selectedCityBuilding.id;
        }
      }
    }
    return {...exit,...(coveredBuildingId ? {coveredBuildingId} : {}),mapId:this.mapId,generation:this.generation,epoch:this.epoch};
  }
}

// Phaser의 포인터 번호와 DOM 터치 식별자는 별개다. 해제한 손가락의 화면 위치만 검사한다.
export function releasedOnCanvas(pointer:Pick<Phaser.Input.Pointer,'event'|'identifier'>, canvas:HTMLCanvasElement) {
  const event = pointer.event;
  if (!event) return false;
  const releasedPointerEvent = 'changedTouches' in event
    ? Array.from(event.changedTouches ?? []).find(touch => touch.identifier === pointer.identifier)
    : event;
  if (!releasedPointerEvent || !Number.isFinite(releasedPointerEvent.clientX) || !Number.isFinite(releasedPointerEvent.clientY)) return false;
  return canvas.ownerDocument.elementFromPoint(releasedPointerEvent.clientX, releasedPointerEvent.clientY) === canvas;
}
