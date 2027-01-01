import {StoryMarkerPress} from '../terrain/storyMarkerPress';
import {cameraViewSignature, RenderedExitLabels, releasedOnCanvas} from '../terrain/exitLabelPick';
import {remainingWorldWalk, type WorldWalkDisplay} from '../../ui/worldWalkDisplay';
import {battleDisplayHealth} from '../battle/displayHealth';
import {drawMonsterName, MONSTER_NAME_PLATE} from '../terrain/mapLabelStyle';
import {followParty, spreadFollowers, type Formation} from '../terrain/storyFollowers';
import {canStep} from '../terrain/elevation';
import {getLocale} from '../../i18n';
import {playerActorId, storyPlayerIds} from '../../client/worldSeriesContract';
import {FIELD_TARGET_PREFIX, MONSTER_COOLDOWN_STATE, AGGRESSIVE_MONSTER_DISPOSITION} from '../../client/fieldTarget';
import {type BattleOverlayMode, BATTLE_ACTION_TYPE, PLAYER_GAME_MODE} from '../../client/gameContract';
import {FIELD_MODE, isStoryReturnAction} from '../../client/travelContract';
import {GAME_EFFECT_KEYS,GAME_TOWER_TEXTURE} from '../../../packages/field-renderer/surface-policy.mjs';
import {RENDER_DATA} from '@slime/engine/core';
import {monsterNameAnchorY, placeBattleName, placeFieldName, type Obstacle} from '../battle/namePlacement';
import {drawActiveTurnRing,loadTacticalAtlas,prepareTacticalAtlas,paintTacticalEffects} from '../battle/tacticalEffects';
import {DEPOT_ROOM_KIND, depotRoom, storyActionBackground} from '../battle/battleBackgroundSelection.mjs';
import {preloadDepot,depotBackdrop,depotTerrain} from '../battle/depot';
import {reserveColors} from '../../client/movementReserve';
import {reachableBattlePath} from '../../client/battleMovement';
import {battleCellKey, coveredCenterKey, preferVisibleAttackCenter, resolveBattleOverlay} from '../battle/overlaySelection';
import {composeCast,frameCast,obstructsCast,fitStoryCastZoom,frameOpeningFormation} from '../storyFraming.mjs';
import {loadStoryActors,storyActorHeight} from '../story-actors';
import {followShotCenter, storyActorDepth, resolveStoryCast, confirmedDirection, playStoryEffect, type FieldDirection} from '../storyDirector.mjs';
import {drawActorContactShadow} from '@slime/engine/actor/actorContactShadow';
import { turnPlaque, PLAQUE_HEIGHT, PLAQUE_RESOLUTION } from "@slime/engine/battle/turnPlaque";
import { SAENYEOK_SEASON } from "../../client/worldSeriesContract";
import { clearRearAlly, placeTurnBadge } from "../battle/turnBadge";
import { resolveTurnPlaquePosition, type TurnPlaqueBody } from "@slime/engine/battle/turnPlaquePlacement";
import { drawBoardContact, isBoardEdge } from '@slime/engine/battle/boardContact';
import { movementOutlineEdges } from '@slime/engine/battle/movementOutline';
import {companionBattleSheets} from '../animation/companionBattle';
import {BattleSporePlayback} from '../animation/sporePlayback';
import {MONSTER_HIDE_ASSETS, MONSTER_RELEASE_ASSETS} from '../animation/monsterBattleAssets';
import {queueBattleActionAssets, updateMonsterActionFrame} from '../animation/monsterAttack';
import registeredEffectProfiles from '../../../../slime-assets/assets/sprites/effects/catalog.yaml';
import {BATTLE_BACKGROUND_TEXTURE_KEY, preloadBattleActionEffects, queueBattleBackgrounds, queueStoryBackground} from '../battle/actionEffects';
import {BattleActionPresentation} from '../battle/actionPresentation';
import {BOARD_ANIMATION_FRAME_RATE} from '../animation/boardAnimation';
import {pickCityEntrance, pickVisibleCityExit} from '../terrain/cityEntrancePick';
import {findNearestWalkableTile} from '../terrain/nearestWalkableTile';
import {applyTerrainAmbientTint,mountTerrainEffectLayer} from '../../../packages/field-renderer/field-renderer.mjs';
import {loadMapResourceImages} from '../../../packages/field-renderer/map-resource-loader.mjs';
import {FieldBattleTimeline} from '../animation/fieldBattleTimeline';
import {FieldBattleEffectLayer, preloadFieldBattleEffects, createFieldCombatIndicator, animateFieldCombatIndicator} from '../animation/fieldBattleEffects';
import type {FieldCombatIndicator} from '../../client/types';
import {resolveBattleTerrainResourceFrame} from '../../../packages/field-renderer/map-resource-plan';
import {collectMapTextureSources} from '../../../packages/field-renderer/town-renderer';
import {isFieldRoadTerrain} from '@slime/engine/field/road-materials';
import {resolveMapRenderOptions,updateFieldActorOcclusion,drawFieldSceneryObject,resolveFieldSceneryPlacement,resolveFieldSceneryDepth,resolveFieldSurfaceDepth} from '../../../packages/field-renderer/field-renderer.mjs';
import {guardApproach} from '../terrain/guardApproach';
import {projectGuardDisplayCenter} from '@slime/engine/field/guard-placement';
import {drawTownMaterialEdges} from '../../../packages/field-renderer/field-renderer.mjs';
import {drawGardenTile,drawCourtyardBend} from '../terrain/cityDecorations';
import {drawReefWash,coastalScenery,reefCenters,gardenHouseDisplay,gardenDecorationDisplay,drawCityDetails} from '../terrain/cityDetails';
import {createTownTerrainBlend,resolveCityTileTextures,resolveFieldTileTextures} from '../terrain/fieldTileRendering';
import {isHealthDepleted} from '../../client/health-state.mjs';
import {bindMapGestureCancellation} from '@slime/engine/camera/mapGestureCancellation';
import {updateMapPointerGesture,type MapPointerGesture} from '@slime/engine/camera/mapPointerGesture';
import {validateSceneCostumeReferences} from '../../client/costumeAppearance';
import {MAP_DEFAULT_ZOOM, WORLD_UNIT_MIGRATION, resolveMapTileSize} from "@slime/engine/camera/renderMetrics";
import { FieldIdleAction } from "../animation/fieldIdleAction";
import { FieldRestAnimation } from "../animation/fieldRestAnimation";
import { updateBoardActorSprite } from "../animation/walkingActors";
import { boardActorMirror, calculateRestExitDuration, calculateFieldIdleDuration } from "../animation/idleActors";
import type {Notice} from '../../client/notice';
import {createRenderContentSignature} from '../terrain/renderContentSignature';
import {garamStep} from '../../client/garamStep';
import {selectedFieldRoute, storyDestinationRegion} from '../../ui/fieldNavigation';
import { screenFacing, HUMAN_SCREEN_DIRECTION, type WorldFacing } from "../animation/facing";
import { pickBattleTarget, pickActorPosition, type ActorPickRegion } from '@slime/engine/actor/actorPicking';
import {BattleMotion} from '../terrain/battleMotion';
import {FieldMotion} from '../terrain/fieldMotion';
import {ActorWindowCache, playbackEntries, type ActorEntry} from '../terrain/actorViewport';
import { TerrainWindowCache, terrainWindow } from '@slime/engine/camera/viewport';
import { toView, fromView, rotateConnections, type MapRotation } from "@slime/engine/camera/rotation";
import { cliffFaces, elevationTileAt, type Surface } from "../terrain/elevation";
import { prepareTerrain, overlayCells, type TerrainPlan } from '../terrain/renderPlan';
import Phaser from "phaser";
import {drawBattleGridTile,drawFieldCellObjects,resolveBillboardGroundDepth,FIELD_RENDER_METRICS} from '../../../packages/field-renderer/field-renderer.mjs';
import {MAP_ORIGIN} from '../terrain/elevation';
import { withFieldPlayerActor } from "../terrain/fieldMotion";
import type { State, Position } from "../../client/types";
import { buildMeadowRoad, fieldTerrainAt } from "../terrain/meadow";
import { createTerrainAtlas, preloadTerrain, resolveMapGroundFrame, TERRAIN_ATLAS } from "../terrain/textures";
import { drawWaypoint, preloadWaypointGuide, updateExitLabels } from "../terrain/waypoint";
import {drawTrackMarker,trackMarkers,trackOpacity} from '../terrain/trackMarkers';
import { activeMarkers, isIncense, drawPersonalMarker } from '../terrain/personalMarkers';
import {drawGuardCenterSprite, preloadGuardCenterSprites} from "../terrain/guardCenters";
import { fieldRouteFootprints } from "../terrain/fieldRouteFootprints";
import selectionRippleSheetSource from "../../../../slime-assets/assets/sprites/effects/field-route/selection-ripple-v1.webp";
import targetMarkerSource from "../../../../slime-assets/assets/ui/battle/target-marker-main.png";
import footprintSource from "../../../../slime-assets/assets/sprites/effects/field-route/footprint-v1.webp";
import meadowWindSheetSource from "../../../../slime-assets/assets/sprites/effects/field-route/dandelion-drift-v1.webp";
import { preloadFieldScenery } from "../terrain/scenery";
import { preloadSafeTower, resolveManagedTower } from "../terrain/safeTower";
import { drawSafeBoundaryAura } from "../terrain/safeBarrier";
import { preloadSafeBarrierAuraSprite } from "../animation/safeBarrierAuraSprite";
import { BACKDROP_KEY, constrainBackdropCamera, createBackdrop, fitMapBackdrop, preloadBackdrop } from "../terrain/backdrop";
import { drawActor, preloadActors, HUMAN_HEIGHT, HUMAN_REST_HEIGHT_RATIO } from "../terrain/actors";
import { createFieldRestEffectSprite, preloadFieldRestEffectSprite } from "../animation/restEffectSprite";
import type { Appearance } from "../../client/types";
import { sampleGroundSegment } from "../terrain/movementTransition";
import { calculateActorPlacement } from "@slime/engine/actor/actorPlacement";
import { drawCityBuildingSprite, type CityBuildingRegion } from "../terrain/citySpriteRendering";
import { monsterSheetId } from "../animation/monsterProfiles";
import {battleCompanionId, battleMonsterAppearance } from "../battle/unitAppearance";
import { actorSize } from "../terrain/sizes";
import {battleRoadEdges, composeBattleRoad} from "../terrain/battleRoadEdges";
import { roadConnections, selectFieldRoadFrame, waterConnections } from "../terrain/roadTiles";
import { addRampWallPatterns, addCliffWallPatterns, drawCliffs, drawElevationTile } from "../terrain/terraces";
import {project, pickSurface, resolveCityGroundDepth, mapAnnotationDepth, TERRAIN_DEPTH} from "../terrain/elevation";
import {WARD_TOWER_KIND, FIELD_TERRAIN_KIND, TERRAIN_MAP_ID, isWaterTerrainKind} from '../terrain/terrainContract';
import {ACTOR_APPEARANCE_ID, BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {STORY_CAMERA_MODE} from '../../client/story-playback.mjs';
const SKIP_FIELD_PLAYBACK = 'skip';
const PAUSE_FIELD_PLAYBACK = 'pause';
const FIELD_PLAYBACK_PAUSED = 'paused';
const MIST_LAKE_THEME = 'mist-lake';
const FIELD_PLAYBACK_PLAYING = 'playing';

const FOLLOWER_PREFIX = 'story-follower:';
const COLORS = {
  ground: 0x172e3b,
  alternate: 0x1b3540,
  safe: 0x234b48,
  blocked: 0x344455,
  edge: 0x35515d,
  player: 0x73ead1,
  other: 0x74b7f4,
  enemy: 0xff8d77,
  passive: 0xe6c789,
};
const SPAWN_REGION_OPACITY=0.35;
const SPAWN_REGION_LINE_WIDTH=2;
// 소금·모래 지면에서도 진영색이 묻히지 않도록 검수용 스폰 선 양쪽에 어두운 테두리를 남긴다.
const SPAWN_REGION_OUTLINE={width:SPAWN_REGION_LINE_WIDTH+2,color:0x10222d,alpha:0.85};
const PLAYER_NAME_STYLE = {
  fontFamily: '"Pretendard Variable", system-ui, sans-serif',
  fontSize: "13px", fontStyle: "bold", color: "#e8fff7",
  stroke: "#112d29", strokeThickness: 3, resolution: 3,
  shadow: { offsetX: 0, offsetY: 1, color: "#10231f", blur: 2, fill: true },
};
const CENTER = 0.5,
  ARRIVAL_COLOR = 0xffbb66;
const BLOCKED_WATER_EDGE = { color: 0x193f4a, alpha: 0.9, width: 2 };
const BLOCKED_MARK_POSITIONS = [
  [0,0,1], [-0.30,0,0.57], [0.30,0,0.57], [0,-0.27,0.65], [0,0.27,0.65],
] as const;
const BLOCKED_OVERLAY = { fill: 0x662b24, alpha: 0.24, line: 0xffd3a0, lineAlpha: 0.95, lineWidth: 1.5, outline: 0x35251e, outlineAlpha: 0.9, outlineWidth: 3.5, markScale: 0.15 };
const SELECTED_MONSTER_BODY = 'selectedMonsterBody';
const MOVE_OVERLAY = {
  fill: 0x328a96, alpha: 0.14, pathFill: 0x9ad6ca, pathAlpha: 0.40,
  arrivalInset: 0.72, arrivalWidth: 0.9,
};

// 투명 여백을 제외한 프레임 윗선을 한 번만 읽고 대기·이동 중에도 번호를 머리에 붙인다.
const silhouetteTop = new WeakMap<Phaser.Textures.Frame, number>();
function turnNumberY(image: Phaser.GameObjects.Image): number {
  const frame = image.frame;
  let top = silhouetteTop.get(frame);
  if (top === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = frame.cutWidth;
    canvas.height = frame.cutHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, canvas.width, canvas.height,
      0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let alpha = 3;
    while (alpha < pixels.length && pixels[alpha] < 96) alpha += 4;
    top = alpha >= pixels.length ? 0 : Math.floor(alpha / (4 * canvas.width));
    silhouetteTop.set(frame, top);
  }
  return image.y + (top - image.displayOriginY) * image.scaleY - 1;
}
const DANDELION_SPRITE_FRAME_COUNT = 8;
const SELECTION_RIPPLE_KEY = "field-selection-ripple";
const SELECTION_RIPPLE_FRAME_RATE = 8;
const SELECTION_RIPPLE_FRAME_COUNT = 12;
// 마지막 프레임의 반투명도 50% 윤곽(175×75)을 2:1 타일과 같은 비율로 맞춘다.
const SELECTION_RIPPLE_HEIGHT_SCALE = 7 / 6;
const MEADOW_SEED_FLIGHT_TICKS = DANDELION_SPRITE_FRAME_COUNT * 2.5;
type WindRoutePoint = { x: number; y: number };
const meadowSeedFlightFrames = [
  { progress: 0, lift: 0 }, { progress: 0.08, lift: 3 },
  { progress: 0.21, lift: 5 }, { progress: 0.37, lift: 6 },
  { progress: 0.5, lift: 6 }, { progress: 0.73, lift: 5 },
  { progress: 0.91, lift: 2 }, { progress: 1, lift: 0 }
] as const;
const ACTOR_DEPTH = { labelOffset: 0.01, selectedNameOffset: 0.02 };
const ACTOR_PICK_ALPHA_MINIMUM = 1;
const TERRAIN_FIREFLY_SHEET_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/firefly-swarm-sheet-v1.png',import.meta.url).href;
const TERRAIN_FOG_SHEET_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/lake-fog-loop-sheet-v1.png',import.meta.url).href;
const TERRAIN_MOTH_SHEET_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/moth-swarm-sheet-v1.png',import.meta.url).href;
const TERRAIN_GLOW_CORE_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/glow-core-cyan-sheet-v1.png',import.meta.url).href;
const TERRAIN_GLOW_HALO_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/glow-halo-lime-sheet-v1.png',import.meta.url).href;
const TERRAIN_GLOW_SPORE_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/glow-spore-amber-sheet-v1.png',import.meta.url).href;
const TERRAIN_MUSHROOM_SINGLE_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/glow-mushroom-single-sheet-v1.png',import.meta.url).href;
const TERRAIN_MUSHROOM_CLUSTER_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/glow-mushroom-cluster-sheet-v1.png',import.meta.url).href;
const TERRAIN_MUSHROOM_GROUP_SOURCE=new URL('../../../../slime-assets/assets/sprites/effects/terrain/glow-mushroom-group-sheet-v1.png',import.meta.url).href;
const TACTICAL_DISPLAY_MODE = {move: 'move', support: 'support', magic: 'magic', attack: 'attack', physical: 'physical'} as const;
const HEALING_SKILL_EFFECT = 'healing';
const MAGIC_DAMAGE_EFFECT = 'magic_damage';
const ESCORT_TACTICS_SKILL = 'escort_tactics';
const FIELD_FOOTPRINT_TEXTURE = 'field-route-footprint';
const MEADOW_WIND_TEXTURE = 'field-route-meadow-wind';
const MAP_CANVAS_SELECTOR = '.canvas-wrap';
const OPEN_DIALOG_SELECTOR = 'dialog[open]';
const EXPLICIT_OBSTACLE_LAYOUT = 'explicit';
const TARGET_MARKER_TEXTURE = 'battle-target-marker';
const PLAQUE_POSITION = 'battlePosition';
const PLAQUE_MARKER = 'targetMarker';
const ACTOR_SELECTION_KEY = 'actorSelectionIdentifier';
const BATTLE_MOTION_PREFIX = 'battle:';
const ENEMY_BATTLE_SIDE = BATTLE_UNIT_SIDE.enemy;

type SceneActorInput = {
  position: Position;
  color: number;
  label?: string;
  active: boolean;
  rank?: number;
  completed?: boolean;
  appearance?: Appearance;
  motionKey: string;
  actorWorldFacing?: WorldFacing;
  actorRestIsActive?: boolean;
  currentFieldCombatIndicator?: FieldCombatIndicator;
  storyCompanion?: string;
};

export class MainScene extends Phaser.Scene {
  // CSS 1px에 대응하는 버퍼 픽셀 수. FIT의 포인터 변환과 같은 배율을 사용한다.
  private bufferScale = 1;
  private get defaultZoom() { return MAP_DEFAULT_ZOOM * this.bufferScale; }
  private get minimumZoom() { return 0.8 * this.bufferScale / WORLD_UNIT_MIGRATION; }
  private get maximumZoom() { return 5.6 * this.bufferScale / WORLD_UNIT_MIGRATION; }

  private pendingBufferScale = false;
  private requestedBuffer?: {width:number; height:number};

  // 부모 크기가 연속으로 바뀌면 마지막 요청만 다음 장면 갱신에서 반영한다.
  requestMapBuffer(size: {width:number; height:number}) {
    this.requestedBuffer = size;
  }

  private resizeMapBuffer() {
    const size = this.requestedBuffer;
    if (!size || this.battleActionPresentation?.isPresentationActive()) return;
    this.requestedBuffer = undefined;
    if (size.width === this.scale.width && size.height === this.scale.height) return;

    // Phaser가 카메라 크기를 바꿀 때 스크롤 원점 대신 기존 월드 중심을 유지한다.
    const camera = this.cameras.main;
    const x = camera.scrollX + camera.width / 2;
    const y = camera.scrollY + camera.height / 2;
    this.scale.setGameSize(size.width, size.height);
    camera.centerOn(x, y);
  }

  private updateBufferScale() {
    // 공격 무대는 시작 시점의 월드 좌표로 배치된다. 표시 크기 변경으로
    // 카메라만 확대·축소하지 않고 마지막 연출 뒤 최신 배율을 적용한다.
    if (this.battleActionPresentation?.isPresentationActive()) {
      this.pendingBufferScale = true;
      return;
    }
    this.pendingBufferScale = false;
    const next = this.scale.displayScale.x;
    if (!Number.isFinite(next) || next <= 0 || next === this.bufferScale) return;
    const ratio = next / this.bufferScale;
    this.bufferScale = next;
    this.cameras.main.setZoom(this.cameras.main.zoom * ratio);
    if (this.storyZoom !== undefined) this.storyZoom *= ratio;
    if (this.storyCameraOrigin) this.storyCameraOrigin.zoom *= ratio;
  }

  readPerformanceActor(){
    const currentPlayerKey=this.state?.battle?`${BATTLE_MOTION_PREFIX}${this.state.me.id}`:`${FIELD_TARGET_PREFIX.member}${this.state?.me.id}`;
    const currentPlayerImage=this.movingObjects.find(currentMovingObject=>currentMovingObject.key===currentPlayerKey&&currentMovingObject.object.getData('actorIdleKind')===ACTOR_APPEARANCE_ID.human)?.object;
    return {identity:this.state?`${this.state.generation}:${this.state.epoch}:${this.state.location.id}`:'loading',frame:currentPlayerImage?`${currentPlayerImage.texture.key}/${currentPlayerImage.frame.name}`:null};
  }
  readRenderPerformance(){
    const currentActorRecord=this.readPerformanceActor();
    const currentCameraRecord=this.cameras?.main;
    return {...currentActorRecord,animationFps:currentActorRecord.frame?BOARD_ANIMATION_FRAME_RATE:null,mapId:this.state?.location.mapId??null,objects:this.children?.list.length??null,visible:currentCameraRecord?.renderList.length??null,zoom:currentCameraRecord?.zoom??null,width:this.game.canvas.clientWidth,height:this.game.canvas.clientHeight,dpr:window.devicePixelRatio,renderer:this.game.renderer.type===Phaser.WEBGL?'WebGL':'Canvas',moving:this.state?(this.state.battle?this.battleMotion.movementElapsedMilliseconds(this.state.me.id,performance.now())!==undefined:this.fieldMotion.isMovementActive(`${FIELD_TARGET_PREFIX.member}${this.state.me.id}`,performance.now())):false};
  }
  private fieldBattleTimeline = new FieldBattleTimeline();
  private fieldBattleEffectLayer = new FieldBattleEffectLayer();
  private battleSpawnRegionsVisible=false;
  setBattleSpawnRegions(currentRegionsVisible:boolean){
    this.battleSpawnRegionsVisible=currentRegionsVisible;
    if(this.sys.isActive())this.draw();
  }
  private trackGraphics: {graphic:Phaser.GameObjects.Graphics; offer:ReturnType<typeof trackMarkers>[number]}[] = [];
  private personalMarkerGraphics: {graphic: Phaser.GameObjects.Graphics; expiresAt: number}[] = [];
  private receivedStateTimestamp = 0;
  private state: State | null = null;
  private confirmedBattle: State['battle'] = null;
  private followerShifts = new Map<string,number>();

  private spaceFieldParty(now:number) {
    const state = this.state;
    // 일행의 몸과 명패 영역은 출구 표시의 가림 판정에 사용한다.
    if (!state?.me.position || state.battle || (!this.followers.length && !this.selected)) {
      this.followerShifts.clear();
      return [];
    }
    const foot = (id:string,cell:Position) => {
      const point = this.calculateActorPlacement(cell);
      const offset = this.fieldMotion.offset(id,now);
      return {id,x:point.x+offset.x,y:point.y+offset.y};
    };
    const leader = foot(FIELD_TARGET_PREFIX.member+state.me.id,state.me.position);
    const layout = spreadFollowers(leader,this.followers.map(f=>foot(f.id,f.cell)),HUMAN_HEIGHT,this.followerShifts);
    this.followerShifts = layout.shifts;
    return layout.bodies;
  }

  private partyFormation?: Formation;
  private followers: {id:string; actor:string; cell:Position; label:string}[] = [];

  // 동행자는 필드의 실제 접속자와 충돌·명령 대상을 늘리지 않는다.
  private syncFollowers(s:State) {
    this.followers = [];
    const party = garamStep(s.me.storyPrologue)?.companions;
    if (s.battle || s.location.kind !== FIELD_MODE || !party?.length || s.me.storyPrologue?.presentation?.hideParty ||
        s.me.storyPrologue?.fieldStage?.mapId === s.map.id) {
      this.partyFormation = undefined;
      return;
    }
    const sameMap = this.state?.map.id === s.map.id && this.state.location.id === s.location.id
      && this.state.generation === s.generation && this.state.epoch === s.epoch && this.state.me.id === s.me.id;
    if (!sameMap) this.followerShifts.clear();
    const occupied = [...s.map.blocked, ...s.members.map(m=>m.position),
      ...s.monsters.filter(m=>m.state!==MONSTER_COOLDOWN_STATE).map(m=>m.position)];
    this.partyFormation = followParty(s.me.position, party.map(m=>m.id), occupied,
      (from,to)=>canStep(from,to,s.map), sameMap ? this.partyFormation : undefined);
    for (const member of party) {
      const cell = this.partyFormation.cells.get(member.id);
      if (cell) this.followers.push({id:FOLLOWER_PREFIX+member.id, actor:member.id, cell,
        label:member.nameTranslations[getLocale()] ?? member.nameTranslations.ko});
    }
  }

  private loadFollowers() {
    for (const follower of this.followers) {
      const idle = companionBattleSheets(follower.actor)?.idle;
      if (idle && !this.textures.exists(idle.key)) this.load.image(idle.key,idle.url);
    }
  }

  private fieldMotion = new FieldMotion();
  private cameraFollowPending = false;
  private battleFollow?: {id:string; x:number; y:number; started:number};
  private battleEffectGraphics?: Phaser.GameObjects.Graphics;
  private battleMotion = new BattleMotion();
  set onMovingRows(listener:BattleMotion['onMovingRows']) {
    this.battleMotion.onMovingRows = listener;
  }
  battlePlaybackBlocked = false;
  private battleActionPresentation:BattleActionPresentation|null=null;
  private movingObjects: {key:string;object:Phaser.GameObjects.Image;x:number;y:number;depth:number}[] = [];
  private actorCache: ActorWindowCache<Phaser.GameObjects.GameObject[]> | null = null;
  private actorRenderObjects = new Set<Phaser.GameObjects.GameObject>();
  private actorRenderContext = "";
  private actorEntries: ActorEntry<Phaser.GameObjects.GameObject[]>[] = [];

  private drawWard(position: Position, rank: number, motionKey: string, completed: boolean) {
    const point = this.project(position);
    const graphic = this.add.graphics(point).setDepth(this.depth(position) + TERRAIN_DEPTH.overlay);
    graphic.fillStyle(0x101922, 0.6).fillEllipse(0, 0, 44, 19);
    graphic.fillStyle(0x605347).fillRect(-17, -12, 34, 12);
    graphic.fillStyle(0xcfa873).fillRect(-19, -14, 38, 4);
    graphic.lineStyle(3, 0x6c5546).strokeCircle(0, -29, 16);
    graphic.lineStyle(2, 0xffd891).strokeCircle(0, -29, 13);
    graphic.fillStyle(0xff785c).fillTriangle(0, -40, 7, -29, -7, -29)
      .fillTriangle(0, -18, 7, -29, -7, -29);
    if (rank > 0) {
      const object = this.drawTurnPlaque(position, rank, point.x, point.y - 46, completed);
      this.movingObjects.push({key: motionKey, object, x: object.x, y: object.y, depth: object.depth});
    }
  }

  private drawTurnPlaque(pos: Position, rank: number, x: number, y: number, completed: boolean) {
    const highlighted = this.selected?.column === pos.column && this.selected?.row === pos.row;
    const plaque = turnPlaque(rank, highlighted);
    if (!this.textures.exists(plaque.key)) this.textures.addCanvas(plaque.key, plaque.canvas);
    const targetMarker = highlighted && this.battleReview ? this.add.image(x, y, TARGET_MARKER_TEXTURE)
      .setOrigin(CENTER, 1).setVisible(false).setDepth(this.annotationDepth() + ACTOR_DEPTH.labelOffset * 2) : undefined;
    return this.add.image(x, y, plaque.key).setData(PLAQUE_MARKER, targetMarker).setOrigin(CENTER, 1)
      .setAlpha(completed && !highlighted ? 0.82 : 1).setData(PLAQUE_POSITION, pos)
      .setDepth(this.annotationDepth() + ACTOR_DEPTH.labelOffset);
  }

  private queueBattleActors(currentBattleState: NonNullable<State['battle']>, currentPlayerId: string) {
    const currentTurnOrder = currentBattleState.order;
    const currentTurnIndex = currentBattleState.index;
    const sortedBattleUnits = [...currentBattleState.units].sort((leftBattleUnit, rightBattleUnit) =>
      leftBattleUnit.position.row + leftBattleUnit.position.column - rightBattleUnit.position.row - rightBattleUnit.position.column);
    for (const currentBattleUnit of sortedBattleUnits) {
      if (isHealthDepleted(currentBattleUnit)) continue;
      const unitTurnIndex = currentTurnOrder.indexOf(currentBattleUnit.id);
      const motionKey = `${BATTLE_MOTION_PREFIX}${currentBattleUnit.id}`;
      const completed = unitTurnIndex < currentTurnIndex;
      if (currentBattleUnit.ward) {
        this.drawWard(currentBattleUnit.position, unitTurnIndex + 1, motionKey, completed);
        continue;
      }
      const isLocalPlayer = currentBattleUnit.id === currentPlayerId;
      this.queueSceneActor(currentBattleUnit.id, {
        position: currentBattleUnit.position,
        color: currentBattleUnit.side === ENEMY_BATTLE_SIDE ? COLORS.enemy : isLocalPlayer ? COLORS.player : COLORS.other,
        label: isLocalPlayer ? undefined : currentBattleUnit.name,
        active: currentBattleUnit.id === currentTurnOrder[currentTurnIndex],
        rank: unitTurnIndex + 1,
        completed,
        appearance: battleMonsterAppearance(currentBattleUnit),
        motionKey,
        actorWorldFacing: currentBattleUnit.facing,
        storyCompanion: battleCompanionId(currentBattleUnit),
      });
    }
  }

  private queueFieldActors(currentGameState: State) {
    const currentPlayerState = currentGameState.me;
    for (const currentFieldMonster of currentGameState.monsters) {
      if (currentFieldMonster.state === MONSTER_COOLDOWN_STATE) continue;
      const monsterMotionKey = `${FIELD_TARGET_PREFIX.monster}${currentFieldMonster.id}`;
      this.queueSceneActor(monsterMotionKey, {
        position: currentFieldMonster.position,
        color: currentFieldMonster.disposition === AGGRESSIVE_MONSTER_DISPOSITION ? COLORS.enemy : COLORS.passive,
        label: currentFieldMonster.name ?? "",
        active: false,
        appearance: currentFieldMonster,
        motionKey: monsterMotionKey,
        actorWorldFacing: currentFieldMonster.facing,
        currentFieldCombatIndicator: currentFieldMonster.combatIndicator,
      });
    }
    for (const follower of this.followers) {
      this.queueSceneActor(follower.id, {position:follower.cell,color:COLORS.other,label:follower.label,
        active:false,motionKey:follower.id,storyCompanion:follower.actor,actorWorldFacing:currentPlayerState.fieldFacing});
    }
    for (const currentFieldMember of currentGameState.members) {
      if (currentFieldMember.mode === PLAYER_GAME_MODE.inBattle) continue;
      const memberMotionKey = `${FIELD_TARGET_PREFIX.member}${currentFieldMember.id}`;
      const isLocalPlayer = currentFieldMember.id === currentPlayerState.id;
      this.queueSceneActor(memberMotionKey, {
        position: currentFieldMember.position,
        color: isLocalPlayer ? COLORS.player : COLORS.other,
        label: isLocalPlayer ? undefined : currentFieldMember.name,
        active: isLocalPlayer,
        motionKey: memberMotionKey,
        storyCompanion: playerActorId(isLocalPlayer ? currentPlayerState : currentFieldMember),
        actorWorldFacing: currentFieldMember.facing ?? (isLocalPlayer ? currentPlayerState.fieldFacing : undefined),
        actorRestIsActive: currentFieldMember.mode === FIELD_MODE && (isLocalPlayer ? !!currentPlayerState.fieldRest?.active : !!currentFieldMember.fieldRestActive),
      });
    }
  }

  // 선택 여부도 캐시 키에 포함한다. 실제 객체는 뷰포트에 들어올 때 생성한다.
  private queueSceneActor(sceneActorId: string, sceneActorInput: SceneActorInput) {
    const {position, appearance} = sceneActorInput;
    const idleSheet = sceneActorInput.storyCompanion && companionBattleSheets(sceneActorInput.storyCompanion)?.idle;
    const idleLoaded = !!idleSheet && this.textures.exists(idleSheet.key);
    const currentSelectionMatches = this.selected?.column === position.column && this.selected?.row === position.row;
    this.actorEntries.push({
      id: sceneActorId,
      ...this.calculateActorPlacement(position, appearance),
      signature: this.actorRenderContext + createRenderContentSignature([sceneActorInput, currentSelectionMatches, idleLoaded]),
      create: () => {
        const currentCreatedObjects = this.drawSceneActor(sceneActorInput);
        for (const currentActorObject of currentCreatedObjects) this.actorRenderObjects.add(currentActorObject);
        return currentCreatedObjects;
      },
    });
  }
  private fieldDirection:FieldDirection|null=null;
  private fieldPlayback:"playing"|"paused"|null=null;
  private waitingForField=false;
  private preparedStoryDirection:FieldDirection|null=null;
  private storyCastRequestId=0;
  onFieldPlayback?:(status:"playing"|"paused"|null)=>void;
  onStoryCaption?:(text:string,pictures:import('../storyDirector.mjs').StoryPicture[])=>void;
  private updateStoryCaption(text='',pictures:import('../storyDirector.mjs').StoryPicture[]=[]){
    const key=text||pictures.length?JSON.stringify([text,pictures]):'';
    if(key===this.activeStoryCaption)return;
    this.activeStoryCaption=key;
    this.onStoryCaption?.(text,pictures);
  }
  private activeStoryCaption="";
  get isPlayingFieldDirection(){return this.fieldPlayback!==null;}
  get canSkipFieldDirection(){return this.fieldDirection?.skippable!==false;}
  onStoryMusic?:(asset:string|null)=>void;
  private activeStoryMusic:string|null|undefined;
  storyVolume=.5;
  controlFieldPlayback(action:"pause"|"resume"|"skip",finished=false){
    if(!this.fieldDirection||!this.fieldPlayback)return;
    if(action===SKIP_FIELD_PLAYBACK){
      if(!finished&&!this.canSkipFieldDirection)return;
      this.setStoryLoading(false);
      this.fieldDirection.skip();
      this.updateStoryCaption();
      this.game.canvas.style.removeProperty("opacity");
      this.restoreStoryZoom();
      this.storyCameraEnabled=false;
      this.fieldPlayback=null;
      // 스킵은 draw 없이 표식을 복원한다. 화면에 다시 그려지기 전의 도시 누름은 폐기한다.
      this.awaitingCityFrame = !!this.state?.map.safeTown && !this.state.battle;
      this.restoreStoryObjects();
      if(this.actorCache)this.rebuildActorViewport();
    }else{
      if(!this.waitingForField)this.fieldDirection[action](performance.now());
      this.fieldPlayback=action===PAUSE_FIELD_PLAYBACK?FIELD_PLAYBACK_PAUSED:FIELD_PLAYBACK_PLAYING;
    }
    this.onFieldPlayback?.(this.fieldPlayback);
  }
  private setStoryLoading(waiting: boolean) {
    this.waitingForField = waiting;
    this.game?.canvas?.classList?.toggle("story-loading", waiting);
  }
  private updateFieldPlayback(){
    const track=this.fieldDirection;
    if(!track||!this.fieldPlayback)return;
    const now=performance.now();
    if(this.waitingForField){
      if(this.preparedLocation!==this.state?.location.id||this.preparedStoryDirection!==track||
         this.fieldPlayback===FIELD_PLAYBACK_PAUSED)return;
      track.resume(now);
      this.setStoryLoading(false);
    }
    const frame=track.sample(now);
    if(!frame){
      this.updateStoryCamera();
      this.controlFieldPlayback("skip",true);
      return;
    }
    this.game.canvas.style.opacity=String(1-frame.fade);
    this.updateStoryCaption(frame.caption,frame.pictures);
    if(frame.music!==this.activeStoryMusic){
      this.activeStoryMusic=frame.music;
      this.onStoryMusic?.(frame.music);
    }
    for(const name of track.sounds(frame)){
      if(this.sound instanceof Phaser.Sound.WebAudioSoundManager&&!document.hidden&&!this.sound.mute){
        playStoryEffect(this.sound.context,name,this.storyVolume,this.sound.destination);
      }
    }
  }
  private readonly hiddenStoryObjects = new Set<Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible>();
  private readonly sceneryGroups: {sprites:Phaser.GameObjects.Image[]; objects:Phaser.GameObjects.GameObject[]}[] = [];
  private storyZoom?:number;
  private storyOccupiedPoints: {x:number;y:number}[]=[];
  private castOffsets = new Map<string,number>();
  private hideForStory(object: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible){
    if(this.fieldPlayback && object.visible){
      object.setVisible(false);
      this.hiddenStoryObjects.add(object);
    }
  }
  private restoreStoryObjects(){
    for(const object of this.hiddenStoryObjects)if(object.scene)object.setVisible(true);
    this.hiddenStoryObjects.clear();
    this.castOffsets.clear();
    this.storyOccupiedPoints=[];
  }
  private composeStory(s:State){
    const stage=s.me.storyPrologue?.fieldStage;
    if(!this.fieldPlayback || !stage || stage.mapId!==s.map.id)return;
    for(const region of this.cityBuildingRegions)if(region.entranceMarker)this.hideForStory(region.entranceMarker);
    const place=([column,row]:[number,number])=>this.calculateActorPlacement({column,row});
    const actors=Object.entries(stage.cast).map(([name,pose])=>({name,...place(stage.anchors[pose.anchor])}));
    const movement=stage.movement;
    const path=movement?[movement.origin,...movement.cells].map(place):[];
    const layout=composeCast(actors,movement?.actor,path,HUMAN_HEIGHT);
    this.castOffsets=layout.offsets;
    this.storyOccupiedPoints=layout.occupied;
    for(const group of this.sceneryGroups){
      // 그림자도 이미지로 캐시하므로 원래 소품만 가림 판정에 사용한다.
      if(!group.sprites.some(o=>obstructsCast(o.getBounds(),layout.occupied,HUMAN_HEIGHT)))continue;
      for(const o of group.objects)if(o instanceof Phaser.GameObjects.Image || o instanceof Phaser.GameObjects.Graphics)this.hideForStory(o);
    }
  }
  private restoreStoryZoom(){
    if(this.storyZoom!==undefined && this.storyCameraEnabled)this.cameras.main.setZoom(this.storyZoom);
    this.storyZoom=undefined;
  }
  private playerFocusPoint?: {x:number;y:number};
  private storyCameraEnabled=false;
  private storyCameraOrigin?:{offset:number;x:number;y:number;zoom:number};
  private updateStoryCamera(){
    if(this.waitingForField||!this.storyCameraEnabled||!this.fieldDirection)return;
    const frame=this.fieldDirection.sample(performance.now(),true);
    if(!frame){this.storyCameraEnabled=false;return;}
    const shot=frame.camera;
    if(!shot)return;
    const camera=this.cameras.main;
    if(this.storyCameraOrigin?.offset!==frame.offset){
      this.storyCameraOrigin={offset:frame.offset,x:camera.midPoint.x,y:camera.midPoint.y,zoom:camera.zoom};
    }
    const start=this.storyCameraOrigin;
    const place=([column,row]:[number,number])=>this.calculateActorPlacement({column,row});
    const a=place(shot.cell),b=shot.to?place(shot.to):a;
    const mix=Phaser.Math.Linear;
    const t=shot.t;
    if(shot.zoom!==undefined)camera.setZoom(mix(start.zoom,Phaser.Math.Clamp(
      this.defaultZoom*shot.zoom,this.minimumZoom,this.maximumZoom),t));
    const target={x:mix(a.x,b.x,shot.progress??0),y:mix(a.y,b.y,shot.progress??0),
      bodyHeight:storyActorHeight(shot.focus,HUMAN_HEIGHT)};
    const center=shot.mode===STORY_CAMERA_MODE.follow
      ? followShotCenter(start,target,t,camera.width/camera.zoom,camera.height/camera.zoom,target.bodyHeight)
      : {x:mix(start.x,target.x,t),y:mix(start.y,target.y,t)};
    if(shot.mode===STORY_CAMERA_MODE.follow){
      const others=frame.actors.filter(actor=>actor.name!==shot.focus).map(actor=>{
        const from=place(actor.cell),to=actor.to?place(actor.to):from;
        const point=sampleGroundSegment(from,to,actor.progress??0);
        return {x:point.x+(this.castOffsets.get(actor.name)??0),y:point.y,bodyHeight:storyActorHeight(actor.name,HUMAN_HEIGHT)};
      });
      target.x+=this.castOffsets.get(shot.focus)??0;
      center.x+=this.castOffsets.get(shot.focus)??0;
      if(shot.zoom===undefined && others.length){
        this.storyZoom??=camera.zoom;
        const fit=fitStoryCastZoom([target,...others],camera.width,camera.height,HUMAN_HEIGHT);
        camera.setZoom(Math.min(camera.zoom,Math.max(this.minimumZoom,fit)));
      }
      const framed=frameCast(center,target,others,camera.width/camera.zoom,camera.height/camera.zoom,HUMAN_HEIGHT);
      camera.centerOn(framed.x,framed.y);
    }else camera.centerOn(center.x,center.y);
  }
  private storyCastKey = "";
  private storyActorRenderer?: Awaited<ReturnType<typeof loadStoryActors>>;
  private queueStoryCast(s: State) {
    const stage=s.me.storyPrologue?.fieldStage;
    if(!stage||stage.mapId!==s.map.id||s.battle)return;
    const transientActors=this.fieldDirection?.transientActors??[];
    const currentActorNames=[...Object.keys(stage.cast),...transientActors.map(actor=>actor.name)].sort();
    if(!currentActorNames.length){
      this.preparedStoryDirection=this.fieldDirection;
      return;
    }
    const key=JSON.stringify(currentActorNames);
    if(key!==this.storyCastKey){
      this.storyCastKey=key;
      this.storyActorRenderer=undefined;
      const currentRequestId=++this.storyCastRequestId;
      loadStoryActors(currentActorNames).then(draw=>{
        if(this.storyCastRequestId!==currentRequestId)return;
        this.storyActorRenderer=draw;
        if(this.sys?.isActive())this.draw();
      }).catch(error=>{
        if(this.storyCastRequestId!==currentRequestId)return;
        this.storyCastKey="";
        this.storyActorRenderer=undefined;
        if(this.waitingForField&&this.preparedStoryDirection!==this.fieldDirection)this.controlFieldPlayback("skip",true);
        console.error(error);
      });
      return;
    }
    const draw=this.storyActorRenderer;
    if(!draw)return;
    const actors=resolveStoryCast(stage,{
      check:([column,row])=>{
        if(column<0||row<0||column>=s.map.columns||row>=s.map.rows)throw Error('Invalid field cast position');
      },
    });
    for(const actor of [...actors,...transientActors]){
      const [column,row]=actor.cell;
      const point=this.calculateActorPlacement({column,row});
      const depth=point.depth+TERRAIN_DEPTH.actor;
      const motion=this.fieldDirection;
      const signature=this.actorRenderContext+createRenderContentSignature([actor,point,motion?.started]);
      this.actorEntries.push({id:'story:'+actor.name,...point,signature,create:()=>{
        const first=this.children.list.length;
        const image=draw(this,actor,point.x,point.y,HUMAN_HEIGHT);
        if(!image)return [];
        const shadow=this.add.graphics().setDepth(depth);
        drawActorContactShadow(shadow,point);
        image.setDepth(depth+.01);
        if(motion){
          const place=([column,row]:[number,number])=>this.calculateActorPlacement({column,row});
          const tick=()=>{
            const frame=motion.sample(performance.now());
            const pose=frame?frame.actors.find(item=>item.name===actor.name):stage.cast[actor.name]?actor:null;
            if(!frame)this.events.off('update',tick);
            image.setVisible(!!pose);
            shadow.setVisible(!!pose);
            if(!pose)return;
            const a=place(pose.cell),b=pose.to?place(pose.to):a;
            const {x:groundX,y,depth:groundDepth}=sampleGroundSegment(a,b,pose.progress??0);
            const x=groundX+(frame?this.castOffsets.get(actor.name)??0:0);
            const z=groundDepth+TERRAIN_DEPTH.actor;
            // Keep the subject above foreground scenery, leaving the shadow on the ground.
            const actorDepth=storyActorDepth(frame?.camera,actor.name,z+.01,this.annotationDepth());
            image.setPosition(x,y).setDepth(actorDepth).setData('movingStoryActor',!!frame);
            shadow.setPosition(x-point.x,y-point.y).setDepth(z);
            image.getData('applyStoryPose')({...pose,frameMs:frame?(pose.frameMs??0):performance.now(),
              direction:pose.to?(b.x<a.x?'left':'right'):pose.direction});
          };
          this.events.on('update',tick);
          image.once('destroy',()=>this.events.off('update',tick));
          tick();
        }
        applyTerrainAmbientTint(image,s.map);
        image.setData('storyActorSprite',true);
        const objects=this.children.list.slice(first);
        for(const object of objects)this.actorRenderObjects.add(object);
        return objects;
      }});
    }
    this.preparedStoryDirection=this.fieldDirection;
  }
  // 서버가 도착을 승인한 뒤에도 마지막 몇 칸의 보간 이동이 남아 있을 수 있다.
  afterPlayerMovement(onMovementComplete: () => void) {
    const currentGameEvents = this.game.events;
    const checkRenderedMovement = () => {
      const currentFieldState = this.state;
      if (currentFieldState && !currentFieldState.battle &&
          this.fieldMotion.isMovementActive(`${FIELD_TARGET_PREFIX.member}${currentFieldState.me.id}`, performance.now())) return;
      currentGameEvents.off(Phaser.Core.Events.POST_RENDER, checkRenderedMovement);
      onMovementComplete();
    };
    currentGameEvents.on(Phaser.Core.Events.POST_RENDER, checkRenderedMovement);
    return () => { currentGameEvents.off(Phaser.Core.Events.POST_RENDER, checkRenderedMovement); };
  }

  private syncFieldMotion() {
    const s=this.state!;
    this.battleMotion.sync(`${s.battle?.id}:${s.location.id}:${s.generation}:${s.epoch}:${this.rotation}`,s.battle,
      (battlePathPosition, battleUnitIdentifier) => {
        const movingBattleUnit = s.battle?.units.find(battleUnitRecord => battleUnitRecord.id === battleUnitIdentifier);
        return this.calculateActorPlacement(battlePathPosition, battleMonsterAppearance(movingBattleUnit));
      },performance.now());
    const actors=s.battle ? [] : [
      ...this.followers.map(f=>({id:f.id,cell:f.cell,appearance:undefined,serverWorldFacing:s.me.fieldFacing})),
      ...s.monsters.filter(m=>m.state!==MONSTER_COOLDOWN_STATE).map(m=>({id:`${FIELD_TARGET_PREFIX.monster}${m.id}`,cell:m.position, serverWorldFacing:m.facing, appearance:m})),
      ...s.members.filter(m=>m.mode!==PLAYER_GAME_MODE.inBattle).map(m=>({id:`${FIELD_TARGET_PREFIX.member}${m.id}`,cell:m.position, serverWorldFacing:m.facing ?? (m.id === s.me.id ? s.me.fieldFacing : undefined), appearance:undefined})),
    ];
    this.fieldMotion.sync(`${s.location.id}:${s.generation}:${s.epoch}:${this.rotation}`,
      actors.map(a=>({...a,point:this.calculateActorPlacement(a.cell,a.appearance)})),performance.now());
    if (s.battle ? this.battleMotion.isMovementActive(s.me.id, performance.now()) : this.fieldMotion.isMovementActive(`${FIELD_TARGET_PREFIX.member}${s.me.id}`, performance.now()))
      this.cameraFollowPending = true;
  }
  private readonly battleSporePlayback = new BattleSporePlayback(MONSTER_HIDE_ASSETS, MONSTER_RELEASE_ASSETS);
  private fieldRestAnimation = new FieldRestAnimation();
  private fieldIdleAction = new FieldIdleAction();
  private animateFieldActors(now = performance.now()) {
    const placed: { key: string; x: number; y: number; halfWidth: number; badge: Phaser.GameObjects.Image; marker?: Phaser.GameObjects.Image }[] = [];
    const camera = this.cameras.main;
    const pixel = this.bufferScale / camera.zoom;
    const width = camera.width / camera.zoom, height = camera.height / camera.zoom;
    const left = camera.scrollX + (camera.width - width) / 2, top = camera.scrollY + (camera.height - height) / 2;
    const view = {left, top, right:left + width, bottom:top + height};
    if (this.targetGlow?.scene) this.targetGlow.setAlpha(0.65 + 0.35 * Math.sin(now / 220));
    const fieldBodies = this.spaceFieldParty(now);
    const playerBody = fieldBodies[0];
    const bodies = this.battleBodies(now);
    const blockedMarks = this.placeBlockedMarks(bodies);
    const plaqueBodies = bodies.map(body => ({...body, halfWidth:body.halfWidth*1.6}));
    const labels: {key:string; object:Phaser.GameObjects.Image}[] = [];
    for(const item of this.movingObjects){
      const offset=item.key.startsWith(BATTLE_MOTION_PREFIX) ? this.battleMotion.offset(item.key.slice(BATTLE_MOTION_PREFIX.length),now) : this.fieldMotion.offset(item.key,now);
      const actorMovementElapsed = item.key.startsWith(BATTLE_MOTION_PREFIX)
        ? this.battleMotion.movementElapsedMilliseconds(item.key.slice(BATTLE_MOTION_PREFIX.length), now) : this.fieldMotion.movementElapsedMilliseconds(item.key, now);
      const actorRestingFacing = item.object.getData("actorRestingFacing");
      if (actorRestingFacing) {
        const currentMovementFacing = item.key.startsWith(BATTLE_MOTION_PREFIX) ? this.battleMotion.currentWorldFacing(item.key.slice(BATTLE_MOTION_PREFIX.length), now) : this.fieldMotion.currentWorldFacing(item.key,now);
        const currentActorKind = item.object.getData("actorIdleKind");
        const selectedScreenFacing = currentMovementFacing ? screenFacing(currentMovementFacing, this.rotation, ["human", "human-rest"].includes(currentActorKind) ? HUMAN_SCREEN_DIRECTION : "down_left") : actorRestingFacing;
        const actorRestPlayback = this.fieldRestAnimation.sampleRestAnimation(item.key, now, calculateRestExitDuration());
        let idleActionElapsedTime: number | null = null;
        if (item.key === `${FIELD_TARGET_PREFIX.member}${this.state?.me.id}`) {
          const idleActionAllowedFlag = this.state?.location.kind === FIELD_MODE && !this.state.battle && !document.hidden &&
            item.object.getData("actorIdleKind") === ACTOR_APPEARANCE_ID.human && !actorRestPlayback && actorMovementElapsed === undefined && offset.x === 0 && offset.y === 0;
          idleActionElapsedTime = this.fieldIdleAction.sampleIdleAction(now, calculateFieldIdleDuration(), idleActionAllowedFlag);
          item.object.setData("fieldIdleAction", idleActionElapsedTime === null ? "idle" : "stretch-placeholder");
        }
        if (currentMovementFacing) item.object.setData("actorWorldFacing", currentMovementFacing);
        const settledFieldFacing = item.key.startsWith(BATTLE_MOTION_PREFIX) ? undefined : this.fieldMotion.settledWorldFacing(item.key,now);
        if (settledFieldFacing) item.object.setData("actorWorldFacing", settledFieldFacing);
        const selectedWorldFacing = currentMovementFacing ?? settledFieldFacing ?? item.object.getData("actorWorldFacing");
        const isHumanActor = ["human", "human-rest"].includes(currentActorKind);
        const companionIdle = item.object.getData('companionIdle');
        const companionDirection = companionIdle && this.textures.exists(companionIdle.key)
          ? companionIdle.direction : undefined;
        item.object.setFlipX(boardActorMirror(currentActorKind, selectedWorldFacing, this.rotation, companionDirection, actorMovementElapsed !== undefined));
        const currentWalkContact = isHumanActor && actorMovementElapsed !== undefined
          ? item.key.startsWith(BATTLE_MOTION_PREFIX)
            ? this.battleMotion.walkingContact(item.key.slice(BATTLE_MOTION_PREFIX.length), now)
            : this.fieldMotion.walkingContact(item.key, now)
          : undefined;
        updateBoardActorSprite(item.object, selectedScreenFacing, {
          contact: currentWalkContact,
          rest: actorRestPlayback, movement: actorMovementElapsed, idle: idleActionElapsedTime ?? undefined,
        });
        if (item.key.startsWith(BATTLE_MOTION_PREFIX) && actorMovementElapsed === undefined &&
            !this.battleActionPresentation?.isPresentationActive()) {
          const currentSporeFrame = this.battleSporePlayback.sampleSporeFrame(
            item.key.slice(BATTLE_MOTION_PREFIX.length), now, this.reducedMotionPreference.matches);
          if (currentSporeFrame) updateMonsterActionFrame(item.object, currentSporeFrame.selectedMonsterSheet, currentSporeFrame.elapsedTimeMs);
        }
      }
      if (item.object.getData("fieldCombatIndicator")) animateFieldCombatIndicator(item.object, now);
      item.object.setPosition(item.x + offset.x + (this.followerShifts.get(item.key) ?? 0), item.y + offset.y);
      if (item.object.getData("activeTurnRing")) item.object.setAlpha(0.89+0.05*Math.cos(now*Math.PI/1450));
      if (item.object.getData(MONSTER_NAME_PLATE)) {
        item.object.setScale(pixel);
        labels.push(item);
      }
      if (item.object.getData("playerNameLabel")) {
        item.object.setScale(pixel);
        if (this.state?.battle || this.followerShifts.has(item.key)) labels.push(item);
      }
      const position = item.object.getData(PLAQUE_POSITION) as Position | undefined;
      if (position) {
        const badge = item.object;
        badge.setScale(pixel / PLAQUE_RESOLUTION);
        const anchor = badge.x;
        const halfWidth = badge.displayWidth / 2;
        const markHalfWidth = this.currentTileDimensions.width * BLOCKED_OVERLAY.markScale + pixel;
        const markHalfHeight = this.currentTileDimensions.height * BLOCKED_OVERLAY.markScale + pixel;
        const {x, y:bottom} = placeTurnBadge(anchor, badge.y - 2 * pixel, halfWidth,
          (y, badgesOnly) => resolveTurnPlaquePosition(anchor, y, halfWidth, PLAQUE_HEIGHT * pixel, pixel,
            placed, badgesOnly ? [] : blockedMarks, markHalfWidth, markHalfHeight, badgesOnly ? [] : plaqueBodies, item.key));
        badge.setPosition(x, bottom);
        const marker = badge.getData(PLAQUE_MARKER) as Phaser.GameObjects.Image | undefined;
        placed.push({ key:item.key, x, y: bottom, halfWidth, badge, marker });
        if (marker) {
          const tip = bottom - (PLAQUE_HEIGHT + 4 + 2 * Math.sin(now / 220)) * pixel;
          marker.setVisible(this.targetCells.has(`${position.column},${position.row}`))
            .setPosition(x, tip).setScale(22 * pixel / marker.width);
        }
      }
      const currentActorDepth = item.depth+(item.depth<this.annotationDepth() ? offset.depth : 0);
      if (item.object.depth !== currentActorDepth) item.object.setDepth(currentActorDepth);
    }
    const battle = this.state?.battle;
    if (battle?.storySceneId && this.state?.me.achievementSeasonId === SAENYEOK_SEASON) {
      const allies = new Set(battle.units.filter(unit => unit.side !== ENEMY_BATTLE_SIDE)
        .map(unit => BATTLE_MOTION_PREFIX + unit.id));
      const {width, height} = this.currentTileDimensions;
      for (const entry of placed) {
        const x = clearRearAlly(entry, placed, bodies, allies, PLAQUE_HEIGHT * pixel, pixel, view,
          blockedMarks, width * BLOCKED_OVERLAY.markScale + pixel, height * BLOCKED_OVERLAY.markScale + pixel);
        if (x === entry.x) continue;
        entry.x = x;
        entry.badge.setX(x);
        entry.marker?.setX(x);
      }
    }
    if (labels.length) {
      const badges = placed.map(({x, y, halfWidth}) => ({
        x, halfWidth, top:y - PLAQUE_HEIGHT * pixel, bottom:y,
      }));
      const allyObstacles: Obstacle[] = [...badges];
      for (const {key, object:label} of labels) {
        const fieldLabel = !this.state?.battle;
        const centerPlate = label.getData(MONSTER_NAME_PLATE);
        // 화면 가장자리에서 이름표가 보정되기 전의 머리 위치로 몸통을 보호한다.
        const bounds = {x:label.x,y:label.y,width:label.displayWidth,height:label.displayHeight};
        if (fieldLabel && centerPlate) {
          const body = label.getData(SELECTED_MONSTER_BODY) as {height:number; halfWidth:number} | undefined;
          if (body) {
            bounds.y = monsterNameAnchorY(bounds, playerBody);
            fieldBodies.push({x:label.x, halfWidth:body.halfWidth, top:label.y, bottom:label.y + body.height});
          }
        }
        const badge = placed.find(entry => entry.key === key);
        if (badge) bounds.y = badge.y - PLAQUE_HEIGHT * pixel;
        const ally = this.state?.battle?.units.some(unit =>
          unit.side !== ENEMY_BATTLE_SIDE && key === BATTLE_MOTION_PREFIX + unit.id);
        const box = fieldLabel
          ? placeFieldName(bounds, view, pixel)
          : placeBattleName(bounds, view, 3*pixel, ally ? allyObstacles : badges, ally);
        label.setVisible(!!box);
        if (box) {
          // 몬스터 명패는 중앙, 동료 이름은 아래쪽을 기준으로 배치한다.
          label.setPosition(box.x, centerPlate ? box.bottom - label.displayHeight / 2 : box.bottom);
          if (fieldLabel) fieldBodies.push(box);
          if (ally) allyObstacles.push(box);
          if (badge?.marker) badge.marker.y -= label.displayHeight + 3 * pixel;
        }
      }
    }
    return fieldBodies;
  }
  private selected: Position | null = null;
  private battleBackgrounds = { action: BATTLE_BACKGROUND_TEXTURE_KEY, terrain: BATTLE_BACKGROUND_TEXTURE_KEY };
  private currentMapResourceKeys?:Set<string>;
  private currentActorResourceKinds?:string[];
  private rotation: MapRotation = 0;
  private viewSurface: Surface | null = null;
  private terrainPlan: TerrainPlan | null = null;
  private panStart: MapPointerGesture & {x:number;y:number;scrollX:number;scrollY:number} | null = null;
  private targetGlow?: Phaser.GameObjects.Graphics;
  private targetRings: {position:Position;x:number;y:number;width:number;height:number}[] = [];
  private static readonly REPEAT_RADIUS_PX = 2;
  private previousCoveredCenter?: {key:string;x:number;y:number};
  private targetCells = new Set<string>();
  private selectedAttackId: string | null = null;
  private battleMode: BattleOverlayMode | null = null;
  private onSelect: (p: Position | null, fieldTargetIdentifiers?: string[]) => void;
  private previousMap = "";
  private preparedLocation = "";
  private pendingLocationReady: (() => void) | null = null;

  private cancelLocationReady() {
    if (this.pendingLocationReady)
      this.game.events.off(Phaser.Core.Events.POST_RENDER, this.pendingLocationReady);
    this.pendingLocationReady = null;
    this.preparedLocation = "";
  }

  // 한 프레임 안에 A → B → A로 돌아와도 첫 번째 A의 예약은 폐기한다.
  private scheduleLocationReady(currentLocationId: string) {
    if (this.preparedLocation === currentLocationId) return;
    this.cancelLocationReady();
    this.preparedLocation = currentLocationId;
    this.pendingLocationReady = () => {
      this.pendingLocationReady = null;
      if (this.state?.location.id === currentLocationId) this.onReady(currentLocationId);
    };
    this.game.events.once(Phaser.Core.Events.POST_RENDER, this.pendingLocationReady);
  }
  private onReady: (location: string) => void;
  private loadFailed = false;
  private onFailure: (failureNoticeValue: Notice, currentFailureDetail?: {stage:"terrain-validation"|"asset-load"; error:unknown}) => void;
  private terrainObjects = new Set<Phaser.GameObjects.GameObject>();
  private backdropLayer: Phaser.GameObjects.Image | null = null;
  private currentImageLoadController: AbortController | null = null;
  private currentImageRequestSignature = "";
  private currentImageVersionRecords = new Map<string,string>();
  private terrainSignature = "";
  private buildingLayerSignature = "";
  private buildingLayerObjects = new Set<Phaser.GameObjects.GameObject>();
  private sceneryLayerSignature = "";
  private sceneryLayerObjects = new Set<Phaser.GameObjects.GameObject>();
  private terrainCache: TerrainWindowCache<Phaser.GameObjects.GameObject[]> | null = null;
  private registeredGroundOverrides?: readonly {textureKey:string}[];
  private cityBuildingRegions: CityBuildingRegion[] = [];
  private safeBarrierSprites: Phaser.GameObjects.Mesh[] = [];
  private meadowRouteSignature = "";
  private selectedWindRouteCells: Position[] = [];
  private selectionStartedAt = -Infinity;
  private selectionRipple?: Phaser.GameObjects.Image;
  private meadowDestinationFootprint?: Phaser.GameObjects.Image;
  private meadowWindStartTime = 0;
  private meadowWindSprites: { image: Phaser.GameObjects.Image; delayFrames: number; start: WindRoutePoint; bend?: WindRoutePoint; end: WindRoutePoint }[] = [];
  private reducedMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  constructor(onSelect: (p: Position | null, fieldTargetIdentifiers?: string[]) => void, onReady: (location: string) => void, onFailure: (failureNoticeValue: Notice, currentFailureDetail?: {stage:"terrain-validation"|"asset-load"; error:unknown}) => void,currentMapResourceKeys?:string[],currentActorResourceKinds?:string[]) {
    super("world");
    this.currentActorResourceKinds=currentActorResourceKinds;
    this.currentMapResourceKeys=currentMapResourceKeys?new Set(currentMapResourceKeys):undefined;
    this.onSelect = onSelect;
    this.onReady = onReady;
    this.onFailure = onFailure;
  }
  private watchPreloadFailures() {
    // 파문은 선택 보조 효과다. 실패해도 경로 발자국과 필수 리소스 오류 감시는 유지한다.
    const handleFailure = (file: Phaser.Loader.File) => {
      const status = file.xhrLoader?.status ?? "unknown";
      const message = `[${new Date().toISOString()}/world/asset-load] 에셋 로딩 실패: key=${file.key}, type=${file.type}, status=${status}`;
      if (file.key === SELECTION_RIPPLE_KEY) {
        console.warn(message);
        return;
      }
      if (this.loadFailed) return;
      console.error(message, {key: file.key, type: file.type, src: file.src});
      this.loadFailed = true;
      this.onFailure({key:"app.mapAssetsFailed"},{stage:"asset-load",error:new Error(`에셋 로딩 실패: ${file.key}`)});
    };
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, handleFailure);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, handleFailure));
  }

  battleReview=false;
  private tacticalLayer?:ReturnType<typeof paintTacticalEffects>;

  preload() {
    loadTacticalAtlas(this);
    this.load.spritesheet(SELECTION_RIPPLE_KEY, selectionRippleSheetSource, { frameWidth: 192, frameHeight: 96 });
    this.load.image(TARGET_MARKER_TEXTURE, targetMarkerSource);
    this.load.image(FIELD_FOOTPRINT_TEXTURE, footprintSource);
    this.load.spritesheet(MEADOW_WIND_TEXTURE, meadowWindSheetSource, { frameWidth: 96, frameHeight: 56 });
    this.load.image('safe-terrain-firefly-swarm',TERRAIN_FIREFLY_SHEET_SOURCE);
    this.load.image('safe-terrain-moth-swarm',TERRAIN_MOTH_SHEET_SOURCE);
    this.load.image('safe-terrain-lake-fog',TERRAIN_FOG_SHEET_SOURCE);
    this.load.image('safe-terrain-glow-core',TERRAIN_GLOW_CORE_SOURCE);
    this.load.image('safe-terrain-glow-mushroom-single',TERRAIN_MUSHROOM_SINGLE_SOURCE);
    this.load.image('safe-terrain-glow-mushroom-cluster',TERRAIN_MUSHROOM_CLUSTER_SOURCE);
    this.load.image('safe-terrain-glow-mushroom-group',TERRAIN_MUSHROOM_GROUP_SOURCE);

    this.load.image('safe-terrain-glow-halo',TERRAIN_GLOW_HALO_SOURCE);
    this.load.image('safe-terrain-glow-spore',TERRAIN_GLOW_SPORE_SOURCE);

    this.watchPreloadFailures();
    if(this.currentMapResourceKeys){
      const currentTextureSources=collectMapTextureSources();
      for(const currentTextureKey of this.currentMapResourceKeys){
        if(!currentTextureSources[currentTextureKey])throw Error('맵 리소스 원본 누락: '+currentTextureKey);
        this.load.image(currentTextureKey,currentTextureSources[currentTextureKey]);
      }
    }else preloadTerrain(this);

    this.loadFollowers();
    for (const id of storyPlayerIds) {
      const idle = companionBattleSheets(id)?.idle;
      if (idle && !this.textures.exists(idle.key)) this.load.image(idle.key, idle.url);
    }
    preloadActors(this,this.currentActorResourceKinds,error=>{
      if (this.loadFailed) return;
      this.loadFailed=true;
      console.error('[world/asset-load]',error);
      this.onFailure({key:"app.mapAssetsFailed"},{stage:"asset-load",error});
    });
    preloadFieldBattleEffects(this);
    if(!this.currentMapResourceKeys)preloadFieldRestEffectSprite(this);
    preloadBattleActionEffects(this);
    if (this.state) this.battleBackgrounds = queueBattleBackgrounds(this, this.state.map.id);
    if(!this.currentMapResourceKeys)preloadSafeBarrierAuraSprite(this);
    preloadSafeTower(this,!this.currentMapResourceKeys);
    if(!this.currentMapResourceKeys)preloadFieldScenery(this);
    if(!this.currentMapResourceKeys)preloadWaypointGuide(this);
    if(!this.currentMapResourceKeys)preloadGuardCenterSprites(this);
    preloadBackdrop(this);
    preloadDepot(this);
  }
  create() {
    prepareTacticalAtlas(this);
    this.buildingLayerSignature = "";
    this.buildingLayerObjects.clear();
    this.sceneryLayerSignature = "";
    this.sceneryLayerObjects.clear();
    this.battleFollow = undefined;
    this.cameraFollowPending = false;
    if (this.loadFailed) return;
    this.registerSceneCleanup(() => this.cancelLocationReady());
    this.bindSceneResources();
    this.observeFieldActivity();
    this.observeSceneViewport();
    if (this.state) {
      if (this.state.battle) {
        queueBattleActionAssets(this, this.state.battle);
        queueStoryBackground(this, this.state.battle.storySceneId, this.state.battle.field.id);
      }
      this.battleBackgrounds = queueBattleBackgrounds(this, this.state.map.id);
      this.load.start();
    }
    try { createTerrainAtlas(this,this.currentMapResourceKeys); }
    catch (terrainInitializationError) {
      console.error(`[${new Date().toISOString()}/world/terrain-validation] 지형 초기화 실패`, terrainInitializationError);
      this.loadFailed = true;
      this.onFailure({key:"app.mapSceneFailed"},{stage:"terrain-validation",error:terrainInitializationError});
      return;
    }
    this.cameras.main.setZoom(this.defaultZoom);
    this.bindMapPointerInput();
    this.bindMapKeyboardInput();
    this.draw();
  }

  // 전투필드 검수에서는 SHUTDOWN 없이 DESTROY만 발생할 수도 있다.
  private registerSceneCleanup(currentCleanupCallback: () => void) {
    const releaseSceneResources = () => {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, releaseSceneResources);
      this.events.off(Phaser.Scenes.Events.DESTROY, releaseSceneResources);
      currentCleanupCallback();
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, releaseSceneResources);
    this.events.once(Phaser.Scenes.Events.DESTROY, releaseSceneResources);
  }

  private bindSceneResources() {
    const releaseMapGestureListeners=bindMapGestureCancellation(this.game.canvas,document,window,()=>{this.panStart=null;});
    this.registerSceneCleanup(()=>{
      releaseMapGestureListeners();
      this.panStart=null;
    });
    // 지역 배경은 장면 생성 이후에도 로드될 수 있으므로 완료된 현재 배경만 다시 그린다.
    const redrawLoadedBattleBackground=(currentTextureKey:string)=>{
      if (this.sys.isActive() && this.followers.some(f=>companionBattleSheets(f.actor)?.idle.key===currentTextureKey)) this.draw();
      if(currentTextureKey===this.battleBackgrounds.terrain && this.state?.battle && this.sys.isActive())this.draw();
    };
    this.load.on(Phaser.Loader.Events.FILE_COMPLETE,redrawLoadedBattleBackground);
    this.registerSceneCleanup(()=>this.load.off(Phaser.Loader.Events.FILE_COMPLETE,redrawLoadedBattleBackground));
  }

  private observeFieldActivity() {
    this.fieldIdleAction.resetIdleAction(performance.now());
    const resetFieldIdleAction = () => this.fieldIdleAction.resetIdleAction(performance.now());
    const recordFieldPointerDrag = (pointerEventValue: PointerEvent) => { if (pointerEventValue.buttons) resetFieldIdleAction(); };
    const idleActivityEventNames = ['pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel', 'visibilitychange'] as const;
    for (const activityEventName of idleActivityEventNames) document.addEventListener(activityEventName, resetFieldIdleAction, {capture:true, passive:true});
    document.addEventListener('pointermove', recordFieldPointerDrag, {capture:true, passive:true});
    this.registerSceneCleanup(() => {
      for (const activityEventName of idleActivityEventNames) document.removeEventListener(activityEventName, resetFieldIdleAction, true);
      document.removeEventListener('pointermove', recordFieldPointerDrag, true);
    });
  }

  private observeSceneViewport() {
    // 크기 변경은 수동 줌을 초기화하지 않고 새 카메라 범위만 반영한다.
    const refreshResizedViewport = () => {
      this.syncTerrainViewport();
      this.syncActorViewport();
    };
    this.updateBufferScale();
    const scheduleViewportRefresh = () => {
      this.updateBufferScale();
      this.game.events.off(Phaser.Core.Events.POST_STEP, refreshResizedViewport);
      this.game.events.once(Phaser.Core.Events.POST_STEP, refreshResizedViewport);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, scheduleViewportRefresh);
    this.registerSceneCleanup(() => {
      this.currentImageLoadController?.abort();
      this.currentImageLoadController=null;
      this.actorCache?.clear();
      this.actorCache=null;
      this.actorEntries=[];
      this.fieldRestAnimation.resetRestAnimations();
      this.fieldBattleTimeline.clearBattleEvents();
      this.fieldBattleEffectLayer.clearBattleEffects();
      this.fieldMotion.clear();
      this.battleMotion.clear();
      this.battleActionPresentation?.destroyActionPresentation();
      this.battleActionPresentation=null;
      this.movingObjects=[];
      this.terrainCache?.clear();
      this.terrainCache=null;
      this.scale.off(Phaser.Scale.Events.RESIZE, scheduleViewportRefresh);
      this.game.events.off(Phaser.Core.Events.POST_STEP, refreshResizedViewport);
    });
  }

  private readonly cityExitMarkers = new Map<string,Phaser.GameObjects.Container>();
  private cityExitSignature = '';
  private cityExitRevision = 0;
  private awaitingCityFrame = false;
  private cityPressSnapshot?:string;

  private cityInputSignature() {
    return createRenderContentSignature([this.cityExitRevision, cameraViewSignature(this.cameras.main,this.rotation)]);
  }

  // 맵 전환이나 투영 변경 시 기존 동적 레이어 정리 루프가 예전 표식을 폐기한다.
  private prepareCityExits(currentGameState:State) {
    const currentExitSignature = !currentGameState.battle && currentGameState.map.safeTown
      ? createRenderContentSignature([currentGameState.map.id,currentGameState.location.id,currentGameState.generation,
          currentGameState.epoch,currentGameState.me.id,currentGameState.me.position,this.rotation,getLocale(),
          this.fieldPlayback,this.terrainPlan?.signature,currentGameState.map.connections])
      : '';
    if (this.cityExitSignature === currentExitSignature &&
        [...this.cityExitMarkers.values()].every(currentExitMarker=>currentExitMarker.active)) return;
    this.cityExitRevision++;
    this.cityExitSignature = currentExitSignature;
    this.cityExitMarkers.clear();
  }

  private cityPairRevision = 0;
  private pressedCityRevision = 0;

  private cityPairBlocked = false;

  invalidateCityPairPress(blockCityPair:boolean) {
    this.cityPairBlocked = blockCityPair;
    this.cityPairRevision++;
  }

  private bindMapPointerInput() {
    const renderedWaypointLabels = new RenderedExitLabels();
    const fieldLabelCamera = this.cameras.main;
    const captureWaypointLabels = () => {
      renderedWaypointLabels.capture(fieldLabelCamera,
        this.state && !this.state.battle ? this.state : null, this.rotation);
      if (this.awaitingCityFrame) {
        this.cityExitRevision++;
        this.awaitingCityFrame = false;
      }
    };
    const pickWaypointLabel = (currentPointerEvent:Phaser.Input.Pointer) => this.state && !this.state.battle
      ? renderedWaypointLabels.pick(fieldLabelCamera, this.state, this.rotation, currentPointerEvent,
          {regions:this.cityBuildingRegions,project:this.project}) : undefined;
    let pressedWaypointLabel: ReturnType<typeof pickWaypointLabel>;
    const cameraRenderEvent = Phaser.Cameras.Scene2D.Events.POST_RENDER;
    fieldLabelCamera.on(cameraRenderEvent, captureWaypointLabels);
    this.registerSceneCleanup(() => {
      fieldLabelCamera.off(cameraRenderEvent, captureWaypointLabels);
      renderedWaypointLabels.capture(fieldLabelCamera,null,this.rotation);
      this.cityExitMarkers.clear();
      this.cityExitSignature = '';
      this.cityPressSnapshot = undefined;
      this.awaitingCityFrame = false;
      this.panStart = null;
      pressedWaypointLabel = undefined;
    });
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if(this.battleActionPresentation?.isPresentationActive()||p.event?.target !== this.game.canvas || this.panStart)return;
      const storyHit = this.pickStoryMarker(fieldLabelCamera.getWorldPoint(p.x,p.y));
      this.storyPress = storyHit ? new StoryMarkerPress(storyHit.identity,p.identifier) : undefined;
      this.cityPressSnapshot = this.state?.map.safeTown && !this.state.battle ? this.cityInputSignature() : undefined;
      this.pressedCityRevision = this.cityPairRevision;
      pressedWaypointLabel = pickWaypointLabel(p);
      this.panStart={x:p.x,y:p.y,scrollX:this.cameras.main.scrollX,scrollY:this.cameras.main.scrollY,
        currentPointerIdentifier:p.id,currentStartPositionX:p.x,currentStartPositionY:p.y,currentDragOccurred:false};
      this.game.canvas.closest<HTMLElement>(MAP_CANVAS_SELECTOR)?.focus({preventScroll:true});
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (!p.isDown || !this.panStart || !updateMapPointerGesture(this.panStart,p.id,p.x,p.y,6 * this.bufferScale)) return;
      const dx=p.x-this.panStart.x,dy=p.y-this.panStart.y;
      if (!this.panStart.currentDragOccurred) return;
      this.storyCameraEnabled=false;
      this.playerFocusPoint = undefined;
      this.cameras.main.setScroll(this.panStart.scrollX-dx/this.cameras.main.zoom,
        this.panStart.scrollY-dy/this.cameras.main.zoom);
    });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      const lastCenter = this.previousCoveredCenter;
      this.previousCoveredCenter = undefined;
      if(this.battleActionPresentation?.isPresentationActive()){this.panStart=null;return;}
      const start=this.panStart;
      if (!start || !updateMapPointerGesture(start,p.id,p.x,p.y,6 * this.bufferScale)) return;
      const pressedStory = this.storyPress;
      if (pressedStory && pressedStory.identifier !== p.identifier) return;
      this.storyPress = undefined;
      this.panStart=null;
      if (start.currentDragOccurred) return;
      if (this.cityPressSnapshot !== undefined &&
          (this.awaitingCityFrame || this.cityPressSnapshot !== this.cityInputSignature())) return;
      if (this.state && !this.state.battle &&
          !releasedOnCanvas(p, this.game.canvas)) return;
      const releasedWaypointLabel = pickWaypointLabel(p);
      // 누른 동안 명패가 사라지거나 목적지가 바뀌면 아래 지형과 새 목적지 모두 선택하지 않는다.
      if (pressedWaypointLabel === null || releasedWaypointLabel === null || pressedWaypointLabel?.id !== releasedWaypointLabel?.id ||
          pressedWaypointLabel?.mapId !== releasedWaypointLabel?.mapId || pressedWaypointLabel?.generation !== releasedWaypointLabel?.generation ||
          pressedWaypointLabel?.epoch !== releasedWaypointLabel?.epoch ||
          pressedWaypointLabel?.target !== releasedWaypointLabel?.target || pressedWaypointLabel?.column !== releasedWaypointLabel?.column ||
          pressedWaypointLabel?.row !== releasedWaypointLabel?.row) return;
      this.game.canvas.closest<HTMLElement>(MAP_CANVAS_SELECTOR)?.focus({ preventScroll: true });
      const at = this.cameras.main.getWorldPoint(p.x, p.y);
      if (!this.state) return;
      const picked = pickSurface(at.x, at.y, this.viewSurface!, this.terrainPlan!.heights);
      let matchedPixelAlpha = 0;
      const visibleActorRegions: ActorPickRegion[] = [];
      const fieldTargetIdentifiers = new Set<string>();
      for (const renderedSceneChild of this.children.list) {
        if (!(renderedSceneChild instanceof Phaser.GameObjects.Image) || !renderedSceneChild.visible) continue;
        const renderedActorPosition = renderedSceneChild.getData(RENDER_DATA.selection) as Position | undefined;
        if (!renderedActorPosition) continue;
        const renderedImageBounds = renderedSceneChild.getBounds();
        if (!renderedImageBounds.contains(at.x, at.y)) continue;
        const actorLocalPoint = renderedSceneChild.getWorldTransformMatrix().applyInverse(at.x, at.y);
        const actorPixelColumn = Math.floor(actorLocalPoint.x + renderedSceneChild.displayOriginX);
        const actorPixelRow = Math.floor(actorLocalPoint.y + renderedSceneChild.displayOriginY);
        const actorTextureAlpha = this.textures.getPixelAlpha(
          renderedSceneChild.flipX ? renderedSceneChild.width - 1 - actorPixelColumn : actorPixelColumn,
          renderedSceneChild.flipY ? renderedSceneChild.height - 1 - actorPixelRow : actorPixelRow,
          renderedSceneChild.texture.key, renderedSceneChild.frame.name);
        if (actorTextureAlpha === null || actorTextureAlpha < ACTOR_PICK_ALPHA_MINIMUM) continue;
        const actorSelectionIdentifier = renderedSceneChild.getData(ACTOR_SELECTION_KEY);
        if (actorSelectionIdentifier) fieldTargetIdentifiers.add(actorSelectionIdentifier);
        matchedPixelAlpha = actorTextureAlpha;
        visibleActorRegions.push({position: renderedActorPosition, depth: renderedSceneChild.depth,
          left: renderedImageBounds.left, right: renderedImageBounds.right,
          top: renderedImageBounds.top, bottom: renderedImageBounds.bottom});
      }
      const currentSurfaceCell = picked ? fromView(picked, this.surface(), this.rotation) : null;
      if (this.state.battle && (this.battleMode === BATTLE_ACTION_TYPE.attack || this.battleMode === BATTLE_ACTION_TYPE.skill) && this.targetCells.size) {
        const ring = this.targetRings.find(r => ((at.x-r.x)*2/r.width)**2 + ((at.y-r.y)*2/r.height)**2 <= 1.15);
        const useRingCenter = ring && !this.battleReview && !!this.tacticalLayer?.anchor.scene && preferVisibleAttackCenter(
          {state:this.state, mode:this.battleMode, selectedAttackId:this.selectedAttackId},
          ring, at, matchedPixelAlpha, visibleActorRegions.length,
          this.tacticalLayer.targetRingObjects.get(battleCellKey(ring.position)));
        let target = useRingCenter ? ring.position : pickBattleTarget(at, visibleActorRegions, this.selected, ring?.position ?? currentSurfaceCell, this.targetCells);
        const key = ring && target && !this.battleReview && this.tacticalLayer?.anchor.scene &&
          visibleActorRegions.length === 1 && battleCellKey(visibleActorRegions[0].position) === battleCellKey(target)
          ? coveredCenterKey({state:this.state, mode:this.battleMode, selectedAttackId:this.selectedAttackId},
              ring, this.tacticalLayer.targetRingObjects.get(battleCellKey(ring.position)), target,
              at, this.cameras.main.getWorldPoint(0,0), this.rotation, this.cameras.main.zoom) : undefined;
        if (ring && key && key === lastCenter?.key && Math.hypot(lastCenter.x-p.x,lastCenter.y-p.y) <= MainScene.REPEAT_RADIUS_PX * this.bufferScale && this.selected && target &&
            battleCellKey(this.selected) === battleCellKey(target)) target = ring.position;
        if (target !== undefined) {
          this.selectCell(target);
          this.onSelect(target);
          this.previousCoveredCenter = key ? {key,x:p.x,y:p.y} : undefined;
        }
        return;
      }
      // 야외에서는 배우 위에 그려진 고리를 직접 누르면 출구만 선택한다. 이동은 패널에서 시작한다.
      if (!this.state.battle && !this.state.map.safeTown) {
        const selectedOutdoorRing = pickVisibleCityExit(at, this.children.list, this.state.map.connections, [], 0);
        const selectedOutdoorExit = selectedOutdoorRing ?? (releasedWaypointLabel && visibleActorRegions.length === 0 && !fieldTargetIdentifiers.size
          ? {column:releasedWaypointLabel.column, row:releasedWaypointLabel.row}
          : undefined);
        if (selectedOutdoorExit) {
          this.selectCell(selectedOutdoorExit);
          this.onSelect(selectedOutdoorExit, []);
          return;
        }
      }
      // 입구를 선택해도 이동은 기존 시설 패널의 접근 버튼에서만 시작한다.
      if (this.state.map.safeTown && !this.state.battle) {
        const selectedCityExit = pickVisibleCityExit(at, this.children.list, this.state.map.connections,
          this.cityBuildingRegions, visibleActorRegions.length);
        if (selectedCityExit) {
          this.selectCell(selectedCityExit);
          this.onSelect(selectedCityExit, []);
          return;
        }
        const selectedCityEntrance = pickCityEntrance(at, this.cityBuildingRegions,
          this.state.map.buildings ?? [], this.state.map.connections, this.project, visibleActorRegions.length);
        if (selectedCityEntrance) {
          const coveredBuildingId = releasedWaypointLabel?.coveredBuildingId;
          const cityTargetChoices = coveredBuildingId && coveredBuildingId === pressedWaypointLabel?.coveredBuildingId && !fieldTargetIdentifiers.size
            ? [FIELD_TARGET_PREFIX.building + coveredBuildingId, FIELD_TARGET_PREFIX.connection + releasedWaypointLabel.id] : [];
          if (cityTargetChoices.length && (this.cityPairBlocked || this.pressedCityRevision !== this.cityPairRevision)) return;
          this.selectCell(selectedCityEntrance);
          this.onSelect(selectedCityEntrance, cityTargetChoices);
          return;
        }
        // 화면에 남은 명패 안에서만 배우와 고리가 선택되지 않은 경우 연결된 칸을 선택한다.
        if (releasedWaypointLabel && !visibleActorRegions.length && !fieldTargetIdentifiers.size) {
          const selectedLabelPosition = {column:releasedWaypointLabel.column, row:releasedWaypointLabel.row};
          this.selectCell(selectedLabelPosition);
          this.onSelect(selectedLabelPosition, []);
          return;
        }
      }
      const matchingBuildingRegions = this.cityBuildingRegions.filter(currentBuildingRegion => currentBuildingRegion.polygons.some(currentBuildingPolygon => Phaser.Geom.Polygon.Contains(currentBuildingPolygon, at.x, at.y)));
      const currentBuildingHit = matchingBuildingRegions.length > 0;
      if (!this.state.battle) {
        for (const matchingBuildingRegion of matchingBuildingRegions) {
          const selectedBuildingRecord = this.state.map.buildings?.find(building => building.origin.column === matchingBuildingRegion.position.column && building.origin.row === matchingBuildingRegion.position.row);
          if (selectedBuildingRecord?.entrance) fieldTargetIdentifiers.add(FIELD_TARGET_PREFIX.building + selectedBuildingRecord.id);
        }
      }
      const reachableSurfaceCell = this.battleMode === BATTLE_ACTION_TYPE.move && currentSurfaceCell && this.state.battle?.tactics.canAct &&
        this.state.battle.tactics.moves.some(move => move.position.column === currentSurfaceCell.column && move.position.row === currentSurfaceCell.row)
        ? currentSurfaceCell : null;
      // 출구와 명패는 앞에서 처리했다. 배우나 건물에 닿은 입력은 기존 판정에 맡긴다.
      if (!this.state.battle && !this.state.map.safeTown && !currentBuildingHit &&
          !visibleActorRegions.length && !fieldTargetIdentifiers.size && !releasedWaypointLabel) {
        const releasedStory = this.pickStoryMarker(at);
        if (pressedStory || releasedStory) {
          if (!releasedStory || !pressedStory?.observe(releasedStory.identity)) return;
          const {cell:goal, triangle} = releasedStory;
          const elevation = (p:Position) => this.state?.map.elevations?.[p.row]?.[p.column] ?? 0;
          if (triangle || (currentSurfaceCell && elevation(currentSurfaceCell) > elevation(goal))) {
            this.selectCell(goal);
            this.onSelect(goal, []);
            return;
          }
        }
      }
      const cell = pickActorPosition(at, visibleActorRegions, this.selected, reachableSurfaceCell)
        ?? ((currentSurfaceCell || currentBuildingHit) && this.state.map.safeTown && !this.state.battle
          ? findNearestWalkableTile(at, this.state.map, this.project, currentSurfaceCell)
          : currentSurfaceCell);
      if (cell) {
        this.selectCell(cell);
        this.onSelect(cell, this.state.battle ? undefined : [...fieldTargetIdentifiers]);
      }
    });
    this.input.on("pointerupoutside", (currentPointerEvent:Phaser.Input.Pointer) => {
      if(this.panStart?.currentPointerIdentifier===currentPointerEvent.id)this.panStart=null;
    });
    this.input.on("wheel",()=>{this.storyCameraEnabled=false;});
    this.input.on("wheel", (_p: unknown, _o: unknown, _x: number, dy: number) =>
      !this.battleActionPresentation?.isPresentationActive() && this.cameras.main.setZoom(
        Phaser.Math.Clamp(this.cameras.main.zoom - dy * 0.001 * this.bufferScale / WORLD_UNIT_MIGRATION, this.minimumZoom, this.maximumZoom),
      ),
    );
  }

  private bindMapKeyboardInput() {
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => {
      if (this.battleActionPresentation?.isPresentationActive())return;
      if (!(e.target as HTMLElement)?.closest(MAP_CANVAS_SELECTOR) ||
          (e.target as HTMLElement)?.closest(OPEN_DIALOG_SELECTOR)) return;
      const delta: Record<string, number[]> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      if (!delta[e.key] || !this.state) return;
      e.preventDefault();
      const base = this.selected || this.state.battle?.units.find(u => u.id === this.state?.me.id)?.position || this.state.me.position;
      const [dc, dr] = delta[e.key];
      const columns = this.state.battle?.field.columns ?? this.state.map.columns;
      const rows = this.state.battle?.field.rows ?? this.state.map.rows;
      const viewBase = this.viewPosition(base);
      const cell = fromView({ column: viewBase.column + dc, row: viewBase.row + dr }, this.surface(), this.rotation);
      if (
        cell.column >= 0 &&
        cell.row >= 0 &&
        cell.column < columns &&
        cell.row < rows
      ) {
        this.selectCell(cell);
        this.onSelect(cell);
      }
    });
  }
  adjustZoom(delta: number) {
    this.storyCameraEnabled=false;
    if(this.battleActionPresentation?.isPresentationActive())return;
    this.cameras.main.setZoom(Phaser.Math.Clamp(this.cameras.main.zoom+delta * this.bufferScale / WORLD_UNIT_MIGRATION,this.minimumZoom,this.maximumZoom));
  }
  setBattleMode(mode: BattleOverlayMode | null, selectedAttackId: string | null = null) {
    this.previousCoveredCenter = undefined;
    this.selectedAttackId = selectedAttackId;
    this.battleMode = mode;
    if (this.sys.isActive()) this.draw();
  }
  private worldWalkDisplay:WorldWalkDisplay;
  private worldWalkPrints:Phaser.GameObjects.Image[] = [];

  // 다음 프레임이 리소스 로딩으로 지연되어도 이전 이동 표시는 남지 않는다.
  private clearRouteMarks() {
    for (const print of this.worldWalkPrints) print.destroy();
    this.worldWalkPrints = [];
    for (const {image} of this.meadowWindSprites) image.destroy();
    this.meadowWindSprites = [];
    this.selectionRipple?.destroy();
    this.meadowDestinationFootprint?.destroy();
    this.selectionRipple = undefined;
    this.meadowDestinationFootprint = undefined;
    this.selectedWindRouteCells = [];
    this.meadowRouteSignature = "";
  }

  endWorldWalkDisplay(owner = this.worldWalkDisplay) {
    if (!owner || owner!==this.worldWalkDisplay) return;
    this.worldWalkDisplay = undefined;
    this.clearRouteMarks();
  }

  private syncWorldWalkDisplay(snapshot:State) {
    if (!this.worldWalkDisplay) return;
    const remaining = remainingWorldWalk(this.worldWalkDisplay,snapshot,this.selected);
    if (!remaining) this.endWorldWalkDisplay();
    else if (this.selectedWindRouteCells.length!==remaining.length+1) this.clearRouteMarks();
  }

  selectCell(position: Position | null, focus = false, display?:WorldWalkDisplay) {
    this.previousCoveredCenter = undefined;
    if(this.battleActionPresentation?.isPresentationActive())return;
    if (display || position?.column !== this.selected?.column || position?.row !== this.selected?.row) {
      this.clearRouteMarks();
      this.worldWalkDisplay = display;
      this.selectionStartedAt = position ? performance.now() : -Infinity;
    }
    this.selected = position;
    if (this.sys.isActive()) {
      this.draw();
      if (focus && position) {
        this.playerFocusPoint = undefined;
        const point = this.project(position);
        this.cameras.main.centerOn(point.x, point.y);
      }
    }
  }
  setState(s: State, observedReturn?:State['me']['storyPrologue']|null) {
    // 같은 캔버스를 쓰는 필드 전환에서 이전 맵의 누름이 새 출구를 선택하지 않게 한다.
    if (this.panStart && this.state && !this.state.battle && !s.battle && this.state.map.id !== s.map.id) {
      this.panStart = null;
      this.storyPress = undefined;
    }
    s = withFieldPlayerActor(s);
    const previousFollowers = this.followers;
    this.syncFollowers(s);
    if (this.sys.isActive() && this.followers.some(f=>!previousFollowers.some(old=>old.id===f.id))) {
      this.loadFollowers();
      this.load.start();
    }
    // 연출용 복사본에만 배우를 지정해 전투판과 공격·피격 장면이 같은 시트를 참조한다.
    const localActor = playerActorId(s.me);
    if (s.battle && localActor) {
      const units = s.battle.units.map(unit => unit.id === s.me.id
        ? {...unit, storyCompanion: localActor} : unit);
      s = {...s, battle: {...s.battle, units}};
    }
    validateSceneCostumeReferences(s);
    if (!this.state || this.state.location.id !== s.location.id || this.state.generation !== s.generation || this.state.epoch !== s.epoch || Boolean(this.state.battle) !== Boolean(s.battle))
      this.fieldRestAnimation.resetRestAnimations();
    this.fieldRestAnimation.syncRestAnimations(s.battle ? [] : s.members.filter(currentMemberRecord => currentMemberRecord.mode === FIELD_MODE).map(currentMemberRecord => ({
      actorStableIdentifier: `${FIELD_TARGET_PREFIX.member}${currentMemberRecord.id}`,
      restingActiveFlag: currentMemberRecord.id === s.me.id ? !!s.me.fieldRest?.active : !!currentMemberRecord.fieldRestActive,
    })), performance.now());
    if (!this.state || this.state.location.id !== s.location.id || this.state.generation !== s.generation || this.state.epoch !== s.epoch ||
        Boolean(this.state.battle) !== Boolean(s.battle) || this.state.me.position.column !== s.me.position.column || this.state.me.position.row !== s.me.position.row)
      this.fieldIdleAction.resetIdleAction(performance.now());
    this.fieldBattleTimeline.synchronizeBattleEvents(s, performance.now());
    if (this.sys.isActive() && s.battle && this.state?.battle?.id !== s.battle.id) {
      queueBattleActionAssets(this, s.battle);
      queueStoryBackground(this, s.battle.storySceneId, s.battle.field.id);
      this.load.start();
    }
    if (this.sys.isActive() && this.state?.map.id !== s.map.id) {
      this.battleBackgrounds = queueBattleBackgrounds(this, s.map.id);
      this.load.start();
    }
    if(!this.battleActionPresentation)this.battleActionPresentation=new BattleActionPresentation(this, () => {
      const battle = this.state?.battle;
      const key = storyActionBackground(battle?.storySceneId, battle?.field.id);
      if (key && this.textures.exists(key)) return key;
      const room = depotRoom(battle?.storySceneId, battle?.field?.id);
      return room ? depotBackdrop(room) :
        this.textures.exists(this.battleBackgrounds.action) ? this.battleBackgrounds.action : BATTLE_BACKGROUND_TEXTURE_KEY;
    }, () => this.state?.me.id);
    this.battleSporePlayback.synchronizeBattleUnits(s.battle);
    this.battleActionPresentation.synchronizePresentationState(s.battle,`${s.generation}:${s.epoch}:${s.location.id}`);
    this.confirmedBattle = null;
    if (s.battle) {
      const visible = battleDisplayHealth(s.battle, this.state?.battle ?? null,
        this.battleActionPresentation.isPresentationActive());
      if (visible !== s.battle) {
        this.confirmedBattle = s.battle;
        s = {...s, battle: visible};
      }
    }
    const sameField=this.state&&!this.state.battle&&!s.battle&&this.state.location.id===s.location.id
      &&this.state.epoch===s.epoch&&this.state.generation===s.generation;
    const storyTime=performance.now();
    let track:FieldDirection|null=null;
    if((sameField||observedReturn)&&!s.battle&&!this.reducedMotionPreference.matches){
      try{
        track=confirmedDirection(observedReturn??this.state?.me.storyPrologue,s.me.storyPrologue,storyTime,this.fieldDirection,{
          check:([x,y])=>{
            if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=s.map.columns||y<0||y>=s.map.rows)
              throw Error('Invalid field direction position');
          },
        });
      }catch(error){console.error(error);}
    }
    if(track!==this.fieldDirection){
      this.restoreStoryZoom();
      this.storyCameraOrigin=undefined;
      if (track) this.playerFocusPoint = undefined;
      this.storyCameraEnabled=!!track;
      this.fieldDirection=track;
      // 전투 복귀 시 첫 상태가 Phaser 캔버스 생성보다 먼저 도착할 수 있다.
      this.game?.canvas?.style.removeProperty("opacity");
      this.updateStoryCaption();
      this.activeStoryMusic=undefined;
      // 같은 필드에서도 첫 등장 시 시트 디코딩이 끝나기 전에는 연출 시간을 소비하지 않는다.
      this.preparedStoryDirection=null;
      this.setStoryLoading(!!track);
      if(this.waitingForField)track?.pause(storyTime);
      this.fieldPlayback=track?"playing":null;
      this.onFieldPlayback?.(this.fieldPlayback);
    }
    this.syncWorldWalkDisplay(s);
    this.state = s;
    this.receivedStateTimestamp = performance.now();
    this.terrainPlan = prepareTerrain(this.state!, this.rotation, this.terrainPlan);
    this.viewSurface = this.terrainPlan.surface;
    this.syncFieldMotion();
    if (this.sys.isActive()) this.draw();
    this.observeStoryPress();
  }
  update() {
    if (this.requestedBuffer) this.resizeMapBuffer();
    if (this.pendingBufferScale) this.updateBufferScale();
    const currentEstimatedServerTime = (this.state?.serverTime ?? 0) + (performance.now()-this.receivedStateTimestamp)/1000;
    if (this.trackGraphics.length) this.trackGraphics = this.trackGraphics.filter(({graphic,offer})=>{
      if (currentEstimatedServerTime >= offer.expiresAt) {
        graphic.destroy();
        return false;
      }
      graphic.setAlpha(trackOpacity(offer,currentEstimatedServerTime));
      return true;
    });
    this.personalMarkerGraphics = this.personalMarkerGraphics.filter(currentMarkerGraphic => {
      if (currentEstimatedServerTime < currentMarkerGraphic.expiresAt) return true;
      currentMarkerGraphic.graphic.destroy();
      return false;
    });
    if (this.backdropLayer?.visible) constrainBackdropCamera(this.backdropLayer, this.cameras.main, this.playerFocusPoint);
    // 한 프레임에서는 카메라와 캐릭터가 같은 이동 시각을 사용한다.
    const movementTime = performance.now();
    this.followMovingPlayer(movementTime);
    this.updateFieldPlayback();
    this.updateStoryCamera();
    this.syncTerrainViewport();
    this.syncActorViewport();
    const partyBounds = this.animateFieldActors(movementTime);
    if(this.tacticalLayer?.anchor.scene){
      const now=performance.now();
      for(const animate of this.tacticalLayer.animations)animate(now,this.bufferScale/this.cameras.main.zoom);
    }
    this.renderFieldBattleEffects();
    if (this.selectionRipple?.active) {
      const currentRippleFrame = this.selectionRippleFrame();
      if (Number(this.selectionRipple.frame.name) !== currentRippleFrame) this.selectionRipple.setFrame(currentRippleFrame);
    }
    this.updateMeadowWindFrames();
    if (this.state && !this.state.battle) updateExitLabels(this, this.state.me.id, partyBounds);
    updateFieldActorOcclusion(this, {limitStackedAlpha: Boolean(this.state?.battle)});
    const actionTime = performance.now();
    this.battleMotion.updateMovingRows(actionTime);
    this.battleActionPresentation?.updateActionPresentation(actionTime, this.battlePlaybackBlocked,
      id => this.battleMotion.isSettling(id, actionTime));
    // 건너뛰기와 재생 실패도 같은 프레임에서 실제 체력과 이탈 효과로 복귀한다.
    if (this.confirmedBattle && this.state && !this.battleActionPresentation?.isPresentationActive()) {
      this.state = {...this.state, battle: this.confirmedBattle};
      this.confirmedBattle = null;
      this.syncFieldMotion();
      this.draw();
    }
    this.observeStoryPress();
    this.renderBattleBoardEffects();
  }
  private renderBattleBoardEffects() {
    if (this.battleEffectGraphics?.active) this.battleEffectGraphics.clear();
    if (!this.state?.battle || this.battleActionPresentation?.isPresentationActive()) return;
    const now = performance.now();
    const visibleBattleExits = this.battleMotion.sampleBattleExits(now);
    const pulses = this.battleMotion.sampleEscortPulses(now);
    if (!visibleBattleExits.length && !pulses.length) return;
    if (!this.battleEffectGraphics?.active) this.battleEffectGraphics = this.add.graphics();
    const boardEffectLayer = this.battleEffectGraphics.setDepth(this.annotationDepth());
    const tilePixelWidth = this.currentTileDimensions.width;
    for (const {position,progress} of pulses) {
      const foot = this.project(position);
      const width = tilePixelWidth * (this.reducedMotionPreference.matches ? 0.60 : 0.40 + 0.34 * progress);
      const opacity = (1 - progress) ** 1.3;
      boardEffectLayer.lineStyle(5,0x18bfae,0.32 * opacity).strokeEllipse(foot.x,foot.y,width,width / 2);
      boardEffectLayer.lineStyle(1.8,0x83ffea,opacity).strokeEllipse(foot.x,foot.y,width,width / 2);
    }
    for (const {position:exitTilePosition,progress:exitTimeRatio} of visibleBattleExits) {
      const exitTileCenter = this.project(exitTilePosition);
      const exitRingWidth = tilePixelWidth * (this.reducedMotionPreference.matches ? 0.52 : 0.28 + (1 - (1-exitTimeRatio)**3) * 0.5);
      const exitEffectOpacity = (1 - exitTimeRatio) ** 1.4;
      const exitRingHeight = exitRingWidth / 2;
      boardEffectLayer.fillStyle(0xffba42,0.24*exitEffectOpacity).fillEllipse(exitTileCenter.x,exitTileCenter.y,exitRingWidth,exitRingHeight);
      boardEffectLayer.lineStyle(6,0xffa22a,0.3*exitEffectOpacity).strokeEllipse(exitTileCenter.x,exitTileCenter.y,exitRingWidth,exitRingHeight);
      boardEffectLayer.lineStyle(1.5,0xfff3bf,exitEffectOpacity).strokeEllipse(exitTileCenter.x,exitTileCenter.y,exitRingWidth,exitRingHeight);
      if (this.reducedMotionPreference.matches) continue;
      // 고정된 위상차로 입자를 시간차 발광시켜 프레임마다 위치가 튀지 않게 한다.
      for (let exitSparkIndex=0;exitSparkIndex<24;exitSparkIndex++) {
        const sparkLifeRatio = (exitTimeRatio - (exitSparkIndex*7%13)/40) / 0.7;
        if (sparkLifeRatio <= 0 || sparkLifeRatio >= 1) continue;
        const exitSparkAngle = exitSparkIndex * 2.4 + sparkLifeRatio * 0.8;
        const exitSparkRadius = tilePixelWidth * (0.09 + (exitSparkIndex*5%11)/55 + sparkLifeRatio*0.07);
        const exitSparkHeight = tilePixelWidth * sparkLifeRatio * (0.38 + (exitSparkIndex*7%12)/21);
        const exitSparkX = exitTileCenter.x + Math.cos(exitSparkAngle)*exitSparkRadius;
        const exitSparkY = exitTileCenter.y + Math.sin(exitSparkAngle)*exitSparkRadius/2 - exitSparkHeight;
        const exitSparkOpacity = Math.sin(Math.PI*sparkLifeRatio);
        const exitSparkSize = tilePixelWidth * (exitSparkIndex%4===0 ? 0.031 : 0.014) * exitSparkOpacity;
        boardEffectLayer.fillStyle(0xffae26,0.23*exitSparkOpacity).fillCircle(exitSparkX,exitSparkY,exitSparkSize*2);
        boardEffectLayer.fillStyle(0xffdd78,exitSparkOpacity).fillTriangle(
          exitSparkX-exitSparkSize,exitSparkY,exitSparkX+exitSparkSize,exitSparkY,exitSparkX,exitSparkY+exitSparkSize*3);
        boardEffectLayer.fillStyle(0xfff9dc,exitSparkOpacity).fillTriangle(
          exitSparkX-exitSparkSize,exitSparkY,exitSparkX+exitSparkSize,exitSparkY,exitSparkX,exitSparkY-exitSparkSize*1.6);
      }
    }
  }
  private selectionRippleFrame() {
    const finalSelectionFrame = SELECTION_RIPPLE_FRAME_COUNT - 1;
    const elapsedSelectionFrames = Math.floor((performance.now() - this.selectionStartedAt) * SELECTION_RIPPLE_FRAME_RATE / 1000);
    return this.reducedMotionPreference.matches ? finalSelectionFrame : Math.min(elapsedSelectionFrames, finalSelectionFrame);
  }

  private updateMeadowWindFrames() {
    const elapsedWindFrames = Math.floor((this.time.now - this.meadowWindStartTime) * BOARD_ANIMATION_FRAME_RATE / 1000);
    for (const { image, delayFrames, start, bend, end } of this.meadowWindSprites) {
      const localWindFrame = elapsedWindFrames - delayFrames;
      const showWindFrame = !this.reducedMotionPreference.matches && localWindFrame >= 0 && localWindFrame < MEADOW_SEED_FLIGHT_TICKS;
      image.setVisible(showWindFrame);
      if (!showWindFrame) continue;
      // 비행 거리만 20틱에 걸쳐 나누고, 홀씨 자세는 매 틱마다 왕복 재생한다.
      const flightKeyPosition = localWindFrame * (meadowSeedFlightFrames.length - 1) / (MEADOW_SEED_FLIGHT_TICKS - 1);
      const previousFlightKey = meadowSeedFlightFrames[Math.floor(flightKeyPosition)];
      const nextFlightKey = meadowSeedFlightFrames[Math.ceil(flightKeyPosition)];
      const flightKeyFraction = flightKeyPosition % 1;
      const progress = Phaser.Math.Linear(previousFlightKey.progress, nextFlightKey.progress, flightKeyFraction);
      const lift = Phaser.Math.Linear(previousFlightKey.lift, nextFlightKey.lift, flightKeyFraction);
      const lastSpriteFrame = DANDELION_SPRITE_FRAME_COUNT - 1;
      const seedSpriteFrame = lastSpriteFrame - Math.abs(lastSpriteFrame - localWindFrame % (2 * lastSpriteFrame));
      // 굽이 중앙을 거쳐야 담장이나 대각선 너머로 지름길을 안내하지 않는다.
      const windPassedBend = bend && progress >= 0.5;
      const windSegmentStart = windPassedBend ? bend : start;
      const windSegmentEnd = bend && !windPassedBend ? bend : end;
      const windSegmentProgress = bend ? (windPassedBend ? progress * 2 - 1 : progress * 2) : progress;
      image.setFrame(seedSpriteFrame).setFlipX(windSegmentEnd.x < windSegmentStart.x).setPosition(
        Phaser.Math.Linear(windSegmentStart.x, windSegmentEnd.x, windSegmentProgress),
        Phaser.Math.Linear(windSegmentStart.y, windSegmentEnd.y, windSegmentProgress) - lift
      );

    }
  }

  resetCameraView() {
    if(this.battleActionPresentation?.isPresentationActive())return;
    this.focus();
  }
  fitBattlefieldView() {
    const currentBattlefield = this.state?.battle?.field;
    if (!currentBattlefield || this.battleActionPresentation?.isPresentationActive()) return;
    const currentProjectedCells = (currentBattlefield.cells ?? []).map(currentCell => this.project(currentCell));
    if (!currentProjectedCells.length) return;
    const currentHalfTileWidth = this.currentTileDimensions.width / 2;
    const currentHalfTileHeight = this.currentTileDimensions.height / 2;
    const currentMinimumX = Math.min(...currentProjectedCells.map(currentPoint => currentPoint.x)) - currentHalfTileWidth;
    const currentMaximumX = Math.max(...currentProjectedCells.map(currentPoint => currentPoint.x)) + currentHalfTileWidth;
    const currentMinimumY = Math.min(...currentProjectedCells.map(currentPoint => currentPoint.y)) - currentHalfTileHeight;
    const currentMaximumY = Math.max(...currentProjectedCells.map(currentPoint => currentPoint.y)) + currentHalfTileHeight;
    const currentCamera = this.cameras.main;
    const currentFitZoom = Math.min(currentCamera.width / (currentMaximumX - currentMinimumX), currentCamera.height / (currentMaximumY - currentMinimumY)) * 0.9;
    currentCamera.setZoom(Math.min(currentFitZoom, this.maximumZoom));
    currentCamera.centerOn((currentMinimumX + currentMaximumX) / 2, (currentMinimumY + currentMaximumY) / 2);
    this.syncActorViewport();
  }
  focus(showOpeningFormation = false) {
    // 새 맵의 첫 프레임에 이전 이동의 마지막 추적 위치가 적용되지 않게 한다.
    this.cameraFollowPending = false;
    this.battleFollow = undefined;
    this.playerFocusPoint = undefined;
    if (this.state) {
      const currentBattleState = this.state.battle;
      const activeMapCamera = this.cameras.main;
      const openingFormationFrame = showOpeningFormation && currentBattleState?.storySceneId
        ? frameOpeningFormation(currentBattleState.units.map(currentBattleUnit =>
            this.calculateActorPlacement(currentBattleUnit.position, battleMonsterAppearance(currentBattleUnit))),
            activeMapCamera.width, activeMapCamera.height, HUMAN_HEIGHT, this.defaultZoom)
        : undefined;
      const currentCameraCenter = openingFormationFrame ?? this.project(
        currentBattleState?.units.find(currentBattleUnit => currentBattleUnit.id === this.state!.me.id)?.position ?? this.state.me.position,
      );
      activeMapCamera.setZoom(openingFormationFrame?.zoom ?? this.defaultZoom);
      activeMapCamera.centerOn(currentCameraCenter.x, currentCameraCenter.y);
      this.syncActorViewport();
      this.animateFieldActors();
      this.renderFieldBattleEffects();
      updateFieldActorOcclusion(this, {limitStackedAlpha: Boolean(this.state?.battle)});
    }
  }
  private renderFieldBattleEffects() {
    this.fieldBattleEffectLayer.renderBattleEffects(this,
      this.state && !this.state.battle ? this.fieldBattleTimeline.sampleBattleEffects(performance.now()) : [],
      currentFieldPosition => ({...this.calculateActorPlacement(currentFieldPosition), depth:this.annotationDepth()}));
  }
  private prepareCurrentMapImages(currentSceneState: State): boolean {
    const currentImageManifest=currentSceneState.map.imageManifest ?? {};
    const currentRequiredImages=Object.entries(currentImageManifest).filter(([currentTextureKey,currentImageRecord])=>
      this.currentImageVersionRecords.get(currentTextureKey)!==currentImageRecord.sha256 || !this.textures.exists(currentTextureKey));
    const currentRequestSignature=JSON.stringify(currentRequiredImages);
    if(!currentRequiredImages.length){
      this.currentImageLoadController?.abort();
      this.currentImageLoadController=null;
      this.currentImageRequestSignature="";
      return true;
    }
    if(this.currentImageLoadController && this.currentImageRequestSignature===currentRequestSignature)return false;
    this.currentImageLoadController?.abort();
    const currentLoadController=new AbortController();
    this.currentImageLoadController=currentLoadController;
    this.currentImageRequestSignature=currentRequestSignature;
    void loadMapResourceImages(currentRequiredImages.map(([currentTextureKey,currentImageRecord])=>({key:currentTextureKey,url:currentImageRecord.url})),{signal:currentLoadController.signal})
      .then(currentLoadedImages=>{
        if(currentLoadController.signal.aborted || !this.sys.isActive())return;
        for(const [currentTextureKey,currentImageRecord] of currentRequiredImages){
          const currentLoadedImage=currentLoadedImages[currentTextureKey];
          if(currentLoadedImage.naturalWidth!==currentImageRecord.width || currentLoadedImage.naturalHeight!==currentImageRecord.height)
            throw Error('DB 이미지 크기 불일치: '+currentTextureKey);
        }
        this.terrainCache?.clear();
        this.terrainCache=null;
        for(const currentTerrainObject of this.terrainObjects)currentTerrainObject.destroy();
        this.terrainObjects.clear();
        for(const currentBuildingObject of this.buildingLayerObjects)currentBuildingObject.destroy();
        this.buildingLayerObjects.clear();
        for(const currentSceneryObject of this.sceneryLayerObjects)currentSceneryObject.destroy();
        this.sceneryLayerObjects.clear();
        this.sceneryLayerSignature="";
        this.terrainSignature="";
        this.buildingLayerSignature="";
        for(const [currentTextureKey,currentImageRecord] of currentRequiredImages){
          if(this.textures.exists(currentTextureKey))this.textures.remove(currentTextureKey);
          this.textures.addImage(currentTextureKey,currentLoadedImages[currentTextureKey]);
          this.currentImageVersionRecords.set(currentTextureKey,currentImageRecord.sha256);
        }
        this.currentImageLoadController=null;
        this.draw();
      }).catch(currentImageError=>{
        if(currentLoadController.signal.aborted)return;
        console.error('맵 DB 이미지 로딩 실패',currentImageError);
        this.loadFailed=true;
        this.onFailure({key:"app.mapAssetsFailed"},{stage:"asset-load",error:currentImageError});
      });
    return false;
  }

  private draw() {
    const s = this.state;
    if (!s || this.loadFailed) return;
    this.prepareCityExits(s);
    if (!this.prepareCurrentMapImages(s)) return;
    // 맵의 지면 오버라이드는 원본 이름을 쓰고 클라이언트 기본 타일은 접두어로 등록된다.
    const currentGroundOverrides = (s.battle?.field ?? s.map).groundOverrides ?? [];
    if (this.registeredGroundOverrides !== currentGroundOverrides) {
      for (const currentTextureKey of new Set(currentGroundOverrides.map(record => record.textureKey))) {
        const currentSourceKey = `terrain-source-${currentTextureKey}`;
        if (!this.textures.exists(currentTextureKey) && this.textures.exists(currentSourceKey)) {
          this.textures.addImage(currentTextureKey, this.textures.get(currentSourceKey).getSourceImage() as HTMLImageElement);
        }
      }
      this.registeredGroundOverrides = currentGroundOverrides;
    }
    this.restoreStoryObjects();
    const preservedCityExits = new Set<Phaser.GameObjects.GameObject>(this.cityExitMarkers.values());
    this.actorEntries=[];
    this.actorRenderContext=createRenderContentSignature([s.location.id,s.generation,s.epoch,s.battle?.id,this.rotation,this.terrainPlan?.signature,s.map.imageManifest]);
    for (const child of [...this.children.list])
      if (!preservedCityExits.has(child) && !this.battleActionPresentation?.ownsPresentationObject(child) && !this.actorRenderObjects.has(child) && !this.terrainObjects.has(child) && !this.buildingLayerObjects.has(child) && !this.sceneryLayerObjects.has(child) && child !== this.backdropLayer) child.destroy();
    this.blockedMarks.length = 0;
    this.trackGraphics = [];
    this.personalMarkerGraphics = [];
    this.safeBarrierSprites = [];
    const meadow = !s.battle;
    const textured = meadow || !!s.battle?.field.cells;
    this.updateTerrain(s, textured);
    this.syncBuildingRenderLayer(s);
    this.tacticalLayer=undefined;
    const battle=s.battle;
    const actor=battle?.units.find(unit=>unit.id===battle.order[battle.index]);
    const integrated=!this.battleReview && battle?.tactics.canAct && actor && this.battleMode &&
      !this.battleActionPresentation?.isPresentationActive();
    const currentOverlaySelection = resolveBattleOverlay({
      state: s, mode: this.battleMode, selectedPosition: this.selected, selectedAttackId: this.selectedAttackId,
    });
    const {selectedMove, targetUnits} = currentOverlaySelection;
    this.drawOverlayCells(s, currentOverlaySelection, !!integrated);
    this.drawSelectedRoute(s, currentOverlaySelection, !!integrated);
    if (!this.prepareSceneryLayer(s)) return;
    if (s.battle) {
      this.queueBattleActors(s.battle, s.me.id);
    } else {
      this.drawFieldMarkers(s);
      this.composeStory(s);
      this.queueStoryCast(s);
      this.queueFieldActors(s);
    }
    this.rebuildActorViewport();
    this.animateFieldActors();
    if (integrated && battle && actor) {
      const isMovementPreview = this.battleMode === BATTLE_ACTION_TYPE.move;
      const currentActionId = currentOverlaySelection.activeAttackId;
      const currentSkillAction = battle.tactics.skillActions?.find(currentSkillEntry => currentSkillEntry.actionId === currentActionId);
      const isSupportAction = currentSkillAction?.effect === HEALING_SKILL_EFFECT || currentSkillAction?.skillId === ESCORT_TACTICS_SKILL;
      const currentDisplayMode = isMovementPreview ? TACTICAL_DISPLAY_MODE.move
        : isSupportAction ? TACTICAL_DISPLAY_MODE.support
        : currentSkillAction?.effect === MAGIC_DAMAGE_EFFECT ? TACTICAL_DISPLAY_MODE.magic
        : this.battleMode === BATTLE_ACTION_TYPE.attack ? TACTICAL_DISPLAY_MODE.attack : TACTICAL_DISPLAY_MODE.physical;
      const currentAttackRange = isMovementPreview ? [] : (currentActionId == null || currentActionId === battle.tactics.preserveStrike?.actionId) && this.battleMode === BATTLE_ACTION_TYPE.attack
        ? battle.tactics.attackRange : currentSkillAction?.attackRange;
      const previewMovementPaths = new Map<string, Position[]>();
      if (isMovementPreview) for (const currentMoveOption of battle.tactics.moves) {
        if (currentMoveOption.maxReachableSteps !== undefined && currentMoveOption !== selectedMove) continue;
        previewMovementPaths.set(battleCellKey(currentMoveOption.position), [actor.position, ...reachableBattlePath(currentMoveOption)]);
      }
      const chosenTargetUnit = this.selected ? targetUnits.get(battleCellKey(this.selected)) : undefined;
      this.tacticalLayer = paintTacticalEffects(this, battle,
        {mode: currentDisplayMode, range: true, rings: true, marker: true, glow: true, speed: 1},
        {actor, candidates: [...targetUnits.values()], range: currentAttackRange ?? [], paths: previewMovementPaths,
          impact: currentSkillAction?.targets.find(entry => entry.targetId === chosenTargetUnit?.id)?.affectedCells},
        selectedMove?.position ?? chosenTargetUnit?.position ?? null, chosenTargetUnit);
    }
    this.renderFieldBattleEffects();
    updateFieldActorOcclusion(this, {limitStackedAlpha: Boolean(this.state?.battle)});
    this.scheduleLocationReady(s.location.id);
    const mapKey = s.battle?.id || s.map.id;
    if (this.previousMap !== mapKey) {
      this.previousMap = mapKey;
      this.focus(true);
    }
  }

  private storyMarker?: {graphic:Phaser.GameObjects.Graphics; identity:string; cell:Position};
  private readonly storyShape = {width:34, height:18, stroke:2, tip:-25, base:-35, halfBase:6};
  // Phaser의 기본 타원 분할 수에 맞춰 장면당 한 번만 계산한다.
  private readonly storyOutline = new Phaser.Geom.Ellipse(0,0,this.storyShape.width,this.storyShape.height).getPoints(32);

  private storyMarkerIdentity(state:State, cell:Position) {
    const story = state.me.storyPrologue;
    return createRenderContentSignature([state.generation,state.epoch,state.location.id,state.me.id,state.map.id,
      state.me.achievementSeasonId,story?.sceneId,garamStep(story)?.stepId,garamStep(story)?.requestId,story?.objectiveAction,cell.column,cell.row,this.rotation]);
  }

  private storyPress?:StoryMarkerPress;

  // 상태 응답과 화면 갱신 사이에 관측한 목표 소실도 기록한다. 일반 지면 드래그에는 관여하지 않는다.
  private observeStoryPress() {
    if (this.panStart && this.storyPress) this.storyPress.observe(this.visibleStoryMarker()?.identity);
  }

  private visibleStoryMarker() {
    const marker = this.storyMarker;
    const state = this.state;
    if (!marker || !state || state.battle || state.map.safeTown || this.fieldPlayback ||
        !marker.graphic.scene || !marker.graphic.visible || marker.graphic.alpha <= 0) return;
    const region = storyDestinationRegion(state.me.storyPrologue);
    if (!region || region.mapId !== state.map.id || region.cells.length !== 1 ||
        this.storyMarkerIdentity(state,region.cells[0]) !== marker.identity) return;
    const identity = createRenderContentSignature([marker.identity,marker.graphic.x,marker.graphic.y,cameraViewSignature(this.cameras.main,this.rotation)]);
    return {marker,identity};
  }

  private pickStoryMarker(at:{x:number;y:number}) {
    const visible = this.visibleStoryMarker();
    if (!visible) return;
    const {marker,identity} = visible;
    const x = at.x - marker.graphic.x;
    const y = at.y - marker.graphic.y;
    const {tip,base,halfBase,width,height,stroke} = this.storyShape;
    const projectionTolerance = 1e-9;
    const triangle = y >= base - projectionTolerance && y <= tip + projectionTolerance &&
      Math.abs(x) <= (tip-y)*halfBase/(tip-base) + projectionTolerance;
    if (!triangle) {
      if (Math.abs(x) > (width+stroke)/2 || Math.abs(y) > (height+stroke)/2) return;
      let inside = true;
      let onStroke = false;
      for (const [index,a] of this.storyOutline.entries()) {
        const b = this.storyOutline[(index+1)%this.storyOutline.length];
        const dx = b.x-a.x, dy = b.y-a.y;
        if (dx*(y-a.y) < dy*(x-a.x)) inside = false;
        const fraction = Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));
        if (Math.hypot(x-a.x-fraction*dx,y-a.y-fraction*dy) <= stroke/2) onStroke = true;
      }
      if (!inside && !onStroke) return;
    }
    return {cell:marker.cell, identity, triangle};
  }

  private drawFieldMarkers(currentGameState: State) {
    this.storyMarker = undefined;
    const currentStoryProgress = currentGameState.me.storyPrologue;
    const currentReturnDestination = isStoryReturnAction(currentStoryProgress?.objectiveAction ?? '')
      ? currentStoryProgress?.destination : undefined;
    // 복귀 안내는 현재 활성 도착 영역이 아닐 수 있으므로 이동 목표만 표시한다.
    const currentStoryMarker = garamStep(currentStoryProgress) ? storyDestinationRegion(currentStoryProgress)
      : currentStoryProgress?.markerRegion ?? (currentReturnDestination
      ? {mapId:currentReturnDestination.mapId, cells:[currentReturnDestination]} : undefined);
    if (currentStoryMarker?.mapId === currentGameState.map.id) {
      for (const currentMarkerCell of currentStoryMarker.cells) {
        const currentMarkerPoint = this.project(currentMarkerCell);
        const currentStoryGraphic = this.add.graphics({x:currentMarkerPoint.x,y:currentMarkerPoint.y});
        const {width,height,stroke,tip,base,halfBase} = this.storyShape;
        currentStoryGraphic.fillStyle(0xffd36e, 0.22).fillEllipse(0, 0, width, height);
        currentStoryGraphic.lineStyle(stroke, 0xffe8a5, 0.95).strokeEllipse(0, 0, width, height);
        currentStoryGraphic.fillStyle(0xffe8a5, 1).fillTriangle(0, tip, -halfBase, base, halfBase, base);
        currentStoryGraphic.setDepth(this.annotationDepth());
        this.hideForStory(currentStoryGraphic);
        if (currentStoryProgress && currentStoryMarker.cells.length === 1 && !currentGameState.map.safeTown && !currentGameState.battle) {
          this.storyMarker = {graphic:currentStoryGraphic, identity:this.storyMarkerIdentity(currentGameState,currentMarkerCell),
            cell:{column:currentMarkerCell.column,row:currentMarkerCell.row}};
        }
      }
    }
    const currentEstimatedServerTime = currentGameState.serverTime + (performance.now()-this.receivedStateTimestamp)/1000;
    if (currentGameState.me.openWorldOnly) {
      for (const offer of trackMarkers(currentGameState.me.nearbyTracks,currentEstimatedServerTime)) {
        const graphic = drawTrackMarker(this,offer,this.project(offer.position))
          .setDepth(this.annotationDepth()).setAlpha(trackOpacity(offer,currentEstimatedServerTime));
        this.hideForStory(graphic);
        this.trackGraphics.push({graphic,offer});
      }
    }
    for (const currentMarkerRecord of activeMarkers(currentGameState.me.personalMarkers,
      currentGameState.channel?.id ?? currentGameState.map.id, currentEstimatedServerTime)) {
      const currentMarkerGraphic = drawPersonalMarker(this,currentMarkerRecord,this.project(currentMarkerRecord.position))
        .setDepth(isIncense(currentMarkerRecord) ? this.annotationDepth() : this.depth(currentMarkerRecord.position)+TERRAIN_DEPTH.overlay);
      this.hideForStory(currentMarkerGraphic);
      this.personalMarkerGraphics.push({graphic:currentMarkerGraphic,expiresAt:currentMarkerRecord.expiresAt});
    }
    const guardBounds = new Map<string, Phaser.Geom.Rectangle>();
    for (const currentGuardRecord of currentGameState.map.guardCenters ?? []) {
      if (currentGameState.map.safeTown) continue;
      const {placement: currentGuardPlacement, flipX} = guardApproach(currentGameState.map, currentGuardRecord);
      const center = projectGuardDisplayCenter(currentGuardPlacement, this.project);
      // 회전 후 화면에서 가장 앞에 있는 점유 칸까지 기단이 지면 위에 보이게 한다.
      const guardDepth = Math.max(...currentGuardPlacement.cells.map(cell => this.depth(cell)));
      const guard = drawGuardCenterSprite(this, currentGuardRecord.cityId, center)
        .setDepth(guardDepth + TERRAIN_DEPTH.overlay);
      if (flipX) guard.setFlipX(true).setOrigin(1 - guard.originX, guard.originY);
      applyTerrainAmbientTint(guard, currentGameState.map);
      guardBounds.set(currentGuardRecord.connectionId, guard.getBounds());
    }
    for (const gate of currentGameState.map.connections) {
      const p = this.project(gate);
      const retainedExitMarker = this.cityExitMarkers.get(gate.id);
      if (retainedExitMarker) {
        // 같은 깊이에서 기존의 시설 → 동적 표시 → 출구 순서를 유지한다.
        this.children.bringToTop(retainedExitMarker);
        this.children.queueDepthSort();
        this.hideForStory(retainedExitMarker);
        continue;
      }
      const currentExitMarker = drawWaypoint(this, gate, p.x, p.y, guardBounds.get(gate.id)).setDepth(this.annotationDepth());
      if (currentGameState.map.safeTown) this.cityExitMarkers.set(gate.id,currentExitMarker);
      this.hideForStory(currentExitMarker);
    }
  }

  private drawOverlayCells(currentGameState: State,
    currentOverlaySelection: ReturnType<typeof resolveBattleOverlay>, usesTacticalLayer: boolean) {
    const {reachableBattleCells, selectedMove, previewPath, arrivalRange, arrivalTargets,
      conditionalTargetCells, targetUnits} = currentOverlaySelection;
    const reserve = reserveColors(currentGameState.battle ?? undefined, battleCellKey);
    const hasTexturedSurface = !currentGameState.battle || !!currentGameState.battle.field.cells;
    const blocked = currentGameState.battle?.blocked || currentGameState.map.blocked;
    const attackCells = new Set(targetUnits.keys());
    const dangerCells = new Set(currentGameState.battle?.units.flatMap(unit =>
      (unit.dangerCells ?? []).map(battleCellKey)));
    this.targetRings = [];
    this.targetCells = attackCells;
    this.targetGlow = undefined;
    const blockedKeys = new Set(blocked.map(battleCellKey));
    const currentAllySpawnKeys=new Set(this.battleSpawnRegionsVisible?(currentGameState.battle?.field.allySpawns??[]).map(currentSpawnPosition=>`${currentSpawnPosition.column},${currentSpawnPosition.row}`):[]);
    const currentEnemySpawnKeys=new Set(this.battleSpawnRegionsVisible?(currentGameState.battle?.field.enemySpawns??[]).map(currentSpawnPosition=>`${currentSpawnPosition.column},${currentSpawnPosition.row}`):[]);
    for (const {column,row} of overlayCells(currentGameState,hasTexturedSurface,this.selected,
      [...(currentGameState.battle && this.battleMode === BATTLE_ACTION_TYPE.move ? [blockedKeys] : []),reachableBattleCells,previewPath,arrivalRange,arrivalTargets,conditionalTargetCells,attackCells,dangerCells,currentAllySpawnKeys,currentEnemySpawnKeys])) {
        const point = this.project({ column, row });
        const g = this.add.graphics().setDepth(this.depth({column,row}) + TERRAIN_DEPTH.overlay);
        const wall = blockedKeys.has(`${column},${row}`);
        const isSafe =
          !currentGameState.battle &&
          Math.abs(column - currentGameState.map.startPoint.column) +
            Math.abs(row - currentGameState.map.startPoint.row) <=
            currentGameState.map.safeRadius;
        const cellKey = `${column},${row}`;
        const reachable = !wall && reachableBattleCells.has(cellKey);
        const onPath = previewPath.has(cellKey);
        const color = wall ? COLORS.blocked : (row + column) % 2
                ? COLORS.ground
                : COLORS.alternate;
        const polygon = [
          point.x,
          point.y - this.currentTileDimensions.height / 2,
          point.x + this.currentTileDimensions.width / 2,
          point.y,
          point.x,
          point.y + this.currentTileDimensions.height / 2,
          point.x - this.currentTileDimensions.width / 2,
          point.y,
        ];
        if (!hasTexturedSurface) {
          g.fillStyle(color, 1);
          g.fillPoints(this.points(polygon), true);
        }
        // 물과 장식 지형의 모양이 아니라 서버의 차단 좌표를 표시한다.
        if (currentGameState.battle && (this.battleMode === BATTLE_ACTION_TYPE.move || currentGameState.battle.field.obstacleLayout !== EXPLICIT_OBSTACLE_LAYOUT) && hasTexturedSurface && wall) {
          g.fillStyle(BLOCKED_OVERLAY.fill, BLOCKED_OVERLAY.alpha);
          g.fillPoints(this.points(polygon), true);
          this.drawBlockedMark(point);
        }
        if(currentAllySpawnKeys.has(cellKey)||currentEnemySpawnKeys.has(cellKey)){
          const currentSpawnColor=currentAllySpawnKeys.has(cellKey)?COLORS.player:COLORS.enemy;
          const currentSpawnPolygon=this.points(polygon);
          g.fillStyle(currentSpawnColor,SPAWN_REGION_OPACITY);
          g.fillPoints(currentSpawnPolygon,true);
          g.lineStyle(SPAWN_REGION_OUTLINE.width,SPAWN_REGION_OUTLINE.color,SPAWN_REGION_OUTLINE.alpha);
          g.strokePoints(currentSpawnPolygon,true);
          g.lineStyle(SPAWN_REGION_LINE_WIDTH,currentSpawnColor);
          g.strokePoints(currentSpawnPolygon,true);
          g.setData('battleSpawnRegion',currentAllySpawnKeys.has(cellKey)?'ally':'enemy');
        }
        if (isSafe && !currentGameState.map.safeTown) {
          drawSafeBoundaryAura(this, this.safeBarrierSprites, point, this.viewPosition({column, row}), this.viewPosition(currentGameState.map.startPoint), currentGameState.map.safeRadius, this.depth({column, row}) + TERRAIN_DEPTH.actor);
        }
        if (!hasTexturedSurface) {
          g.lineStyle(1, COLORS.edge, 0.5);
          g.strokePoints(this.points(polygon), true);
        }
        // 연결된 이동 영역은 지형이 비치는 한 면으로 읽히도록 바깥 변만 그린다.
        if (reachable && !usesTacticalLayer) {
          const band = reserve.get(cellKey);
          g.fillStyle(onPath ? MOVE_OVERLAY.pathFill : band ?? MOVE_OVERLAY.fill,
            onPath ? MOVE_OVERLAY.pathAlpha : selectedMove ? 0.07 : band ? 0.32 : MOVE_OVERLAY.alpha);
          const corners = this.points(polygon);
          g.fillPoints(corners, true);
          const edges = movementOutlineEdges({ column, row }, this.surface(), this.rotation, reachableBattleCells);
          const viewCell = this.viewPosition({column, row});
          for (const edge of edges) {
            const start = corners[edge], end = corners[(edge + 1) % 4];
            // 경계를 타일 안쪽에 칠해야 앞줄 지형이 절반을 가리지 않는다.
            // 마름모의 인접 변을 따라 밀어 넣어 같은 방향의 다음 칸과 이음매를 맞춘다.
            const next = corners[(edge + 2) % 4];
            const dx = next.x - end.x, dy = next.y - end.y;
            const band = (fraction: number, color: number, alpha: number) => {
              g.fillStyle(color, alpha).fillPoints([start, end,
                { x: end.x + dx * fraction, y: end.y + dy * fraction },
                { x: start.x + dx * fraction, y: start.y + dy * fraction }], true);
            };
            if (isBoardEdge(viewCell, this.viewSurface!, edge)) {
              band(0.07, 0x294638, 0.28);
              band(0.032, 0xe2ebcb, selectedMove ? 0.24 : 0.42);
            } else {
              band(0.10, 0x2c7778, 0.55);
              band(0.042, 0xe2ebcb, selectedMove ? 0.48 : 0.94);
            }
          }
        }
        if (!usesTacticalLayer && arrivalRange.has(cellKey)) {
          const inset = this.points(polygon).map(p => new Phaser.Geom.Point(
            point.x + (p.x - point.x) * MOVE_OVERLAY.arrivalInset,
            point.y + (p.y - point.y) * MOVE_OVERLAY.arrivalInset));
          if (!reachable) {
            g.fillStyle(ARRIVAL_COLOR, 0.18);
            g.fillPoints(inset, true);
          }
          g.lineStyle(MOVE_OVERLAY.arrivalWidth, ARRIVAL_COLOR, 0.72);
          g.strokePoints(inset, true);
        }
        if (dangerCells.has(cellKey)) {
          g.fillStyle(0xd52b23, 0.54).fillPoints(this.points(polygon), true);
          g.lineStyle(3, 0xffaf83, 1).strokePoints(this.points(polygon), true);
        }
        const targetUnit = targetUnits.get(cellKey);
        if (targetUnit) {
          const appearance = battleMonsterAppearance(targetUnit);
          const foot = this.calculateActorPlacement(targetUnit.position, appearance);
          const size = actorSize(appearance);
          // 한 칸짜리 타원은 앞쪽 마름모 경계 안에 외곽선과 광륜이 함께 들어가게 한다.
          const scale = size.tiles === 1 ? (size.scale < 1 ? 0.9 : 1) : Math.min(size.scale, 1.6);
          const chosen = this.selected?.column === column && this.selected.row === row;
          const width = this.currentTileDimensions.width * (size.tiles === 1 ? 0.66 : 0.78) * scale;
          const height = this.currentTileDimensions.height * (size.tiles === 1 ? 0.55 : 0.72) * scale;
          this.targetRings.push({position:targetUnit.position,x:foot.x,y:foot.y,width,height});
          if(usesTacticalLayer)continue;
          const ring = this.add.graphics().setDepth(foot.depth + TERRAIN_DEPTH.overlay);
          const pixel = this.bufferScale / this.cameras.main.zoom;
          const stroke = Math.min(2.4 * pixel, width / 14);
          if (chosen) {
            this.targetGlow = this.add.graphics().setDepth(ring.depth)
              .lineStyle(stroke * 4, 0xff451c, 0.3).strokeEllipse(foot.x, foot.y, width * 0.86, height * 0.82)
              .lineStyle(stroke * 2.5, 0xffad39, 0.55).strokeEllipse(foot.x, foot.y, width * 0.94, height * 0.92);
          }
          ring.lineStyle(stroke * 1.9, 0x501525, 0.95).strokeEllipse(foot.x, foot.y, width, height);
          ring.lineStyle(stroke, chosen ? 0xff3829 : 0xff7762, 1).strokeEllipse(foot.x, foot.y, width, height);
          if (chosen) ring.lineStyle(stroke * 0.8, 0xfff1a6, 1).strokeEllipse(foot.x, foot.y, width * 0.78, height * 0.78);
        }
        if ((!usesTacticalLayer && arrivalTargets.has(cellKey)) || conditionalTargetCells.has(cellKey)) {
          const targetHalfWidth = this.currentTileDimensions.width * 0.38;
          const targetHalfHeight = this.currentTileDimensions.height * 0.16;
          for (const side of [-1, 1]) {
            const x = point.x + side * targetHalfWidth;
            const inward = x - side * targetHalfHeight;
            g.lineStyle(1.6, ARRIVAL_COLOR, 0.95);
            const gap = conditionalTargetCells.has(cellKey) && !arrivalTargets.has(cellKey) ? targetHalfHeight * 0.35 : 0;
            g.lineBetween(inward, point.y - targetHalfHeight, x - side * gap, point.y - gap);
            g.lineBetween(x - side * gap, point.y + gap, inward, point.y + targetHalfHeight);
          }
        }
      }
  }

  private drawSelectedRoute(currentGameState: State,
    currentOverlaySelection: ReturnType<typeof resolveBattleOverlay>, usesTacticalLayer: boolean) {
    const {selectedBattlePath, selectedMove} = currentOverlaySelection;
    const remaining = remainingWorldWalk(this.worldWalkDisplay,currentGameState,this.selected);
    const selectedFieldPath = remaining ?? selectedFieldRoute(currentGameState,this.selected);
    const currentPreviewPath = usesTacticalLayer ? undefined : selectedBattlePath ?? selectedFieldPath;
    this.meadowWindSprites = [];
    this.selectionRipple = undefined;
    this.meadowDestinationFootprint = undefined;
    const fieldPathSelected = !currentGameState.battle && !!currentPreviewPath?.length;
    const meadowRouteSignature = !currentGameState.battle && this.selected ? JSON.stringify([currentGameState.map.id, this.selected.column, this.selected.row]) : "";
    this.worldWalkPrints = [];
    if (this.meadowRouteSignature !== meadowRouteSignature) {
      this.meadowRouteSignature = meadowRouteSignature;
      this.selectedWindRouteCells = [];
    }
    // 월드 보행의 홀씨는 위치가 바뀔 때만 다시 시작한다. 일반 미리보기는 선택 시각을 유지한다.
    if (selectedFieldPath?.length && !this.selectedWindRouteCells.length) {
      this.selectedWindRouteCells = [currentGameState.me.position, ...selectedFieldPath].map(cell => ({...cell}));
      this.meadowWindStartTime = this.time.now;
    }
    if (currentPreviewPath?.length) {
      // 관전·퇴장으로 본인 유닛이 사라진 장면에는 출발점이 없는 이동 경로를 그리지 않는다.
      const currentRouteOrigin = currentGameState.battle ? currentOverlaySelection.playerBattlePosition : currentGameState.me.position;
      if (!currentRouteOrigin) return;
      const steps = [currentRouteOrigin, ...currentPreviewPath];
      const points = steps.map(p => this.project(p));
      const last = points.length - 1;
      for (const print of fieldRouteFootprints(points)) {
        const image = this.add.image(print.x, print.y, FIELD_FOOTPRINT_TEXTURE)
          .setDisplaySize(8, 15).setAlpha(0.48).setRotation(print.rotation)
          .setFlipX(print.flipX).setDepth(this.annotationDepth());
        if (remaining) this.worldWalkPrints.push(image);
      }
      if (fieldPathSelected) {
        const windRouteCells = this.selectedWindRouteCells;
        const windScreenPoints = windRouteCells.map(cell => this.project(cell));
        const windDestinationIndex = windRouteCells.length - 1;
        const windCueIndices = new Set([1]);
        let firstMeadowBendIndex = -1;
        for (let routeStepIndex = 1; routeStepIndex < windDestinationIndex; routeStepIndex++) {
          const [previousRouteCell, currentRouteCell, nextRouteCell] = windRouteCells.slice(routeStepIndex - 1, routeStepIndex + 2);
          if (currentRouteCell.column - previousRouteCell.column === nextRouteCell.column - currentRouteCell.column &&
              currentRouteCell.row - previousRouteCell.row === nextRouteCell.row - currentRouteCell.row) continue;
          firstMeadowBendIndex = routeStepIndex;
          windCueIndices.add(routeStepIndex);
          break;
        }
        windCueIndices.add(windDestinationIndex);
        for (const routeStepIndex of windCueIndices) {
          const currentRouteCell = windRouteCells[routeStepIndex];
          const projectedRoutePoint = windScreenPoints[routeStepIndex];
          const previousRoutePoint = windScreenPoints[routeStepIndex - 1];
          const isRouteDestination = routeStepIndex === windDestinationIndex;
          const shortRouteArrival = isRouteDestination && windDestinationIndex <= 2;
          const meadowWindImage = this.add.image(projectedRoutePoint.x, projectedRoutePoint.y, MEADOW_WIND_TEXTURE)
            .setOrigin(0.5, 0.9).setDisplaySize(56, 33).setFlipX(projectedRoutePoint.x < previousRoutePoint.x)
            .setDepth(shortRouteArrival ? this.annotationDepth() + 1 : this.depth(currentRouteCell) + TERRAIN_DEPTH.overlay);
          const nextRoutePoint = windScreenPoints[routeStepIndex + 1];
          const windBendPoint = routeStepIndex === firstMeadowBendIndex ? projectedRoutePoint : undefined;
          const seedDepartureFraction = shortRouteArrival ? 0.65 : 0.45;
          this.meadowWindSprites.push({
            image: meadowWindImage,
            delayFrames: shortRouteArrival ? 0 : this.meadowWindSprites.length * (MEADOW_SEED_FLIGHT_TICKS / 2),
            start: {
              x: Phaser.Math.Linear(previousRoutePoint.x, projectedRoutePoint.x, seedDepartureFraction),
              y: Phaser.Math.Linear(previousRoutePoint.y, projectedRoutePoint.y, seedDepartureFraction)
            },
            bend: windBendPoint,
            end: windBendPoint ? {
              x: Phaser.Math.Linear(windBendPoint.x, nextRoutePoint.x, 0.45),
              y: Phaser.Math.Linear(windBendPoint.y, nextRoutePoint.y, 0.45)
            } : projectedRoutePoint
          });
        }
        const destinationScreenPoint = points[last];
        const previousScreenPoint = points[last - 1];
        this.meadowDestinationFootprint = this.add.image(destinationScreenPoint.x, destinationScreenPoint.y, FIELD_FOOTPRINT_TEXTURE)
          .setDisplaySize(12, 19).setAlpha(0.94).setDepth(this.annotationDepth())
          .setRotation(Math.atan2(destinationScreenPoint.y - previousScreenPoint.y, destinationScreenPoint.x - previousScreenPoint.x) + Math.PI / 2);
        this.updateMeadowWindFrames();
      }
      if (this.textures.exists(SELECTION_RIPPLE_KEY)) {
        this.selectionRipple = this.add.image(points[last].x, points[last].y, SELECTION_RIPPLE_KEY, this.selectionRippleFrame())
          .setDisplaySize(this.currentTileDimensions.width, this.currentTileDimensions.height * SELECTION_RIPPLE_HEIGHT_SCALE)
          .setAlpha(selectedMove ? 1 : 0.8).setDepth(this.depth(steps[last]) + TERRAIN_DEPTH.overlay);
      }
    }
  }

  private surface = () => this.state!.battle?.field ?? this.state!.map;
  private readonly blockedMarks: {graphic:Phaser.GameObjects.Graphics; x:number; y:number}[] = [];

  private battleBodies(now:number) {
    const bodies:TurnPlaqueBody[]=[];
    if (!this.state?.battle) return bodies;
    for (const item of this.movingObjects) {
      if (!item.key.startsWith(BATTLE_MOTION_PREFIX) || !item.object.visible) continue;
      const bodyHeight=item.object.getData("actorDisplayHeight");
      if (!(bodyHeight>0)) continue;
      const offset=this.battleMotion.offset(item.key.slice(BATTLE_MOTION_PREFIX.length),now);
      const feet=item.y+offset.y;
      bodies.push({key:item.key,x:item.x+offset.x,top:feet-bodyHeight*1.05,bottom:feet,halfWidth:bodyHeight*0.14});
    }
    return bodies;
  }

  private placeBlockedMarks(bodies:Obstacle[]) {
    if (!this.blockedMarks.length) return [];
    const {width,height}=this.currentTileDimensions;
    for (const {graphic,x,y} of this.blockedMarks) {
      // 마름모 안에서 중앙, 양옆, 위아래 순으로 빈 자리를 찾는다.
      const placement=BLOCKED_MARK_POSITIONS.find(([dx,dy,scale])=>{
        const halfWidth=width*BLOCKED_OVERLAY.markScale*scale+BLOCKED_OVERLAY.outlineWidth/2;
        const halfHeight=height*BLOCKED_OVERLAY.markScale*scale+BLOCKED_OVERLAY.outlineWidth/2;
        const centerY=y+dy*height;
        return !bodies.some(body=>centerY+halfHeight>=body.top && centerY-halfHeight<=body.bottom &&
          Math.abs(x+dx*width-body.x)<=body.halfWidth+halfWidth);
      });
      // 여러 유닛이 칸 전체를 덮은 동안만 얼굴을 우선한다.
      graphic.setVisible(!!placement);
      if (placement) graphic.setPosition(x+width*placement[0],y+height*placement[1]).setScale(placement[2]);
    }
    return this.blockedMarks.filter(mark=>mark.graphic.visible).map(mark=>mark.graphic);
  }

  private drawBlockedMark(point: {x:number;y:number}) {
    const currentMarkWidth = this.currentTileDimensions.width * BLOCKED_OVERLAY.markScale;
    const currentMarkHeight = this.currentTileDimensions.height * BLOCKED_OVERLAY.markScale;
    const currentBlockedMarkGraphic = this.add.graphics().setDepth(this.annotationDepth()-1).setPosition(point.x,point.y);
    this.blockedMarks.push({graphic:currentBlockedMarkGraphic,x:point.x,y:point.y});
    // 밝은 바위와 어두운 수풀 위에서도 같은 표시를 읽을 수 있게 외곽선을 함께 그린다.
    for (const currentMarkStyle of [
      { width: BLOCKED_OVERLAY.outlineWidth, color: BLOCKED_OVERLAY.outline, alpha: BLOCKED_OVERLAY.outlineAlpha },
      { width: BLOCKED_OVERLAY.lineWidth, color: BLOCKED_OVERLAY.line, alpha: BLOCKED_OVERLAY.lineAlpha },
    ]) {
      currentBlockedMarkGraphic.lineStyle(currentMarkStyle.width, currentMarkStyle.color, currentMarkStyle.alpha);
      currentBlockedMarkGraphic.lineBetween(-currentMarkWidth,-currentMarkHeight,currentMarkWidth,currentMarkHeight);
      currentBlockedMarkGraphic.lineBetween(currentMarkWidth,-currentMarkHeight,-currentMarkWidth,currentMarkHeight);
    }
    return currentBlockedMarkGraphic;
  }

  // 검수 레이어도 실제 전투 화면과 동일한 투영·체급 앵커를 사용한다.
  battleProjection() {
    return {project:this.project,depth:this.depth,placement:this.calculateActorPlacement,
      dimensions:this.currentTileDimensions,rotation:this.rotation,annotation:this.annotationDepth(),
      pixel:this.bufferScale/this.cameras.main.zoom};
  }
  private get currentTileDimensions() { return resolveMapTileSize(this.viewSurface ?? {}); }
  private viewPosition = (p: Position) => toView(p, this.surface(), this.rotation);
  private project = (p: Position) => project(this.viewPosition(p), this.viewSurface!);
  private depth = (p: Position) => resolveFieldSurfaceDepth(this.viewPosition(p),this.viewSurface!,FIELD_RENDER_METRICS);
  private calculateActorPlacement = (actorLogicalPosition: Position, actorAppearanceData?: Appearance) =>
    calculateActorPlacement(actorLogicalPosition, actorSize(actorAppearanceData).tiles, this.surface(), this.project, this.depth);
  private annotationDepth = () => mapAnnotationDepth(this.viewSurface!);

  /** 야외에서는 본인만, 전투에서는 이동 중인 유닛을 따라간다. */
  private followMovingPlayer(currentRenderTimestamp = performance.now()) {
    const currentGameState = this.state;
    if (!currentGameState || !currentGameState.me || this.panStart) {
      this.battleFollow = undefined;
      this.cameraFollowPending = false;
      return;
    }
    if (this.battleActionPresentation?.isRenderingAction()) return;
    const battle = currentGameState.battle;
    if (battle) {
      const now = currentRenderTimestamp;
      const moving = (id:string) => this.battleMotion.isMovementActive(id, now);
      const previous = this.battleFollow;
      const id = previous && moving(previous.id) ? previous.id :
        battle.units.find(unit => moving(unit.id))?.id;
      const active = id !== undefined;
      const target = id ?? previous?.id ?? (this.cameraFollowPending ? currentGameState.me.id : undefined);
      this.cameraFollowPending = false;
      if (!target) return;
      if (active && previous?.id !== target) {
        const camera = this.cameras.main;
        this.battleFollow = {id:target, x:camera.scrollX + camera.width / 2,
          y:camera.scrollY + camera.height / 2, started:now};
      }
      if (!active) this.battleFollow = undefined;
      this.centerPlayerCamera(now, target);
      return;
    }
    this.battleFollow = undefined;
    const currentMovementActive = this.fieldMotion.isMovementActive(`${FIELD_TARGET_PREFIX.member}${currentGameState.me.id}`, currentRenderTimestamp);
    if (!currentMovementActive && !this.cameraFollowPending) return;
    this.cameraFollowPending = currentMovementActive;
    this.centerPlayerCamera(currentRenderTimestamp);
  }

  focusPlayer(currentRenderTimestamp = performance.now()) {
    if (this.battleActionPresentation?.isPresentationActive()) return;
    this.storyCameraEnabled = false;
    this.centerPlayerCamera(currentRenderTimestamp);
  }

  private centerPlayerCamera(currentRenderTimestamp: number, followId?:string) {
    const currentGameState = this.state;
    if (!currentGameState || this.battleActionPresentation?.isRenderingAction()) return;
    const battle = currentGameState.battle;
    const actorId = battle ? (followId ?? currentGameState.me.id) : `${FIELD_TARGET_PREFIX.member}${currentGameState.me.id}`;
    const unit = battle?.units.find(unit => unit.id === actorId);
    const position = battle ? unit?.position : currentGameState.me.position;
    if (!position) return;
    const currentMotionOffset = (battle ? this.battleMotion : this.fieldMotion).offset(actorId, currentRenderTimestamp);
    const currentPlayerPoint = this.calculateActorPlacement(position, battleMonsterAppearance(unit));
    // 배치 기준은 발밑이므로 실제 표시 높이의 절반만큼 위를 바라본다.
    const playerDisplayHeight = HUMAN_HEIGHT * (!battle && currentGameState.me.fieldRest?.active ? HUMAN_REST_HEIGHT_RATIO : 1);
    this.playerFocusPoint = {
      x: currentPlayerPoint.x + currentMotionOffset.x,
      y: currentPlayerPoint.y + currentMotionOffset.y - playerDisplayHeight / 2,
    };
    const origin = this.battleFollow;
    if (origin && followId === origin.id) {
      const progress = Math.min(1, (currentRenderTimestamp - origin.started) / 240);
      const weight = progress * progress * (3 - 2 * progress);
      this.playerFocusPoint.x = origin.x + (this.playerFocusPoint.x - origin.x) * weight;
      this.playerFocusPoint.y = origin.y + (this.playerFocusPoint.y - origin.y) * weight;
    }
    if (this.backdropLayer?.visible) constrainBackdropCamera(this.backdropLayer, this.cameras.main, this.playerFocusPoint);
    this.cameras.main.centerOn(this.playerFocusPoint.x, this.playerFocusPoint.y);
  }

  private updateTerrain(s: State, visible: boolean) {
    for (const object of this.terrainObjects) (object as Phaser.GameObjects.Image).setVisible(visible);
    this.backdropLayer?.setVisible(visible);
    if (!visible) { this.cameras.main.removeBounds(); return; }
    const field = s.battle?.field, definition = field ?? s.map;
    const theme = field?.environment?.themeId ?? s.map.id;
    const blocked = s.battle?.blocked ?? s.map.blocked;
    if (!this.backdropLayer) this.backdropLayer = createBackdrop(this);
    const room=depotRoom(s.battle?.storySceneId, s.battle?.field?.id);
    const currentBackdropTextureKey=room ? depotTerrain(this,room,this.viewSurface!.columns,this.viewSurface!.rows) : field && this.textures.exists(this.battleBackgrounds.terrain)
      ? this.battleBackgrounds.terrain : BACKDROP_KEY;
    if(this.backdropLayer.texture.key!==currentBackdropTextureKey)this.backdropLayer.setTexture(currentBackdropTextureKey);
    if(room){
      const center=this.project({column:(definition.columns-1)/2,row:(definition.rows-1)/2});
      this.backdropLayer.setPosition(center.x,center.y)
        .setScale(this.currentTileDimensions.width/96,this.currentTileDimensions.height/48);
      constrainBackdropCamera(this.backdropLayer,this.cameras.main,this.playerFocusPoint);
      this.backdropLayer.setAlpha(1);
    }else fitMapBackdrop(this.backdropLayer, this.cameras.main, definition,
      this.currentTileDimensions, this.project, theme, this.playerFocusPoint);
    if(currentBackdropTextureKey!==BACKDROP_KEY)this.backdropLayer.clearTint();
    const signature=`${room ?? "field"}:${this.rotation}:${this.terrainPlan!.signature}`;
    if(signature===this.terrainSignature && this.terrainCache) { this.syncTerrainViewport(); return; }
    this.terrainCache?.clear();
    for(const object of this.terrainObjects)object.destroy();
    this.terrainObjects.clear();
    const createContact = field ? () => {
      const shadow = this.add.graphics().setDepth(this.backdropLayer!.depth + 1);
      this.terrainObjects.add(shadow);
      drawBoardContact(shadow, this.viewSurface!);
      return [shadow];
    } : undefined;
    const cells = new Map(field?.cells?.map(cell => [`${cell.column},${cell.row}`, cell.terrain]));
    const road=field ? new Set([...cells].filter(([,kind])=>isFieldRoadTerrain(kind)).map(([key])=>key)) : buildMeadowRoad(s.map);
    const blockedCells=new Set(blocked.map(p=>`${p.column},${p.row}`));
    const waterCells = new Set<string>();
    if (field) {
      for (const [currentCellKey, currentTerrainKind] of cells) {
        if (isWaterTerrainKind(currentTerrainKind)) waterCells.add(currentCellKey);
      }
    } else {
      // 옛 안개 호수 전장은 물 타일에 더해 통행 금지 칸도 수면으로 표시한다.
      if (!s.map.safeTown && theme === MIST_LAKE_THEME) {
        for (const blockedCellKey of blockedCells) waterCells.add(blockedCellKey);
      }
      (s.map.terrainRows ?? []).forEach((currentTerrainRow, currentRowIndex) => {
        [...currentTerrainRow].forEach((currentTerrainCode, currentColumnIndex) => {
          if (s.map.terrainCodes?.[currentTerrainCode] === FIELD_TERRAIN_KIND.water) {
            waterCells.add(`${currentColumnIndex},${currentRowIndex}`);
          }
        });
      });
    }
    const currentBlockedWaterCells = new Set([...waterCells].filter(currentWaterKey => blockedCells.has(currentWaterKey)));
    const towerCenterCellKey = field || s.map.safeTown ? null : `${s.map.startPoint.column},${s.map.startPoint.row}`;
    if (towerCenterCellKey) waterCells.delete(towerCenterCellKey);
    const resolveGroundMaterial=(currentViewCell:Position):string=>{
      const currentSourceCell=fromView(currentViewCell,definition,this.rotation);
      const currentTerrainName=field?cells.get(`${currentSourceCell.column},${currentSourceCell.row}`):fieldTerrainAt(s.map,currentSourceCell.column,currentSourceCell.row,road);
      if(!currentTerrainName)throw new Error('바닥 타일 경계의 지형이 없습니다');
      return currentTerrainName;
    };
    // 지면과 소품은 같은 원본 접지점과 회전 방향을 사용한다.
    const currentBillboardRecords=definition.objects??[];
    const groundSurface={...this.terrainPlan!.source,objects:currentBillboardRecords.filter(record=>record.kind===WARD_TOWER_KIND)};
    const groundOptions={...resolveMapRenderOptions(groundSurface),rotation:this.rotation,depthOrigin:this.viewPosition({column:0,row:0})};
    const flatTown = !field && s.map.safeTown && !s.map.elevations?.some(row=>row.some(height=>height>0));
    const reefs=field ? [] : reefCenters(s.map,currentBillboardRecords);
    const blendTownTerrain = !field && s.map.safeTown ? createTownTerrainBlend(this, s.map, this.rotation) : undefined;
    const roadEdges = field && battleRoadEdges(field, cell => this.viewPosition(cell));
    this.terrainCache=new TerrainWindowCache((viewColumn,viewRow)=>{
      const objects:Phaser.GameObjects.GameObject[]=[];
      const remember = <T extends Phaser.GameObjects.GameObject>(object:T):T => {
        objects.push(object);this.terrainObjects.add(object);return object;
      };
      const cell=fromView({column:viewColumn,row:viewRow},definition,this.rotation);
      const {column,row}=cell,p=this.project(cell),depth=this.depth(cell);
      if(field){
        remember(drawBattleGridTile(this,p,this.currentTileDimensions,COLORS.edge,depth+TERRAIN_DEPTH.overlay));
      }
      if(room){
        const {width,height}=this.currentTileDimensions;
        const w=width/2,h=height/2;
        const floor=remember(this.add.graphics().setDepth(depth+TERRAIN_DEPTH.surface));
        const corners=this.points([p.x-w,p.y,p.x,p.y-h,p.x+w,p.y,p.x,p.y+h]);
        const aisle=Math.abs(row-(definition.rows-1)/2)<=1;
        const crossing=room===DEPOT_ROOM_KIND.corridor && Math.abs(column-(definition.columns-1)/2)<=1;
        const occupied=blockedCells.has(`${column},${row}`);
        const palette=room===DEPOT_ROOM_KIND.passage
          ? [0x704a34,0x785039,0x986944,0xa5744c]
          : [0x504448,0x58494b,0x816557,0x8d705d];
        floor.fillStyle(occupied?0x483437:palette[(aisle||crossing?2:0)+(column+row)%2]);
        floor.fillPoints(corners,true);
        floor.lineStyle(1,0x3a2721,.65);
        floor.strokePoints(corners,true);
        for(const offset of [-.5,0,.5]){
          floor.lineBetween(p.x-w*(1+offset)/2,p.y-h*(1-offset)/2,
            p.x+w*(1-offset)/2,p.y+h*(1+offset)/2);
        }
        if(occupied){
          floor.fillStyle(0x20151c,.55);
          floor.fillEllipse(p.x,p.y+h*.12,width*.73,height*.54);
          const props=room===DEPOT_ROOM_KIND.passage?[0,2,3,4]:[1,2,0,5];
          const prop=remember(this.add.image(p.x,p.y,'depot-prop-'+props[(column+row)%4])
            .setOrigin(.5,.86).setDepth(depth+TERRAIN_DEPTH.overlay-1));
          prop.setScale(Math.min(width*.76/prop.width,height*1.32/prop.height));
        }
        return objects;
      }
      const terrain=field ? cells.get(`${column},${row}`) : fieldTerrainAt(s.map,column,row,road);
      if(!terrain)throw new Error(`전투필드 지형이 없습니다: ${column},${row}`);
      const kind=field ? resolveBattleTerrainResourceFrame(terrain,column,row) : terrain;
      const currentCellIsWater=waterCells.has(`${column},${row}`);
      // 차단된 물가의 연속된 바깥 경계만 강조해 건너기 어려운 지형으로 읽히게 한다.
      if (field && currentBlockedWaterCells.has(`${column},${row}`)) {
        const currentWaterCorners = this.points([p.x,p.y-this.currentTileDimensions.height/2,p.x+this.currentTileDimensions.width/2,p.y,p.x,p.y+this.currentTileDimensions.height/2,p.x-this.currentTileDimensions.width/2,p.y]);
        const currentWaterEdges = movementOutlineEdges(cell,this.surface(),this.rotation,currentBlockedWaterCells);
        if (currentWaterEdges.length) {
          const currentWaterOutline = remember(this.add.graphics().setDepth(depth+TERRAIN_DEPTH.overlay));
          currentWaterOutline.lineStyle(BLOCKED_WATER_EDGE.width,BLOCKED_WATER_EDGE.color,BLOCKED_WATER_EDGE.alpha);
          for (const currentEdgeIndex of currentWaterEdges) {
            const currentEdgeStart=currentWaterCorners[currentEdgeIndex],currentEdgeEnd=currentWaterCorners[(currentEdgeIndex+1)%4];
            currentWaterOutline.lineBetween(currentEdgeStart.x,currentEdgeStart.y,currentEdgeEnd.x,currentEdgeEnd.y);
          }
        }
      }
      if(flatTown){
        const garden=drawGardenTile(this,s.map,cell,kind,p,this.currentTileDimensions,this.rotation,
          resolveCityGroundDepth(depth,s.map)+TERRAIN_DEPTH.surface);
        if(garden){
          remember(garden);
          return objects;
        }
      }
      const blend = blendTownTerrain?.(cell, kind);
      if(!field && s.map.safeTown){
        const detail=drawCityDetails(this,s.map,cell,kind,p,this.currentTileDimensions,
          this.rotation,resolveCityGroundDepth(depth,s.map)+TERRAIN_DEPTH.surface,reefs);
        if(detail)remember(detail);
      }
      if(!flatTown || blend){
        const currentConnectionMask=currentCellIsWater?rotateConnections(waterConnections(cell,definition,waterCells),this.rotation):isFieldRoadTerrain(kind)?rotateConnections(roadConnections(cell,definition,road),this.rotation):0;
        const currentTileTextures=field?resolveFieldTileTextures(this,kind,cell,field.id,currentConnectionMask,currentNeighborPosition=>resolveBattleTerrainResourceFrame(resolveGroundMaterial(currentNeighborPosition),currentNeighborPosition.column,currentNeighborPosition.row),field.groundOverrides,field.groundDecals,field.cliffTextureKey,field.cliffOverrides,groundSurface,this.rotation,resolveBattleTerrainResourceFrame):s.map.safeTown?resolveCityTileTextures(this,kind,s.map.id,currentConnectionMask):resolveFieldTileTextures(this,kind,cell,s.map.id,currentConnectionMask,resolveGroundMaterial,s.map.groundOverrides,s.map.groundDecals,s.map.cliffTextureKey,s.map.cliffOverrides,groundSurface,this.rotation);
        const edge = roadEdges?.(viewColumn, viewRow);
        if (edge) currentTileTextures.ground = composeBattleRoad(this, edge);
        if(blend)currentTileTextures.ground=blend.ground;
        const groundDepth=flatTown && blend ? resolveCityGroundDepth(depth,s.map)+TERRAIN_DEPTH.surface : resolveBillboardGroundDepth(cell,groundSurface,groundOptions,depth,currentBillboardRecords);
        const currentRenderOptions={groundDepth,...resolveMapRenderOptions(this.viewSurface!),tileWidth:this.currentTileDimensions.width,tileHeight:this.currentTileDimensions.height,originX:MAP_ORIGIN.x,originY:MAP_ORIGIN.y};
        for(const currentRenderObject of drawFieldCellObjects(this,this.viewPosition(cell),this.viewSurface!,currentRenderOptions,currentTileTextures,depth,false,currentBillboardRecords))remember(currentRenderObject);
      }else{
      const elevationTile=elevationTileAt(this.viewPosition(cell),this.viewSurface!);
      if(elevationTile){
        drawElevationTile(remember(this.add.graphics().setDepth(depth+TERRAIN_DEPTH.surface)),elevationTile,this.viewSurface!);
        addRampWallPatterns(this,remember,elevationTile,this.viewSurface!,depth+TERRAIN_DEPTH.surface);
        return objects;
      }
      const faces=cliffFaces(this.viewPosition(cell),this.viewSurface!);
      if(faces.length){
        const sides=remember(this.add.graphics().setDepth(depth));
        drawCliffs(sides,this.viewPosition(cell),this.viewSurface!,faces);
        addCliffWallPatterns(this,remember,this.viewPosition(cell),this.viewSurface!,depth,undefined,faces);
      }
      const frame = currentCellIsWater ? `water-${rotateConnections(waterConnections(cell, definition, waterCells), this.rotation)}`
        : kind === FIELD_TERRAIN_KIND.road ? selectFieldRoadFrame(rotateConnections(roadConnections(cell, definition, road), this.rotation), cell, Boolean(s.map.safeTown), s.map.id)
          : kind === FIELD_TERRAIN_KIND.flowers && s.map.id === TERRAIN_MAP_ID.meadow ? 'meadow-flowers' : resolveMapGroundFrame(kind, s.map.id);
      remember(this.add.image(p.x,p.y,TERRAIN_ATLAS,frame)
        .setDisplaySize(this.currentTileDimensions.width,this.currentTileDimensions.height).setDepth(resolveCityGroundDepth(depth,s.map)+TERRAIN_DEPTH.surface));
      if(s.map.safeTown)for(const currentBoundaryGraphic of drawTownMaterialEdges(this,cell,currentCellPosition=>resolveGroundMaterial(this.viewPosition(currentCellPosition)),currentCellPosition=>this.project(currentCellPosition),currentCellPosition=>resolveCityGroundDepth(this.depth(currentCellPosition),s.map),TERRAIN_DEPTH.surface))remember(currentBoundaryGraphic);
      }
      return objects;
    }, objects=>{for(const object of objects){this.terrainObjects.delete(object);object.destroy();}}, createContact);
    this.terrainSignature=signature;
    this.syncTerrainViewport();
  }

  /** 고정 소품과 이펙트는 맵·투영·에셋이 변할 때만 다시 만든다. */
  // 기존 탭에서 새 맵의 소품을 그릴 수 없으면 입장 완료 대신 로딩 화면의 재접속을 제공한다.
  private prepareSceneryLayer(state: State): boolean {
    try {
      this.syncSceneryRenderLayer(state);
      return true;
    } catch (error) {
      this.loadFailed = true;
      this.onFailure({key: "app.mapAssetsFailed"}, {stage: "asset-load", error});
      return false;
    }
  }

  private syncSceneryRenderLayer(currentSceneState: State) {
    const currentMapRecord = currentSceneState.battle?.field ?? currentSceneState.map;
    const room=depotRoom(currentSceneState.battle?.storySceneId, currentSceneState.battle?.field?.id);
    const sourceObjects = room ? [] : currentMapRecord.objects ?? [];
    const currentLayerSignature = createRenderContentSignature([currentSceneState.map.id, this.terrainSignature, sourceObjects, currentMapRecord.terrainEffects ?? [], (currentMapRecord as {effectProfiles?:unknown}).effectProfiles ?? null]);
    if(currentLayerSignature === this.sceneryLayerSignature)return;
    for(const currentSceneryObject of this.sceneryLayerObjects)currentSceneryObject.destroy();
    this.sceneryLayerObjects.clear();
    const previousSceneObjects = new Set(this.children.list);
    // 원본 좌표를 회전한 후 지형과 같은 화면 원점으로 옮긴다.
    const currentSceneryRecords=currentSceneState.battle ? sourceObjects : coastalScenery(currentSceneState.map,sourceObjects);
    const currentSceneryDepthSurface={...this.terrainPlan!.source,objects:currentSceneryRecords};
    const options={...resolveMapRenderOptions(currentSceneryDepthSurface),rotation:this.rotation,
      depthOrigin:this.viewPosition({column:0,row:0}),shadowSurface:currentSceneryDepthSurface};
    this.sceneryGroups.length=0;
    for(const currentObjectRecord of currentSceneryRecords){
      const first=this.children.list.length;
      const currentObjectPlacement=resolveFieldSceneryPlacement(currentObjectRecord,this.project(currentObjectRecord.position),{tileWidth:this.currentTileDimensions.width,tileHeight:this.currentTileDimensions.height,rotation:this.rotation});
      const managedTowerVisual=currentObjectRecord.kind===WARD_TOWER_KIND ? resolveManagedTower(currentSceneState.map.id) : undefined;
      const currentVisualRecord=managedTowerVisual ? {...currentObjectRecord,...managedTowerVisual.properties} : currentObjectRecord;
      const depth=resolveFieldSceneryDepth(currentObjectRecord,currentSceneryDepthSurface,options);
      const bend=!currentSceneState.battle && currentObjectRecord.kind!==WARD_TOWER_KIND
        ? drawCourtyardBend(this,currentSceneState.map,currentObjectRecord,currentSceneryRecords,
            this.project(currentObjectRecord.position),this.currentTileDimensions,this.rotation,depth,options)
        : undefined;
      const {visual,anchor}=!currentSceneState.battle && currentObjectRecord.kind!==WARD_TOWER_KIND
        ? gardenDecorationDisplay(currentSceneState.map,currentObjectRecord,this.rotation,
            this.currentTileDimensions,currentObjectPlacement.screen)
        : {visual:currentVisualRecord,anchor:currentObjectPlacement.screen};
      const sprite=bend ?? drawFieldSceneryObject(this,visual,anchor,
        depth,managedTowerVisual?.key ?? GAME_TOWER_TEXTURE,options);
      if(!currentSceneState.battle && sprite && !Array.isArray(sprite)){
        drawReefWash(this,currentSceneState.map,currentObjectRecord,this.rotation,anchor,sprite.displayHeight,depth);
      }
      if(currentObjectRecord.kind!==WARD_TOWER_KIND){
        this.sceneryGroups.push({sprites:Array.isArray(sprite)?sprite:[sprite],objects:this.children.list.slice(first)});
      }
    }
    const currentEffectMap = {effectTextureKeys:GAME_EFFECT_KEYS,effectProfiles:registeredEffectProfiles,...currentMapRecord};
    if(!room)mountTerrainEffectLayer(this,currentEffectMap,currentCellPosition=>this.project(currentCellPosition));
    for(const currentSceneObject of this.children.list)if(!previousSceneObjects.has(currentSceneObject))this.sceneryLayerObjects.add(currentSceneObject);
    this.sceneryLayerSignature=currentLayerSignature;
  }

  private syncBuildingRenderLayer(currentSceneState: State) {
    const currentBuildingRecords = currentSceneState.battle ? [] : currentSceneState.map.buildings ?? [];
    // 선택 강조는 동적 레이어에서 처리한다. 건물과 그림자는 선택이 바뀌어도 유지한다.
    const currentLayerSignature = createRenderContentSignature([this.terrainSignature, currentSceneState.map.id,
      currentBuildingRecords, this.annotationDepth(), getLocale()]);
    if (currentLayerSignature === this.buildingLayerSignature) return;
    for (const currentBuildingObject of this.buildingLayerObjects) currentBuildingObject.destroy();
    this.buildingLayerObjects.clear();
    this.cityBuildingRegions = [];
    const previousSceneObjects = new Set(this.children.list);
    for (const currentBuildingRecord of currentBuildingRecords) {
      const displayBuilding = gardenHouseDisplay(currentSceneState.map,currentBuildingRecord,this.rotation,this.currentTileDimensions.width);
      const currentBuildingRegion = drawCityBuildingSprite(this, displayBuilding, this.project, this.depth,
        this.annotationDepth(), false,this.surface(),this.rotation);
      this.cityBuildingRegions.push(currentBuildingRegion);
    }
    for (const currentSceneObject of this.children.list)
      if (!previousSceneObjects.has(currentSceneObject)) this.buildingLayerObjects.add(currentSceneObject);
    this.buildingLayerSignature = currentLayerSignature;
  }

  private syncTerrainViewport() {
    if(!this.terrainCache || !this.terrainPlan || !this.backdropLayer?.visible)return;
    const camera=this.cameras.main;
    const width=camera.width/camera.zoom,height=camera.height/camera.zoom;
    const left=camera.scrollX+(camera.width-width)/2,top=camera.scrollY+(camera.height-height)/2;
    this.terrainCache.sync(terrainWindow(this.terrainPlan.surface,this.terrainPlan.heights,
      {left,top,right:left+width,bottom:top+height}));
  }

  private points(values: number[]) {
    const result = [];
    for (let i = 0; i < values.length; i += 2)
      result.push(new Phaser.Geom.Point(values[i], values[i + 1]));
    return result;
  }
  private rebuildActorViewport() {
    const entries=playbackEntries(this.actorEntries,this.isPlayingFieldDirection,
      this.storyOccupiedPoints,HUMAN_HEIGHT,this.state?.me.storyPrologue?.presentation?.hideParty);
    if(this.actorCache)this.actorCache.updateEntries(entries);
    else this.actorCache=new ActorWindowCache(entries,objects=>{
      const removed=new Set(objects);
      this.movingObjects=this.movingObjects.filter(item=>!removed.has(item.object));
      for(const object of objects){this.actorRenderObjects.delete(object);if(object.scene)object.destroy();}
    });
    this.syncActorViewport();
  }
  private syncActorViewport() {
    if(!this.actorCache)return;
    const camera=this.cameras.main;
    const width=camera.width/camera.zoom,height=camera.height/camera.zoom;
    const left=camera.scrollX+(camera.width-width)/2,top=camera.scrollY+(camera.height-height)/2;
    this.actorCache.sync({left,top,right:left+width,bottom:top+height});
  }
  private drawSceneActor({
    position: pos, color, label, active, rank, completed = false, appearance, motionKey,
    actorWorldFacing, actorRestIsActive = false, currentFieldCombatIndicator, storyCompanion,
  }: SceneActorInput) {
    const firstChild=this.children.list.length;
    const p = this.calculateActorPlacement(pos, appearance),
      g = this.add.graphics();
    const size = actorSize(appearance);
    const monsterId = appearance?.monsterTypeId ?? (appearance?.appearance === ACTOR_APPEARANCE_ID.beast ? ACTOR_APPEARANCE_ID.beast : undefined);
    const sheetId = monsterId && monsterSheetId(monsterId, appearance?.sizeClass);
    const depth = p.depth + TERRAIN_DEPTH.actor;
    g.setDepth(depth);
    const { height, image } = drawActor(g, p.x, p.y, appearance ? appearance.appearance ?? "slime" : "human",
      size.scale, size.tiles, screenFacing(actorWorldFacing ?? "row_positive", this.rotation, !appearance ? HUMAN_SCREEN_DIRECTION : "down_left"), sheetId, motionKey, actorRestIsActive, this.state?.location.kind===FIELD_MODE && !this.state.battle, storyCompanion);
    const companionIdle = storyCompanion && !appearance ? companionBattleSheets(storyCompanion)?.idle : undefined;
    if (companionIdle) {
      image.setData('companionIdle', companionIdle).setData('storyCompanion',storyCompanion);
      updateBoardActorSprite(image, image.getData('actorRestingFacing'), {rest:null});
    }
    for (const createdActorImage of this.children.list.slice(firstChild)) {
      if (createdActorImage instanceof Phaser.GameObjects.Image) applyTerrainAmbientTint(createdActorImage,this.surface());
      if (createdActorImage instanceof Phaser.GameObjects.Image && createdActorImage.getData("actorIdleKind")) {
        createdActorImage.setData("actorWorldFacing", actorWorldFacing);
        const companionDirection = companionIdle && this.textures.exists(companionIdle.key)
          ? companionIdle.direction : undefined;
        createdActorImage.setFlipX(boardActorMirror(createdActorImage.getData("actorIdleKind"), actorWorldFacing, this.rotation, companionDirection));
        if (createdActorImage.flipX) createdActorImage.setOrigin(1 - createdActorImage.originX, createdActorImage.originY);
      }
    }
    if (actorRestIsActive && !appearance && !this.state?.battle) {
      createFieldRestEffectSprite(this, p, height, depth + ACTOR_DEPTH.labelOffset);
    }
    for (const createdActorChild of this.children.list.slice(firstChild)) {
      if (createdActorChild instanceof Phaser.GameObjects.Image) createdActorChild.setData({[RENDER_DATA.actorVisible]:true, [RENDER_DATA.selection]:{...pos}, [ACTOR_SELECTION_KEY]:motionKey});
    }
    if (currentFieldCombatIndicator && !this.state?.battle)
      createFieldCombatIndicator(this, p, height, this.annotationDepth(), currentFieldCombatIndicator);
    if (rank !== undefined) {
      if (active) drawActiveTurnRing(this,p,size,this.currentTileDimensions);
      this.drawTurnPlaque(pos, rank, p.x, turnNumberY(image), completed);
    }
    if (label && !appearance) {
      this.add.text(p.x, turnNumberY(image), label, PLAYER_NAME_STYLE)
        .setOrigin(CENTER, 1).setData("playerNameLabel", true)
        .setDepth(this.annotationDepth() + ACTOR_DEPTH.labelOffset);
    } else if (label && appearance && rank === undefined && !currentFieldCombatIndicator && this.selected?.column === pos.column && this.selected.row === pos.row) {
      drawMonsterName(this, label, color === COLORS.enemy)
        .setData(SELECTED_MONSTER_BODY, {height, halfWidth: image.displayWidth / 2})
        .setPosition(p.x, p.y - height)
        .setDepth(this.annotationDepth() + ACTOR_DEPTH.selectedNameOffset);
    }
    if(motionKey)for(const child of this.children.list.slice(firstChild)){
      const object=child as Phaser.GameObjects.Image;
      this.movingObjects.push({key:motionKey,object,x:object.x,y:object.y,depth:object.depth});
    }
    return this.children.list.slice(firstChild);
  }
}
