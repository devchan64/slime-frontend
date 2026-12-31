import {EXIT_RING_DATA_KEY, EXIT_CONNECTION_DATA_KEY} from './cityEntrancePick';
import {FIELD_TARGET_PREFIX} from '../../client/fieldTarget';
import { FIELD_OCCLUSION_ALPHA } from '@slime/engine/field';
import {placeBuildingLabel, type ExitObstacle, placeExitLabel, waypointLabelBottom} from '../../../packages/field-renderer/town-display';
import {sheets} from '../animation/ledger.generated';
const currentWaypointMetadata=sheets['assets/sprites/effects/waypoint/waypoint-guide-v1.animation.json'];
import Phaser from 'phaser';
import currentWaypointSource from '../../../../slime-assets/assets/sprites/effects/waypoint/waypoint-guide-v1.png';
import type {Waypoint} from './meadow';
import {drawMapGuideLabel} from './mapLabelStyle';
import {EXIT_LABEL_KIND} from './terrainContract';


// 시트의 바닥 고리 중심을 타일 좌표에 맞춘다. 상승 입자의 외곽은 기준에서 제외한다.
const WAYPOINT_RING_CENTER = {x:0.5,y:0.62};
const WAYPOINT_GUIDE_SOURCE = currentWaypointSource;
const WAYPOINT_GUIDE_TEXTURE = 'waypoint-guide-v1';
const WAYPOINT_GUIDE_ANIMATION = 'waypoint-guide-loop-v1';
const BUILDING_LABEL = 'buildingLabel';
const GUARD_OBSTACLE = 'guardObstacle';
const WAYPOINT_GUIDE_STYLE = {size:90,lift:0,labelY:waypointLabelBottom,depth:100,frameRate:6};
const WAYPOINT_DESTINATION_NAMES: Record<string,string> = {meadow:'이슬 초원',grove:'푸른 숲','mist-lake':'안개 호수','wind-hills':'바람 구릉'};

/** 맵 이동 표시는 빌보드와 별도의 이펙트 원본으로 불러온다. */
export function preloadWaypointGuide(currentGameScene:Phaser.Scene) {
 currentGameScene.load.image(WAYPOINT_GUIDE_TEXTURE,WAYPOINT_GUIDE_SOURCE);
}

/** 게임과 검수에서 같은 4×2 8프레임 시트를 재생한다. */
export function prepareWaypointGuideAnimation(currentGameScene:Phaser.Scene){
 if(!currentGameScene.textures.exists(WAYPOINT_GUIDE_TEXTURE))throw Error('웨이포인트 안내 스프라이트가 없습니다.');
 const currentGuideTexture=currentGameScene.textures.get(WAYPOINT_GUIDE_TEXTURE);
 const currentSourceImage=currentGuideTexture.getSourceImage() as HTMLImageElement;
 if(currentSourceImage.width!==currentWaypointMetadata.sheet.width||currentSourceImage.height!==currentWaypointMetadata.sheet.height||currentWaypointMetadata.frames.length!==8)throw Error('웨이포인트 8프레임 시트 규격이 올바르지 않습니다.');
 for(const [currentFrameIndex,currentFrameRecord] of currentWaypointMetadata.frames.entries()){
  const currentFrameName='guide-'+currentFrameIndex;
  const currentFrameRect=currentFrameRecord.rect;
  if(!currentGuideTexture.has(currentFrameName))currentGuideTexture.add(currentFrameName,0,currentFrameRect.x,currentFrameRect.y,currentFrameRect.width,currentFrameRect.height);
 }
 if(!currentGameScene.anims.exists(WAYPOINT_GUIDE_ANIMATION))currentGameScene.anims.create({key:WAYPOINT_GUIDE_ANIMATION,frames:currentWaypointMetadata.frames.map((_,currentFrameIndex)=>({key:WAYPOINT_GUIDE_TEXTURE,frame:'guide-'+currentFrameIndex})),frameRate:WAYPOINT_GUIDE_STYLE.frameRate,repeat:-1});
}

export function drawWaypoint(currentGameScene:Phaser.Scene,currentWaypointRecord:Waypoint,currentScreenColumn:number,currentScreenRow:number,
 guardBounds?:Phaser.Geom.Rectangle){
 const currentDestinationName=currentWaypointRecord.targetName??WAYPOINT_DESTINATION_NAMES[currentWaypointRecord.target];
 if(!currentDestinationName)throw Error('웨이포인트 목적지 이름이 없습니다: '+currentWaypointRecord.target);
 const marker = drawWaypointMarker(currentGameScene,currentDestinationName,currentScreenColumn,currentScreenRow,EXIT_LABEL_KIND);
 marker.setData(EXIT_CONNECTION_DATA_KEY, currentWaypointRecord.id);
 // 지도 회전 시 표지와 함께 다시 만드는 월드 좌표다. 바닥 고리의 위치는 유지한다.
 if (guardBounds) marker.setData(GUARD_OBSTACLE, {
  x:guardBounds.centerX, halfWidth:guardBounds.width/2, top:guardBounds.top, bottom:guardBounds.bottom,
 } satisfies ExitObstacle);
 return marker;
}

