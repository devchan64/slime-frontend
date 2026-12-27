import type {WalkingContact} from '@slime/engine/actor/movementTransition';
import {createGaramWalkSampler} from './garamWalk';
import {resolveStoryActorId,companionMotion,renderCompanionMotion} from '../story-actors';
import {monsterReferenceHeight} from './actorScale';
import {selectedSheetMetadata as walkingActorMetadata, selectedSourceMetadata as walkingActorSource, selectedSheetUrl as walkSheetUrl} from './player-walk-catalog';
import { resolveActorBodyHeight } from './actorBodyHeight';
import { createBoardActorAnimation } from './boardAnimation';
import type Phaser from "phaser";
import { type Direction } from "./cellAnimation";
import { playActorSpriteFrame, selectActorSpriteAction, type ActorSpriteSheet } from "@slime/engine/actor/actorSpriteEngine";
import type { RestPlaybackSample } from "./fieldRestAnimation";
import { BOARD_IDLE_ASSETS, registeredBoardAssets, updateActorIdleFrame, updateActorRestPlayback, type IdleActorKind } from "./idleActors";
import {usesHumanRestSheet} from '../../client/actorContract';
import {ACTOR_CLIP_ACTION} from './clipContract';
const BATTLE_READY_COMPANION = {raon: 'raon', mire: 'mire'} as const;


const WALKING_REFERENCE_BODY_HEIGHT = resolveActorBodyHeight(walkingActorSource, walkingActorMetadata);
export const DEFAULT_HUMAN_WALK_ASSET = {
  key: "walking-human-light-leather-cropped-v1",
  url: walkSheetUrl,
  animation: createBoardActorAnimation(walkingActorMetadata),
} as const;

const sampleGaramWalk = createGaramWalkSampler(DEFAULT_HUMAN_WALK_ASSET.animation);

// 걷기 시트가 없는 개체는 이동 중에도 자신의 대기를 재생한다.
export const actorWalkingProfiles: Partial<Record<IdleActorKind, {
  sheet: ActorSpriteSheet & {url:string}; direction: Direction; height: number;
}>> = {
  ...Object.fromEntries(Object.entries(registeredBoardAssets('walk')).map(([currentActorId,currentActorSheet])=>[
    currentActorId,{sheet:currentActorSheet,direction:currentActorSheet.animation.data.clips[0].direction,height:monsterReferenceHeight(currentActorId,'walk',currentActorSheet.animation.data.frames[0].rect.height)},
  ])),
  human: {sheet: DEFAULT_HUMAN_WALK_ASSET, direction: DEFAULT_HUMAN_WALK_ASSET.animation.data.clips[0].direction, height: WALKING_REFERENCE_BODY_HEIGHT},
};

