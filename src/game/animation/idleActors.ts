import {selectedSheetMetadata as restingCharacterMetadata, selectedSourceMetadata as characterRestSourceMetadata, selectedSheetUrl as restSheetUrl} from './player-rest-catalog';
import {selectedSheetMetadata as standingActorMetadata, selectedSourceMetadata as characterIdleSourceMetadata, selectedSheetUrl as idleSheetUrl} from './player-idle-catalog';
import {registeredMonsterSheets} from './monster-field-catalog';
import { resolveCharacterBodyHeight } from './characterBodyHeight';
import {createBattleActorImage} from '../battle/battleActorRenderer';
import { createBoardActorAnimation } from './boardAnimation';
import { calculateMonsterIdleScale } from './actorScale';
import { calculateIdlePhase } from "./idlePhase";
import type Phaser from "phaser";
import { type Direction } from "./cellAnimation";
import { playActorSpriteFrame } from "./actorSpriteEngine";
import type { RestPlaybackSample } from "./fieldRestAnimation";

const DEFAULT_IDLE_ANIMATION = createBoardActorAnimation(standingActorMetadata);
const DEFAULT_CHARACTER_IDLE_ASSET = {
  key: "idle-human", url: idleSheetUrl,
  animation: DEFAULT_IDLE_ANIMATION,
} as const;
export const DEFAULT_IDLE_DIRECTION_ASSETS = {
  down_left: DEFAULT_CHARACTER_IDLE_ASSET,
} as const;

type BoardSpriteAsset = {key:string;url:string;animation:ReturnType<typeof createBoardActorAnimation>};
export function registeredBoardAssets(selectedActionName:'idle'|'walk'):Record<string,BoardSpriteAsset>{
  return Object.fromEntries(registeredMonsterSheets.filter(currentSheetRecord=>currentSheetRecord.action===selectedActionName)
    .map(currentSheetRecord=>[currentSheetRecord.id,{
      key:selectedActionName+'-'+currentSheetRecord.id,url:currentSheetRecord.url(),animation:createBoardActorAnimation(currentSheetRecord.meta),
    }]));
}
export const ACTOR_IDLE_ASSETS:Record<string,BoardSpriteAsset> = {
  ...registeredBoardAssets('idle'),
  "human-rest": { key: "resting-human", url: restSheetUrl, animation: createBoardActorAnimation(restingCharacterMetadata) },
  "human": DEFAULT_IDLE_DIRECTION_ASSETS.down_left,
} as const;
export type IdleActorKind = keyof typeof ACTOR_IDLE_ASSETS;
const REST_REFERENCE_BODY_HEIGHT = resolveCharacterBodyHeight(characterRestSourceMetadata, restingCharacterMetadata);
const DEFAULT_IDLE_BODY_HEIGHT = resolveCharacterBodyHeight(characterIdleSourceMetadata, standingActorMetadata);
if (!Number.isFinite(DEFAULT_IDLE_BODY_HEIGHT) || DEFAULT_IDLE_BODY_HEIGHT <= 0) throw new Error("기본 캐릭터 기준 높이가 올바르지 않습니다.");
export const ACTOR_IDLE_TEXTURES = Object.values(ACTOR_IDLE_ASSETS);
export function resolveActorIdleAsset(actorIdleKind: IdleActorKind, actorScreenDirection: Direction) {
  if (actorScreenDirection !== "down_left" && !(actorScreenDirection === "down_right" && (actorIdleKind === "human" || actorIdleKind === "human-rest"))) throw new Error("지원하지 않는 개체 방향입니다.");
  const selectedIdleAsset = Object.hasOwn(ACTOR_IDLE_ASSETS,actorIdleKind) ? ACTOR_IDLE_ASSETS[actorIdleKind] : undefined;
  if (!selectedIdleAsset) throw new Error("등록되지 않은 대기 개체 또는 방향입니다.");
  return selectedIdleAsset;
}

export function updateActorIdleFrame(actorRenderImage: Phaser.GameObjects.Image, actorScreenDirection: Direction, actionElapsedMilliseconds?: number) {
  const actorIdleKind = actorRenderImage.getData("actorIdleKind") as IdleActorKind;
  const actorIdleAsset = resolveActorIdleAsset(actorIdleKind, actorScreenDirection);
  const actorIdleAnimation = actorIdleAsset.animation;
  const idleClipDirection = actorIdleAsset.animation.data.clips.find(currentClipRecord=>currentClipRecord.action==="idle")!.direction;
  const idleElapsedMilliseconds = actionElapsedMilliseconds ?? (actorRenderImage.scene.time.now + actorRenderImage.getData("idlePhaseOffset"));
  playActorSpriteFrame(actorRenderImage, actorIdleAsset, idleElapsedMilliseconds, actorRenderImage.flipX,
    actorIdleAnimation.clip("idle", idleClipDirection));
}

export function createActorIdleImage(actorRenderScene: Phaser.Scene, actorIdleKind: IdleActorKind,
  actorWorldPosition: {x:number;y:number}, actorDisplayHeight: number, actorScreenDirection: Direction, actorStableIdentifier: string) {
  const actorIdleAsset = resolveActorIdleAsset(actorIdleKind, actorScreenDirection);
  const idleCycleDuration = actorIdleAsset.animation.data.clips.find(idleClipRecord => idleClipRecord.action === "idle")!
    .frames.reduce((totalFrameDuration, idleFrameRecord) => totalFrameDuration + idleFrameRecord.durationMs, 0);
  const idlePhaseOffset = calculateIdlePhase(actorStableIdentifier, idleCycleDuration);
  const initialIdleFrame = actorIdleAsset.animation.data.frames[0];
  const actorRenderImage = createBattleActorImage(actorRenderScene, actorWorldPosition.x, actorWorldPosition.y, actorIdleAsset.key,{scale:actorIdleKind === "human" ? actorDisplayHeight / DEFAULT_IDLE_BODY_HEIGHT : actorIdleKind === "human-rest" ? actorDisplayHeight / REST_REFERENCE_BODY_HEIGHT : calculateMonsterIdleScale(actorDisplayHeight, initialIdleFrame.rect.height),outline:actorIdleKind === 'human' || actorIdleKind === 'human-rest'})
    .setData("actorDisplayHeight", actorDisplayHeight).setData("idlePhaseOffset", idlePhaseOffset).setData("actorIdleKind", actorIdleKind).setData("characterRestingFacing", actorScreenDirection);
  updateActorIdleFrame(actorRenderImage, actorScreenDirection);
  return actorRenderImage;
}

// 스트레칭 에셋 채택 전에는 현재 대기 한 주기를 대신 재생한다.
export function calculateFieldIdleDuration(): number {
  const selectedIdleClip = DEFAULT_IDLE_ANIMATION.data.clips.find(clipRecordValue => clipRecordValue.action === "idle")!;
  return selectedIdleClip.frames.reduce((totalDurationValue, frameRecordValue) => totalDurationValue + frameRecordValue.durationMs, 0);
}

/** 비반복 해제 클립의 실제 재생 시간. */
export function calculateRestExitDuration(): number {
  return ACTOR_IDLE_ASSETS['human-rest'].animation.data.clips.find(currentClipRecord => currentClipRecord.action === 'rest-exit')!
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