/** 입구와 맵 이동 지점에서 동일한 애니메이션과 라벨을 사용한다. */
export function drawWaypointMarker(currentGameScene:Phaser.Scene,currentDestinationName:string,currentScreenColumn:number,currentScreenRow:number,currentLabelKind:'exit'|'building'){
 if(!currentDestinationName.trim())throw Error('웨이포인트 라벨이 없습니다.');
 prepareWaypointGuideAnimation(currentGameScene);
 const currentGuideSprite=currentGameScene.add.sprite(0,-WAYPOINT_GUIDE_STYLE.lift,WAYPOINT_GUIDE_TEXTURE,'guide-0').setOrigin(WAYPOINT_RING_CENTER.x,WAYPOINT_RING_CENTER.y).setDisplaySize(WAYPOINT_GUIDE_STYLE.size,WAYPOINT_GUIDE_STYLE.size);
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)currentGuideSprite.play(WAYPOINT_GUIDE_ANIMATION);
 const currentGuideLabel=drawMapGuideLabel(currentGameScene,currentDestinationName,currentLabelKind,WAYPOINT_GUIDE_STYLE.labelY[currentLabelKind]);
 if (currentLabelKind === EXIT_LABEL_KIND) {
  return currentGameScene.add.container(currentScreenColumn, currentScreenRow, [currentGuideSprite, currentGuideLabel])
    .setData('exitLabel', currentGuideLabel).setData(EXIT_RING_DATA_KEY, currentGuideSprite).setDepth(WAYPOINT_GUIDE_STYLE.depth);
 }
 const currentWaypointMarker=currentGameScene.add.container(currentScreenColumn,currentScreenRow,[currentGuideSprite,currentGuideLabel]).setData('fieldOcclusionBaseAlpha',1).setData('fieldOcclusionChildren',[currentGuideSprite]).setDepth(WAYPOINT_GUIDE_STYLE.depth);
 return currentWaypointMarker.setData(BUILDING_LABEL,currentGuideLabel);
}

/** 실제 이동 연출의 발 위치를 사용하므로 서버가 다음 칸을 미리 전송해도 명패가 앞서 움직이지 않는다. */
export function updateExitLabels(scene: Phaser.Scene, playerId: string, party: readonly ExitObstacle[] = []) {
 const actorId = FIELD_TARGET_PREFIX.member + playerId;
 const player = scene.children.list.find(child => child instanceof Phaser.GameObjects.Image && child.visible &&
   child.data?.get('actorSelectionIdentifier') === actorId) as Phaser.GameObjects.Image | undefined;
 updateWaypointLabels(scene, scene.children.list, player, party);
}

const CAMERA_BUTTONS = '.map-camera-controls button';

/** 검수 화면은 플레이어가 없어도 같은 카메라 범위와 경비센터 경계를 적용한다. */
export function updateWaypointLabels(scene: Phaser.Scene, markers: readonly Phaser.GameObjects.GameObject[],
 player?: Phaser.GameObjects.Image, party: readonly ExitObstacle[] = []) {
 const camera = scene.cameras.main;
 const width = camera.width / camera.zoom;
 const height = camera.height / camera.zoom;
 const left = camera.scrollX + (camera.width - width) / 2;
 const top = camera.scrollY + (camera.height - height) / 2;
 const view = {left, top, right: left + width, bottom: top + height};
 const zoom = camera.zoom / scene.scale.displayScale.x;
 // 하단에 명패가 있는 프레임만 실제 버튼 영역을 한 번 측정한다.
 let dock: ExitObstacle | undefined;
 const controls = () => {
  if (dock) return dock;
  const canvas = scene.game?.canvas;
  const buttons = canvas?.parentElement?.parentElement?.querySelectorAll(CAMERA_BUTTONS);
  if (!buttons?.length) return;
  const bounds = canvas.getBoundingClientRect();
  const boxes = Array.from(buttons, button => button.getBoundingClientRect()).filter(box => box.width);
  if (!boxes.length) return;
  const start = Math.min(...boxes.map(box => box.left));
  const end = Math.max(...boxes.map(box => box.right));
  dock = {
   x:left + ((start+end)/2-bounds.left)/zoom, halfWidth:(end-start)/2/zoom,
   top:top + (Math.min(...boxes.map(box => box.top))-bounds.top)/zoom, bottom:view.bottom,
  };
  return dock;
 };
 for (const marker of markers) {
  const buildingLabel = marker.data?.get(BUILDING_LABEL) as Phaser.GameObjects.Container | undefined;
  const label = marker.data?.get('exitLabel') as Phaser.GameObjects.Container | undefined;
  if ((!buildingLabel && !label) || !(marker instanceof Phaser.GameObjects.Container) || !marker.visible) continue;
  if (buildingLabel) {
   const position = placeBuildingLabel(marker, buildingLabel, player, view, camera.zoom / scene.scale.displayScale.x);
   buildingLabel.setVisible(position !== null);
   if (position) buildingLabel.setPosition(position.x, position.y);
   continue;
  }
  if (!label) continue;
  const gate = marker;
  const ring = gate.getData(EXIT_RING_DATA_KEY) as Phaser.GameObjects.Sprite;
  const onRing = player && Math.hypot(player.x - gate.x, player.y - gate.y) < ring.displayWidth / 2;
  ring.setAlpha(onRing ? FIELD_OCCLUSION_ALPHA : 1);
  const guard = gate.getData(GUARD_OBSTACLE) as ExitObstacle | undefined;
  const position = placeExitLabel(gate, player, label, view, camera.zoom / scene.scale.displayScale.x,
   party, guard, controls);
  label.setVisible(position !== null);
  if (position) label.setPosition(position.x, position.y).setScale(position.scale);
 }
}
