import {companionMotion} from '../story-actors';
import {resolveActorArtworkDirection, resolveActorSpriteMirror, type WorldFacing} from './facing';
import {selectedSheetMetadata as restingActorMetadata, selectedSourceMetadata as actorRestSourceMetadata, selectedSheetUrl as restSheetUrl} from './player-rest-catalog';
import {selectedSheetMetadata as standingActorMetadata, selectedSourceMetadata as actorIdleSourceMetadata, selectedSheetUrl as idleSheetUrl} from './player-idle-catalog';
import {registeredMonsterSheets,registeredFieldUrls} from './monster-field-catalog';
import { resolveActorBodyHeight } from './actorBodyHeight';
import {createBattleActorImage} from '@slime/engine/battle/battleActorRenderer';
import { createBoardActorAnimation } from './boardAnimation';
import { calculateMonsterIdleScale } from './actorScale';
import { calculateIdlePhase } from "./idlePhase";
import type Phaser from "phaser";
import {MONSTER_READY_ASSETS} from "./monsterBattleAssets";
import { CellAnimation, type Direction } from "./cellAnimation";
import { playActorSpriteFrame } from "@slime/engine/actor/actorSpriteEngine";
import type { RestPlaybackSample } from "./fieldRestAnimation";
import {ACTOR_APPEARANCE_ID, usesHumanRestSheet} from '../../client/actorContract';
import {ACTOR_CLIP_ACTION, FIELD_ACTOR_DIRECTION} from './clipContract';


const DEFAULT_IDLE_ANIMATION = createBoardActorAnimation(standingActorMetadata);
const DEFAULT_HUMAN_IDLE_ASSET = {
  key: "idle-human", url: idleSheetUrl,
  animation: DEFAULT_IDLE_ANIMATION,
} as const;
export const DEFAULT_IDLE_DIRECTION_ASSETS = {
  down_right: DEFAULT_HUMAN_IDLE_ASSET,
} as const;

type BoardDirection = typeof FIELD_ACTOR_DIRECTION.left | typeof FIELD_ACTOR_DIRECTION.right;
type BoardSpriteAsset = {
  key: string;
  url: string;
  animation: ReturnType<typeof createBoardActorAnimation>;
  bodyHeight?: number;
  sourceDirection?: BoardDirection;
};
// 몬스터 원장에 함께 등록된 인간형 적만 전용 걷기를 사용한다.
// 일반 몬스터는 이동 중에도 현재 대기 클립의 재생 시점과 발 기준점을 유지한다.
const HUMAN_ENEMY_WALK_IDS = new Set([
  'guard', 'captain', 'pursuer', 'serk', 'musketeer', 'heavy-escort',
]);

export function registeredBoardAssets(selectedActionName:'idle'|'walk'):Record<string,BoardSpriteAsset>{
  return Object.fromEntries(registeredMonsterSheets
    .filter(sheet => sheet.action === selectedActionName)
    .filter(sheet => selectedActionName !== ACTOR_CLIP_ACTION.walk || HUMAN_ENEMY_WALK_IDS.has(sheet.id))
    .map(currentSheetRecord=>[currentSheetRecord.id,{
      key:selectedActionName+'-'+currentSheetRecord.id,url:registeredFieldUrls[currentSheetRecord.urlIndex](),animation:createBoardActorAnimation(currentSheetRecord.meta),
    }]));
}
export const ACTOR_IDLE_ASSETS:Record<string,BoardSpriteAsset> = {
  ...registeredBoardAssets(ACTOR_CLIP_ACTION.idle),
  "human-rest": { key: "resting-human", url: restSheetUrl, animation: createBoardActorAnimation(restingActorMetadata) },
  "human": DEFAULT_IDLE_DIRECTION_ASSETS.down_right,
} as const;
// 판 위에서만 동일 인물의 야외 시트를 공유한다. 액션 카드와 전투 판정은 적 ID를 유지한다.
const ENEMY_FIELD_ACTORS = new Map([
  ['dren-enemy', 'dren'],
  ['barden-enemy', 'barden'],
  ['sabel-enemy', 'sabel'],
  ['orsen-enemy', 'orsen'],
]);

export const BOARD_IDLE_ASSETS = {...ACTOR_IDLE_ASSETS};
export const BOARD_WALK_ASSETS = registeredBoardAssets(ACTOR_CLIP_ACTION.walk);