export function updateBoardActorSprite(actorRenderImage: Phaser.GameObjects.Image, actorScreenDirection: Direction,
  actorPlaybackState: {rest: RestPlaybackSample | null; movement?: number; idle?: number; contact?: WalkingContact}) {
  // 동료 시트가 도착하기 전에는 생성 시 할당된 플레이어 이미지를 숨긴다.
  const companionId=resolveStoryActorId(actorRenderImage.getData('storyCompanion'));
  const actions=companionId && companionMotion(companionId);
  if(actions) {
    if(!actorRenderImage.scene.textures.exists(actions.idle.sheet.key)){
      actorRenderImage.setVisible(false).setData('waitingForCompanionSheet',true);
      return 'idle';
    }
    if(actorRenderImage.getData('waitingForCompanionSheet')){
      actorRenderImage.setVisible(true).setData('waitingForCompanionSheet',false);
    }
    const elapsed=actorRenderImage.scene.time.now+actorRenderImage.getData('idlePhaseOffset');
    const movement=actions.walk && actorRenderImage.scene.textures.exists(actions.walk.sheet.key)
      ? actorPlaybackState.movement : undefined;
    // 라온과 미레의 준비 자세는 전투 액션 연출에서만 사용한다.
    const companionBattleReady=companionId===BATTLE_READY_COMPANION.raon||companionId===BATTLE_READY_COMPANION.mire
      ? undefined : actorRenderImage.getData('companionBattleReady');
    if(actorPlaybackState.movement===undefined && companionBattleReady && actorRenderImage.scene.textures.exists(companionBattleReady.key)){
      playActorSpriteFrame(actorRenderImage,companionBattleReady,elapsed,actorRenderImage.flipX,companionBattleReady.clipId);
      actorRenderImage.setScale(actorRenderImage.getData('actorDisplayHeight')/companionBattleReady.bodyHeight);
      return 'idle';
    }
    return renderCompanionMotion(actorRenderImage,actions,actorRenderImage.getData('actorDisplayHeight'),elapsed,movement);
  }
  const currentActorKind = actorRenderImage.getData("actorIdleKind") as IdleActorKind;
  const currentRestSample=actorPlaybackState.rest;
  const supportsRestPlayback=usesHumanRestSheet(currentActorKind);
  if(supportsRestPlayback&&!currentRestSample)updateActorRestPlayback(actorRenderImage,null);
  const activeActorKind=actorRenderImage.getData('actorIdleKind') as IdleActorKind;
  const selectedWalkProfile=actorWalkingProfiles[activeActorKind];
  const restingActorSheet=supportsRestPlayback?BOARD_IDLE_ASSETS['human-rest']:undefined;
  const selectedActorAction=selectActorSpriteAction<ActorSpriteSheet,'idle'|'walk'|'rest-entry'|'rest-exit'>({
    idle:BOARD_IDLE_ASSETS[activeActorKind],walk:selectedWalkProfile?.sheet,
    'rest-entry':restingActorSheet,'rest-exit':restingActorSheet,
  },{
    'rest-entry':currentRestSample?.actionNameValue===ACTOR_CLIP_ACTION.restEntry?currentRestSample.elapsedTimeValue:undefined,
    'rest-exit':currentRestSample?.actionNameValue===ACTOR_CLIP_ACTION.restExit?currentRestSample.elapsedTimeValue:undefined,
    walk:actorPlaybackState.movement,idle:actorPlaybackState.idle??0,
  });
  if(selectedActorAction.action===ACTOR_CLIP_ACTION.restEntry||selectedActorAction.action===ACTOR_CLIP_ACTION.restExit){
    updateActorRestPlayback(actorRenderImage,currentRestSample);
    return selectedActorAction.action;
  }
  const savedIdleScaleValue = actorRenderImage.getData("walkingIdleScale");
  if (selectedActorAction.action===ACTOR_CLIP_ACTION.walk && selectedWalkProfile) {
    const selectedWalkSheet = selectedActorAction.sheet;
    const currentWalkContact = selectedWalkSheet === DEFAULT_HUMAN_WALK_ASSET && actorPlaybackState.contact
      ? sampleGaramWalk(selectedActorAction.time, actorPlaybackState.contact, actorRenderImage.getData("actorDisplayHeight"))
      : undefined;
    const displayedWalkFrame = playActorSpriteFrame(actorRenderImage, selectedWalkSheet, currentWalkContact?.elapsedMs ?? selectedActorAction.time,
      actorRenderImage.flipX, selectedWalkSheet.animation.clip("walk", selectedWalkProfile.direction));
    if (savedIdleScaleValue === undefined) actorRenderImage.setData("walkingIdleScale", actorRenderImage.scaleX);
    actorRenderImage.setScale(actorRenderImage.getData("actorDisplayHeight") / selectedWalkProfile.height);
    if (currentWalkContact) {
      // 표시 원점만 보정한다. 카메라·그림자·선택 영역의 지면 좌표는 그대로 둔다.
      const displayedWalkScale = actorRenderImage.scaleX;
      const mirroredTorsoShift = actorRenderImage.flipX ? -currentWalkContact.torsoShift : currentWalkContact.torsoShift;
      actorRenderImage.setOrigin(
        actorRenderImage.originX - (currentWalkContact.x / displayedWalkScale + mirroredTorsoShift) / displayedWalkFrame.rect.width,
        actorRenderImage.originY - currentWalkContact.y / (displayedWalkFrame.rect.height * displayedWalkScale));
    }
    return "walk";
  }
  if (savedIdleScaleValue !== undefined)
    actorRenderImage.setScale(savedIdleScaleValue).setData("walkingIdleScale", undefined);
  updateActorIdleFrame(actorRenderImage, actorScreenDirection, actorPlaybackState.idle);
  return "idle";
}