for (const [enemyId, actorId] of ENEMY_FIELD_ACTORS) {
  if (!Object.hasOwn(MONSTER_READY_ASSETS, enemyId) || Object.hasOwn(BOARD_IDLE_ASSETS, enemyId)) continue;
  const actions = companionMotion(actorId);
  if (!actions?.walk) continue;
  const direction = actions.idle.clip.direction;
  if (direction !== actions.walk.clip.direction ||
      (direction !== FIELD_ACTOR_DIRECTION.left && direction !== FIELD_ACTOR_DIRECTION.right)) continue;
  for (const [target, action] of [[BOARD_IDLE_ASSETS, actions.idle], [BOARD_WALK_ASSETS, actions.walk]] as const) {
    const {key, animation, url} = action.sheet;
    target[enemyId] = {key, animation, url: url(), bodyHeight: action.bodyHeight, sourceDirection: direction};
  }
}

// 야외 원본이 오른쪽 사선일 때만 기본 적 방향에 맞춰 한 번 반전한다.
export function boardActorMirror(kind: string, facing: WorldFacing | undefined,
  rotation: Parameters<typeof resolveActorSpriteMirror>[1], companionDirection?: BoardDirection, moving = false) {
  const fieldDirection = BOARD_IDLE_ASSETS[kind]?.sourceDirection;
  // 야외 시트를 공유하는 적은 이동이 끝나면 마지막 이동 방향과 무관하게 왼쪽을 본다.
  if (fieldDirection && (facing === undefined || (!moving && ENEMY_FIELD_ACTORS.has(kind)))) return fieldDirection === FIELD_ACTOR_DIRECTION.right;
  const direction = companionDirection ?? fieldDirection ?? resolveActorArtworkDirection(kind);
  return resolveActorSpriteMirror(facing, rotation, direction, usesHumanRestSheet(kind));
}

// 야외 원본이 없는 나머지 전투 전용 배우는 첫 화면 로딩을 유지한다.
for (const [id, ready] of Object.entries(MONSTER_READY_ASSETS)) {
  if (Object.hasOwn(BOARD_IDLE_ASSETS, id)) continue;
  const data = ready.animation.data;
  const clips = data.clips.map(clip => clip.action === ACTOR_CLIP_ACTION.ready ? {...clip, action: ACTOR_CLIP_ACTION.idle} : clip);
  BOARD_IDLE_ASSETS[id] = {key: ready.key, url: ready.url(), animation: new CellAnimation({...data, clips})};
}
export type IdleActorKind = keyof typeof ACTOR_IDLE_ASSETS;
const REST_REFERENCE_BODY_HEIGHT = resolveActorBodyHeight(actorRestSourceMetadata, restingActorMetadata);
export const DEFAULT_IDLE_BODY_HEIGHT = resolveActorBodyHeight(actorIdleSourceMetadata, standingActorMetadata);
if (!Number.isFinite(DEFAULT_IDLE_BODY_HEIGHT) || DEFAULT_IDLE_BODY_HEIGHT <= 0) throw new Error("가람 기준 높이가 올바르지 않습니다.");
// 전투 복귀 시 액션 이미지 로딩보다 첫 화면 그리기가 앞설 수 있어 준비 시트도 대기 목록에 포함한다.
export const ACTOR_IDLE_TEXTURES = Object.values(BOARD_IDLE_ASSETS);
export function resolveActorIdleAsset(actorIdleKind: IdleActorKind, actorScreenDirection: Direction) {
  const supportsRightFacing = actorScreenDirection === FIELD_ACTOR_DIRECTION.right && usesHumanRestSheet(actorIdleKind);
  if (actorScreenDirection !== FIELD_ACTOR_DIRECTION.left && !supportsRightFacing) {
    throw new Error("지원하지 않는 개체 방향입니다.");
  }
  const selectedIdleAsset = Object.hasOwn(BOARD_IDLE_ASSETS,actorIdleKind) ? BOARD_IDLE_ASSETS[actorIdleKind] : undefined;
  if (!selectedIdleAsset) throw new Error("등록되지 않은 대기 개체 또는 방향입니다.");
  return selectedIdleAsset;
}

export function updateActorIdleFrame(actorRenderImage: Phaser.GameObjects.Image, actorScreenDirection: Direction, actionElapsedMilliseconds?: number) {
  const actorIdleKind = actorRenderImage.getData("actorIdleKind") as IdleActorKind;
  const actorIdleAsset = resolveActorIdleAsset(actorIdleKind, actorScreenDirection);
  const actorIdleAnimation = actorIdleAsset.animation;
  const idleClipDirection = actorIdleAsset.animation.data.clips.find(currentClipRecord=>currentClipRecord.action===ACTOR_CLIP_ACTION.idle)!.direction;
  const idleElapsedMilliseconds = actionElapsedMilliseconds ?? (actorRenderImage.scene.time.now + actorRenderImage.getData("idlePhaseOffset"));
  playActorSpriteFrame(actorRenderImage, actorIdleAsset, idleElapsedMilliseconds, actorRenderImage.flipX,
    actorIdleAnimation.clip("idle", idleClipDirection));
}

export function createActorIdleImage(actorRenderScene: Phaser.Scene, actorIdleKind: IdleActorKind,
  actorWorldPosition: {x:number;y:number}, actorDisplayHeight: number, actorScreenDirection: Direction, actorStableIdentifier: string) {
  const actorIdleAsset = resolveActorIdleAsset(actorIdleKind, actorScreenDirection);
  const idleCycleDuration = actorIdleAsset.animation.data.clips.find(idleClipRecord => idleClipRecord.action === ACTOR_CLIP_ACTION.idle)!
    .frames.reduce((totalFrameDuration, idleFrameRecord) => totalFrameDuration + idleFrameRecord.durationMs, 0);
  const idlePhaseOffset = calculateIdlePhase(actorStableIdentifier, idleCycleDuration);
  const initialIdleFrame = actorIdleAsset.animation.data.frames[0];
  const idleDisplayScale = actorIdleKind === ACTOR_APPEARANCE_ID.human
    ? actorDisplayHeight / DEFAULT_IDLE_BODY_HEIGHT
    : actorIdleKind === ACTOR_APPEARANCE_ID.restingHuman
      ? actorDisplayHeight / REST_REFERENCE_BODY_HEIGHT
      : actorIdleAsset.bodyHeight !== undefined
        ? actorDisplayHeight / actorIdleAsset.bodyHeight
        : calculateMonsterIdleScale(actorDisplayHeight, initialIdleFrame.rect.height, actorIdleKind);
  const actorRenderImage = createBattleActorImage(
    actorRenderScene, actorWorldPosition.x, actorWorldPosition.y, actorIdleAsset.key, {scale: idleDisplayScale},
  )
    .setData("actorDisplayHeight", actorDisplayHeight).setData("idlePhaseOffset", idlePhaseOffset).setData("actorIdleKind", actorIdleKind).setData("actorRestingFacing", actorScreenDirection);
  updateActorIdleFrame(actorRenderImage, actorScreenDirection);
  return actorRenderImage;
}

// 스트레칭 에셋 채택 전에는 현재 대기 한 주기를 대신 재생한다.
export function calculateFieldIdleDuration(): number {
  const selectedIdleClip = DEFAULT_IDLE_ANIMATION.data.clips.find(clipRecordValue => clipRecordValue.action === ACTOR_CLIP_ACTION.idle)!;
  return selectedIdleClip.frames.reduce((totalDurationValue, frameRecordValue) => totalDurationValue + frameRecordValue.durationMs, 0);
}

/** 비반복 해제 클립의 실제 재생 시간. */
export function calculateRestExitDuration(): number {
  return ACTOR_IDLE_ASSETS['human-rest'].animation.data.clips.find(currentClipRecord => currentClipRecord.action === ACTOR_CLIP_ACTION.restExit)!
    .frames.reduce((totalDurationValue, currentFrameRecord) => totalDurationValue + currentFrameRecord.durationMs, 0);
}

/** 앉은 마지막 프레임을 고정하고, 해제 종료 뒤에는 기존 대기 재생으로 돌린다. */
export function updateActorRestPlayback(actorRenderImage: Phaser.GameObjects.Image, restPlaybackSample: RestPlaybackSample | null): boolean {
  if (!restPlaybackSample) {
    if (actorRenderImage.getData('restPlaybackActive')) {
      actorRenderImage.setData('restPlaybackActive', false).setData('actorIdleKind', 'human');
      actorRenderImage.setScale(actorRenderImage.getData('actorDisplayHeight') / DEFAULT_IDLE_BODY_HEIGHT);
    }
    return false;
  }
  const restingActorAsset = ACTOR_IDLE_ASSETS['human-rest'];
  playActorSpriteFrame(actorRenderImage, restingActorAsset, restPlaybackSample.elapsedTimeValue, actorRenderImage.flipX,
    restingActorAsset.animation.clip(restPlaybackSample.actionNameValue, restingActorAsset.animation.data.clips[0].direction));
  actorRenderImage.setData('restPlaybackActive', true).setData('walkingIdleScale', undefined);
  actorRenderImage.setScale(actorRenderImage.getData('actorDisplayHeight') / REST_REFERENCE_BODY_HEIGHT);
  return true;
}
